import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { juggleAudio } from '../game/audio';
import {
  PooledParticles,
  buildCourtyardEnvironment,
  buildFootballer,
  buildSoccerBall,
} from '../game/models';
import {
  PHYSICS_CONSTANTS,
  createSimulationState,
  stepJuggleSimulation,
} from '../game/physics';
import { BALL_SKINS, CLEAT_SKINS, KIT_SKINS } from '../game/storage';
import type {
  FootSide,
  GameMode,
  GamePhase,
  JuggleEvent,
  SimulationInput,
  SimulationState,
  TrickType,
} from '../game/types';

export interface HudSnapshot {
  level: number;
  targetKicks: number;
  kicks: number;
  streak: number;
  bestRunStreak: number;
  coinsEarnedThisRun: number;
  comboMultiplier: number;
  lastTrick: TrickType | null;
}

interface JuggleViewportProps {
  phase: GamePhase;
  mode: GameMode;
  level: number;
  runNonce: number;
  equippedKitId: string;
  equippedBallId: string;
  equippedCleatsId: string;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onKickEvent: (evt: JuggleEvent) => void;
  onLevelClear: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
}

// Module-scope scratch objects (zero GC inside animation loop)
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _playPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -PHYSICS_CONSTANTS.BALL_Z);
const _hitPoint = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function JuggleViewport({
  phase,
  mode,
  level,
  runNonce,
  equippedKitId,
  equippedBallId,
  equippedCleatsId,
  onHudUpdate,
  onKickEvent,
  onLevelClear,
  onGameOver,
}: JuggleViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Latest props in refs so WebGLRenderer mounts exactly once
  const phaseRef = useRef<GamePhase>(phase);
  const modeRef = useRef<GameMode>(mode);
  const levelRef = useRef<number>(level);
  const callbacksRef = useRef({
    onHudUpdate,
    onKickEvent,
    onLevelClear,
    onGameOver,
  });
  callbacksRef.current = { onHudUpdate, onKickEvent, onLevelClear, onGameOver };

  const simRef = useRef<SimulationState>(createSimulationState(mode, level, runNonce));
  const gameOverTimerRef = useRef<number>(-1);
  const levelClearEmittedRef = useRef<boolean>(false);
  const hitstopRef = useRef<number>(0);
  const traumaRef = useRef<number>(0);

  // Rig updaters exposed for appearance swaps
  const appearanceRef = useRef<{
    applyKitAndCleats: (kitId: string, cleatsId: string) => void;
    applyBall: (ballId: string) => void;
  } | null>(null);

  // Sync phase changes
  useEffect(() => {
    phaseRef.current = phase;
    if (phase === 'title') {
      simRef.current = createSimulationState(modeRef.current, levelRef.current, 0);
      gameOverTimerRef.current = -1;
      levelClearEmittedRef.current = false;
    }
  }, [phase]);

  // Reset simulation on new run / level / mode change
  useEffect(() => {
    modeRef.current = mode;
    levelRef.current = level;
    simRef.current = createSimulationState(mode, level, runNonce);
    gameOverTimerRef.current = -1;
    levelClearEmittedRef.current = false;
    hitstopRef.current = 0;
    traumaRef.current = 0;

    const s = simRef.current;
    callbacksRef.current.onHudUpdate({
      level: s.level,
      targetKicks: s.targetKicks,
      kicks: 0,
      streak: 0,
      bestRunStreak: 0,
      coinsEarnedThisRun: 0,
      comboMultiplier: 1,
      lastTrick: null,
    });
  }, [mode, level, runNonce]);

  // Sync locker skin updates live without rebuilding renderer
  useEffect(() => {
    appearanceRef.current?.applyKitAndCleats(equippedKitId, equippedCleatsId);
  }, [equippedKitId, equippedCleatsId]);

  useEffect(() => {
    appearanceRef.current?.applyBall(equippedBallId);
  }, [equippedBallId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(1, rect.width || window.innerWidth);
    const initH = Math.max(1, rect.height || window.innerHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // Scene & Horizon-matched Atmosphere
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#97c1dc');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#97c1dc', 18, 48);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.2, 100);
    camera.position.set(0, 2.05, 6.2);
    camera.lookAt(0, 1.45, 0);

    // 3-Point Warm/Cool Studio Outdoor Lighting
    const hemiLight = new THREE.HemisphereLight('#bfe4ff', '#6c7a52', 0.72);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff2d6', 1.85);
    keyLight.position.set(5.5, 9.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#cce7ff', 0.55);
    rimLight.position.set(-5, 6, -5);
    scene.add(rimLight);

    // Build Environment, Footballer, Ball & Pooled Particles
    const courtyard = buildCourtyardEnvironment(maxAniso);
    scene.add(courtyard.group);

    const initKit = KIT_SKINS.find((k) => k.id === equippedKitId) ?? KIT_SKINS[0];
    const initCleats = CLEAT_SKINS.find((c) => c.id === equippedCleatsId) ?? CLEAT_SKINS[0];
    const initBall = BALL_SKINS.find((b) => b.id === equippedBallId) ?? BALL_SKINS[0];

    const footballer = buildFootballer(initKit, initCleats, maxAniso);
    scene.add(footballer.root);

    const ballRig = buildSoccerBall(initBall, maxAniso);
    scene.add(ballRig.mesh);
    scene.add(ballRig.shadow);

    const particles = new PooledParticles();
    scene.add(particles.mesh);

    appearanceRef.current = {
      applyKitAndCleats(kitId, cleatsId) {
        const kit = KIT_SKINS.find((k) => k.id === kitId) ?? KIT_SKINS[0];
        const cleats = CLEAT_SKINS.find((c) => c.id === cleatsId) ?? CLEAT_SKINS[0];
        footballer.updateAppearance(kit, cleats, maxAniso);
      },
      applyBall(ballId) {
        const ball = BALL_SKINS.find((b) => b.id === ballId) ?? BALL_SKINS[0];
        ballRig.updateSkin(ball, maxAniso);
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Input Tracking (Multi-pointer direct foot drag + Keyboard WASD/Arrows)
    const activePointers = new Map<
      number,
      { side: FootSide; worldX: number; worldY: number }
    >();
    const keysHeld = new Set<string>();
    const keyLeftPos: { x: number; y: number } = {
      x: PHYSICS_CONSTANTS.LEFT_REST_X,
      y: PHYSICS_CONSTANTS.FOOT_REST_Y,
    };
    const keyRightPos: { x: number; y: number } = {
      x: PHYSICS_CONSTANTS.RIGHT_REST_X,
      y: PHYSICS_CONSTANTS.FOOT_REST_Y,
    };

    const screenToPlayPlane = (clientX: number, clientY: number): { x: number; y: number } => {
      const r = renderer.domElement.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      _ndc.x = ((clientX - r.left) / w) * 2 - 1;
      _ndc.y = -((clientY - r.top) / h) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);
      const hit = _raycaster.ray.intersectPlane(_playPlane, _hitPoint);
      if (!hit) return { x: 0, y: 0.5 };
      return { x: hit.x, y: hit.y };
    };

    const canvasEl = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing') return;
      canvasEl.setPointerCapture?.(e.pointerId);
      const { x, y } = screenToPlayPlane(e.clientX, e.clientY);
      const sim = simRef.current;
      // Pick closest foot, with screen-side tiebreaker
      const distL = Math.hypot(x - sim.leftFoot.x, y - sim.leftFoot.y);
      const distR = Math.hypot(x - sim.rightFoot.x, y - sim.rightFoot.y);
      let side: FootSide = x < 0 ? 'left' : 'right';
      if (Math.abs(distL - distR) > 0.35) {
        side = distL < distR ? 'left' : 'right';
      }
      // If that foot is already held by another touch pointer, assign the other foot
      for (const p of activePointers.values()) {
        if (p.side === side) {
          side = side === 'left' ? 'right' : 'left';
          break;
        }
      }
      activePointers.set(e.pointerId, { side, worldX: x, worldY: y });
    };

    const onPointerMove = (e: PointerEvent) => {
      const entry = activePointers.get(e.pointerId);
      if (!entry) return;
      const { x, y } = screenToPlayPlane(e.clientX, e.clientY);
      entry.worldX = x;
      entry.worldY = y;
    };

    const releasePointer = (e: PointerEvent) => {
      activePointers.delete(e.pointerId);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keysHeld.add(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
    };

    const clearAllInputs = () => {
      activePointers.clear();
      keysHeld.clear();
    };

    const onBlur = () => clearAllInputs();
    const onVisibility = () => {
      if (document.hidden) clearAllInputs();
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibility);

    // Resize Observer
    const handleResize = () => {
      const r = container.getBoundingClientRect();
      const w = Math.max(1, r.width);
      const h = Math.max(1, r.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Animation & Simulation Loop
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    let hudSyncAccum = 0;
    let lastHudKicks = -1;
    let lastHudStreak = -1;
    let lastHudTrick: TrickType | null = null;

    const inputState: SimulationInput = {
      left: { active: false, targetX: PHYSICS_CONSTANTS.LEFT_REST_X, targetY: PHYSICS_CONSTANTS.FOOT_REST_Y },
      right: { active: false, targetX: PHYSICS_CONSTANTS.RIGHT_REST_X, targetY: PHYSICS_CONSTANTS.FOOT_REST_Y },
    };

    const buildInputState = (dt: number) => {
      inputState.left.active = false;
      inputState.right.active = false;

      // Keyboard control: WASD for Left Foot, Arrow keys for Right Foot
      const kSpeed = 4.6;
      const leftKeyActive =
        keysHeld.has('KeyA') || keysHeld.has('KeyD') || keysHeld.has('KeyW') || keysHeld.has('KeyS');
      if (leftKeyActive) {
        if (keysHeld.has('KeyA')) keyLeftPos.x -= kSpeed * dt;
        if (keysHeld.has('KeyD')) keyLeftPos.x += kSpeed * dt;
        if (keysHeld.has('KeyW')) keyLeftPos.y += kSpeed * dt;
        if (keysHeld.has('KeyS')) keyLeftPos.y -= kSpeed * dt;
        keyLeftPos.x = THREE.MathUtils.clamp(keyLeftPos.x, -1.65, 1.35);
        keyLeftPos.y = THREE.MathUtils.clamp(keyLeftPos.y, 0.22, 2.25);
        inputState.left.active = true;
        inputState.left.targetX = keyLeftPos.x;
        inputState.left.targetY = keyLeftPos.y;
      } else {
        keyLeftPos.x = simRef.current.leftFoot.x;
        keyLeftPos.y = Math.max(0.55, simRef.current.leftFoot.y);
      }

      const rightKeyActive =
        keysHeld.has('ArrowLeft') ||
        keysHeld.has('ArrowRight') ||
        keysHeld.has('ArrowUp') ||
        keysHeld.has('ArrowDown');
      if (rightKeyActive) {
        if (keysHeld.has('ArrowLeft')) keyRightPos.x -= kSpeed * dt;
        if (keysHeld.has('ArrowRight')) keyRightPos.x += kSpeed * dt;
        if (keysHeld.has('ArrowUp')) keyRightPos.y += kSpeed * dt;
        if (keysHeld.has('ArrowDown')) keyRightPos.y -= kSpeed * dt;
        keyRightPos.x = THREE.MathUtils.clamp(keyRightPos.x, -1.35, 1.65);
        keyRightPos.y = THREE.MathUtils.clamp(keyRightPos.y, 0.22, 2.25);
        inputState.right.active = true;
        inputState.right.targetX = keyRightPos.x;
        inputState.right.targetY = keyRightPos.y;
      } else {
        keyRightPos.x = simRef.current.rightFoot.x;
        keyRightPos.y = Math.max(0.55, simRef.current.rightFoot.y);
      }

      // Pointer / touch overrides keyboard smoothly
      for (const ptr of activePointers.values()) {
        if (ptr.side === 'left') {
          inputState.left.active = true;
          inputState.left.targetX = ptr.worldX;
          inputState.left.targetY = ptr.worldY;
        } else {
          inputState.right.active = true;
          inputState.right.targetX = ptr.worldX;
          inputState.right.targetY = ptr.worldY;
        }
      }
    };

    const syncThreeMeshes = (sim: SimulationState, tSec: number, dt: number) => {
      // Ball transform + squash-and-stretch
      ballRig.mesh.position.set(sim.ball.x, sim.ball.y, sim.ball.z);
      ballRig.mesh.rotation.set(sim.ball.rotX, 0, sim.ball.rotZ);
      const sy = sim.ball.squashY;
      const sxz = 1 / Math.sqrt(Math.max(0.4, sy));
      ballRig.mesh.scale.set(sxz, sy, sxz);

      // Ball contact shadow shrinks & softens as ball rises
      const heightRatio = THREE.MathUtils.clamp(sim.ball.y / 4.5, 0, 1);
      ballRig.shadow.position.set(sim.ball.x, 0.018, sim.ball.z);
      ballRig.shadow.scale.setScalar(1.05 - heightRatio * 0.45);
      (ballRig.shadow.material as THREE.MeshBasicMaterial).opacity = 0.48 * (1 - heightRatio * 0.65);

      // Feet positions & kick tilt
      footballer.leftFoot.position.set(sim.leftFoot.x, sim.leftFoot.y, sim.leftFoot.z);
      footballer.leftFoot.rotation.set(sim.leftFoot.tiltX, 0.14, sim.leftFoot.tiltZ);
      const lKickStretch = sim.leftFoot.kickAnimTimer > 0 ? 1 + sim.leftFoot.kickAnimTimer * 0.7 : 1;
      footballer.leftFoot.scale.set(1, lKickStretch, 1);

      footballer.rightFoot.position.set(sim.rightFoot.x, sim.rightFoot.y, sim.rightFoot.z);
      footballer.rightFoot.rotation.set(sim.rightFoot.tiltX, -0.14, sim.rightFoot.tiltZ);
      const rKickStretch = sim.rightFoot.kickAnimTimer > 0 ? 1 + sim.rightFoot.kickAnimTimer * 0.7 : 1;
      footballer.rightFoot.scale.set(1, rKickStretch, 1);

      // Expressive Character Body & Head Tracking
      const breath = Math.sin(tSec * 2.6) * 0.03;
      const leanX = THREE.MathUtils.clamp(sim.ball.x * 0.12, -0.22, 0.22);
      footballer.torsoGroup.position.y = 1.24 + breath;
      footballer.torsoGroup.position.x += (leanX * 0.5 - footballer.torsoGroup.position.x) * (1 - Math.exp(-8 * dt));
      footballer.torsoGroup.rotation.z = -leanX * 0.45;
      footballer.torsoGroup.rotation.y = leanX * 0.35;

      const headBob = sim.headBounceTimer > 0 ? Math.sin(sim.headBounceTimer * 28) * 0.07 : 0;
      footballer.headGroup.position.y = 2.32 + breath * 1.15 + headBob;
      footballer.headGroup.position.x = footballer.torsoGroup.position.x * 1.1;

      const targetYaw = THREE.MathUtils.clamp((sim.ball.x - footballer.headGroup.position.x) * 0.25, -0.45, 0.45);
      const targetPitch = THREE.MathUtils.clamp((2.2 - sim.ball.y) * 0.14, -0.35, 0.25);
      footballer.headGroup.rotation.y += (targetYaw - footballer.headGroup.rotation.y) * (1 - Math.exp(-10 * dt));
      footballer.headGroup.rotation.x += (targetPitch - footballer.headGroup.rotation.x) * (1 - Math.exp(-10 * dt));

      // Pupils track the ball!
      const px = THREE.MathUtils.clamp(sim.ball.x * 0.018, -0.028, 0.028);
      const py = THREE.MathUtils.clamp((sim.ball.y - 2.32) * 0.014, -0.025, 0.025);
      footballer.leftPupil.position.set(-0.17 + px, 0.06 + py, 0.495);
      footballer.rightPupil.position.set(0.17 + px, 0.06 + py, 0.495);

      // Hands counterbalance foot lifts
      const lLift = (sim.leftFoot.y - 0.24) * 0.14;
      const rLift = (sim.rightFoot.y - 0.24) * 0.14;
      footballer.leftHand.position.set(-0.68 - rLift * 0.35, 1.05 + breath + lLift * 0.5, 0.14);
      footballer.rightHand.position.set(0.68 + lLift * 0.35, 1.05 + breath + rLift * 0.5, 0.14);

      // Courtyard birds gently hop/peck
      courtyard.birds.forEach((bird, idx) => {
        const hop = Math.max(0, Math.sin(tSec * 2.2 + idx * 1.8)) * 0.04;
        bird.position.y = hop;
        bird.rotation.x = Math.sin(tSec * 4.5 + idx) > 0.7 ? 0.28 : 0;
      });
    };

    const syncCamera = (tSec: number, dt: number) => {
      const aspect = camera.aspect || 1;
      const portraitExtraZ = aspect < 0.85 ? (0.85 - aspect) * 3.8 : 0;
      const baseZ = 6.2 + portraitExtraZ;

      if (phaseRef.current === 'title') {
        // Gentle scenic courtyard showcase pan with extra upper negative space for Title emblem
        const swayX = Math.sin(tSec * 0.45) * 0.8;
        const swayY = 2.2 + Math.cos(tSec * 0.35) * 0.14;
        _camTargetPos.set(swayX, swayY, baseZ + 1.05);
        _camLookTarget.set(0, 1.92, 0);
      } else {
        // Stable gameplay framing with subtle ball-height tracking
        const sim = simRef.current;
        const followY = THREE.MathUtils.clamp((sim.ball.y - 2.0) * 0.08, -0.08, 0.4);
        const followX = THREE.MathUtils.clamp(sim.ball.x * 0.08, -0.25, 0.25);
        _camTargetPos.set(followX, 1.98 + followY, baseZ);
        _camLookTarget.set(followX * 0.4, 1.38 + followY * 0.6, 0);
      }

      const camAlpha = 1 - Math.exp(-5.5 * dt);
      camera.position.lerp(_camTargetPos, camAlpha);

      // Decaying trauma camera shake
      traumaRef.current = Math.max(0, traumaRef.current - dt * 2.6);
      const shake = traumaRef.current * traumaRef.current;
      const shakeX = (Math.random() - 0.5) * 0.16 * shake;
      const shakeY = (Math.random() - 0.5) * 0.16 * shake;

      camera.lookAt(_camLookTarget.x + shakeX, _camLookTarget.y + shakeY, _camLookTarget.z);
    };

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastNow) / 1000;
      lastNow = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      const tSec = now / 1000;

      const currentPhase = phaseRef.current;
      const sim = simRef.current;

      if (currentPhase === 'title') {
        stepJuggleSimulation(sim, inputState, dt, { demoAutoJuggle: true });
      } else if (currentPhase === 'playing') {
        if (hitstopRef.current > 0) {
          hitstopRef.current = Math.max(0, hitstopRef.current - dt);
        } else {
          buildInputState(dt);
          const events = stepJuggleSimulation(sim, inputState, dt);

          for (const evt of events) {
            if (evt.type === 'kick') {
              const isFancy =
                evt.trick === 'SWEET_SPOT' ||
                evt.trick === 'HIGH_SAVE' ||
                evt.trick === 'ALTERNATING';
              juggleAudio.playKick(evt.impactSpeed, isFancy);
              if (isFancy) {
                hitstopRef.current = 0.032;
                traumaRef.current = Math.min(1, traumaRef.current + 0.25);
                particles.emitBurst(
                  evt.worldX,
                  evt.worldY,
                  PHYSICS_CONSTANTS.BALL_Z,
                  14,
                  [0xfacc15, 0xffffff, 0x38bdf8],
                  1.15,
                );
              } else {
                particles.emitBurst(
                  evt.worldX,
                  evt.worldY,
                  PHYSICS_CONSTANTS.BALL_Z,
                  7,
                  [0xf8fafc, 0xdbeafe, 0xfde68a],
                  0.85,
                );
              }
              callbacksRef.current.onKickEvent(evt);
            } else if (evt.type === 'header') {
              juggleAudio.playHeader();
              particles.emitBurst(
                evt.worldX,
                evt.worldY,
                PHYSICS_CONSTANTS.BALL_Z,
                12,
                [0xfacc15, 0xfef08a, 0xffffff],
                1.0,
              );
              callbacksRef.current.onKickEvent(evt);
            } else if (evt.type === 'level_clear' && !levelClearEmittedRef.current) {
              levelClearEmittedRef.current = true;
              juggleAudio.playLevelClear();
              particles.emitBurst(
                evt.worldX,
                evt.worldY + 0.4,
                PHYSICS_CONSTANTS.BALL_Z,
                28,
                [0x22c55e, 0xfacc15, 0x38bdf8, 0xf43f5e],
                1.45,
              );
              callbacksRef.current.onLevelClear({
                level: sim.level,
                targetKicks: sim.targetKicks,
                kicks: sim.kicks,
                streak: sim.streak,
                bestRunStreak: sim.bestRunStreak,
                coinsEarnedThisRun: sim.coinsEarnedThisRun,
                comboMultiplier: sim.comboMultiplier,
                lastTrick: sim.lastTrick,
              });
            } else if (evt.type === 'ground_hit') {
              juggleAudio.playGroundDrop();
              traumaRef.current = Math.min(1, traumaRef.current + 0.45);
              particles.emitBurst(
                evt.worldX,
                0.08,
                PHYSICS_CONSTANTS.BALL_Z,
                14,
                [0xd6d3d1, 0xa8a29e, 0xf5f5f4],
                0.9,
              );
              gameOverTimerRef.current = 0.45;
            }
          }

          if (gameOverTimerRef.current > 0) {
            gameOverTimerRef.current -= dt;
            if (gameOverTimerRef.current <= 0) {
              gameOverTimerRef.current = -1;
              callbacksRef.current.onGameOver({
                level: sim.level,
                targetKicks: sim.targetKicks,
                kicks: sim.kicks,
                streak: sim.streak,
                bestRunStreak: sim.bestRunStreak,
                coinsEarnedThisRun: sim.coinsEarnedThisRun,
                comboMultiplier: sim.comboMultiplier,
                lastTrick: sim.lastTrick,
              });
            }
          }

          hudSyncAccum += dt;
          if (
            sim.kicks !== lastHudKicks ||
            sim.streak !== lastHudStreak ||
            sim.lastTrick !== lastHudTrick ||
            hudSyncAccum > 0.2
          ) {
            hudSyncAccum = 0;
            lastHudKicks = sim.kicks;
            lastHudStreak = sim.streak;
            lastHudTrick = sim.lastTrickTimer > 0 ? sim.lastTrick : null;
            callbacksRef.current.onHudUpdate({
              level: sim.level,
              targetKicks: sim.targetKicks,
              kicks: sim.kicks,
              streak: sim.streak,
              bestRunStreak: sim.bestRunStreak,
              coinsEarnedThisRun: sim.coinsEarnedThisRun,
              comboMultiplier: sim.comboMultiplier,
              lastTrick: lastHudTrick,
            });
          }
        }
      }

      particles.update(dt);
      syncThreeMeshes(sim, tSec, dt);
      syncCamera(tSec, dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', releasePointer);
      window.removeEventListener('pointercancel', releasePointer);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      courtyard.dispose();
      footballer.dispose();
      ballRig.dispose();
      particles.dispose();
      renderer.dispose();
      if (canvasEl.parentElement === container) {
        container.removeChild(canvasEl);
      }
    };
    // Mount WebGLRenderer once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="game-viewport"
      className="fixed inset-0 w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
    />
  );
}

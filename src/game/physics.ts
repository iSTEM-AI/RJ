import type {
  FootSide,
  FootState,
  GameMode,
  JuggleEvent,
  SimulationInput,
  SimulationState,
  TrickType,
} from './types';

export const PHYSICS_CONSTANTS = {
  GRAVITY: -11.2,
  BALL_RADIUS: 0.34,
  GROUND_Y: 0,
  PLAY_HALF_WIDTH: 2.05,
  CEILING_Y: 6.4,
  BALL_Z: 0.48,
  LEFT_REST_X: -0.44,
  RIGHT_REST_X: 0.44,
  FOOT_REST_Y: 0.24,
  FOOT_MIN_Y: 0.16,
  FOOT_MAX_Y: 2.35,
  FOOT_MIN_X: -1.75,
  FOOT_MAX_X: 1.75,
  FOOT_HALF_WIDTH: 0.31,
  FOOT_HALF_HEIGHT: 0.16,
  FOOT_FOLLOW_STIFFNESS: 26,
  FOOT_RELEASE_STIFFNESS: 14,
  HEAD_CENTER_Y: 2.32,
  HEAD_RADIUS: 0.56,
  TORSO_CENTER_Y: 1.24,
  TORSO_HALF_W: 0.44,
  TORSO_HALF_H: 0.52,
} as const;

export function getLevelTarget(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  if (safeLevel === 1) return 1;
  if (safeLevel === 2) return 3;
  if (safeLevel === 3) return 5;
  if (safeLevel === 4) return 8;
  if (safeLevel === 5) return 12;
  return 12 + (safeLevel - 5) * 4;
}

export function getLevelCompletionBonus(level: number): number {
  return 10 + Math.max(1, Math.floor(level)) * 5;
}

function createFootState(side: FootSide): FootState {
  const restX =
    side === 'left' ? PHYSICS_CONSTANTS.LEFT_REST_X : PHYSICS_CONSTANTS.RIGHT_REST_X;
  return {
    side,
    x: restX,
    y: PHYSICS_CONSTANTS.FOOT_REST_Y,
    z: PHYSICS_CONSTANTS.BALL_Z,
    vx: 0,
    vy: 0,
    restX,
    restY: PHYSICS_CONSTANTS.FOOT_REST_Y,
    tiltZ: 0,
    tiltX: 0,
    active: false,
    kickAnimTimer: 0,
    cooldownTimer: 0,
  };
}

export function createSimulationState(
  mode: GameMode,
  level: number,
  seedOffset = 0,
): SimulationState {
  const safeLevel = Math.max(1, Math.floor(level));
  const targetKicks = mode === 'levels' ? getLevelTarget(safeLevel) : 0;
  // Gentle deterministic drop to the side in front of the footballer, outside resting foot
  const initialX = (seedOffset % 2 === 0 ? 1 : -1) * 1.05;
  return {
    mode,
    level: safeLevel,
    targetKicks,
    kicks: 0,
    streak: 0,
    bestRunStreak: 0,
    comboMultiplier: 1,
    alternatingStreak: 0,
    lastKickFoot: null,
    coinsEarnedThisRun: 0,
    elapsedTime: 0,
    ball: {
      x: initialX,
      y: 2.25,
      z: PHYSICS_CONSTANTS.BALL_Z,
      vx: -initialX * 0.04,
      vy: -0.35,
      vz: 0,
      rotX: 0,
      rotZ: 0,
      spinX: 0,
      spinZ: 0,
      squashY: 1,
      hasBeenKicked: false,
      dropped: false,
    },
    leftFoot: createFootState('left'),
    rightFoot: createFootState('right'),
    headCooldown: 0,
    torsoCooldown: 0,
    headBounceTimer: 0,
    runEnded: false,
    levelCleared: false,
    lastTrick: null,
    lastTrickTimer: 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function updateFoot(
  foot: FootState,
  target: { active: boolean; targetX: number; targetY: number },
  dt: number,
): void {
  foot.active = target.active;
  foot.kickAnimTimer = Math.max(0, foot.kickAnimTimer - dt);
  foot.cooldownTimer = Math.max(0, foot.cooldownTimer - dt);

  const desiredX = target.active
    ? clamp(target.targetX, PHYSICS_CONSTANTS.FOOT_MIN_X, PHYSICS_CONSTANTS.FOOT_MAX_X)
    : foot.restX;
  const desiredY = target.active
    ? clamp(target.targetY, PHYSICS_CONSTANTS.FOOT_MIN_Y, PHYSICS_CONSTANTS.FOOT_MAX_Y)
    : foot.restY;

  const stiffness = target.active
    ? PHYSICS_CONSTANTS.FOOT_FOLLOW_STIFFNESS
    : PHYSICS_CONSTANTS.FOOT_RELEASE_STIFFNESS;
  const alpha = 1 - Math.exp(-stiffness * dt);

  const prevX = foot.x;
  const prevY = foot.y;

  foot.x = foot.x + (desiredX - foot.x) * alpha;
  foot.y = foot.y + (desiredY - foot.y) * alpha;

  const safeDt = Math.max(dt, 0.0001);
  foot.vx = (foot.x - prevX) / safeDt;
  foot.vy = (foot.y - prevY) / safeDt;

  // Natural cleat tilt: lifting raises toe slightly, moving sideways tilts subtly
  const liftFactor = clamp((foot.y - foot.restY) / 1.4, 0, 1);
  const targetTiltX = -0.18 - liftFactor * 0.25 + clamp(foot.vy * 0.04, -0.25, 0.35);
  const targetTiltZ = clamp(-foot.vx * 0.055, -0.4, 0.4);
  const tiltAlpha = 1 - Math.exp(-18 * dt);
  foot.tiltX += (targetTiltX - foot.tiltX) * tiltAlpha;
  foot.tiltZ += (targetTiltZ - foot.tiltZ) * tiltAlpha;
}

function resolveFootCollision(
  state: SimulationState,
  foot: FootState,
  events: JuggleEvent[],
): boolean {
  if (foot.cooldownTimer > 0) return false;
  const ball = state.ball;

  // Collision surface sits along the top/instep of the cleat
  const contactCenterY = foot.y + 0.05;
  const dx = ball.x - foot.x;
  const dy = ball.y - contactCenterY;

  const halfW = PHYSICS_CONSTANTS.FOOT_HALF_WIDTH + PHYSICS_CONSTANTS.BALL_RADIUS * 0.72;
  const halfH = PHYSICS_CONSTANTS.FOOT_HALF_HEIGHT + PHYSICS_CONSTANTS.BALL_RADIUS * 0.86;

  // Check if ball is overlapping the cleat box and moving downward relative to foot
  const relVy = ball.vy - foot.vy;
  if (Math.abs(dx) <= halfW && Math.abs(dy) <= halfH && relVy < 1.2 && dy >= -0.18) {
    // Push ball cleanly above cleat top
    ball.y = contactCenterY + halfH + 0.015;

    const normalizedOffset = clamp(dx / halfW, -1, 1);
    const upwardFootBoost = clamp(foot.vy * 0.52, -0.3, 4.4);
    const baseBounce = ball.hasBeenKicked ? 5.25 : 4.9;
    // Soft gentle foot = controllable low pop; fast upward flick = higher arc
    const nextVy = clamp(baseBounce + upwardFootBoost, 4.5, 9.6);

    // Off-center hits steer the ball laterally; centered hits keep it tight
    const lateralFromOffset = normalizedOffset * 2.75;
    const lateralFromSwing = clamp(foot.vx * 0.26, -2.2, 2.2);
    ball.vx = clamp(ball.vx * 0.3 + lateralFromOffset + lateralFromSwing, -4.4, 4.4);

    // Subtle depth flutter that always damps back toward BALL_Z
    ball.vz = (PHYSICS_CONSTANTS.BALL_Z - ball.z) * 2.5;
    ball.vy = nextVy;
    ball.spinZ = -ball.vx * 1.45;
    ball.spinX = 2.5 + upwardFootBoost * 0.9;
    ball.squashY = 0.74;
    ball.hasBeenKicked = true;

    foot.cooldownTimer = 0.11;
    foot.kickAnimTimer = 0.16;

    // Scoring & trick detection
    state.kicks += 1;
    state.streak += 1;
    state.bestRunStreak = Math.max(state.bestRunStreak, state.streak);

    const isAlternating = state.lastKickFoot !== null && state.lastKickFoot !== foot.side;
    if (isAlternating) {
      state.alternatingStreak += 1;
    } else {
      state.alternatingStreak = 1;
    }
    state.lastKickFoot = foot.side;

    const isSweetSpot = Math.abs(normalizedOffset) < 0.22;
    const isHighSave = foot.y > 1.35;
    const isSoftTouch = nextVy < 5.45 && isSweetSpot;

    let trick: TrickType = 'KICK';
    let bonusCoins = 1;
    if (isHighSave) {
      trick = 'HIGH_SAVE';
      bonusCoins = 3;
    } else if (isAlternating && state.alternatingStreak >= 2) {
      trick = 'ALTERNATING';
      bonusCoins = 2;
    } else if (isSoftTouch) {
      trick = 'SOFT_TOUCH';
      bonusCoins = 2;
    } else if (isSweetSpot) {
      trick = 'SWEET_SPOT';
      bonusCoins = 2;
    }

    state.comboMultiplier = Math.min(5, 1 + Math.floor(state.alternatingStreak / 3));
    const coinsEarned = bonusCoins * (isAlternating ? 1 : 1);
    state.coinsEarnedThisRun += coinsEarned;
    state.lastTrick = trick;
    state.lastTrickTimer = 0.95;

    events.push({
      type: 'kick',
      side: foot.side,
      trick,
      impactSpeed: Math.abs(relVy) + Math.max(0, foot.vy),
      worldX: ball.x,
      worldY: contactCenterY + 0.12,
      coinsEarned,
      comboCount: state.streak,
    });

    if (state.mode === 'levels' && !state.levelCleared && state.kicks >= state.targetKicks) {
      state.levelCleared = true;
      const clearBonus = getLevelCompletionBonus(state.level);
      state.coinsEarnedThisRun += clearBonus;
      events.push({
        type: 'level_clear',
        impactSpeed: 0,
        worldX: ball.x,
        worldY: ball.y,
        coinsEarned: clearBonus,
        comboCount: state.streak,
      });
    }

    return true;
  }

  return false;
}

function resolveBodyCollisions(state: SimulationState, events: JuggleEvent[]): void {
  const ball = state.ball;

  // Head collision (only top hemisphere acts as a header bounce)
  if (state.headCooldown <= 0) {
    const dx = ball.x;
    const dy = ball.y - PHYSICS_CONSTANTS.HEAD_CENTER_Y;
    const distSq = dx * dx + dy * dy;
    const minDist = PHYSICS_CONSTANTS.HEAD_RADIUS + PHYSICS_CONSTANTS.BALL_RADIUS;
    if (distSq < minDist * minDist && dy > 0.08 && ball.vy < 0.8) {
      const dist = Math.max(Math.sqrt(distSq), 0.001);
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = nx * (minDist + 0.02);
      ball.y = PHYSICS_CONSTANTS.HEAD_CENTER_Y + ny * (minDist + 0.02);
      ball.vy = clamp(4.6 + Math.abs(ball.vy) * 0.35, 4.4, 6.8);
      ball.vx = clamp(ball.vx * 0.4 + nx * 2.4, -3.5, 3.5);
      ball.squashY = 0.8;
      state.headCooldown = 0.25;
      state.headBounceTimer = 0.28;

      if (ball.hasBeenKicked) {
        state.kicks += 1;
        state.streak += 1;
        state.bestRunStreak = Math.max(state.bestRunStreak, state.streak);
        state.coinsEarnedThisRun += 3;
        state.lastTrick = 'HEADER';
        state.lastTrickTimer = 1.0;

        events.push({
          type: 'header',
          trick: 'HEADER',
          impactSpeed: Math.abs(ball.vy),
          worldX: ball.x,
          worldY: ball.y - PHYSICS_CONSTANTS.BALL_RADIUS,
          coinsEarned: 3,
          comboCount: state.streak,
        });

        if (state.mode === 'levels' && !state.levelCleared && state.kicks >= state.targetKicks) {
          state.levelCleared = true;
          const clearBonus = getLevelCompletionBonus(state.level);
          state.coinsEarnedThisRun += clearBonus;
          events.push({
            type: 'level_clear',
            impactSpeed: 0,
            worldX: ball.x,
            worldY: ball.y,
            coinsEarned: clearBonus,
            comboCount: state.streak,
          });
        }
      }
    }
  }

  // Gentle torso deflection only if ball slams directly sideways into chest while falling
  if (state.torsoCooldown <= 0) {
    const dx = ball.x;
    const dy = ball.y - PHYSICS_CONSTANTS.TORSO_CENTER_Y;
    const boundX = PHYSICS_CONSTANTS.TORSO_HALF_W + PHYSICS_CONSTANTS.BALL_RADIUS * 0.6;
    const boundY = PHYSICS_CONSTANTS.TORSO_HALF_H;
    if (Math.abs(dx) < boundX && Math.abs(dy) < boundY && Math.abs(ball.vx) > 0.25) {
      const pushDir = dx >= 0 ? 1 : -1;
      ball.x = pushDir * (boundX + 0.02);
      ball.vx = pushDir * Math.max(1.4, Math.abs(ball.vx) * 0.55);
      state.torsoCooldown = 0.22;
      events.push({
        type: 'torso_bump',
        impactSpeed: Math.abs(ball.vx),
        worldX: ball.x,
        worldY: ball.y,
        coinsEarned: 0,
        comboCount: state.streak,
      });
    }
  }
}

export function stepJuggleSimulation(
  state: SimulationState,
  input: SimulationInput,
  rawDt: number,
  options: { demoAutoJuggle?: boolean } = {},
): JuggleEvent[] {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  const events: JuggleEvent[] = [];
  if (dt <= 0) return events;

  state.elapsedTime += dt;
  state.headCooldown = Math.max(0, state.headCooldown - dt);
  state.torsoCooldown = Math.max(0, state.torsoCooldown - dt);
  state.headBounceTimer = Math.max(0, state.headBounceTimer - dt);
  state.lastTrickTimer = Math.max(0, state.lastTrickTimer - dt);

  // Recover ball squash-and-stretch back toward 1
  const squashAlpha = 1 - Math.exp(-16 * dt);
  state.ball.squashY += (1 - state.ball.squashY) * squashAlpha;

  let effectiveInput = input;

  // Title-screen live idle attract mode: character smoothly keeps ball aloft
  if (options.demoAutoJuggle) {
    const ball = state.ball;
    const useRight = ball.x >= 0;
    const predictX = clamp(ball.x + ball.vx * 0.14, -1.1, 1.1);
    const footLift = ball.y < 1.35 && ball.vy < 0.5 ? clamp(ball.y - 0.15, 0.25, 0.9) : 0.26;
    effectiveInput = {
      left: {
        active: !useRight && ball.y < 1.5,
        targetX: !useRight ? predictX : PHYSICS_CONSTANTS.LEFT_REST_X,
        targetY: !useRight ? footLift : PHYSICS_CONSTANTS.FOOT_REST_Y,
      },
      right: {
        active: useRight && ball.y < 1.5,
        targetX: useRight ? predictX : PHYSICS_CONSTANTS.RIGHT_REST_X,
        targetY: useRight ? footLift : PHYSICS_CONSTANTS.FOOT_REST_Y,
      },
    };
  }

  // Update feet smoothly
  updateFoot(state.leftFoot, effectiveInput.left, dt);
  updateFoot(state.rightFoot, effectiveInput.right, dt);

  if (state.runEnded && !options.demoAutoJuggle) {
    // Let ball settle on ground after drop
    const ball = state.ball;
    ball.vy += PHYSICS_CONSTANTS.GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vx *= Math.exp(-2.4 * dt);
    if (ball.y <= PHYSICS_CONSTANTS.GROUND_Y + PHYSICS_CONSTANTS.BALL_RADIUS) {
      ball.y = PHYSICS_CONSTANTS.GROUND_Y + PHYSICS_CONSTANTS.BALL_RADIUS;
      if (Math.abs(ball.vy) > 0.6) {
        ball.vy = -ball.vy * 0.42;
      } else {
        ball.vy = 0;
      }
    }
    return events;
  }

  // Sub-step ball motion (2 substeps) so fast foot kicks never tunnel
  const subSteps = 2;
  const subDt = dt / subSteps;
  const ball = state.ball;

  for (let i = 0; i < subSteps; i++) {
    ball.vy += PHYSICS_CONSTANTS.GRAVITY * subDt;
    ball.vx *= Math.exp(-0.35 * subDt);
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;
    ball.z += ball.vz * subDt;
    ball.vz *= Math.exp(-5 * subDt);

    ball.rotX += ball.spinX * subDt;
    ball.rotZ += ball.spinZ * subDt;
    ball.spinX *= Math.exp(-0.8 * subDt);
    ball.spinZ *= Math.exp(-0.8 * subDt);

    // Side boundaries gently bank the ball back toward the play zone
    if (ball.x < -PHYSICS_CONSTANTS.PLAY_HALF_WIDTH) {
      ball.x = -PHYSICS_CONSTANTS.PLAY_HALF_WIDTH;
      ball.vx = Math.abs(ball.vx) * 0.68 + 0.4;
    } else if (ball.x > PHYSICS_CONSTANTS.PLAY_HALF_WIDTH) {
      ball.x = PHYSICS_CONSTANTS.PLAY_HALF_WIDTH;
      ball.vx = -Math.abs(ball.vx) * 0.68 - 0.4;
    }

    // Soft ceiling cap
    if (ball.y > PHYSICS_CONSTANTS.CEILING_Y) {
      ball.y = PHYSICS_CONSTANTS.CEILING_Y;
      if (ball.vy > 0) ball.vy *= -0.35;
    }

    // Foot collisions (check active/higher foot first)
    const rightFirst = state.rightFoot.y >= state.leftFoot.y;
    const kicked = rightFirst
      ? resolveFootCollision(state, state.rightFoot, events) ||
        resolveFootCollision(state, state.leftFoot, events)
      : resolveFootCollision(state, state.leftFoot, events) ||
        resolveFootCollision(state, state.rightFoot, events);

    if (!kicked && !options.demoAutoJuggle) {
      resolveBodyCollisions(state, events);
    }

    // Ground hit check
    if (ball.y <= PHYSICS_CONSTANTS.GROUND_Y + PHYSICS_CONSTANTS.BALL_RADIUS) {
      ball.y = PHYSICS_CONSTANTS.GROUND_Y + PHYSICS_CONSTANTS.BALL_RADIUS;
      if (options.demoAutoJuggle) {
        ball.vy = 5.4;
        ball.vx = clamp(-ball.x * 0.5, -1.2, 1.2);
        ball.squashY = 0.78;
      } else if (!state.levelCleared) {
        const impact = Math.abs(ball.vy);
        ball.vy = -ball.vy * 0.45;
        ball.squashY = 0.72;
        ball.dropped = true;
        state.runEnded = true;
        state.streak = 0;
        state.alternatingStreak = 0;
        events.push({
          type: 'ground_hit',
          impactSpeed: impact,
          worldX: ball.x,
          worldY: PHYSICS_CONSTANTS.GROUND_Y + 0.05,
          coinsEarned: 0,
          comboCount: 0,
        });
        break;
      } else {
        // After level is already cleared, bounce happily!
        ball.vy = Math.abs(ball.vy) * 0.55;
      }
    }
  }

  return events;
}

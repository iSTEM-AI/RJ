import * as THREE from 'three';
import {
  createBrickTextures,
  createContactShadowTexture,
  createFlagstoneTextures,
  createJerseyTexture,
  createSoccerBallTextures,
} from './textures';
import type { BallSkin, CleatSkin, KitSkin } from './types';

export interface FootballerRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  torsoGroup: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  characterShadow: THREE.Mesh;
  updateAppearance: (kit: KitSkin, cleats: CleatSkin, anisotropy: number) => void;
  dispose: () => void;
}

export interface BallRig {
  mesh: THREE.Mesh;
  shadow: THREE.Mesh;
  updateSkin: (skin: BallSkin, anisotropy: number) => void;
  dispose: () => void;
}

export interface CourtyardRig {
  group: THREE.Group;
  birds: THREE.Group[];
  dispose: () => void;
}

function createCleatMeshGroup(cleat: CleatSkin, isRight: boolean): {
  group: THREE.Group;
  upperMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const sign = isRight ? 1 : -1;

  const upperMat = new THREE.MeshStandardMaterial({
    color: cleat.upperColor,
    roughness: cleat.roughness,
    metalness: cleat.metalness,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: cleat.accentColor,
    roughness: 0.4,
    metalness: 0.15,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: cleat.soleColor,
    roughness: 0.72,
    metalness: 0.05,
  });

  // 1. Primary silhouette: sculpted mid-foot body
  const bodyGeo = new THREE.CapsuleGeometry(0.145, 0.24, 6, 14);
  bodyGeo.rotateX(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, upperMat);
  body.position.set(0, 0.02, 0.03);
  body.scale.set(1.02, 0.78, 1.05);
  body.castShadow = true;
  group.add(body);

  // 2. Toe box (slightly flatter forward instep for juggling!)
  const toeGeo = new THREE.SphereGeometry(0.145, 16, 12);
  const toe = new THREE.Mesh(toeGeo, upperMat);
  toe.position.set(0, -0.005, 0.21);
  toe.scale.set(0.98, 0.64, 1.25);
  toe.castShadow = true;
  group.add(toe);

  // 3. Ankle collar & heel cup
  const collarGeo = new THREE.CylinderGeometry(0.115, 0.135, 0.14, 16);
  const collar = new THREE.Mesh(collarGeo, accentMat);
  collar.position.set(0, 0.1, -0.11);
  collar.castShadow = true;
  group.add(collar);

  // 4. Soleplate
  const soleGeo = new THREE.BoxGeometry(0.27, 0.045, 0.52);
  const sole = new THREE.Mesh(soleGeo, soleMat);
  sole.position.set(0, -0.095, 0.07);
  sole.castShadow = true;
  group.add(sole);

  // 5. Cleat studs underneath (4 studs)
  const studGeo = new THREE.CylinderGeometry(0.022, 0.016, 0.04, 8);
  const studPositions: [number, number][] = [
    [-0.08, -0.1],
    [0.08, -0.1],
    [-0.08, 0.22],
    [0.08, 0.22],
  ];
  for (const [sx, sz] of studPositions) {
    const stud = new THREE.Mesh(studGeo, soleMat);
    stud.position.set(sx, -0.13, sz);
    group.add(stud);
  }

  // 6. Lace bars on the instep
  const laceGeo = new THREE.BoxGeometry(0.11, 0.02, 0.024);
  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(laceGeo, accentMat);
    lace.position.set(0, 0.115 - i * 0.015, 0.03 + i * 0.055);
    lace.rotation.x = 0.22;
    group.add(lace);
  }

  // 7. Side sporty stripe accent
  const stripeGeo = new THREE.BoxGeometry(0.025, 0.045, 0.26);
  const stripe = new THREE.Mesh(stripeGeo, accentMat);
  stripe.position.set(sign * 0.145, 0.025, 0.04);
  stripe.rotation.y = sign * 0.08;
  group.add(stripe);

  return { group, upperMat, accentMat, soleMat };
}

function createHandGroup(skinMat: THREE.Material, cuffMat: THREE.Material, isRight: boolean): THREE.Group {
  const hand = new THREE.Group();
  const sign = isRight ? 1 : -1;

  // Palm/fist
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), skinMat);
  palm.scale.set(0.9, 1.05, 0.92);
  palm.castShadow = true;
  hand.add(palm);

  // Thumb
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.07, 4, 8), skinMat);
  thumb.position.set(-sign * 0.09, 0.05, 0.05);
  thumb.rotation.z = sign * 0.6;
  hand.add(thumb);

  // Wrist sleeve cuff
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 12), cuffMat);
  cuff.position.set(0, 0.12, 0);
  hand.add(cuff);

  return hand;
}

export function buildFootballer(
  initialKit: KitSkin,
  initialCleats: CleatSkin,
  anisotropy: number,
): FootballerRig {
  const root = new THREE.Group();
  const shadowTex = createContactShadowTexture();

  // Shared materials
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#efc19c',
    roughness: 0.62,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#3c2518',
    roughness: 0.85,
    metalness: 0.02,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.2,
    metalness: 0.0,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#15181e',
    roughness: 0.15,
    metalness: 0.05,
  });

  let jerseyTex = createJerseyTexture(initialKit, anisotropy);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.02,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: initialKit.secondary,
    roughness: 0.55,
    metalness: 0.04,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: initialKit.shorts,
    roughness: 0.72,
    metalness: 0.02,
  });

  // 1. Head Group (Composite 9-part stylized head)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.32, 0);
  root.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 20), skinMat);
  cranium.scale.set(1.04, 1.0, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.13, 12, 10);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.52, -0.02, -0.02);
  leftEar.scale.set(0.6, 1.0, 0.7);
  headGroup.add(leftEar);

  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.52, -0.02, -0.02);
  rightEar.scale.set(0.6, 1.0, 0.7);
  headGroup.add(rightEar);

  // Hair cap + front wave tuft (scaled slightly outside cranium to eliminate Z-fighting)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.555, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.47),
    hairMat,
  );
  hairCap.position.set(0, 0.1, -0.04);
  hairCap.rotation.x = -0.2;
  hairCap.scale.set(1.03, 1.0, 0.98);
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  const hairTuft = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 12), hairMat);
  hairTuft.rotation.z = Math.PI / 2;
  hairTuft.position.set(0.05, 0.45, 0.16);
  hairTuft.scale.set(0.9, 1.0, 0.8);
  headGroup.add(hairTuft);

  // Sculpted beard wrap along lower jawline (leaves upper cheek & smile clean)
  const beardGeo = new THREE.SphereGeometry(
    0.538,
    24,
    16,
    -Math.PI * 0.12,
    Math.PI * 1.24,
    Math.PI * 0.65,
    Math.PI * 0.31,
  );
  const beard = new THREE.Mesh(beardGeo, hairMat);
  beard.position.set(0, -0.02, 0.015);
  beard.scale.set(1.045, 1.0, 0.99);
  headGroup.add(beard);

  // Subtle neat mustache/chin bridge below smile
  const chinBeard = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 4, 8), hairMat);
  chinBeard.rotation.z = Math.PI / 2;
  chinBeard.position.set(0, -0.26, 0.44);
  headGroup.add(chinBeard);

  // Eyes + tracking pupils
  const eyeGeo = new THREE.SphereGeometry(0.075, 12, 10);
  const pupilGeo = new THREE.SphereGeometry(0.042, 10, 8);

  const leftEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.17, 0.06, 0.46);
  leftEye.scale.set(0.9, 1.1, 0.5);
  headGroup.add(leftEye);

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  leftPupil.position.set(-0.17, 0.06, 0.495);
  headGroup.add(leftPupil);

  const rightEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rightEye.position.set(0.17, 0.06, 0.46);
  rightEye.scale.set(0.9, 1.1, 0.5);
  headGroup.add(rightEye);

  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rightPupil.position.set(0.17, 0.06, 0.495);
  headGroup.add(rightPupil);

  // Eyebrows
  const browGeo = new THREE.CapsuleGeometry(0.026, 0.12, 4, 8);
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.rotation.z = Math.PI / 2 + 0.12;
  leftBrow.position.set(-0.18, 0.19, 0.47);
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.rotation.z = Math.PI / 2 - 0.12;
  rightBrow.position.set(0.18, 0.19, 0.47);
  headGroup.add(rightBrow);

  // Nose & friendly visible smile
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), skinMat);
  nose.position.set(0, -0.04, 0.515);
  nose.scale.set(1.1, 0.85, 0.9);
  headGroup.add(nose);

  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.065, 0.016, 6, 12, Math.PI * 0.85),
    pupilMat,
  );
  mouth.position.set(0, -0.145, 0.495);
  mouth.rotation.z = Math.PI * 1.075;
  headGroup.add(mouth);

  // 2. Torso Group (Smooth LatheGeometry kit torso + shorts without seam Z-fighting)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.24, 0);
  root.add(torsoGroup);

  const torsoProfile = [
    new THREE.Vector2(0.0, -0.22),
    new THREE.Vector2(0.41, -0.22),
    new THREE.Vector2(0.41, 0.05),
    new THREE.Vector2(0.37, 0.44),
    new THREE.Vector2(0.27, 0.54),
    new THREE.Vector2(0.17, 0.57),
    new THREE.Vector2(0.0, 0.57),
  ];
  const chestGeo = new THREE.LatheGeometry(torsoProfile, 24);
  const chest = new THREE.Mesh(chestGeo, jerseyMat);
  chest.scale.set(1.08, 1, 0.82);
  chest.castShadow = true;
  torsoGroup.add(chest);

  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.036, 8, 18), collarMat);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.56, 0.02);
  torsoGroup.add(collarRing);

  // Short sleeves
  const sleeveGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.24, 12);
  const leftSleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
  leftSleeve.position.set(-0.46, 0.34, 0);
  leftSleeve.rotation.z = -0.55;
  torsoGroup.add(leftSleeve);

  const rightSleeve = new THREE.Mesh(sleeveGeo, jerseyMat);
  rightSleeve.position.set(0.46, 0.34, 0);
  rightSleeve.rotation.z = 0.55;
  torsoGroup.add(rightSleeve);

  // Shorts waist & two short cuffs cleanly below jersey hem (no overlap Z-fighting)
  const shortsWaist = new THREE.Mesh(new THREE.CylinderGeometry(0.405, 0.415, 0.24, 24), shortsMat);
  shortsWaist.position.set(0, -0.34, 0);
  shortsWaist.scale.set(1.06, 1, 0.81);
  shortsWaist.castShadow = true;
  torsoGroup.add(shortsWaist);

  const shortLegGeo = new THREE.CylinderGeometry(0.175, 0.19, 0.2, 14);
  const leftShortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
  leftShortLeg.position.set(-0.21, -0.5, 0);
  torsoGroup.add(leftShortLeg);

  const rightShortLeg = new THREE.Mesh(shortLegGeo, shortsMat);
  rightShortLeg.position.set(0.21, -0.5, 0);
  torsoGroup.add(rightShortLeg);

  // 3. Floating Hands
  const leftHand = createHandGroup(skinMat, collarMat, false);
  leftHand.position.set(-0.68, 1.05, 0.14);
  root.add(leftHand);

  const rightHand = createHandGroup(skinMat, collarMat, true);
  rightHand.position.set(0.68, 1.05, 0.14);
  root.add(rightHand);

  // 4. Articulated Floating Soccer Cleats (Left & Right)
  const leftCleat = createCleatMeshGroup(initialCleats, false);
  leftCleat.group.position.set(-0.44, 0.24, 0.48);
  root.add(leftCleat.group);

  const rightCleat = createCleatMeshGroup(initialCleats, true);
  rightCleat.group.position.set(0.44, 0.24, 0.48);
  root.add(rightCleat.group);

  // 5. Character Ground Contact Shadow
  const characterShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    }),
  );
  characterShadow.rotation.x = -Math.PI / 2;
  characterShadow.position.set(0, 0.015, 0.12);
  root.add(characterShadow);

  return {
    root,
    headGroup,
    leftPupil,
    rightPupil,
    torsoGroup,
    leftHand,
    rightHand,
    leftFoot: leftCleat.group,
    rightFoot: rightCleat.group,
    characterShadow,
    updateAppearance(kit: KitSkin, cleats: CleatSkin, maxAniso: number) {
      const nextTex = createJerseyTexture(kit, maxAniso);
      jerseyTex.dispose();
      jerseyTex = nextTex;
      jerseyMat.map = jerseyTex;
      jerseyMat.needsUpdate = true;
      collarMat.color.set(kit.secondary);
      shortsMat.color.set(kit.shorts);

      [leftCleat, rightCleat].forEach((c) => {
        c.upperMat.color.set(cleats.upperColor);
        c.upperMat.metalness = cleats.metalness;
        c.upperMat.roughness = cleats.roughness;
        c.accentMat.color.set(cleats.accentColor);
        c.soleMat.color.set(cleats.soleColor);
      });
    },
    dispose() {
      jerseyTex.dispose();
      shadowTex.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}

export function buildSoccerBall(initialSkin: BallSkin, anisotropy: number): BallRig {
  const geo = new THREE.SphereGeometry(0.34, 28, 22);
  let textures = createSoccerBallTextures(initialSkin, anisotropy);
  const mat = new THREE.MeshPhysicalMaterial({
    map: textures.map,
    bumpMap: textures.bumpMap,
    bumpScale: 0.018,
    color: 0xffffff,
    roughness: 0.38,
    metalness: initialSkin.pattern === 'gold' ? 0.42 : 0.04,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;

  const shadowTex = createContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.018, 0.48);

  return {
    mesh,
    shadow,
    updateSkin(skin: BallSkin, maxAniso: number) {
      const next = createSoccerBallTextures(skin, maxAniso);
      textures.map.dispose();
      textures.bumpMap.dispose();
      textures = next;
      mat.map = textures.map;
      mat.bumpMap = textures.bumpMap;
      mat.metalness = skin.pattern === 'gold' ? 0.42 : 0.04;
      mat.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      textures.map.dispose();
      textures.bumpMap.dispose();
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTex.dispose();
    },
  };
}

function createBrownstoneBuilding(
  brickHex: string,
  trimHex: string,
  width: number,
  height: number,
  anisotropy: number,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const brickTex = createBrickTextures(anisotropy, brickHex);
  disposables.push(brickTex.map, brickTex.bumpMap);

  const brickMat = new THREE.MeshStandardMaterial({
    map: brickTex.map,
    bumpMap: brickTex.bumpMap,
    bumpScale: 0.03,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    roughness: 0.72,
    metalness: 0.04,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#4f6d84',
    roughness: 0.16,
    metalness: 0.35,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#252b34',
    roughness: 0.42,
    metalness: 0.65,
  });
  disposables.push(brickMat, trimMat, glassMat, ironMat);

  // Main building volume (bottom-centered at y=0)
  const bodyGeo = new THREE.BoxGeometry(width, height, 4.5);
  const body = new THREE.Mesh(bodyGeo, brickMat);
  body.position.set(0, height / 2, 0);
  body.receiveShadow = true;
  group.add(body);
  disposables.push(bodyGeo);

  // Stone cornice roof trim
  const corniceGeo = new THREE.BoxGeometry(width + 0.35, 0.5, 4.8);
  const cornice = new THREE.Mesh(corniceGeo, trimMat);
  cornice.position.set(0, height + 0.25, 0);
  group.add(cornice);
  disposables.push(corniceGeo);

  // Window rows (3 floors x 3 columns)
  const frameGeo = new THREE.BoxGeometry(1.18, 1.75, 0.22);
  const paneGeo = new THREE.PlaneGeometry(0.92, 1.48);
  const sillGeo = new THREE.BoxGeometry(1.32, 0.16, 0.32);
  disposables.push(frameGeo, paneGeo, sillGeo);

  const cols = [-width * 0.28, 0, width * 0.28];
  const floors = [2.6, 5.6, 8.6].filter((fy) => fy + 1.1 < height);

  for (const fy of floors) {
    for (const fx of cols) {
      const frame = new THREE.Mesh(frameGeo, trimMat);
      frame.position.set(fx, fy, 2.26);
      group.add(frame);

      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.position.set(fx, fy, 2.38);
      group.add(pane);

      const sill = new THREE.Mesh(sillGeo, trimMat);
      sill.position.set(fx, fy - 0.9, 2.34);
      group.add(sill);
    }
  }

  // Wrought-iron fire escape on center column
  const balconyGeo = new THREE.BoxGeometry(2.1, 0.1, 0.9);
  const railGeo = new THREE.BoxGeometry(2.1, 0.08, 0.08);
  const ladderGeo = new THREE.CylinderGeometry(0.035, 0.035, 3.2, 6);
  disposables.push(balconyGeo, railGeo, ladderGeo);

  for (let i = 0; i < Math.min(2, floors.length); i++) {
    const fy = floors[i] - 0.85;
    const balcony = new THREE.Mesh(balconyGeo, ironMat);
    balcony.position.set(0, fy, 2.72);
    group.add(balcony);

    const rail = new THREE.Mesh(railGeo, ironMat);
    rail.position.set(0, fy + 0.65, 3.12);
    group.add(rail);

    const ladderLeft = new THREE.Mesh(ladderGeo, ironMat);
    ladderLeft.position.set(-0.55, fy + 1.4, 2.95);
    ladderLeft.rotation.x = 0.18;
    group.add(ladderLeft);

    const ladderRight = new THREE.Mesh(ladderGeo, ironMat);
    ladderRight.position.set(-0.15, fy + 1.4, 2.95);
    ladderRight.rotation.x = 0.18;
    group.add(ladderRight);
  }

  return { group, disposables };
}

function createLowPolyTree(
  scale: number,
  tintHex: string,
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trunkMat = new THREE.MeshStandardMaterial({
    color: '#9c7f62',
    roughness: 0.92,
    flatShading: true,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.82,
    flatShading: true,
  });
  disposables.push(trunkMat, leafMat);

  const trunkGeo = new THREE.CylinderGeometry(0.18 * scale, 0.3 * scale, 2.6 * scale, 7);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.set(0, 1.3 * scale, 0);
  trunk.castShadow = true;
  group.add(trunk);
  disposables.push(trunkGeo);

  const crownOffsets: [number, number, number, number][] = [
    [0, 3.25, 0, 1.35],
    [-0.85, 2.8, 0.35, 0.92],
    [0.82, 2.9, -0.25, 0.98],
    [0.1, 4.15, 0.15, 0.88],
  ];

  for (const [ox, oy, oz, r] of crownOffsets) {
    const geo = new THREE.IcosahedronGeometry(r * scale, 1);
    const mesh = new THREE.Mesh(geo, leafMat);
    mesh.position.set(ox * scale, oy * scale, oz * scale);
    mesh.castShadow = true;
    group.add(mesh);
    disposables.push(geo);
  }

  return { group, disposables };
}

function createBirdMesh(): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f3d14a', roughness: 0.6 });
  const beakMat = new THREE.MeshStandardMaterial({ color: '#e67e22', roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.2 });
  disposables.push(bodyMat, beakMat, eyeMat);

  const bodyGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.scale.set(0.9, 0.9, 1.25);
  body.position.set(0, 0.11, 0);
  group.add(body);

  const headGeo = new THREE.SphereGeometry(0.075, 10, 8);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.set(0, 0.2, 0.08);
  group.add(head);

  const beakGeo = new THREE.ConeGeometry(0.025, 0.07, 6);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.19, 0.16);
  group.add(beak);

  disposables.push(bodyGeo, headGeo, beakGeo);
  return { group, disposables };
}

export function buildCourtyardEnvironment(anisotropy: number): CourtyardRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const birds: THREE.Group[] = [];

  // 1. Flagstone Courtyard Walkway
  const flagTex = createFlagstoneTextures(anisotropy);
  disposables.push(flagTex.map, flagTex.bumpMap);

  const plazaGeo = new THREE.PlaneGeometry(36, 26);
  const plazaMat = new THREE.MeshStandardMaterial({
    map: flagTex.map,
    bumpMap: flagTex.bumpMap,
    bumpScale: 0.025,
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0.02,
  });
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0, 2);
  plaza.receiveShadow = true;
  group.add(plaza);
  disposables.push(plazaGeo, plazaMat);

  // Subtle decorative stone paving slabs on the foreground plaza (disjoint Y >= 0.02)
  const slabGeo = new THREE.BoxGeometry(0.65, 0.03, 0.28);
  const slabMat = new THREE.MeshStandardMaterial({ color: '#b4afa4', roughness: 0.88 });
  const slabCoords: [number, number, number][] = [
    [-2.4, 0.7, 0.15],
    [-1.1, 1.5, -0.05],
    [1.3, 1.4, 0.08],
    [2.5, 0.6, -0.12],
    [-2.8, -1.2, 0.04],
    [2.9, -1.1, -0.08],
  ];
  for (const [sx, sz, rot] of slabCoords) {
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(sx, 0.015, sz);
    slab.rotation.y = rot;
    slab.receiveShadow = true;
    group.add(slab);
  }
  disposables.push(slabGeo, slabMat);

  // 2. Extended Lush Park Lawn beyond the plaza
  const lawnGeo = new THREE.PlaneGeometry(90, 60);
  const lawnMat = new THREE.MeshStandardMaterial({
    color: '#7da158',
    roughness: 0.94,
    metalness: 0.0,
  });
  const lawn = new THREE.Mesh(lawnGeo, lawnMat);
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, -16);
  lawn.receiveShadow = true;
  group.add(lawn);
  disposables.push(lawnGeo, lawnMat);

  // Stone curb between plaza and lawn
  const curbGeo = new THREE.BoxGeometry(36, 0.18, 0.36);
  const curbMat = new THREE.MeshStandardMaterial({ color: '#c4baab', roughness: 0.8 });
  const curb = new THREE.Mesh(curbGeo, curbMat);
  curb.position.set(0, 0.09, -4.4);
  curb.receiveShadow = true;
  group.add(curb);
  disposables.push(curbGeo, curbMat);

  // 3. Wrought-iron park fence + sandstone pillars (matching The Real Juggle courtyard)
  const pillarMat = new THREE.MeshStandardMaterial({ color: '#c8b099', roughness: 0.82 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#d7cabd', roughness: 0.76 });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#465458',
    roughness: 0.45,
    metalness: 0.55,
  });
  const pillarGeo = new THREE.BoxGeometry(0.95, 3.2, 0.95);
  const capGeo = new THREE.BoxGeometry(1.12, 0.24, 1.12);
  const finialGeo = new THREE.ConeGeometry(0.28, 0.42, 4);
  disposables.push(pillarMat, capMat, ironMat, pillarGeo, capGeo, finialGeo);

  const pillarXs = [-11.5, -7.2, -3.1, 3.1, 7.2, 11.5];
  for (const px of pillarXs) {
    const pillar = new THREE.Mesh(pillarGeo, pillarMat);
    pillar.position.set(px, 1.6, -4.4);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);

    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(px, 3.3, -4.4);
    group.add(cap);

    const finial = new THREE.Mesh(finialGeo, capMat);
    finial.position.set(px, 3.6, -4.4);
    finial.rotation.y = Math.PI / 4;
    group.add(finial);
  }

  // Fence rails & instanced iron pickets
  const railGeo = new THREE.BoxGeometry(23.5, 0.1, 0.1);
  const topRail = new THREE.Mesh(railGeo, ironMat);
  topRail.position.set(0, 2.75, -4.4);
  group.add(topRail);

  const botRail = new THREE.Mesh(railGeo, ironMat);
  botRail.position.set(0, 0.65, -4.4);
  group.add(botRail);
  disposables.push(railGeo);

  const picketGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.45, 6);
  const picketCount = 62;
  const pickets = new THREE.InstancedMesh(picketGeo, ironMat, picketCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < picketCount; i++) {
    const x = -11.2 + (i / (picketCount - 1)) * 22.4;
    dummy.position.set(x, 1.7, -4.4);
    dummy.updateMatrix();
    pickets.setMatrixAt(i, dummy.matrix);
  }
  pickets.instanceMatrix.needsUpdate = true;
  pickets.computeBoundingSphere();
  group.add(pickets);
  disposables.push(picketGeo);

  // 4. Three Brownstone Townhouses in the Background
  const houseSpecs: Array<{
    x: number;
    z: number;
    brick: string;
    trim: string;
    w: number;
    h: number;
  }> = [
    { x: -8.5, z: -13.5, brick: '#9e6357', trim: '#c7c1b8', w: 7.4, h: 11.2 },
    { x: 0.0, z: -14.2, brick: '#734c42', trim: '#bdb6ad', w: 8.2, h: 12.6 },
    { x: 8.8, z: -13.2, brick: '#ad7667', trim: '#d2ccc4', w: 7.6, h: 11.4 },
  ];

  for (const spec of houseSpecs) {
    const house = createBrownstoneBuilding(spec.brick, spec.trim, spec.w, spec.h, anisotropy);
    house.group.position.set(spec.x, 0, spec.z);
    group.add(house.group);
    disposables.push(...house.disposables);
  }

  // 5. Low-Poly Faceted Park Trees
  const treeSpecs: Array<{ x: number; z: number; s: number; tint: string }> = [
    { x: 3.4, z: -7.5, s: 1.05, tint: '#8fb565' },
    { x: -5.6, z: -8.8, s: 1.25, tint: '#79a152' },
    { x: 9.2, z: -8.2, s: 0.95, tint: '#95ba6c' },
    { x: -11.8, z: -6.8, s: 1.1, tint: '#85aa5d' },
  ];

  for (const ts of treeSpecs) {
    const tree = createLowPolyTree(ts.s, ts.tint);
    tree.group.position.set(ts.x, 0, ts.z);
    group.add(tree.group);
    disposables.push(...tree.disposables);
  }

  // 6. Cast-Iron Park Street Lamp (right foreground flank)
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.14, 4.4, 10);
  const lampHeadGeo = new THREE.CylinderGeometry(0.28, 0.18, 0.45, 6);
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff4cc',
    emissive: '#ffd27a',
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const lampPost = new THREE.Mesh(lampPostGeo, ironMat);
  lampPost.position.set(4.9, 2.2, -1.6);
  group.add(lampPost);
  const lampHead = new THREE.Mesh(lampHeadGeo, lampGlowMat);
  lampHead.position.set(4.9, 4.55, -1.6);
  group.add(lampHead);
  disposables.push(lampPostGeo, lampHeadGeo, lampGlowMat);

  // 7. Two Charming Courtyard Birds on the Lawn
  const bird1 = createBirdMesh();
  bird1.group.position.set(1.9, 0, -5.8);
  bird1.group.rotation.y = -0.6;
  group.add(bird1.group);
  birds.push(bird1.group);
  disposables.push(...bird1.disposables);

  const bird2 = createBirdMesh();
  bird2.group.position.set(4.1, 0, -6.2);
  bird2.group.rotation.y = 0.8;
  group.add(bird2.group);
  birds.push(bird2.group);
  disposables.push(...bird2.disposables);

  return {
    group,
    birds,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  scale: number;
}

export class PooledParticles {
  public readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;
  private readonly capacity = 72;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  constructor() {
    const geo = new THREE.DodecahedronGeometry(0.065, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.capacity; i++) {
      this.slots.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 4,
        scale: 0,
      });
      this.dummy.position.set(0, -20, 0);
      this.dummy.scale.setScalar(0.001);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public emitBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    palette: number[],
    speedScale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % this.capacity;

      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.5;
      const speed = (1.3 + Math.random() * 2.2) * speedScale;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.36 + Math.random() * 0.28;
      slot.x = x + (Math.random() - 0.5) * 0.14;
      slot.y = y;
      slot.z = z + (Math.random() - 0.5) * 0.14;
      slot.vx = Math.cos(angle) * speed;
      slot.vy = (1.8 + Math.random() * 2.6) * speedScale;
      slot.vz = Math.sin(angle) * speed * 0.45;
      slot.rotSpeed = (Math.random() - 0.5) * 10;
      slot.scale = 0.75 + Math.random() * 0.7;

      const hex = palette[i % palette.length];
      this.color.setHex(hex);
      this.mesh.setColorAt(this.cursor === 0 ? this.capacity - 1 : this.cursor - 1, this.color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.capacity; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      dirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.dummy.position.set(0, -20, 0);
        this.dummy.scale.setScalar(0.001);
        this.dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      s.vy -= 9.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const t = 1 - s.life / s.maxLife;
      this.dummy.position.set(s.x, s.y, s.z);
      this.dummy.rotation.set(s.life * s.rotSpeed, s.life * s.rotSpeed * 0.7, 0);
      this.dummy.scale.setScalar(Math.max(0.01, s.scale * t));
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

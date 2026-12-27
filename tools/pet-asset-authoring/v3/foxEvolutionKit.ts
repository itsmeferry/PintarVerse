import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
  type LoftRing,
} from './organicMeshKit';
import {
  bakeFoxEyeTextures,
  bakeFoxFurTextures,
  bakeFoxScarfTextures,
  bakeGoldArmorTextures,
} from './pbrTextureBakery';
import { attachFoxScholarEvolutionGear } from './foxEvolutionAccessories';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export const FOX_BONE_NAMES = [
  'Root',
  'Pelvis',
  'Spine_01',
  'Spine_02',
  'Neck',
  'Head',
  'Jaw',
  'Ear_L',
  'Ear_R',
  'Tail_01',
  'Tail_02',
  'Tail_03',
  'Tail_Tip',
  'Front_Leg_L',
  'Front_Leg_R',
  'Front_Paw_L',
  'Front_Paw_R',
  'Hind_Leg_L',
  'Hind_Leg_R',
  'Hind_Paw_L',
  'Hind_Paw_R',
] as const;

export type FoxBoneName = (typeof FOX_BONE_NAMES)[number];
export type FoxStageKey = 'starter' | 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

export interface FoxStageConfig {
  key: FoxStageKey;
  stageNum: 1 | 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  tailScale: number;
  earScale: number;
  armorTier: 0 | 1 | 2 | 3 | 4 | 5;
  shotDistanceMul: number;
}

export const FOX_STAGE_CONFIGS: Record<FoxStageKey, FoxStageConfig> = {
  starter: {
    key: 'starter',
    stageNum: 1,
    levelRange: [1, 2],
    stageName: 'Starter',
    revisionId: 'rubah-cendekia-starter-lv1-r1',
    glbFilename: 'rubah-cendekia-starter-lv1.glb',
    shotPrefix: 'rubah-cendekia-starter',
    displayName: 'Rubah Cendekia · Starter (Lv. 1–2)',
    bodyScale: 1.0,
    tailScale: 1.0,
    earScale: 1.0,
    armorTier: 0,
    shotDistanceMul: 2.38,
  },
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Youngling',
    revisionId: 'rubah-cendekia-youngling-lv3-r1',
    glbFilename: 'rubah-cendekia-youngling-lv3.glb',
    shotPrefix: 'rubah-cendekia-youngling',
    displayName: 'Rubah Cendekia · Youngling (Lv. 3–4)',
    bodyScale: 1.16,
    tailScale: 1.06,
    earScale: 1.02,
    armorTier: 1,
    shotDistanceMul: 2.38,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Awakened',
    revisionId: 'rubah-cendekia-awakened-lv5-r1',
    glbFilename: 'rubah-cendekia-awakened-lv5.glb',
    shotPrefix: 'rubah-cendekia-awakened',
    displayName: 'Rubah Cendekia · Awakened (Lv. 5–7)',
    bodyScale: 1.34,
    tailScale: 1.12,
    earScale: 1.04,
    armorTier: 2,
    shotDistanceMul: 2.40,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Ascendant',
    revisionId: 'rubah-cendekia-ascendant-lv8-r1',
    glbFilename: 'rubah-cendekia-ascendant-lv8.glb',
    shotPrefix: 'rubah-cendekia-ascendant',
    displayName: 'Rubah Cendekia · Ascendant (Lv. 8–10)',
    bodyScale: 1.56,
    tailScale: 1.18,
    earScale: 1.06,
    armorTier: 3,
    shotDistanceMul: 2.42,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Mythic',
    revisionId: 'rubah-cendekia-mythic-lv11-r1',
    glbFilename: 'rubah-cendekia-mythic-lv11.glb',
    shotPrefix: 'rubah-cendekia-mythic',
    displayName: 'Rubah Cendekia · Mythic (Lv. 11–14)',
    bodyScale: 1.84,
    tailScale: 1.24,
    earScale: 1.08,
    armorTier: 4,
    shotDistanceMul: 2.46,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Ultimate',
    revisionId: 'rubah-cendekia-ultimate-lv15-r1',
    glbFilename: 'rubah-cendekia-ultimate-lv15.glb',
    shotPrefix: 'rubah-cendekia-ultimate',
    displayName: 'Rubah Cendekia · Ultimate (Lv. 15)',
    bodyScale: 2.45,
    tailScale: 1.32,
    earScale: 1.12,
    armorTier: 5,
    shotDistanceMul: 2.76,
  },
};

const BONE_INDEX: Record<FoxBoneName, number> = FOX_BONE_NAMES.reduce(
  (acc, name, idx) => {
    acc[name] = idx;
    return acc;
  },
  {} as Record<FoxBoneName, number>,
);

const bw = (bone: FoxBoneName, weight: number): BoneWeightSample => ({
  boneIndex: BONE_INDEX[bone],
  weight,
});

function skinStaticGeometry(geo: THREE.BufferGeometry, weights: BoneWeightSample[]) {
  const count = geo.getAttribute('position').count;
  const idx = new Uint16Array(count * 4);
  const wt = new Float32Array(count * 4);
  const sum = weights.reduce((s, w) => s + w.weight, 0) || 1;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < Math.min(4, weights.length); k++) {
      idx[i * 4 + k] = weights[k].boneIndex;
      wt[i * 4 + k] = weights[k].weight / sum;
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wt, 4));
  return geo;
}

function makeSkinnedMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  skeleton: THREE.Skeleton,
  castShadow = true,
): THREE.SkinnedMesh {
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = castShadow;
  mesh.bind(skeleton);
  return mesh;
}

function buildEllipsoid(
  radii: [number, number, number],
  center: THREE.Vector3,
  widthSeg: number,
  heightSeg: number,
  weightResolver: (p: THREE.Vector3, u: number, v: number) => BoneWeightSample[],
): THREE.BufferGeometry {
  return buildSculptedEllipsoid(
    radii[0],
    radii[1],
    radii[2],
    widthSeg,
    heightSeg,
    (pt) => {
      pt.x += center.x;
      pt.y += center.y;
      pt.z += center.z;
    },
    weightResolver,
  );
}

function buildScaledTorus(
  radius: number,
  tube: number,
  center: THREE.Vector3,
  rot: [number, number, number],
  weights: BoneWeightSample[],
  scaleXYZ: [number, number, number] = [1, 1, 1],
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(radius, tube, 16, 40, arc);
  geo.scale(scaleXYZ[0], scaleXYZ[1], scaleXYZ[2]);
  const euler = new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ');
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(euler));
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

function buildFurTuft(
  rootPos: THREE.Vector3,
  tipPos: THREE.Vector3,
  width: number,
  thickness: number,
  archHeight: number,
  faceNormal: THREE.Vector3,
  weightsRoot: BoneWeightSample[],
  weightsTip: BoneWeightSample[],
  radialSegments = 12,
  tipSharpness = 0.16,
): THREE.BufferGeometry {
  const dir = tipPos.clone().sub(rootPos);
  const len = Math.max(0.02, dir.length());
  const fwd = dir.clone().normalize();
  let nrm = faceNormal.clone().normalize();
  if (Math.abs(nrm.dot(fwd)) > 0.94) nrm = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(fwd, nrm).normalize();
  const up = new THREE.Vector3().crossVectors(side, fwd).normalize();

  const rings: LoftRing[] = [];
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const baseP = rootPos.clone().lerp(tipPos, t);
    const arch = Math.sin(t * Math.PI) * archHeight * len;
    baseP.addScaledVector(up, arch);
    const widthProfile = Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.62) * (1 - t * (1 - tipSharpness)) + (1 - t) * 0.18;
    const rx = Math.max(0.004, width * 0.5 * widthProfile);
    const ry = Math.max(0.003, thickness * 0.5 * (1 - t * 0.72));
    const mixW = t < 0.5 ? weightsRoot : weightsTip;
    rings.push({
      center: baseP,
      rx,
      ry,
      forward: fwd,
      weights: mixW,
    });
  }
  return buildLoftedMesh(rings, { radialSegments, capStart: true, capEnd: true });
}

function buildFoxSkeleton(S: number): { skeleton: THREE.Skeleton; rootBone: THREE.Bone; bones: Record<FoxBoneName, THREE.Bone> } {
  const mk = (name: FoxBoneName, x: number, y: number, z: number, parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x * S, y * S, z * S);
    if (parent) parent.add(b);
    return b;
  };
  const Root = mk('Root', 0, 0, 0);
  const Pelvis = mk('Pelvis', 0, 0.255, -0.095, Root);
  const Spine_01 = mk('Spine_01', 0, 0.045, 0.135, Pelvis);
  const Spine_02 = mk('Spine_02', 0, 0.060, 0.135, Spine_01);
  const Neck = mk('Neck', 0, 0.105, 0.045, Spine_02);
  const Head = mk('Head', 0, 0.145, 0.025, Neck);
  const Jaw = mk('Jaw', 0, -0.065, 0.135, Head);
  const Ear_L = mk('Ear_L', 0.135, 0.155, -0.015, Head);
  const Ear_R = mk('Ear_R', -0.135, 0.155, -0.015, Head);
  const Tail_01 = mk('Tail_01', 0, 0.025, -0.125, Pelvis);
  const Tail_02 = mk('Tail_02', 0, 0.085, -0.165, Tail_01);
  const Tail_03 = mk('Tail_03', 0, 0.175, -0.115, Tail_02);
  const Tail_Tip = mk('Tail_Tip', 0, 0.165, -0.025, Tail_03);
  const Front_Leg_L = mk('Front_Leg_L', 0.115, -0.105, 0.065, Spine_02);
  const Front_Leg_R = mk('Front_Leg_R', -0.115, -0.105, 0.065, Spine_02);
  const Front_Paw_L = mk('Front_Paw_L', 0, -0.21, 0.02, Front_Leg_L);
  const Front_Paw_R = mk('Front_Paw_R', 0, -0.21, 0.02, Front_Leg_R);
  const Hind_Leg_L = mk('Hind_Leg_L', 0.125, -0.04, -0.015, Pelvis);
  const Hind_Leg_R = mk('Hind_Leg_R', -0.125, -0.04, -0.015, Pelvis);
  const Hind_Paw_L = mk('Hind_Paw_L', 0, -0.175, 0.025, Hind_Leg_L);
  const Hind_Paw_R = mk('Hind_Paw_R', 0, -0.175, 0.025, Hind_Leg_R);

  const bones: Record<FoxBoneName, THREE.Bone> = {
    Root,
    Pelvis,
    Spine_01,
    Spine_02,
    Neck,
    Head,
    Jaw,
    Ear_L,
    Ear_R,
    Tail_01,
    Tail_02,
    Tail_03,
    Tail_Tip,
    Front_Leg_L,
    Front_Leg_R,
    Front_Paw_L,
    Front_Paw_R,
    Hind_Leg_L,
    Hind_Leg_R,
    Hind_Paw_L,
    Hind_Paw_R,
  };
  const boneList = FOX_BONE_NAMES.map((n) => bones[n]);
  Root.updateMatrixWorld(true);
  return { skeleton: new THREE.Skeleton(boneList), rootBone: Root, bones };
}

function buildFoxStage(cfg: FoxStageConfig): { rootGroup: THREE.Group; clips: THREE.AnimationClip[] } {
  const S = cfg.bodyScale;
  const TS = cfg.tailScale;
  const ES = cfg.earScale;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
  const loftS = (rings: LoftRing[], opts: Parameters<typeof buildLoftedMesh>[1] = {}) =>
    buildLoftedMesh(
      rings.map((r) => ({ ...r, rx: r.rx * S, ry: r.ry * S })),
      opts,
    );

  const rootGroup = new THREE.Group();
  rootGroup.name = `RubahCendekia_${cfg.stageName}`;
  const { skeleton, rootBone } = buildFoxSkeleton(S);
  rootGroup.add(rootBone);

  // =========================================================
  // 1. PBR TEXTURES & MATERIALS (Warm Fox Fur, Cream Ruff, Scarf & Gold)
  // =========================================================
  const furOrangeTex = bakeFoxFurTextures(512, 'orange');
  const furCreamTex = bakeFoxFurTextures(512, 'cream');
  const furTailTex = bakeFoxFurTextures(512, 'tail');
  const earOuterTex = bakeFoxFurTextures(512, 'ear_outer');
  const earInnerTex = bakeFoxFurTextures(512, 'ear_inner');
  const eyeTex = bakeFoxEyeTextures(512);
  const scarfTex = bakeFoxScarfTextures(256);
  const goldTex = bakeGoldArmorTextures(256);

  const orangeFurMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Fur_Orange',
    map: furOrangeTex.map,
    normalMap: furOrangeTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: furOrangeTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.02,
  });

  const creamFurMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Fur_Cream',
    map: furCreamTex.map,
    normalMap: furCreamTex.normalMap,
    normalScale: new THREE.Vector2(0.15, 0.15),
    roughnessMap: furCreamTex.roughnessMap,
    roughness: 0.88,
    metalness: 0.01,
  });

  const tailFurMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Tail_Gradient_Fur',
    map: furTailTex.map,
    normalMap: furTailTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: furTailTex.roughnessMap,
    roughness: 0.86,
    metalness: 0.02,
  });

  const earOuterMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Ear_Outer',
    map: earOuterTex.map,
    normalMap: earOuterTex.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: earOuterTex.roughnessMap,
    roughness: 0.85,
    metalness: 0.02,
  });

  const earInnerMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Ear_Inner',
    map: earInnerTex.map,
    normalMap: earInnerTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: earInnerTex.roughnessMap,
    roughness: 0.90,
    metalness: 0.0,
  });

  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Eyes_Amber',
    map: eyeTex.map,
    roughnessMap: eyeTex.roughnessMap,
    roughness: 0.08,
    metalness: 0.05,
    emissive: new THREE.Color('#2A1405'),
    emissiveIntensity: 0.14,
  });

  const darkMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Dark_Espresso',
    color: new THREE.Color('#2A150D'),
    roughness: 0.24,
    metalness: 0.06,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Cheek_Blush',
    color: new THREE.Color('#F9A8A0'),
    roughness: 0.9,
    metalness: 0.0,
    transparent: true,
    opacity: 0.45,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Mouth_Pink',
    color: new THREE.Color('#F47280'),
    roughness: 0.5,
    metalness: 0.0,
  });

  const scarfMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Scarf_Crimson',
    map: scarfTex.map,
    normalMap: scarfTex.normalMap,
    normalScale: new THREE.Vector2(0.15, 0.15),
    roughnessMap: scarfTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.06,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Gold_Medallion',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.22,
    metalness: 0.88,
  });

  // =========================================================
  // 2. PLUMP CHIBI FOX TORSO, NECK, HEAD & FLUFFY CHEEKS
  // =========================================================
  const orangeParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const blushParts: THREE.BufferGeometry[] = [];

  // Continuous plump fox torso sweeping smoothly from rump (-Z) through round belly to chest & neck
  orangeParts.push(
    loftS(
      [
        { center: v(0, 0.252, -0.268), rx: 0.122, ry: 0.112, forward: new THREE.Vector3(0, 0.16, 0.98), weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.260, -0.185), rx: 0.170, ry: 0.150, forward: new THREE.Vector3(0, 0.10, 0.99), weights: [bw('Pelvis', 0.85), bw('Spine_01', 0.15)] },
        { center: v(0, 0.265, -0.055), rx: 0.185, ry: 0.158, forward: new THREE.Vector3(0, 0.08, 0.99), weights: [bw('Pelvis', 0.45), bw('Spine_01', 0.55)] },
        { center: v(0, 0.285, 0.085), rx: 0.188, ry: 0.165, forward: new THREE.Vector3(0, 0.18, 0.98), weights: [bw('Spine_01', 0.35), bw('Spine_02', 0.65)] },
        { center: v(0, 0.345, 0.185), rx: 0.180, ry: 0.158, forward: new THREE.Vector3(0, 0.52, 0.85), weights: [bw('Spine_02', 0.72), bw('Neck', 0.28)] },
        { center: v(0, 0.435, 0.205), rx: 0.145, ry: 0.132, forward: new THREE.Vector3(0, 0.92, 0.38), weights: [bw('Spine_02', 0.28), bw('Neck', 0.72)] },
        { center: v(0, 0.525, 0.205), rx: 0.128, ry: 0.120, forward: new THREE.Vector3(0, 0.98, 0.18), weights: [bw('Neck', 0.45), bw('Head', 0.55)] },
      ],
      { radialSegments: 24, capStart: true, capEnd: true },
    ),
  );

  // Soft warm cream belly & fluffy chest ruff pillow
  creamParts.push(
    loftS(
      [
        { center: v(0, 0.145, -0.085), rx: 0.105, ry: 0.055, forward: new THREE.Vector3(0, 0.0, 1), weights: [bw('Pelvis', 0.6), bw('Spine_01', 0.4)] },
        { center: v(0, 0.165, 0.055), rx: 0.142, ry: 0.088, forward: new THREE.Vector3(0, 0.12, 0.99), weights: [bw('Spine_01', 0.4), bw('Spine_02', 0.6)] },
        { center: v(0, 0.275, 0.235), rx: 0.165, ry: 0.132, forward: new THREE.Vector3(0, 0.55, 0.83), weights: [bw('Spine_02', 0.75), bw('Neck', 0.25)] },
        { center: v(0, 0.385, 0.268), rx: 0.145, ry: 0.112, forward: new THREE.Vector3(0, 0.82, 0.57), weights: [bw('Spine_02', 0.40), bw('Neck', 0.60)] },
        { center: v(0, 0.455, 0.245), rx: 0.112, ry: 0.082, forward: new THREE.Vector3(0, 0.94, 0.34), weights: [bw('Neck', 0.70), bw('Head', 0.30)] },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );

  // Soft plump cream chest ruff pillow + gentle overlapping tufts hugging belly
  creamParts.push(
    buildEllipsoid(
      [0.158 * S, 0.112 * S, 0.106 * S],
      v(0, 0.336, 0.236),
      20,
      14,
      () => [bw('Spine_02', 0.72), bw('Neck', 0.28)],
    ),
  );
  const chestTufts = [
    { x: 0, y0: 0.395, z0: 0.305, x1: 0, y1: 0.258, z1: 0.342, w: 0.132 },
    { x: 0.082, y0: 0.392, z0: 0.286, x1: 0.098, y1: 0.278, z1: 0.312, w: 0.104 },
    { x: -0.082, y0: 0.392, z0: 0.286, x1: -0.098, y1: 0.278, z1: 0.312, w: 0.104 },
    { x: 0.132, y0: 0.402, z0: 0.242, x1: 0.154, y1: 0.322, z1: 0.262, w: 0.086 },
    { x: -0.132, y0: 0.402, z0: 0.242, x1: -0.154, y1: 0.322, z1: 0.262, w: 0.086 },
  ];
  for (const tf of chestTufts) {
    creamParts.push(
      buildFurTuft(
        v(tf.x, tf.y0, tf.z0),
        v(tf.x1, tf.y1, tf.z1),
        tf.w * S,
        0.072 * S,
        0.14,
        new THREE.Vector3(tf.x * 1.4, 0.35, 1),
        [bw('Neck', 0.62), bw('Spine_02', 0.38)],
        [bw('Spine_02', 0.85), bw('Neck', 0.15)],
        12,
        0.42,
      ),
    );
  }

  // Adorable big chibi fox head
  orangeParts.push(
    buildEllipsoid(
      [0.248 * S, 0.212 * S, 0.222 * S],
      v(0, 0.638, 0.215),
      28,
      20,
      () => [bw('Head', 0.96), bw('Neck', 0.04)],
    ),
  );

  // Cute crown tuft on top of forehead between ears
  orangeParts.push(
    buildFurTuft(
      v(0, 0.822, 0.245),
      v(0, 0.895, 0.282),
      0.082 * S,
      0.052 * S,
      0.16,
      new THREE.Vector3(0, 0.2, 1),
      [bw('Head', 1.0)],
      [bw('Head', 1.0)],
    ),
    buildFurTuft(
      v(0.032, 0.818, 0.232),
      v(0.062, 0.878, 0.258),
      0.056 * S,
      0.040 * S,
      0.12,
      new THREE.Vector3(0.25, 0.2, 1),
      [bw('Head', 1.0)],
      [bw('Head', 1.0)],
    ),
    buildFurTuft(
      v(-0.032, 0.818, 0.232),
      v(-0.062, 0.878, 0.258),
      0.056 * S,
      0.040 * S,
      0.12,
      new THREE.Vector3(-0.25, 0.2, 1),
      [bw('Head', 1.0)],
      [bw('Head', 1.0)],
    ),
  );

  // Soft wide warm cream muzzle + puffy lower cheeks blending into the big smiling fox face
  creamParts.push(
    buildEllipsoid(
      [0.205 * S, 0.118 * S, 0.155 * S],
      v(0, 0.562, 0.308),
      24,
      16,
      () => [bw('Head', 1.0)],
    ),
    buildEllipsoid(
      [0.098 * S, 0.068 * S, 0.096 * S],
      v(0, 0.568, 0.392),
      20,
      14,
      () => [bw('Head', 1.0)],
    ),
  );

  // Soft sweeping fluffy fox side-cheek ruffs hugging the cranium contour
  for (const sgn of [-1, 1] as const) {
    // Upper fiery orange cheek sweep anchored deep inside skull contour (zero detached ball)
    orangeParts.push(
      buildFurTuft(
        v(sgn * 0.118, 0.618, 0.252),
        v(sgn * 0.288, 0.598, 0.175),
        0.132 * S,
        0.096 * S,
        0.08,
        new THREE.Vector3(0, 0.15, 1),
        [bw('Head', 1.0)],
        [bw('Head', 1.0)],
        16,
        0.26,
      ),
    );
    // 2 broad plush cream lower cheek sweeps blending warmly into the cream muzzle
    const tufts = [
      { y0: 0.578, z0: 0.278, x1: 0.286, y1: 0.562, z1: 0.192, w: 0.122, th: 0.086 },
      { y0: 0.544, z0: 0.268, x1: 0.252, y1: 0.518, z1: 0.202, w: 0.098, th: 0.072 },
    ];
    for (const tf of tufts) {
      creamParts.push(
        buildFurTuft(
          v(sgn * 0.108, tf.y0, tf.z0),
          v(sgn * tf.x1, tf.y1, tf.z1),
          tf.w * S,
          tf.th * S,
          0.08,
          new THREE.Vector3(0, 0.15, 1),
          [bw('Head', 1.0)],
          [bw('Head', 1.0)],
          16,
          0.30,
        ),
      );
    }
  }

  // Glossy tiny triangular dark-espresso fox nose
  const noseGeo = buildEllipsoid(
    [0.036 * S, 0.025 * S, 0.028 * S],
    v(0, 0.598, 0.476),
    16,
    12,
    () => [bw('Head', 1.0)],
  );
  darkParts.push(noseGeo);

  // Cute happy smiling fox open mouth + soft coral-pink tongue (rigged to Jaw!)
  const mouthGeo = buildEllipsoid(
    [0.048 * S, 0.030 * S, 0.032 * S],
    v(0, 0.535, 0.448),
    14,
    10,
    () => [bw('Jaw', 0.85), bw('Head', 0.15)],
  );
  darkParts.push(mouthGeo);
  const tongueGeo = buildEllipsoid(
    [0.036 * S, 0.015 * S, 0.034 * S],
    v(0, 0.522, 0.456),
    14,
    10,
    () => [bw('Jaw', 1.0)],
  );

  // Tiny sculpted dark smile corner creases framing the cute grin
  for (const sgn of [-1, 1] as const) {
    darkParts.push(
      buildFurTuft(
        v(sgn * 0.008, 0.552, 0.468),
        v(sgn * 0.056, 0.558, 0.450),
        0.014 * S,
        0.010 * S,
        -0.18,
        new THREE.Vector3(0, 0.2, 1),
        [bw('Head', 1.0)],
        [bw('Jaw', 0.4), bw('Head', 0.6)],
        8,
        0.55,
      ),
    );
  }

  // =========================================================
  // 3. BIG GLOSSY EXPRESSIVE FOX EYES + LASHES + BLINK MORPH
  // =========================================================
  const eyeParts: THREE.BufferGeometry[] = [];
  const eyeR = 0.080;
  const eyeX = 0.104;
  const eyeY = 0.640;
  const eyeZ = 0.376;

  for (const sgn of [-1, 1] as const) {
    const eGeo = new THREE.SphereGeometry(eyeR * S, 28, 22);
    // Align UV center (u=0.5, v=0.5) squarely forward (+Z)
    eGeo.rotateY(-Math.PI / 2);
    // Flip UV v so glTF flipY=false puts dark lash shadow on TOP and glowing amber iris crescent on BOTTOM
    const eUv = eGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < eUv.count; i++) {
      eUv.setY(i, 1.0 - eUv.getY(i));
    }
    eUv.needsUpdate = true;
    eGeo.scale(0.98, 1.06, 0.56);
    eGeo.rotateY(sgn * 0.22);
    eGeo.rotateX(-0.02);
    eGeo.translate(sgn * eyeX * S, eyeY * S, eyeZ * S);
    skinStaticGeometry(eGeo, [bw('Head', 1.0)]);
    eyeParts.push(eGeo);

    // Flush-fitted curved upper eyelash arch hugging the EXACT eye contour (zero floating gap!)
    const lashCurve = new THREE.CatmullRomCurve3([
      v(sgn * (eyeX - 0.068), eyeY + 0.028, eyeZ + 0.036),
      v(sgn * (eyeX - 0.022), eyeY + 0.072, eyeZ + 0.030),
      v(sgn * (eyeX + 0.032), eyeY + 0.072, eyeZ + 0.016),
      v(sgn * (eyeX + 0.074), eyeY + 0.036, eyeZ - 0.006),
      v(sgn * (eyeX + 0.104), eyeY + 0.056, eyeZ - 0.026),
    ]);
    const lashRings: LoftRing[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const pt = lashCurve.getPoint(t);
      const tan = lashCurve.getTangent(t).normalize();
      const thick = t < 0.78 ? 0.009 + Math.sin(t * Math.PI) * 0.007 : Math.max(0.003, 0.013 * (1 - (t - 0.78) / 0.22));
      lashRings.push({
        center: pt,
        rx: thick * S,
        ry: thick * 0.85 * S,
        forward: tan,
        weights: [bw('Head', 1.0)],
      });
    }
    darkParts.push(buildLoftedMesh(lashRings, { radialSegments: 10, capStart: true, capEnd: true }));

    // Soft cute eyebrow tucked snugly into the orange forehead (friendly happy arch!)
    darkParts.push(
      buildFurTuft(
        v(sgn * 0.066, eyeY + 0.112, eyeZ + 0.014),
        v(sgn * 0.146, eyeY + 0.118, eyeZ - 0.018),
        0.020 * S,
        0.011 * S,
        0.14,
        new THREE.Vector3(0, 0.25, 1),
        [bw('Head', 1.0)],
        [bw('Head', 1.0)],
        8,
        0.28,
      ),
    );
    // Soft rosy cheek blush seated flush ON the cream cheek surface (never floating outside!)
    const blush = buildEllipsoid(
      [0.032 * S, 0.018 * S, 0.009 * S],
      v(0, 0, 0),
      14,
      10,
      () => [bw('Head', 1.0)],
    );
    blush.rotateY(sgn * 0.36);
    blush.translate(sgn * 0.142 * S, 0.568 * S, 0.362 * S);
    blushParts.push(blush);
  }

  rootGroup.add(makeSkinnedMesh('Fox_Eyes_Amber', mergeSkinnedGeometries(eyeParts), eyeMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Blush', mergeSkinnedGeometries(blushParts), blushMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Mouth_Tongue', tongueGeo, tongueMat, skeleton, false));

  // Working Blink morph target eyelids (warm fox orange sweeping down smoothly on Blink=1)
  const lidBaseParts: THREE.BufferGeometry[] = [];
  const lidBlinkParts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1] as const) {
    const openGeo = new THREE.SphereGeometry((eyeR + 0.008) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.06);
    openGeo.scale(0.99, 1.07, 0.59);
    openGeo.rotateY(sgn * 0.22);
    openGeo.translate(sgn * eyeX * S, (eyeY + 0.018) * S, (eyeZ - 0.012) * S);
    skinStaticGeometry(openGeo, [bw('Head', 1.0)]);

    const closedGeo = new THREE.SphereGeometry((eyeR + 0.011) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    closedGeo.scale(0.99, 1.07, 0.59);
    closedGeo.rotateY(sgn * 0.22);
    closedGeo.rotateX(0.32);
    closedGeo.translate(sgn * eyeX * S, eyeY * S, eyeZ * S);
    skinStaticGeometry(closedGeo, [bw('Head', 1.0)]);

    lidBaseParts.push(openGeo);
    lidBlinkParts.push(closedGeo);
  }
  const lidGeo = mergeSkinnedGeometries(lidBaseParts);
  const lidClosedMerged = mergeSkinnedGeometries(lidBlinkParts);
  lidGeo.morphAttributes.position = [new THREE.Float32BufferAttribute(lidClosedMerged.getAttribute('position').array.slice(), 3)];
  (lidGeo as THREE.BufferGeometry & { morphTargetsRelative: boolean }).morphTargetsRelative = false;
  const eyelidMesh = makeSkinnedMesh('Fox_Eyelids', lidGeo, orangeFurMat, skeleton, false);
  eyelidMesh.morphTargetDictionary = { Blink: 0 };
  eyelidMesh.morphTargetInfluences = [0];
  rootGroup.add(eyelidMesh);

  // =========================================================
  // 4. HUGE EXPRESSIVE FOX EARS (Orange -> Dark Russet Tips + Cream-Pink Inside)
  // =========================================================
  const earOuterParts: THREE.BufferGeometry[] = [];
  const earInnerParts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1] as const) {
    const earBone: FoxBoneName = sgn > 0 ? 'Ear_L' : 'Ear_R';
    // Outer shell (broad rounded triangular fox ear deeply anchored in skull)
    earOuterParts.push(
      loftS(
        [
          { center: v(sgn * 0.118, 0.735, 0.192), rx: 0.106 * ES, ry: 0.072 * ES, forward: new THREE.Vector3(sgn * 0.32, 0.94, 0.04), weights: [bw('Head', 0.7), bw(earBone, 0.3)] },
          { center: v(sgn * 0.168, 0.828, 0.184), rx: 0.112 * ES, ry: 0.066 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.02), weights: [bw(earBone, 0.82), bw('Head', 0.18)] },
          { center: v(sgn * 0.208, 0.918, 0.176), rx: 0.088 * ES, ry: 0.050 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.0), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.238, 0.992, 0.170), rx: 0.052 * ES, ry: 0.032 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, -0.02), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.258, 1.045 * (0.98 + 0.02 * ES), 0.166), rx: 0.024 * ES, ry: 0.016 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, -0.02), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.268, 1.074 * (0.98 + 0.02 * ES), 0.164), rx: 0.008 * ES, ry: 0.006 * ES, forward: new THREE.Vector3(sgn * 0.34, 0.94, -0.02), weights: [bw(earBone, 1.0)] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    // Warm rosy cream inner ear concave pad blending smoothly to pointed tip
    earInnerParts.push(
      loftS(
        [
          { center: v(sgn * 0.130, 0.768, 0.236), rx: 0.068 * ES, ry: 0.028 * ES, forward: new THREE.Vector3(sgn * 0.32, 0.94, 0.05), weights: [bw('Head', 0.4), bw(earBone, 0.6)] },
          { center: v(sgn * 0.172, 0.848, 0.228), rx: 0.072 * ES, ry: 0.026 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.03), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.208, 0.928, 0.214), rx: 0.048 * ES, ry: 0.020 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.02), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.234, 0.992, 0.202), rx: 0.024 * ES, ry: 0.012 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.0), weights: [bw(earBone, 1.0)] },
          { center: v(sgn * 0.250, 1.032, 0.194), rx: 0.008 * ES, ry: 0.006 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.0), weights: [bw(earBone, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // Fluffy cream ear-base tufts emerging from inside each ear!
    creamParts.push(
      buildFurTuft(
        v(sgn * 0.118, 0.775, 0.245),
        v(sgn * 0.168, 0.848, 0.268),
        0.058 * S,
        0.032 * S,
        0.10,
        new THREE.Vector3(0, 0.1, 1),
        [bw('Head', 0.45), bw(earBone, 0.55)],
        [bw(earBone, 1.0)],
      ),
      buildFurTuft(
        v(sgn * 0.135, 0.752, 0.242),
        v(sgn * 0.188, 0.798, 0.262),
        0.046 * S,
        0.028 * S,
        0.08,
        new THREE.Vector3(0, 0.1, 1),
        [bw('Head', 0.45), bw(earBone, 0.55)],
        [bw(earBone, 1.0)],
      ),
    );
  }
  rootGroup.add(makeSkinnedMesh('Fox_Ears_Outer', mergeSkinnedGeometries(earOuterParts), earOuterMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Ears_Inner', mergeSkinnedGeometries(earInnerParts), earInnerMat, skeleton));

  // =========================================================
  // 5. FOUR CUTE GROUNDED FOX LEGS & CREAM PAW SOCKS (minY ≈ 0.002 m)
  // =========================================================
  for (const sgn of [-1, 1] as const) {
    // FRONT LEGS (chunky orange shoulders blending straight down to cream paw socks)
    const fLeg: FoxBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    const fPaw: FoxBoneName = sgn > 0 ? 'Front_Paw_L' : 'Front_Paw_R';
    // Single smooth continuous tapered front leg anchored inside torso (zero sausage seams!)
    orangeParts.push(
      loftS(
        [
          { center: v(sgn * 0.062, 0.312, 0.122), rx: 0.074, ry: 0.076, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw('Spine_02', 0.75), bw(fLeg, 0.25)] },
          { center: v(sgn * 0.098, 0.238, 0.134), rx: 0.072, ry: 0.074, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw('Spine_02', 0.40), bw(fLeg, 0.60)] },
          { center: v(sgn * 0.114, 0.175, 0.144), rx: 0.066, ry: 0.068, forward: new THREE.Vector3(0, -1, 0.04), weights: [bw(fLeg, 0.88), bw('Spine_02', 0.12)] },
          { center: v(sgn * 0.114, 0.105, 0.150), rx: 0.056, ry: 0.056, forward: new THREE.Vector3(0, -1, 0.02), weights: [bw(fLeg, 0.65), bw(fPaw, 0.35)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    // Cream front paw sock + plump rounded toes resting flush at y ≈ 0.002
    creamParts.push(
      loftS(
        [
          { center: v(sgn * 0.114, 0.125, 0.150), rx: 0.055, ry: 0.054, forward: new THREE.Vector3(0, -1, 0.04), weights: [bw(fLeg, 0.55), bw(fPaw, 0.45)] },
          { center: v(sgn * 0.114, 0.052, 0.165), rx: 0.054, ry: 0.052, forward: new THREE.Vector3(0, -1, 0.16), weights: [bw(fPaw, 1.0)] },
          { center: v(sgn * 0.114, 0.026, 0.192), rx: 0.056, ry: 0.024, forward: new THREE.Vector3(0, -0.35, 0.92), weights: [bw(fPaw, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.114 + toeIdx * 0.028;
      const tz = 0.222 + (toeIdx === 0 ? 0.012 : 0);
      creamParts.push(
        buildEllipsoid(
          [0.020 * S, 0.022 * S, 0.030 * S],
          v(tx, 0.024, tz),
          12,
          10,
          () => [bw(fPaw, 1.0)],
        ),
      );
      darkParts.push(
        buildEllipsoid(
          [0.008 * S, 0.008 * S, 0.014 * S],
          v(tx, 0.012, tz + 0.024),
          8,
          6,
          () => [bw(fPaw, 1.0)],
        ),
      );
    }

    // HIND LEGS (chunkier cute fox haunches grounded cleanly into pelvis!)
    const hLeg: FoxBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const hPaw: FoxBoneName = sgn > 0 ? 'Hind_Paw_L' : 'Hind_Paw_R';
    // Single smooth continuous tapered hind haunch & leg anchored inside pelvis (zero sausage seams!)
    orangeParts.push(
      loftS(
        [
          { center: v(sgn * 0.068, 0.292, -0.110), rx: 0.086, ry: 0.092, forward: new THREE.Vector3(0, -1, -0.04), weights: [bw('Pelvis', 0.75), bw(hLeg, 0.25)] },
          { center: v(sgn * 0.104, 0.218, -0.118), rx: 0.080, ry: 0.084, forward: new THREE.Vector3(0, -1, -0.06), weights: [bw('Pelvis', 0.40), bw(hLeg, 0.60)] },
          { center: v(sgn * 0.124, 0.158, -0.124), rx: 0.072, ry: 0.072, forward: new THREE.Vector3(0, -1, 0.0), weights: [bw(hLeg, 0.88), bw('Pelvis', 0.12)] },
          { center: v(sgn * 0.125, 0.102, -0.115), rx: 0.058, ry: 0.056, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(hLeg, 0.6), bw(hPaw, 0.4)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    creamParts.push(
      loftS(
        [
          { center: v(sgn * 0.125, 0.118, -0.112), rx: 0.056, ry: 0.055, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(hLeg, 0.55), bw(hPaw, 0.45)] },
          { center: v(sgn * 0.125, 0.050, -0.092), rx: 0.055, ry: 0.052, forward: new THREE.Vector3(0, -1, 0.18), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.125, 0.026, -0.064), rx: 0.056, ry: 0.024, forward: new THREE.Vector3(0, -0.35, 0.92), weights: [bw(hPaw, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.125 + toeIdx * 0.028;
      const tz = -0.036 + (toeIdx === 0 ? 0.012 : 0);
      creamParts.push(
        buildEllipsoid(
          [0.020 * S, 0.022 * S, 0.030 * S],
          v(tx, 0.024, tz),
          12,
          10,
          () => [bw(hPaw, 1.0)],
        ),
      );
      darkParts.push(
        buildEllipsoid(
          [0.008 * S, 0.008 * S, 0.014 * S],
          v(tx, 0.012, tz + 0.024),
          8,
          6,
          () => [bw(hPaw, 1.0)],
        ),
      );
    }
  }

  // =========================================================
  // 6. SIGNATURE BIG FLUFFY CURLED FOX TAIL (Root deeply inside Pelvis!)
  // =========================================================
  const tailCurve = new THREE.CatmullRomCurve3([
    v(0, 0.262, -0.125),                                 // Buried deep inside rump/pelvis!
    v(0, 0.268, -0.285 * TS),
    v(0, 0.355 * (0.94 + 0.06 * TS), -0.445 * TS),
    v(0, 0.505 * (0.92 + 0.08 * TS), -0.495 * TS),
    v(0, 0.662 * (0.90 + 0.10 * TS), -0.422 * TS),
    v(0, 0.752 * (0.90 + 0.10 * TS), -0.308 * TS),
    v(0, 0.768 * (0.90 + 0.10 * TS), -0.242 * TS),
  ]);
  const tailRings: LoftRing[] = [];
  const tSteps = 24;
  for (let i = 0; i <= tSteps; i++) {
    const t = i / tSteps;
    const pt = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t).normalize();
    // Classic lush S-curved fox tail: snug solid base -> plush mid-puff -> graceful pointed swirl tip
    const baseR = 0.095;
    const midPeak = 0.188 * TS;
    const profile =
      t < 0.52
        ? baseR + Math.pow(Math.sin((t / 0.52) * Math.PI * 0.5), 0.78) * (midPeak - baseR)
        : Math.max(0.010, midPeak * Math.pow(1 - (t - 0.52) / 0.48, 0.88));
    const weights: BoneWeightSample[] =
      t < 0.20
        ? [bw('Pelvis', 0.68 - t * 2.0), bw('Tail_01', 0.32 + t * 2.0)]
        : t < 0.48
          ? [bw('Tail_01', 0.55), bw('Tail_02', 0.45)]
          : t < 0.76
            ? [bw('Tail_02', 0.42), bw('Tail_03', 0.58)]
            : [bw('Tail_03', 0.38), bw('Tail_Tip', 0.62)];
    tailRings.push({
      center: pt,
      rx: profile * 0.96 * S,
      ry: profile * 1.04 * S,
      forward: tangent,
      weights,
    });
  }
  const mainTailGeo = buildLoftedMesh(tailRings, { radialSegments: 26, capStart: true, capEnd: true });
  rootGroup.add(makeSkinnedMesh('Fox_Tail_Fluffy', mainTailGeo, tailFurMat, skeleton));

  // =========================================================
  // 7. CRIMSON NECK SCARF & ROUND GOLD COIN MEDALLION (Starter!)
  // =========================================================
  const scarfParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  // Thick cozy rolled crimson scarf hugging snugly around the neck/ruff
  scarfParts.push(
    buildScaledTorus(
      0.152 * S,
      0.046 * S,
      v(0, 0.442, 0.194),
      [Math.PI / 2 - 0.36, 0, 0],
      [bw('Neck', 0.72), bw('Spine_02', 0.28)],
      [1.08, 1.04, 0.96],
    ),
  );

  // Folded front crimson bandana triangle hugging boldly in front of the curved chest ruff
  scarfParts.push(
    buildFurTuft(
      v(0, 0.432, 0.328),
      v(0, 0.288, 0.386),
      0.238 * S,
      0.056 * S,
      0.18,
      new THREE.Vector3(0, 0.32, 0.95),
      [bw('Neck', 0.65), bw('Spine_02', 0.35)],
      [bw('Spine_02', 0.85), bw('Neck', 0.15)],
      16,
      0.16,
    ),
  );

  // Plump central crimson scarf knot + two connected draping ribbon tails over upper back
  scarfParts.push(
    buildEllipsoid(
      [0.046 * S, 0.036 * S, 0.038 * S],
      v(0, 0.468, 0.052),
      14,
      10,
      () => [bw('Neck', 0.72), bw('Spine_02', 0.28)],
    ),
    buildFurTuft(
      v(-0.014, 0.462, 0.048),
      v(-0.105, 0.365, -0.078),
      0.074 * S,
      0.024 * S,
      0.12,
      new THREE.Vector3(-0.30, 0.68, -0.66),
      [bw('Neck', 0.68), bw('Spine_02', 0.32)],
      [bw('Spine_02', 0.82), bw('Pelvis', 0.18)],
      12,
      0.38,
    ),
    buildFurTuft(
      v(0.014, 0.462, 0.048),
      v(0.095, 0.352, -0.086),
      0.070 * S,
      0.022 * S,
      0.10,
      new THREE.Vector3(0.28, 0.68, -0.68),
      [bw('Neck', 0.68), bw('Spine_02', 0.32)],
      [bw('Spine_02', 0.82), bw('Pelvis', 0.18)],
      12,
      0.40,
    ),
  );

  // Round gleaming gold coin medallion hanging squarely on front center of crimson scarf!
  const medBase = new THREE.CylinderGeometry(0.046 * S, 0.046 * S, 0.018 * S, 24);
  medBase.rotateX(Math.PI / 2 - 0.28);
  medBase.translate(0, 0.372 * S, 0.404 * S);
  skinStaticGeometry(medBase, [bw('Neck', 0.5), bw('Spine_02', 0.5)]);
  goldParts.push(medBase);

  // Embossed gold outer rim ring framing the coin medallion
  goldParts.push(
    buildScaledTorus(
      0.042 * S,
      0.009 * S,
      v(0, 0.374, 0.410),
      [-0.28, 0, 0],
      [bw('Neck', 0.5), bw('Spine_02', 0.5)],
      [1, 1, 1],
    ),
  );
  // Crimson tiny center emblem button on the gold medallion for crisp contrast
  const medCenter = new THREE.SphereGeometry(0.016 * S, 12, 10);
  medCenter.scale(1, 1, 0.45);
  medCenter.rotateX(-0.28);
  medCenter.translate(0, 0.376 * S, 0.416 * S);
  skinStaticGeometry(medCenter, [bw('Neck', 0.5), bw('Spine_02', 0.5)]);
  scarfParts.push(medCenter);

  // Finalize core meshes
  rootGroup.add(makeSkinnedMesh('Fox_Body_Head_Orange', mergeSkinnedGeometries(orangeParts), orangeFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Ruff_Paws_Cream', mergeSkinnedGeometries(creamParts), creamFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Features_Dark', mergeSkinnedGeometries(darkParts), darkMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Scarf_Crimson', mergeSkinnedGeometries(scarfParts), scarfMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Medallion_Gold', mergeSkinnedGeometries(goldParts), goldMat, skeleton));

  attachFoxScholarEvolutionGear({
    tier: cfg.armorTier,
    S,
    TS,
    skeleton,
    rootGroup,
    v,
    bw: (bone, weight) => bw(bone as FoxBoneName, weight),
    skinStaticGeometry,
    makeSkinnedMesh,
    buildScaledTorus,
  });

  // =========================================================
  // 8. ALL 10 STANDARD ANIMATION CLIPS (21-bone quadruped fox rig + Blink!)
  // =========================================================
  const qTrack = (boneName: FoxBoneName, times: number[], eulers: [number, number, number][]) => {
    const values: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'XYZ');
    for (const [rx, ry, rz] of eulers) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      values.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
  };

  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      qTrack('Spine_01', [0, 1.2, 2.4], [[0, 0, 0], [0.025, 0, 0], [0, 0, 0]]),
      qTrack('Neck', [0, 1.2, 2.4], [[0, 0, 0], [0.02, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 1.2, 2.4], [[0, 0, 0], [-0.03, 0.04, 0.02], [0, 0, 0]]),
      qTrack('Ear_L', [0, 1.2, 2.4], [[0, 0, 0], [0.04, 0, -0.04], [0, 0, 0]]),
      qTrack('Ear_R', [0, 1.2, 2.4], [[0, 0, 0], [0.04, 0, 0.04], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.04, 0.14, 0], [0, 0, 0], [0.04, -0.14, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.06, 0.18, 0], [0, 0, 0], [0.06, -0.18, 0], [0, 0, 0]]),
      qTrack('Tail_03', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.04, 0.16, 0], [0, 0, 0], [0.04, -0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Blink', 2.2, [
      new THREE.NumberKeyframeTrack('Fox_Eyelids.morphTargetInfluences[Blink]', [0, 0.85, 0.94, 1.04, 2.2], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.6, [
      qTrack('Head', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [-0.04, 0.30, 0.08], [0, 0, 0], [-0.04, -0.30, -0.08], [0, 0, 0]]),
      qTrack('Neck', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [0, 0.12, 0], [0, 0, 0], [0, -0.12, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [-0.08, 0.10, -0.06], [0, 0, 0], [0.06, -0.05, 0.04], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [0.06, 0.05, -0.04], [0, 0, 0], [-0.08, -0.10, 0.06], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 2.0, [
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.22, 0], [0, 0, 0], [0, 0.22, 0], [0, 0, 0], [0, -0.22, 0]]),
      qTrack('Tail_02', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.28, 0], [0, 0, 0], [0, 0.28, 0], [0, 0, 0], [0, -0.28, 0]]),
      qTrack('Tail_03', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.24, 0], [0, 0, 0], [0, 0.24, 0], [0, 0, 0], [0, -0.24, 0]]),
      qTrack('Tail_Tip', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.18, 0], [0, 0, 0], [0, 0.18, 0], [0, 0, 0], [0, -0.18, 0]]),
    ]),
    // Wing_Flap_Grounded mapped to joyful playful fox ear-perk + paw bounce!
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.4, [
      qTrack('Spine_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.08, 0, 0], [0, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0, -0.22], [0, 0, 0.04], [0.12, 0, -0.22], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0, 0.22], [0, 0, -0.04], [0.12, 0, 0.22], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.32, 0, 0.06], [0, 0, 0], [-0.14, 0, 0.02], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.14, 0, -0.02], [0, 0, 0], [-0.32, 0, -0.06], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.10, 0.24, 0], [0, 0, 0], [0.10, -0.24, 0], [0, 0, 0]]),
    ]),
    // Wing_Fold mapped to cozy shy alert crouch/tuck
    new THREE.AnimationClip('Wing_Fold', 1.8, [
      qTrack('Spine_01', [0, 0.9, 1.8], [[0, 0, 0], [0.12, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.9, 1.8], [[0, 0, 0], [0.14, 0.14, -0.08], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.9, 1.8], [[0, 0, 0], [-0.16, 0, 0.18], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.9, 1.8], [[0, 0, 0], [-0.16, 0, -0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.9, 1.8], [[0, 0, 0], [0.18, 0.22, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.5, [
      qTrack('Spine_01', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.12, 0, 0.06], [0, 0, 0], [-0.12, 0, -0.06], [0, 0, 0]]),
      qTrack('Head', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.10, 0.16, 0.12], [0, 0, 0], [-0.10, -0.16, -0.12], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.22, 0, 0], [0.06, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.08, 0, -0.18], [0, 0, 0], [0.08, 0, -0.18], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.08, 0, 0.18], [0, 0, 0], [0.08, 0, 0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5], [[0, 0, 0], [0, 0.26, 0], [0, -0.26, 0], [0, 0.26, 0], [0, -0.26, 0], [0, 0.20, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.8, [
      qTrack('Neck', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.18, 0, 0], [0.08, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.14, 0, 0], [0.04, 0, 0], [0.14, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8], [[0, 0, 0], [0.24, 0, 0], [0.02, 0, 0], [0.24, 0, 0], [0.02, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0, 0.16, 0], [0, -0.16, 0], [0, 0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.2, [
      qTrack('Spine_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.03, 0.04, 0], [0, 0, 0], [0.03, -0.04, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.26, 0, 0], [0, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.22, 0, 0], [0, 0, 0], [-0.26, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.20, 0, 0], [0, 0, 0], [-0.24, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.24, 0, 0], [0, 0, 0], [0.20, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.16, 0], [0, 0, 0], [0, -0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 2.0, [
      qTrack('Spine_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0], [-0.14, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.10, 0, 0], [-0.20, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.02, 0, 0], [0.26, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0], [-0.42, 0, 0.12], [-0.18, 0, 0.06], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0], [-0.42, 0, -0.12], [-0.18, 0, -0.06], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.12, 0, 0.14], [0.10, 0, -0.22], [0.04, 0, -0.10], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.12, 0, -0.14], [0.10, 0, 0.22], [0.04, 0, 0.10], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.08, 0, 0], [0.22, 0.18, 0], [0.08, -0.10, 0], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerFoxStageEntry(stageKey: FoxStageKey) {
  const cfg = FOX_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildFoxStage(cfg);
    const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
    const res = await renderGlbShots(
      glbBuffer,
      [
        { filename: `${cfg.shotPrefix}-front.png`, azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: cfg.shotDistanceMul },
        { filename: `${cfg.shotPrefix}-three-quarter.png`, azimuthDeg: 34, elevationDeg: 14, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.02 },
        { filename: `${cfg.shotPrefix}-side.png`, azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: cfg.shotDistanceMul },
        { filename: `${cfg.shotPrefix}-back.png`, azimuthDeg: 148, elevationDeg: 16, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.02 },
        { filename: `${cfg.shotPrefix}-podium.png`, azimuthDeg: 32, elevationDeg: 15, background: 'podium', distanceMul: cfg.shotDistanceMul + 0.04 },
      ],
      {
        width: 960,
        height: 960,
        poseSheetShots: [
          { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: cfg.shotDistanceMul + 0.14 },
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.35, distanceMul: cfg.shotDistanceMul + 0.16 },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.90, distanceMul: cfg.shotDistanceMul + 0.14 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.38, distanceMul: cfg.shotDistanceMul + 0.16 },
        ],
      },
    );
    return {
      assets: [
        {
          glbFilename: cfg.glbFilename,
          posesSheetFilename: `${cfg.shotPrefix}-poses-sheet.png`,
          validationOptions: {
            requiredBones: [...FOX_BONE_NAMES],
            requiredClips: [
              'Idle_Grounded',
              'Blink',
              'Head_Look',
              'Tail_Sway',
              'Wing_Flap_Grounded',
              'Wing_Fold',
              'Happy_Reaction',
              'Feeding_Reaction',
              'Walk',
              'Evolution_Flourish',
            ],
          },
          ...res,
        },
      ],
      manifest: {
        schemaVersion: 2,
        petId: 'pet_fox_eng',
        stageKey: cfg.key,
        stageLevel: cfg.stageNum,
        levelRange: cfg.levelRange,
        stageName: cfg.stageName,
        revision: cfg.revisionId,
        displayName: cfg.displayName,
        upAxis: '+Y',
        forwardAxis: '+Z',
        unitScale: 1.0,
        groundOffset: 0.0,
        renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
        pipelineVersion: 'v3.7.0-rubah-cendekia',
        model: cfg.glbFilename,
        animations: {
          idle: 'Idle_Grounded',
          blink: 'Blink',
          headLook: 'Head_Look',
          tail: 'Tail_Sway',
          flap: 'Wing_Flap_Grounded',
          fold: 'Wing_Fold',
          happy: 'Happy_Reaction',
          feeding: 'Feeding_Reaction',
          walk: 'Walk',
          evolution: 'Evolution_Flourish',
        },
        bounds: res.bounds,
      },
    };
  };
}

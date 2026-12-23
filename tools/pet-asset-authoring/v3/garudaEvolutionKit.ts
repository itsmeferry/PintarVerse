import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
  type LoftRing,
} from './organicMeshKit';
import {
  bakeCrystalTextures,
  bakeDovePlumageTextures,
  bakeGarudaAmberEyeTextures,
  bakeGarudaBeakTalonTextures,
  bakeGarudaCrimsonArmorTextures,
  bakeGarudaFeatherTextures,
  bakeGarudaArcaneFloorTexture,
  bakeGarudaGoldRibbonTexture,
  bakeGarudaSolarHaloTexture,
  bakeGoldArmorTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export const GARUDA_BONE_NAMES = [
  'Root',
  'Pelvis',
  'Spine_01',
  'Spine_02',
  'Neck',
  'Head',
  'Jaw',
  'Tail_01',
  'Tail_02',
  'Tail_03',
  'Tail_Tip',
  'Front_Leg_L',
  'Front_Leg_R',
  'Hind_Leg_L',
  'Hind_Leg_R',
  'Wing_Root_L',
  'Wing_Mid_L',
  'Wing_Tip_L',
  'Wing_Root_R',
  'Wing_Mid_R',
  'Wing_Tip_R',
] as const;

export type GarudaBoneName = (typeof GARUDA_BONE_NAMES)[number];
export type GarudaStageKey = 'starter' | 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

export interface GarudaStageConfig {
  key: GarudaStageKey;
  stageNum: 1 | 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  wingSpanMul: number;
  crestMul: number;
  armorTier: 0 | 1 | 2 | 3 | 4 | 5;
  shotDistanceMul: number;
}

export const GARUDA_STAGE_CONFIGS: Record<GarudaStageKey, GarudaStageConfig> = {
  starter: {
    key: 'starter',
    stageNum: 1,
    levelRange: [1, 2],
    stageName: 'Starter',
    revisionId: 'garuda-cilik-starter-lv1-r1',
    glbFilename: 'garuda-cilik-starter-lv1.glb',
    shotPrefix: 'garuda-cilik-starter',
    displayName: 'Garuda Cilik · Starter (Lv. 1–2)',
    bodyScale: 1.0,
    wingSpanMul: 1.0,
    crestMul: 1.0,
    armorTier: 0,
    shotDistanceMul: 2.38,
  },
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Youngling',
    revisionId: 'garuda-cilik-youngling-lv3-r1',
    glbFilename: 'garuda-cilik-youngling-lv3.glb',
    shotPrefix: 'garuda-cilik-youngling',
    displayName: 'Garuda Cilik · Youngling (Lv. 3–4)',
    bodyScale: 1.18,
    wingSpanMul: 1.05,
    crestMul: 1.04,
    armorTier: 1,
    shotDistanceMul: 2.38,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Awakened',
    revisionId: 'garuda-cilik-awakened-lv5-r1',
    glbFilename: 'garuda-cilik-awakened-lv5.glb',
    shotPrefix: 'garuda-cilik-awakened',
    displayName: 'Garuda Cilik · Awakened (Lv. 5–7)',
    bodyScale: 1.38,
    wingSpanMul: 1.09,
    crestMul: 1.08,
    armorTier: 2,
    shotDistanceMul: 2.40,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Ascendant',
    revisionId: 'garuda-cilik-ascendant-lv8-r1',
    glbFilename: 'garuda-cilik-ascendant-lv8.glb',
    shotPrefix: 'garuda-cilik-ascendant',
    displayName: 'Garuda Cilik · Ascendant (Lv. 8–10)',
    bodyScale: 1.62,
    wingSpanMul: 1.14,
    crestMul: 1.12,
    armorTier: 3,
    shotDistanceMul: 2.44,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Mythic',
    revisionId: 'garuda-cilik-mythic-lv11-r1',
    glbFilename: 'garuda-cilik-mythic-lv11.glb',
    shotPrefix: 'garuda-cilik-mythic',
    displayName: 'Garuda Cilik · Mythic (Lv. 11–14)',
    bodyScale: 1.92,
    wingSpanMul: 1.18,
    crestMul: 1.16,
    armorTier: 4,
    shotDistanceMul: 2.48,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Ultimate',
    revisionId: 'garuda-cilik-ultimate-lv15-r1',
    glbFilename: 'garuda-cilik-ultimate-lv15.glb',
    shotPrefix: 'garuda-cilik-ultimate',
    displayName: 'Garuda Cilik · Ultimate (Lv. 15)',
    bodyScale: 2.62,
    wingSpanMul: 1.24,
    crestMul: 1.20,
    armorTier: 5,
    shotDistanceMul: 2.52,
  },
};

const BONE_IDX: Record<GarudaBoneName, number> = GARUDA_BONE_NAMES.reduce(
  (acc, name, idx) => {
    acc[name] = idx;
    return acc;
  },
  {} as Record<GarudaBoneName, number>,
);

function bw(bone: GarudaBoneName, weight: number): BoneWeightSample {
  return { boneIndex: BONE_IDX[bone], weight };
}

function skinStaticGeometry(geo: THREE.BufferGeometry, weights: BoneWeightSample[]): THREE.BufferGeometry {
  const count = geo.getAttribute('position').count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  let total = 0;
  for (let k = 0; k < Math.min(4, weights.length); k++) total += weights[k].weight;
  const inv = total > 1e-6 ? 1 / total : 1;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < Math.min(4, weights.length); k++) {
      skinIndices[i * 4 + k] = weights[k].boneIndex;
      skinWeights[i * 4 + k] = weights[k].weight * inv;
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

function blendWeights(a: BoneWeightSample[], b: BoneWeightSample[], t: number): BoneWeightSample[] {
  const map = new Map<number, number>();
  for (const w of a) map.set(w.boneIndex, (map.get(w.boneIndex) ?? 0) + w.weight * (1 - t));
  for (const w of b) map.set(w.boneIndex, (map.get(w.boneIndex) ?? 0) + w.weight * t);
  const sorted = [...map.entries()]
    .map(([boneIndex, weight]) => ({ boneIndex, weight }))
    .filter((x) => x.weight > 0.001)
    .sort((x, y) => y.weight - x.weight)
    .slice(0, 4);
  const sum = sorted.reduce((s, x) => s + x.weight, 0) || 1;
  return sorted.map((x) => ({ boneIndex: x.boneIndex, weight: x.weight / sum }));
}

function buildFeatherBlade(
  rootPos: THREE.Vector3,
  tipPos: THREE.Vector3,
  width: number,
  thickness: number,
  archHeight: number,
  faceNormal: THREE.Vector3,
  weightsRoot: BoneWeightSample[],
  weightsTip: BoneWeightSample[],
  curveSide = 0,
  radialSegments = 16,
  tipSharpness = 0.14,
): THREE.BufferGeometry {
  const dir = tipPos.clone().sub(rootPos);
  const len = Math.max(0.02, dir.length());
  const fwd = dir.clone().normalize();
  let nrm = faceNormal.clone().normalize();
  if (Math.abs(nrm.dot(fwd)) > 0.92) {
    nrm = new THREE.Vector3(0, 1, 0).cross(fwd);
    if (nrm.lengthSq() < 1e-4) nrm.set(0, 0, 1);
    nrm.normalize();
  }
  const side = new THREE.Vector3().crossVectors(fwd, nrm).normalize();

  const stations = [
    { t: 0.0, wMul: 0.42, thMul: 0.92, lift: 0.0, sw: 0.0 },
    { t: 0.18, wMul: 0.82, thMul: 1.0, lift: 0.48 * archHeight, sw: 0.25 * curveSide },
    { t: 0.46, wMul: 1.0, thMul: 0.90, lift: 0.95 * archHeight, sw: 0.72 * curveSide },
    { t: 0.72, wMul: 0.90, thMul: 0.68, lift: 0.82 * archHeight, sw: 0.95 * curveSide },
    { t: 0.90, wMul: 0.56, thMul: 0.42, lift: 0.35 * archHeight, sw: 0.55 * curveSide },
    { t: 1.0, wMul: tipSharpness, thMul: 0.18, lift: 0.0, sw: 0.0 },
  ];

  const rings: LoftRing[] = stations.map((st) => {
    const center = rootPos
      .clone()
      .lerp(tipPos, st.t)
      .addScaledVector(nrm, st.lift * len)
      .addScaledVector(side, st.sw * len);
    return {
      center,
      rx: Math.max(0.004, width * 0.5 * st.wMul),
      ry: Math.max(0.003, thickness * 0.5 * st.thMul),
      forward: fwd,
      up: nrm,
      weights: blendWeights(weightsRoot, weightsTip, st.t),
    };
  });

  const geo = buildLoftedMesh(rings, { radialSegments, capStart: true, capEnd: true });
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const uOrig = uv.getX(i);
    const vOrig = uv.getY(i);
    const vCentered = 0.5 + 0.46 * Math.cos(uOrig * Math.PI * 2);
    uv.setXY(i, THREE.MathUtils.clamp(vOrig, 0.01, 0.99), THREE.MathUtils.clamp(vCentered, 0.02, 0.98));
  }
  uv.needsUpdate = true;
  return geo;
}


function buildEllipsoid(
  rx: number,
  ry: number,
  rz: number,
  center: [number, number, number],
  weights: BoneWeightSample[],
  wSeg = 20,
  hSeg = 14,
): THREE.BufferGeometry {
  const cx = center[0], cy = center[1], cz = center[2];
  return buildSculptedEllipsoid(
    rx,
    ry,
    rz,
    wSeg,
    hSeg,
    (pt) => { pt.x += cx; pt.y += cy; pt.z += cz; },
    () => weights,
  );
}

function buildDiamondGem(radius: number, height: number, center: THREE.Vector3, euler: [number, number, number], weights: BoneWeightSample[]): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(radius, 0);
  geo.scale(0.86, height / (radius * 2), 0.52);
  geo.rotateX(euler[0]);
  geo.rotateY(euler[1]);
  geo.rotateZ(euler[2]);
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

function buildScaledTorus(
  major: number,
  tube: number,
  center: THREE.Vector3,
  euler: [number, number, number],
  weights: BoneWeightSample[],
  scaleXYZ: [number, number, number] = [1, 1, 1],
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(major, tube, 14, 40, arc);
  geo.scale(scaleXYZ[0], scaleXYZ[1], scaleXYZ[2]);
  geo.rotateX(euler[0]);
  geo.rotateY(euler[1]);
  geo.rotateZ(euler[2]);
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

function buildGarudaSkeleton(S: number): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
} {
  const bonesByName = new Map<GarudaBoneName, THREE.Bone>();
  const worldPos = new Map<GarudaBoneName, THREE.Vector3>();
  const bones: THREE.Bone[] = [];

  const mkBone = (
    name: GarudaBoneName,
    parentName: GarudaBoneName | null,
    wx: number,
    wy: number,
    wz: number,
  ) => {
    const b = new THREE.Bone();
    b.name = name;
    const w = new THREE.Vector3(wx * S, wy * S, wz * S);
    worldPos.set(name, w);
    if (parentName) {
      const p = bonesByName.get(parentName)!;
      const pw = worldPos.get(parentName)!;
      b.position.copy(w).sub(pw);
      p.add(b);
    } else {
      b.position.copy(w);
    }
    bonesByName.set(name, b);
    bones.push(b);
    return b;
  };

  mkBone('Root', null, 0, 0, 0);
  mkBone('Pelvis', 'Root', 0, 0.34, -0.02);
  mkBone('Spine_01', 'Pelvis', 0, 0.45, 0.01);
  mkBone('Spine_02', 'Spine_01', 0, 0.56, 0.02);
  mkBone('Neck', 'Spine_02', 0, 0.65, 0.03);
  mkBone('Head', 'Neck', 0, 0.84, 0.05);
  mkBone('Jaw', 'Head', 0, 0.77, 0.25);

  mkBone('Tail_01', 'Pelvis', 0, 0.30, -0.14);
  mkBone('Tail_02', 'Tail_01', 0, 0.34, -0.28);
  mkBone('Tail_03', 'Tail_02', 0, 0.40, -0.42);
  mkBone('Tail_Tip', 'Tail_03', 0, 0.47, -0.56);

  mkBone('Front_Leg_L', 'Spine_02', 0.20, 0.53, 0.04);
  mkBone('Front_Leg_R', 'Spine_02', -0.20, 0.53, 0.04);

  mkBone('Hind_Leg_L', 'Pelvis', 0.115, 0.29, 0.01);
  mkBone('Hind_Leg_R', 'Pelvis', -0.115, 0.29, 0.01);

  mkBone('Wing_Root_L', 'Spine_02', 0.15, 0.54, -0.10);
  mkBone('Wing_Mid_L', 'Wing_Root_L', 0.40, 0.74, -0.20);
  mkBone('Wing_Tip_L', 'Wing_Mid_L', 0.69, 1.09, -0.26);

  mkBone('Wing_Root_R', 'Spine_02', -0.15, 0.54, -0.10);
  mkBone('Wing_Mid_R', 'Wing_Root_R', -0.40, 0.74, -0.20);
  mkBone('Wing_Tip_R', 'Wing_Mid_R', -0.69, 1.09, -0.26);

  const rootBone = bonesByName.get('Root')!;
  rootBone.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  return { rootBone, bones, skeleton };
}

function makeSkinnedMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  skeleton: THREE.Skeleton,
  castShadow = true,
): THREE.SkinnedMesh {
  const m = new THREE.SkinnedMesh(geo, mat);
  m.name = name;
  m.castShadow = castShadow;
  m.receiveShadow = true;
  m.bind(skeleton);
  return m;
}

function buildGarudaStage(cfg: GarudaStageConfig): {
  rootGroup: THREE.Group;
  clips: THREE.AnimationClip[];
} {
  const S = cfg.bodyScale;
  const W = cfg.wingSpanMul;
  const C = cfg.crestMul;

  // Wrapper ensuring every LoftRing radius scales proportionally with bodyScale
  const loftS = (rings: LoftRing[], opts: Parameters<typeof buildLoftedMesh>[1] = {}) => {
    const scaled = rings.map((r) => ({ ...r, rx: r.rx * S, ry: r.ry * S }));
    return buildLoftedMesh(scaled, opts);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);

  const rootGroup = new THREE.Group();
  rootGroup.name = 'Garuda_Cilik_Root';

  const { rootBone, skeleton } = buildGarudaSkeleton(S);
  rootGroup.add(rootBone);

  // ---- PBR MATERIALS ----
  const whiteTex = bakeDovePlumageTextures(512);
  const whitePlumageMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Plumage_White',
    map: whiteTex.map,
    normalMap: whiteTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: whiteTex.roughnessMap,
    aoMap: whiteTex.aoMap,
    aoMapIntensity: 0.35,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
  });

  const crimsonFeatherTex = bakeGarudaFeatherTextures(512, ['#450A0A', '#7F1D1D', '#B91C1C', '#DC2626']);
  const crimsonFeatherMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Feathers_Crimson',
    map: crimsonFeatherTex.map,
    normalMap: crimsonFeatherTex.normalMap,
    normalScale: new THREE.Vector2(0.62, 0.62),
    roughnessMap: crimsonFeatherTex.roughnessMap,
    emissiveMap: crimsonFeatherTex.emissiveMap,
    emissive: new THREE.Color('#7F1D1D'),
    emissiveIntensity: 0.08,
    roughness: 0.46,
    metalness: 0.06,
  });

  const scarletTipTex = bakeGarudaFeatherTextures(512, ['#7F1D1D', '#B91C1C', '#DC2626', '#FCA5A5']);
  const scarletAccentMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Feathers_Scarlet_White',
    map: scarletTipTex.map,
    normalMap: scarletTipTex.normalMap,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: scarletTipTex.roughnessMap,
    roughness: 0.44,
    metalness: 0.05,
  });

  const whiteFeatherTex = bakeGarudaFeatherTextures(512, ['#E2E8F0', '#F8FAFC', '#FFFFFF', '#FFFBEB']);
  const whiteFeatherMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Feathers_Covert_White',
    map: whiteFeatherTex.map,
    normalMap: whiteFeatherTex.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: whiteFeatherTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.02,
  });

  const goldTex = bakeGoldArmorTextures(256);
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Armor_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.88,
  });

  const redArmorTex = bakeGarudaCrimsonArmorTextures(256);
  const redArmorMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Armor_Crimson',
    map: redArmorTex.map,
    normalMap: redArmorTex.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: redArmorTex.roughnessMap,
    roughness: 0.28,
    metalness: 0.48,
  });

  const beakTex = bakeGarudaBeakTalonTextures(256);
  const beakMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Beak_Talons_Gold',
    map: beakTex.map,
    normalMap: beakTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: beakTex.roughnessMap,
    roughness: 0.34,
    metalness: 0.14,
  });

  const talonClawMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Claw_Obsidian',
    color: new THREE.Color('#2D1B10'),
    roughness: 0.22,
    metalness: 0.25,
  });

  const eyeTex = bakeGarudaAmberEyeTextures(512);
  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Eyes_Amber',
    map: eyeTex.map,
    emissiveMap: eyeTex.emissiveMap,
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: 0.85,
    roughness: 0.05,
    metalness: 0.06,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Eyelashes_Espresso',
    color: new THREE.Color('#1F0F0A'),
    roughness: 0.42,
    metalness: 0.04,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Mouth_Inner',
    color: new THREE.Color('#6B1421'),
    roughness: 0.78,
    metalness: 0.0,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Tongue_Coral',
    color: new THREE.Color('#F43F5E'),
    roughness: 0.58,
    metalness: 0.0,
  });

  const cyanGemTex = bakeCrystalTextures(128, {
    highlight: '#E0F2FE',
    primary: '#38BDF8',
    deep: '#0284C7',
  });
  const cyanGemMat = new THREE.MeshStandardMaterial({
    name: 'Garuda_Gem_Cyan',
    map: cyanGemTex.map,
    emissiveMap: cyanGemTex.emissiveMap,
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: 1.15,
    roughness: 0.12,
    metalness: 0.22,
  });

  // =========================================================
  // 1. WHITE PLUMAGE BODY (Torso, Neck, Head, Cheek Fluffs, Thighs, Rump)
  // =========================================================
  const bodyParts: THREE.BufferGeometry[] = [];

  // Torso (plump cute heroic eagle chick body)
  bodyParts.push(
    loftS(
      [
        { center: v(0, 0.25, -0.04), rx: 0.135, ry: 0.125, weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.34, -0.02), rx: 0.185, ry: 0.165, weights: [bw('Pelvis', 0.8), bw('Spine_01', 0.2)] },
        { center: v(0, 0.45, 0.01), rx: 0.205, ry: 0.185, weights: [bw('Pelvis', 0.25), bw('Spine_01', 0.6), bw('Spine_02', 0.15)] },
        { center: v(0, 0.56, 0.02), rx: 0.195, ry: 0.175, weights: [bw('Spine_01', 0.2), bw('Spine_02', 0.7), bw('Neck', 0.1)] },
        { center: v(0, 0.66, 0.03), rx: 0.150, ry: 0.135, weights: [bw('Spine_02', 0.2), bw('Neck', 0.65), bw('Head', 0.15)] },
        { center: v(0, 0.74, 0.04), rx: 0.130, ry: 0.120, weights: [bw('Neck', 0.35), bw('Head', 0.65)] },
      ],
      { radialSegments: 28, capStart: true, capEnd: true },
    ),
  );

  // Cute round chibi head
  const headGeo = buildEllipsoid(0.305 * S, 0.268 * S, 0.285 * S, [0, 0.855 * S, 0.055 * S], [bw('Head', 0.92), bw('Neck', 0.08)], 32, 24);
  bodyParts.push(headGeo);

  // Soft plush side cheek puffs + fluffy neck ruff collar
  for (const sgn of [-1, 1] as const) {
    bodyParts.push(
      buildEllipsoid(
        0.105 * S,
        0.082 * S,
        0.110 * S,
        [sgn * 0.188 * S, 0.768 * S, 0.122 * S],
        [bw('Head', 0.94), bw('Neck', 0.06)],
        20,
        16,
      ),
    );
    // Lower fluffy cheek tuft feather
    bodyParts.push(
      buildFeatherBlade(
        v(sgn * 0.22, 0.76, 0.08),
        v(sgn * 0.38, 0.73, -0.08),
        0.095 * S,
        0.048 * S,
        0.09,
        new THREE.Vector3(0, 0.2, 1),
        [bw('Head', 0.95), bw('Neck', 0.05)],
        [bw('Head', 1.0)],
        sgn * 0.04,
      ),
    );
    bodyParts.push(
      buildFeatherBlade(
        v(sgn * 0.21, 0.73, 0.06),
        v(sgn * 0.34, 0.68, -0.05),
        0.075 * S,
        0.038 * S,
        0.07,
        new THREE.Vector3(0, 0.2, 1),
        [bw('Head', 0.95), bw('Neck', 0.05)],
        [bw('Head', 1.0)],
        sgn * 0.03,
      ),
    );
    // Fluffy feathered thigh bulbs (Hind_Leg_L/R)
    const hindBone: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    bodyParts.push(
      buildEllipsoid(
        0.098 * S,
        0.115 * S,
        0.102 * S,
        [sgn * 0.115 * S, 0.265 * S, 0.01 * S],
        [bw(hindBone, 0.72), bw('Pelvis', 0.28)],
        20,
        16,
      ),
    );
    // Thigh lower feather cuff
    bodyParts.push(
      buildEllipsoid(
        0.078 * S,
        0.062 * S,
        0.078 * S,
        [sgn * 0.115 * S, 0.195 * S, 0.01 * S],
        [bw(hindBone, 0.88), bw('Pelvis', 0.12)],
        18,
        14,
      ),
    );

    // Cute plump chibi feathered arms tucked heroically at sides (Front_Leg_L/R)
    const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    bodyParts.push(
      loftS(
        [
          { center: v(sgn * 0.165, 0.54, 0.03), rx: 0.070, ry: 0.070, forward: new THREE.Vector3(sgn * 0.75, -0.5, 0.35), weights: [bw(armBone, 0.55), bw('Spine_02', 0.45)] },
          { center: v(sgn * 0.255, 0.47, 0.08), rx: 0.062, ry: 0.058, forward: new THREE.Vector3(sgn * 0.65, -0.55, 0.5), weights: [bw(armBone, 0.88), bw('Spine_02', 0.12)] },
          { center: v(sgn * 0.295, 0.39, 0.135), rx: 0.056, ry: 0.052, forward: new THREE.Vector3(sgn * 0.35, -0.7, 0.6), weights: [bw(armBone, 1.0)] },
          { center: v(sgn * 0.285, 0.34, 0.165), rx: 0.050, ry: 0.044, forward: new THREE.Vector3(sgn * 0.1, -0.75, 0.65), weights: [bw(armBone, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // 3 tiny chibi feathered fingers curled gently on each hand
    for (let f = -1; f <= 1; f++) {
      bodyParts.push(
        buildEllipsoid(
          0.022 * S,
          0.028 * S,
          0.024 * S,
          [sgn * (0.275 + f * 0.018) * S, 0.325 * S, (0.175 + (1 - Math.abs(f)) * 0.014) * S],
          [bw(armBone, 1.0)],
          10,
          8,
        ),
      );
    }

    // Fluffy shoulder wing socket pad (hides wing root seam from every angle!)
    const wingBone: GarudaBoneName = sgn > 0 ? 'Wing_Root_L' : 'Wing_Root_R';
    bodyParts.push(
      buildEllipsoid(
        0.105 * S,
        0.105 * S,
        0.115 * S,
        [sgn * 0.155 * S, 0.555 * S, -0.095 * S],
        [bw(wingBone, 0.48), bw('Spine_02', 0.52)],
        18,
        14,
      ),
    );
  }

  // Fluffy white rump / tail socket tuft (completely seals tail base to pelvis!)
  bodyParts.push(
    buildEllipsoid(
      0.145 * S,
      0.115 * S,
      0.125 * S,
      [0, 0.315 * S, -0.145 * S],
      [bw('Pelvis', 0.52), bw('Tail_01', 0.48)],
      20,
      16,
    ),
  );

  // Overlapping soft white neck ruff tufts wrapping around front & sides of neckline
  for (let i = -3; i <= 3; i++) {
    const ang = i * 0.42;
    const rx = Math.sin(ang) * 0.165;
    const rz = Math.cos(ang) * 0.160 + 0.02;
    bodyParts.push(
      buildFeatherBlade(
        v(rx * 0.85, 0.675, rz * 0.85),
        v(rx * 1.18, 0.575, rz * 1.25),
        0.090 * S,
        0.044 * S,
        0.12,
        new THREE.Vector3(Math.sin(ang), 0.18, Math.cos(ang)),
        [bw('Neck', 0.55), bw('Spine_02', 0.45)],
        [bw('Spine_02', 0.72), bw('Neck', 0.28)],
        0,
        12,
        0.22,
      ),
    );
  }

  // Lower snowy-white belly/chest fluff peeking softly around bottom of armor
  bodyParts.push(
    buildEllipsoid(
      0.165 * S,
      0.105 * S,
      0.135 * S,
      [0, 0.365 * S, 0.045 * S],
      [bw('Pelvis', 0.72), bw('Spine_01', 0.28)],
      20,
      14,
    ),
  );

  rootGroup.add(makeSkinnedMesh('Garuda_Body_Plumage', mergeSkinnedGeometries(bodyParts), whitePlumageMat, skeleton));

  // =========================================================
  // 2. FIERY CRIMSON HEAD CREST + CHEEK TUFTS + LAYERED WINGS + TAIL
  // =========================================================
  const crimsonParts: THREE.BufferGeometry[] = [];
  const scarletAccentParts: THREE.BufferGeometry[] = [];
  const whiteFeatherParts: THREE.BufferGeometry[] = [];

  // Solid plush crown base anchoring the entire crest plume seamlessly into the scalp
  crimsonParts.push(
    loftS(
      [
        { center: v(0, 1.03, 0.19), rx: 0.115, ry: 0.068, forward: new THREE.Vector3(0, 0.45, -1), weights: [bw('Head', 0.95), bw('Neck', 0.05)] },
        { center: v(0, 1.12, 0.05), rx: 0.125, ry: 0.088, forward: new THREE.Vector3(0, 0.15, -1), weights: [bw('Head', 1.0)] },
        { center: v(0, 1.10, -0.13), rx: 0.105, ry: 0.072, forward: new THREE.Vector3(0, -0.25, -1), weights: [bw('Head', 1.0)] },
        { center: v(0, 1.01, -0.25), rx: 0.055, ry: 0.042, forward: new THREE.Vector3(0, -0.55, -1), weights: [bw('Head', 1.0)] },
      ],
      { radialSegments: 18, capStart: true, capEnd: true },
    ),
  );

  // Head Crest (lush tightly overlapping fiery crimson blades sweeping back smoothly)
  const crestBlades: Array<{
    rx: number;
    ry: number;
    rz: number;
    tx: number;
    ty: number;
    tz: number;
    w: number;
    th: number;
    arch: number;
    mat: 'crimson' | 'scarlet' | 'white';
  }> = [
    // Tall bold central plume
    { rx: 0, ry: 1.08, rz: 0.16, tx: 0, ty: 1.40 * C, tz: -0.16, w: 0.21, th: 0.092, arch: 0.20, mat: 'crimson' },
    { rx: 0, ry: 1.06, rz: 0.05, tx: 0, ty: 1.32 * C, tz: -0.29, w: 0.20, th: 0.086, arch: 0.18, mat: 'crimson' },
    { rx: 0, ry: 1.02, rz: -0.05, tx: 0, ty: 1.21 * C, tz: -0.35, w: 0.19, th: 0.078, arch: 0.16, mat: 'crimson' },
    // Crisp white inner crest highlight plumes nestled snugly beside center
    { rx: 0.05, ry: 1.08, rz: 0.14, tx: 0.11, ty: 1.30 * C, tz: -0.11, w: 0.125, th: 0.056, arch: 0.15, mat: 'white' },
    { rx: -0.05, ry: 1.08, rz: 0.14, tx: -0.11, ty: 1.30 * C, tz: -0.11, w: 0.125, th: 0.056, arch: 0.15, mat: 'white' },
    // Thick lush crimson side crest spikes (L & R)
    { rx: 0.09, ry: 1.05, rz: 0.12, tx: 0.22, ty: 1.29 * C, tz: -0.17, w: 0.165, th: 0.074, arch: 0.15, mat: 'crimson' },
    { rx: -0.09, ry: 1.05, rz: 0.12, tx: -0.22, ty: 1.29 * C, tz: -0.17, w: 0.165, th: 0.074, arch: 0.15, mat: 'crimson' },
    // Swept rear nape crest feathers filling back of head cleanly
    { rx: 0.11, ry: 1.01, rz: 0.02, tx: 0.23, ty: 1.17 * C, tz: -0.28, w: 0.155, th: 0.068, arch: 0.14, mat: 'scarlet' },
    { rx: -0.11, ry: 1.01, rz: 0.02, tx: -0.23, ty: 1.17 * C, tz: -0.28, w: 0.155, th: 0.068, arch: 0.14, mat: 'scarlet' },
    { rx: 0, ry: 0.99, rz: -0.08, tx: 0, ty: 1.09 * C, tz: -0.34, w: 0.175, th: 0.076, arch: 0.14, mat: 'crimson' },
    // Bold forward flame tuft right behind forehead diadem
    { rx: 0.02, ry: 1.09, rz: 0.22, tx: 0.04, ty: 1.26 * C, tz: 0.06, w: 0.135, th: 0.062, arch: 0.16, mat: 'crimson' },
    { rx: -0.05, ry: 1.09, rz: 0.20, tx: -0.09, ty: 1.23 * C, tz: 0.03, w: 0.120, th: 0.054, arch: 0.14, mat: 'scarlet' },
  ];

  for (const cb of crestBlades) {
    const g = buildFeatherBlade(
      v(cb.rx, cb.ry, cb.rz),
      v(cb.tx, cb.ty, cb.tz),
      cb.w * S,
      cb.th * S,
      cb.arch,
      new THREE.Vector3(cb.rx * 0.45, 0.78, 0.60),
      [bw('Head', 0.92), bw('Neck', 0.08)],
      [bw('Head', 1.0)],
      0,
      14,
      0.14,
    );
    if (cb.mat === 'crimson') crimsonParts.push(g);
    else if (cb.mat === 'scarlet') scarletAccentParts.push(g);
    else whiteFeatherParts.push(g);
  }

    // Swept Cheek / Ear Feather Tufts (both sides, fierce-yet-cute layered crimson & white)
  for (const sgn of [-1, 1] as const) {
    crimsonParts.push(
      buildFeatherBlade(
        v(sgn * 0.23, 0.89, 0.08),
        v(sgn * 0.45, 1.01, -0.10),
        0.105 * S,
        0.046 * S,
        0.13,
        new THREE.Vector3(0, 0.25, 1),
        [bw('Head', 0.96), bw('Neck', 0.04)],
        [bw('Head', 1.0)],
        sgn * 0.06,
      ),
    );
    scarletAccentParts.push(
      buildFeatherBlade(
        v(sgn * 0.24, 0.84, 0.08),
        v(sgn * 0.44, 0.91, -0.12),
        0.092 * S,
        0.042 * S,
        0.11,
        new THREE.Vector3(0, 0.25, 1),
        [bw('Head', 0.96), bw('Neck', 0.04)],
        [bw('Head', 1.0)],
        sgn * 0.05,
      ),
    );
    whiteFeatherParts.push(
      buildFeatherBlade(
        v(sgn * 0.23, 0.81, 0.08),
        v(sgn * 0.39, 0.83, -0.10),
        0.082 * S,
        0.036 * S,
        0.09,
        new THREE.Vector3(0, 0.25, 1),
        [bw('Head', 0.96), bw('Neck', 0.04)],
        [bw('Head', 1.0)],
        sgn * 0.04,
      ),
    );
  }

  // ---- BROAD LUSH LAYERED CRIMSON & WHITE GARUDA WINGS (Wing_Root / Wing_Mid / Wing_Tip) ----
  for (const sgn of [-1, 1] as const) {
    const wRoot: GarudaBoneName = sgn > 0 ? 'Wing_Root_L' : 'Wing_Root_R';
    const wMid: GarudaBoneName = sgn > 0 ? 'Wing_Mid_L' : 'Wing_Mid_R';
    const wTip: GarudaBoneName = sgn > 0 ? 'Wing_Tip_L' : 'Wing_Tip_R';

    // Thick sculpted wing leading-edge arm core (solid silhouette from side & back!)
    crimsonParts.push(
      loftS(
        [
          { center: v(sgn * 0.15, 0.55, -0.11), rx: 0.054, ry: 0.044, forward: new THREE.Vector3(sgn * 0.75, 0.50, -0.25), weights: [bw(wRoot, 0.75), bw('Spine_02', 0.25)] },
          { center: v(sgn * 0.30 * W, 0.66 * W, -0.16), rx: 0.044, ry: 0.034, forward: new THREE.Vector3(sgn * 0.72, 0.62, -0.20), weights: [bw(wRoot, 0.45), bw(wMid, 0.55)] },
          { center: v(sgn * 0.46 * W, 0.82 * W, -0.21), rx: 0.034, ry: 0.026, forward: new THREE.Vector3(sgn * 0.65, 0.70, -0.16), weights: [bw(wMid, 0.72), bw(wTip, 0.28)] },
          { center: v(sgn * 0.58 * W, 0.99 * W, -0.24), rx: 0.022, ry: 0.018, forward: new THREE.Vector3(sgn * 0.55, 0.80, -0.12), weights: [bw(wMid, 0.22), bw(wTip, 0.78)] },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );

    // Inner wing structural fan web pad (eliminates any hollow gaps between feathers!)
    crimsonParts.push(
      buildFeatherBlade(
        v(sgn * 0.18 * W, 0.55, -0.12),
        v(sgn * 0.64 * W, 0.86 * W, -0.24),
        0.38 * S * W,
        0.068 * S,
        0.06,
        new THREE.Vector3(sgn * -0.12, 0.06, 1),
        [bw(wRoot, 0.65), bw(wMid, 0.35)],
        [bw(wMid, 0.55), bw(wTip, 0.45)],
        0,
        16,
        0.35,
      ),
    );

    // 8 Broad Sweeping Crimson Primary Flight Feathers fanned generously in an eagle arc
    const primaryFan: Array<{
      rx: number; ry: number; rz: number;
      tx: number; ty: number; tz: number;
      w: number; th: number;
    }> = [
      // Tall proud outer primary tips arching high above shoulders
      { rx: 0.44, ry: 0.82, rz: -0.20, tx: 0.82, ty: 1.38, tz: -0.32, w: 0.185, th: 0.056 },
      { rx: 0.40, ry: 0.76, rz: -0.19, tx: 0.91, ty: 1.21, tz: -0.29, w: 0.190, th: 0.056 },
      { rx: 0.36, ry: 0.70, rz: -0.17, tx: 0.93, ty: 1.03, tz: -0.26, w: 0.192, th: 0.056 },
      { rx: 0.32, ry: 0.65, rz: -0.16, tx: 0.89, ty: 0.87, tz: -0.23, w: 0.186, th: 0.054 },
      { rx: 0.28, ry: 0.60, rz: -0.15, tx: 0.81, ty: 0.72, tz: -0.20, w: 0.180, th: 0.052 },
      { rx: 0.25, ry: 0.56, rz: -0.14, tx: 0.71, ty: 0.59, tz: -0.18, w: 0.172, th: 0.050 },
      { rx: 0.21, ry: 0.52, rz: -0.13, tx: 0.59, ty: 0.48, tz: -0.16, w: 0.164, th: 0.048 },
      { rx: 0.17, ry: 0.49, rz: -0.12, tx: 0.46, ty: 0.39, tz: -0.14, w: 0.152, th: 0.046 },
    ];
    primaryFan.forEach((pf, i) => {
      const f = i / (primaryFan.length - 1);
      const wRootMix =
        f < 0.32
          ? [bw(wMid, 0.45), bw(wTip, 0.55)]
          : f < 0.68
            ? [bw(wRoot, 0.38), bw(wMid, 0.62)]
            : [bw(wRoot, 0.80), bw('Spine_02', 0.20)];
      const wTipMix =
        f < 0.42
          ? [bw(wTip, 0.88), bw(wMid, 0.12)]
          : f < 0.75
            ? [bw(wMid, 0.84), bw(wRoot, 0.16)]
            : [bw(wRoot, 0.80), bw('Spine_02', 0.20)];

      crimsonParts.push(
        buildFeatherBlade(
          v(sgn * pf.rx * W, pf.ry * (0.94 + 0.06 * W), pf.rz),
          v(sgn * pf.tx * W, pf.ty * (0.94 + 0.06 * W), pf.tz),
          pf.w * S,
          pf.th * S,
          0.08,
          new THREE.Vector3(sgn * -0.12, 0.06, 1),
          wRootMix,
          wTipMix,
          sgn * 0.035,
          16,
          0.14,
        ),
      );
    });

    // 6 Lush Mid Scarlet Secondary Coverts (dense overlapping feather rows front & back)
    for (let i = 0; i < 6; i++) {
      const f = i / 5;
      const rx = sgn * (0.19 + (1 - f) * 0.19) * W;
      const ry = 0.51 + (1 - f) * 0.24 * W;
      const rz = -0.11 - (1 - f) * 0.06;

      const tipX = sgn * (0.40 + (1 - f) * 0.30 + Math.sin(f * Math.PI) * 0.06) * W;
      const tipY = 0.43 + (1 - f) * 0.58 * W;
      const tipZ = -0.17 - (1 - f) * 0.08;

      const wRootMix = [bw(wRoot, 0.60 - (1 - f) * 0.26), bw(wMid, 0.40 + (1 - f) * 0.26)];
      const wTipMix = f < 0.48 ? [bw(wMid, 0.72), bw(wTip, 0.28)] : [bw(wRoot, 0.62), bw(wMid, 0.38)];

      scarletAccentParts.push(
        buildFeatherBlade(
          v(rx, ry, rz + 0.032),
          v(tipX, tipY, tipZ + 0.032),
          0.162 * S,
          0.052 * S,
          0.09,
          new THREE.Vector3(sgn * -0.10, 0.08, 1),
          wRootMix,
          wTipMix,
          sgn * 0.025,
          14,
          0.16,
        ),
      );
      scarletAccentParts.push(
        buildFeatherBlade(
          v(rx, ry, rz - 0.032),
          v(tipX * 0.94, tipY * 0.96, tipZ - 0.032),
          0.158 * S,
          0.050 * S,
          0.08,
          new THREE.Vector3(sgn * 0.10, 0.08, -1),
          wRootMix,
          wTipMix,
          sgn * 0.025,
          12,
          0.18,
        ),
      );
    }

    // 5 Fluffy Snowy-White Shoulder Coverts (crisp Garuda red-over-white wing base!)
    for (let i = 0; i < 5; i++) {
      const f = i / 4;
      const rx = sgn * (0.15 + (1 - f) * 0.15) * W;
      const ry = 0.53 + (1 - f) * 0.15 * W;
      const rz = -0.09 - (1 - f) * 0.04;

      const tipX = sgn * (0.31 + (1 - f) * 0.21 + Math.sin(f * Math.PI) * 0.04) * W;
      const tipY = 0.45 + (1 - f) * 0.40 * W;
      const tipZ = -0.13 - (1 - f) * 0.05;

      whiteFeatherParts.push(
        buildFeatherBlade(
          v(rx, ry, rz + 0.052),
          v(tipX, tipY, tipZ + 0.052),
          0.145 * S,
          0.054 * S,
          0.10,
          new THREE.Vector3(0, 0.12, 1),
          [bw(wRoot, 0.72), bw('Spine_02', 0.28)],
          [bw(wRoot, 0.45), bw(wMid, 0.55)],
          sgn * 0.02,
          12,
          0.20,
        ),
      );
      whiteFeatherParts.push(
        buildFeatherBlade(
          v(rx, ry, rz - 0.052),
          v(tipX * 0.94, tipY * 0.96, tipZ - 0.052),
          0.140 * S,
          0.052 * S,
          0.09,
          new THREE.Vector3(0, 0.12, -1),
          [bw(wRoot, 0.72), bw('Spine_02', 0.28)],
          [bw(wRoot, 0.45), bw(wMid, 0.55)],
          sgn * 0.02,
          12,
          0.20,
        ),
      );
    }
  }

    // ---- SEAMLESS FANNED CRIMSON & WHITE TAIL (Tail_01 -> Tail_Tip pointing -Z) ----
  // Buried structural tail root stem directly inside rear pelvis -> zero floating seam!
  crimsonParts.push(
    loftS(
      [
        { center: v(0, 0.340, -0.14), rx: 0.054, ry: 0.036, forward: new THREE.Vector3(0, 0.22, -1), weights: [bw('Pelvis', 0.65), bw('Tail_01', 0.35)] },
        { center: v(0, 0.355, -0.21), rx: 0.050, ry: 0.032, forward: new THREE.Vector3(0, 0.28, -1), weights: [bw('Pelvis', 0.25), bw('Tail_01', 0.65), bw('Tail_02', 0.10)] },
        { center: v(0, 0.388, -0.31), rx: 0.038, ry: 0.024, forward: new THREE.Vector3(0, 0.35, -1), weights: [bw('Tail_01', 0.25), bw('Tail_02', 0.60), bw('Tail_03', 0.15)] },
      ],
      { radialSegments: 14, capStart: true, capEnd: true },
    ),
  );

  // 7 Fanned Tail Feathers (long center crimson -> shorter layered white/scarlet outer fans)
  const tailFan = [
    { ang: 0.0, len: 0.48, yLift: 0.26, w: 0.145, mat: 'crimson' as const },
    { ang: 0.28, len: 0.44, yLift: 0.22, w: 0.132, mat: 'crimson' as const },
    { ang: -0.28, len: 0.44, yLift: 0.22, w: 0.132, mat: 'crimson' as const },
    { ang: 0.56, len: 0.38, yLift: 0.17, w: 0.120, mat: 'scarlet' as const },
    { ang: -0.56, len: 0.38, yLift: 0.17, w: 0.120, mat: 'scarlet' as const },
    { ang: 0.80, len: 0.31, yLift: 0.12, w: 0.108, mat: 'white' as const },
    { ang: -0.80, len: 0.31, yLift: 0.12, w: 0.108, mat: 'white' as const },
  ];
  for (const tf of tailFan) {
    const rootPos = v(Math.sin(tf.ang) * 0.048, 0.335, -0.16);
    const tipPos = v(
      Math.sin(tf.ang) * (tf.len * 0.78),
      0.32 + tf.yLift,
      -0.14 - Math.cos(tf.ang) * tf.len,
    );
    const g = buildFeatherBlade(
      rootPos,
      tipPos,
      tf.w * S,
      0.042 * S,
      0.13,
      new THREE.Vector3(Math.sin(tf.ang) * 0.25, 0.92, 0.28),
      [bw('Pelvis', 0.28), bw('Tail_01', 0.72)],
      [bw('Tail_02', 0.22), bw('Tail_03', 0.42), bw('Tail_Tip', 0.36)],
      0,
      14,
      0.13,
    );
    if (tf.mat === 'crimson') crimsonParts.push(g);
    else if (tf.mat === 'scarlet') scarletAccentParts.push(g);
    else whiteFeatherParts.push(g);
  }
  // Upper snowy-white fluffy tail-covert fan layer overlapping base
  for (const ang of [-0.36, 0, 0.36]) {
    whiteFeatherParts.push(
      buildFeatherBlade(
        v(Math.sin(ang) * 0.04, 0.335, -0.13),
        v(Math.sin(ang) * 0.16, 0.42, -0.34),
        0.105 * S,
        0.042 * S,
        0.14,
        new THREE.Vector3(0, 0.92, 0.3),
        [bw('Pelvis', 0.55), bw('Tail_01', 0.45)],
        [bw('Tail_01', 0.35), bw('Tail_02', 0.65)],
        0,
        12,
        0.20,
      ),
    );
  }

  rootGroup.add(makeSkinnedMesh('Garuda_Wings_Crest_Tail_Crimson', mergeSkinnedGeometries(crimsonParts), crimsonFeatherMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Garuda_Feather_Accents_Scarlet', mergeSkinnedGeometries(scarletAccentParts), scarletAccentMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Garuda_Feather_Coverts_White', mergeSkinnedGeometries(whiteFeatherParts), whiteFeatherMat, skeleton));

  // =========================================================
  // 3. EXPRESSIVE EYES + EYELASHES + BROWS + WORKING BLINK EYELIDS
  // =========================================================
  const eyeParts: THREE.BufferGeometry[] = [];
  const lashParts: THREE.BufferGeometry[] = [];
  const eyeY = 0.855;
  const eyeZ = 0.258;
  const eyeX = 0.132;
  const eyeR = 0.094;

  for (const sgn of [-1, 1] as const) {
    const eGeo = new THREE.SphereGeometry(eyeR * S, 28, 22);
    // Rotate so UV center (u=0.5, v=0.5) faces squarely forward (+Z)
    eGeo.rotateY(-Math.PI / 2);
    // Flip UV v so glTF exported textures (flipY=false) place dark lash shadow on TOP and glowing amber-gold iris crescent on BOTTOM
    const eUv = eGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < eUv.count; i++) {
      eUv.setY(i, 1.0 - eUv.getY(i));
    }
    eUv.needsUpdate = true;
    eGeo.rotateY(sgn * 0.24);
    eGeo.rotateX(-0.02);
    eGeo.scale(0.95, 1.05, 0.68);
    eGeo.translate(sgn * eyeX * S, eyeY * S, eyeZ * S);
    skinStaticGeometry(eGeo, [bw('Head', 1.0)]);
    eyeParts.push(eGeo);

    // Bold dark espresso upper lash arch framing the big amber anime eye
    const lash = buildScaledTorus(
      (eyeR + 0.008) * S,
      0.0145 * S,
      v(sgn * eyeX, eyeY + 0.012, eyeZ + 0.018),
      [-0.12, sgn * 0.26, sgn > 0 ? 0.22 : 0.22],
      [bw('Head', 1.0)],
      [0.98, 1.06, 0.68],
      Math.PI * 0.92,
    );
    // Tilt slightly for fierce-cute heroic eagle expression
    lashParts.push(lash);

    // Outer wing-tip lash flick
    const flick = buildFeatherBlade(
      v(sgn * (eyeX + 0.072), eyeY + 0.045, eyeZ - 0.005),
      v(sgn * (eyeX + 0.118), eyeY + 0.072, eyeZ - 0.032),
      0.028 * S,
      0.014 * S,
      0.08,
      new THREE.Vector3(0, 0.2, 1),
      [bw('Head', 1.0)],
      [bw('Head', 1.0)],
      0,
      10,
      0.08,
    );
    lashParts.push(flick);

    // Expressive angled heroic crimson-espresso eyebrow ridge
    const brow = buildFeatherBlade(
      v(sgn * 0.068, eyeY + 0.095, eyeZ + 0.056),
      v(sgn * 0.195, eyeY + 0.132, eyeZ + 0.008),
      0.036 * S,
      0.020 * S,
      0.16,
      new THREE.Vector3(0, 0.25, 1),
      [bw('Head', 1.0)],
      [bw('Head', 1.0)],
      0,
      10,
      0.16,
    );
    lashParts.push(brow);
  }
  rootGroup.add(makeSkinnedMesh('Garuda_Eyes_Amber', mergeSkinnedGeometries(eyeParts), eyeMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Garuda_Eyelashes_Brows', mergeSkinnedGeometries(lashParts), lashMat, skeleton, false));

  // Working Blink morph target eyelids (thin curved white caps hidden above eye open, sweeping down on Blink=1)
  const lidBaseParts: THREE.BufferGeometry[] = [];
  const lidBlinkParts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1] as const) {
    const openGeo = new THREE.SphereGeometry((eyeR + 0.008) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.06);
    openGeo.scale(0.96, 1.06, 0.72);
    openGeo.rotateY(sgn * 0.26);
    openGeo.translate(sgn * eyeX * S, (eyeY + 0.016) * S, (eyeZ - 0.012) * S);
    skinStaticGeometry(openGeo, [bw('Head', 1.0)]);

    const closedGeo = new THREE.SphereGeometry((eyeR + 0.012) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    closedGeo.scale(0.96, 1.06, 0.72);
    closedGeo.rotateY(sgn * 0.26);
    closedGeo.rotateX(0.32);
    closedGeo.translate(sgn * eyeX * S, eyeY * S, eyeZ * S);
    skinStaticGeometry(closedGeo, [bw('Head', 1.0)]);

    lidBaseParts.push(openGeo);
    lidBlinkParts.push(closedGeo);
  }
  const lidGeo = mergeSkinnedGeometries(lidBaseParts);
  const lidClosedMerged = mergeSkinnedGeometries(lidBlinkParts);
  const blinkAttr = new THREE.Float32BufferAttribute(lidClosedMerged.getAttribute('position').array.slice(), 3);
  lidGeo.morphAttributes.position = [blinkAttr];
  (lidGeo as THREE.BufferGeometry & { morphTargetsRelative: boolean }).morphTargetsRelative = false;
  const eyelidMesh = makeSkinnedMesh('Garuda_Eyelids', lidGeo, whitePlumageMat, skeleton, false);
  eyelidMesh.morphTargetDictionary = { Blink: 0 };
  eyelidMesh.morphTargetInfluences = [0];
  rootGroup.add(eyelidMesh);

  // =========================================================
  // 4. GOLDEN HOOKED EAGLE BEAK + SMILING OPEN MOUTH (Jaw) + TALON FEET
  // =========================================================
  const beakFootParts: THREE.BufferGeometry[] = [];
  const clawParts: THREE.BufferGeometry[] = [];

  // Upper curved hooked golden eagle beak (Head bone)
  beakFootParts.push(
    loftS(
      [
        { center: v(0, 0.805, 0.270), rx: 0.072, ry: 0.056, forward: new THREE.Vector3(0, -0.05, 1), weights: [bw('Head', 1.0)] },
        { center: v(0, 0.802, 0.340), rx: 0.056, ry: 0.044, forward: new THREE.Vector3(0, -0.18, 1), weights: [bw('Head', 1.0)] },
        { center: v(0, 0.785, 0.398), rx: 0.036, ry: 0.028, forward: new THREE.Vector3(0, -0.45, 0.9), weights: [bw('Head', 1.0)] },
        { center: v(0, 0.752, 0.422), rx: 0.014, ry: 0.014, forward: new THREE.Vector3(0, -0.85, 0.52), weights: [bw('Head', 1.0)] },
      ],
      { radialSegments: 18, capStart: true, capEnd: true },
    ),
  );

  // Lower smiling golden beak (hinged on Jaw bone!)
  beakFootParts.push(
    loftS(
      [
        { center: v(0, 0.768, 0.258), rx: 0.058, ry: 0.028, forward: new THREE.Vector3(0, -0.22, 1), weights: [bw('Jaw', 0.85), bw('Head', 0.15)] },
        { center: v(0, 0.750, 0.320), rx: 0.044, ry: 0.020, forward: new THREE.Vector3(0, -0.25, 1), weights: [bw('Jaw', 1.0)] },
        { center: v(0, 0.736, 0.365), rx: 0.024, ry: 0.012, forward: new THREE.Vector3(0, -0.25, 1), weights: [bw('Jaw', 1.0)] },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );

  // Inner mouth cavity + cute coral tongue (Jaw bone)
  const mouthGeo = buildEllipsoid(0.044 * S, 0.026 * S, 0.048 * S, [0, 0.772 * S, 0.305 * S], [bw('Jaw', 0.72), bw('Head', 0.28)], 14, 12);
  rootGroup.add(makeSkinnedMesh('Garuda_Mouth_Inner', mouthGeo, mouthInnerMat, skeleton, false));
  const tongueGeo = buildEllipsoid(0.028 * S, 0.015 * S, 0.036 * S, [0, 0.758 * S, 0.322 * S], [bw('Jaw', 0.92), bw('Head', 0.08)], 14, 10);
  rootGroup.add(makeSkinnedMesh('Garuda_Tongue', tongueGeo, tongueMat, skeleton, false));

  // Eagle scaled ankles + sturdy 3-toed talons + rear hallux firmly grounded at minY ≈ 0.002m
  for (const sgn of [-1, 1] as const) {
    const hindBone: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const fx = sgn * 0.115;

    // Ankle/shank connecting feathered thigh directly into foot hub
    beakFootParts.push(
      loftS(
        [
          { center: v(fx, 0.205, 0.01), rx: 0.046, ry: 0.046, forward: new THREE.Vector3(0, -1, 0), weights: [bw(hindBone, 0.92), bw('Pelvis', 0.08)] },
          { center: v(fx, 0.115, 0.018), rx: 0.038, ry: 0.040, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hindBone, 1.0)] },
          { center: v(fx, 0.036, 0.030), rx: 0.048, ry: 0.042, forward: new THREE.Vector3(0, -1, 0.12), weights: [bw(hindBone, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );

    // Foot pad base resting solidly at y=0.004m
    beakFootParts.push(
      buildEllipsoid(0.052 * S, 0.030 * S, 0.055 * S, [fx * S, 0.032 * S, 0.034 * S], [bw(hindBone, 1.0)], 14, 12),
    );

    // 3 Forward splayed golden eagle toes + curved obsidian talon claws
    const toeAngles = [-0.46, 0.0, 0.46];
    for (let t = 0; t < toeAngles.length; t++) {
      const a = toeAngles[t] + sgn * 0.08;
      const toeLen = t === 1 ? 0.115 : 0.098;
      const tx = fx + Math.sin(a) * toeLen;
      const tz = 0.036 + Math.cos(a) * toeLen;
      beakFootParts.push(
        loftS(
          [
            { center: v(fx + Math.sin(a) * 0.025, 0.028, 0.036 + Math.cos(a) * 0.025), rx: 0.026, ry: 0.022, forward: new THREE.Vector3(Math.sin(a), -0.05, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
            { center: v(fx + Math.sin(a) * toeLen * 0.65, 0.024, 0.036 + Math.cos(a) * toeLen * 0.65), rx: 0.022, ry: 0.019, forward: new THREE.Vector3(Math.sin(a), -0.08, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
            { center: v(tx, 0.019, tz), rx: 0.018, ry: 0.016, forward: new THREE.Vector3(Math.sin(a), -0.15, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
      // Curved sharp obsidian claw grounded right at y=0.002m
      const cx2 = fx + Math.sin(a) * (toeLen + 0.044);
      const cz2 = 0.036 + Math.cos(a) * (toeLen + 0.044);
      clawParts.push(
        loftS(
          [
            { center: v(tx, 0.021, tz), rx: 0.016, ry: 0.016, forward: new THREE.Vector3(Math.sin(a), -0.25, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
            { center: v(fx + Math.sin(a) * (toeLen + 0.024), 0.014, 0.036 + Math.cos(a) * (toeLen + 0.024)), rx: 0.011, ry: 0.012, forward: new THREE.Vector3(Math.sin(a), -0.45, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
            { center: v(cx2, 0.006, cz2), rx: 0.004, ry: 0.004, forward: new THREE.Vector3(Math.sin(a), -0.65, Math.cos(a)), weights: [bw(hindBone, 1.0)] },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
    }

    // Rear hallux toe + claw gripping backward
    beakFootParts.push(
      loftS(
        [
          { center: v(fx, 0.028, 0.012), rx: 0.022, ry: 0.019, forward: new THREE.Vector3(0, -0.05, -1), weights: [bw(hindBone, 1.0)] },
          { center: v(fx, 0.020, -0.058), rx: 0.017, ry: 0.015, forward: new THREE.Vector3(0, -0.15, -1), weights: [bw(hindBone, 1.0)] },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
    clawParts.push(
      loftS(
        [
          { center: v(fx, 0.020, -0.058), rx: 0.015, ry: 0.015, forward: new THREE.Vector3(0, -0.32, -1), weights: [bw(hindBone, 1.0)] },
          { center: v(fx, 0.006, -0.095), rx: 0.004, ry: 0.004, forward: new THREE.Vector3(0, -0.62, -1), weights: [bw(hindBone, 1.0)] },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
  }

  rootGroup.add(makeSkinnedMesh('Garuda_Beak_And_Feet', mergeSkinnedGeometries(beakFootParts), beakMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Garuda_Talon_Claws', mergeSkinnedGeometries(clawParts), talonClawMat, skeleton));

  // =========================================================
  // 5. NUSANTARA GOLD-AND-CRIMSON ARMOR + DIADEM + SHIELD + GEMS
  // =========================================================
  const goldParts: THREE.BufferGeometry[] = [];
  const redArmorParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];

  // ---- Forehead Diadem (seated cleanly above brows!) ----
  // Crisp V-shaped golden forehead diadem sculpted directly via loftS for a snug fit
  // Rotate front arch properly: Torus default arc starts +X going CCW in XY -> after rotateX(pi/2) sits in XZ.
  // Actually let's sculpt the front V-brow diadem directly via loftS for a RAZOR-SHARP fit!
  const diademLeftPts = [
    v(0, 0.995, 0.342),
    v(0.085, 1.028, 0.322),
    v(0.175, 1.032, 0.268),
    v(0.245, 1.020, 0.180),
  ];
  const diademRightPts = [
    v(0, 0.995, 0.342),
    v(-0.085, 1.028, 0.322),
    v(-0.175, 1.032, 0.268),
    v(-0.245, 1.020, 0.180),
  ];
  for (const pts of [diademLeftPts, diademRightPts]) {
    goldParts.push(
      loftS(
        pts.map((pt, idx) => ({
          center: pt,
          rx: [0.032, 0.024, 0.020, 0.014][idx],
          ry: [0.026, 0.022, 0.018, 0.012][idx],
          forward: idx < pts.length - 1 ? pts[idx + 1].clone().sub(pt) : pt.clone().sub(pts[idx - 1]),
          weights: [bw('Head', 1.0)],
        })),
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }
  // Central royal chevron crown spike on diadem
  goldParts.push(
    loftS(
      [
        { center: v(0, 0.988, 0.346), rx: 0.056, ry: 0.028, forward: new THREE.Vector3(0, 1, -0.18), weights: [bw('Head', 1.0)] },
        { center: v(0, 1.055, 0.336), rx: 0.042, ry: 0.022, forward: new THREE.Vector3(0, 1, -0.22), weights: [bw('Head', 1.0)] },
        { center: v(0, 1.125, 0.312), rx: 0.010, ry: 0.010, forward: new THREE.Vector3(0, 1, -0.28), weights: [bw('Head', 1.0)] },
      ],
      { radialSegments: 12, capStart: true, capEnd: true },
    ),
  );
  // Crimson enamel backing inlay on diadem center
  redArmorParts.push(
    buildEllipsoid(0.044 * S, 0.046 * S, 0.022 * S, [0, 1.032 * S, 0.342 * S], [bw('Head', 1.0)], 14, 12),
  );
  // Glowing aqua-cyan forehead diamond gem!
  gemParts.push(buildDiamondGem(0.032 * S, 0.068 * S, v(0, 1.034, 0.356), [0.14, 0, 0], [bw('Head', 1.0)]));

  // ---- Curved Crimson-and-Gold Nusantara Chestplate ----
  // Outer crimson breastplate hugging torso snugly
  redArmorParts.push(
    loftS(
      [
        { center: v(0, 0.39, 0.025), rx: 0.188, ry: 0.168, weights: [bw('Pelvis', 0.45), bw('Spine_01', 0.55)] },
        { center: v(0, 0.48, 0.035), rx: 0.214, ry: 0.194, weights: [bw('Spine_01', 0.65), bw('Spine_02', 0.35)] },
        { center: v(0, 0.57, 0.038), rx: 0.205, ry: 0.182, weights: [bw('Spine_02', 0.85), bw('Neck', 0.15)] },
      ],
      { radialSegments: 24, capStart: false, capEnd: false },
    ),
  );
  // Gold upper collar rim & lower chestplate rim
  goldParts.push(
    buildScaledTorus(
      0.192 * S,
      0.018 * S,
      v(0, 0.585, 0.035),
      [Math.PI / 2, 0, 0],
      [bw('Spine_02', 0.82), bw('Neck', 0.18)],
      [1.06, 0.94, 1.0],
    ),
  );
  // Central Nusantara Golden Shield Medallion (crisp outer gold rim + crimson enamel + radiant cyan gem!)
  goldParts.push(
    loftS(
      [
        { center: v(0, 0.585, 0.214), rx: 0.088, ry: 0.028, forward: new THREE.Vector3(0, -1, 0.14), weights: [bw('Spine_02', 0.85), bw('Spine_01', 0.15)] },
        { center: v(0, 0.515, 0.232), rx: 0.098, ry: 0.034, forward: new THREE.Vector3(0, -1, 0.0), weights: [bw('Spine_02', 0.68), bw('Spine_01', 0.32)] },
        { center: v(0, 0.445, 0.224), rx: 0.056, ry: 0.026, forward: new THREE.Vector3(0, -1, -0.18), weights: [bw('Spine_01', 0.72), bw('Pelvis', 0.28)] },
        { center: v(0, 0.415, 0.214), rx: 0.014, ry: 0.014, forward: new THREE.Vector3(0, -1, -0.25), weights: [bw('Spine_01', 0.65), bw('Pelvis', 0.35)] },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  redArmorParts.push(
    buildEllipsoid(0.068 * S, 0.072 * S, 0.024 * S, [0, 0.515 * S, 0.246 * S], [bw('Spine_02', 0.72), bw('Spine_01', 0.28)], 16, 12),
  );
  gemParts.push(
    buildDiamondGem(0.044 * S, 0.094 * S, v(0, 0.515, 0.268), [-0.05, 0, 0], [bw('Spine_02', 0.72), bw('Spine_01', 0.28)]),
  );

  // ---- Shoulder Pauldrons & Wrist Bracers (L & R) ----
  for (const sgn of [-1, 1] as const) {
    const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    // Curved crimson pauldron shell over shoulder
    redArmorParts.push(
      buildEllipsoid(
        0.095 * S,
        0.064 * S,
        0.092 * S,
        [sgn * 0.215 * S, 0.562 * S, 0.032 * S],
        [bw('Spine_02', 0.52), bw(armBone, 0.48)],
        16,
        12,
      ),
    );
    // Gold pauldron outer trim rim
    goldParts.push(
      buildScaledTorus(
        0.088 * S,
        0.015 * S,
        v(sgn * 0.222, 0.548, 0.032),
        [Math.PI / 2, sgn * 0.35, 0],
        [bw('Spine_02', 0.52), bw(armBone, 0.48)],
        [1.0, 0.96, 1.0],
      ),
    );
    // Gold & crimson wrist bracer cuff on chibi arms
    goldParts.push(
      buildScaledTorus(
        0.056 * S,
        0.015 * S,
        v(sgn * 0.285, 0.378, 0.140),
        [Math.PI / 2 - 0.55, 0, -sgn * 0.28],
        [bw(armBone, 1.0)],
        [1.0, 1.0, 1.0],
      ),
    );
    redArmorParts.push(
      buildScaledTorus(
        0.055 * S,
        0.012 * S,
        v(sgn * 0.281, 0.398, 0.128),
        [Math.PI / 2 - 0.55, 0, -sgn * 0.28],
        [bw(armBone, 1.0)],
        [1.0, 1.0, 1.0],
      ),
    );

    // Ankle cuff / greave wrapping lower golden shank with front cyan gem!
    const hindBone: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const fx = sgn * 0.115;
    goldParts.push(
      buildScaledTorus(
        0.048 * S,
        0.015 * S,
        v(fx, 0.105, 0.018),
        [Math.PI / 2, 0, 0],
        [bw(hindBone, 1.0)],
        [1.0, 1.0, 1.0],
      ),
    );
    redArmorParts.push(
      buildScaledTorus(
        0.046 * S,
        0.013 * S,
        v(fx, 0.128, 0.015),
        [Math.PI / 2, 0, 0],
        [bw(hindBone, 1.0)],
        [1.0, 1.0, 1.0],
      ),
    );
    gemParts.push(buildDiamondGem(0.016 * S, 0.032 * S, v(fx, 0.116, 0.068), [0, 0, 0], [bw(hindBone, 1.0)]));
  }

  // ---- Waist Belt + Buckle + Royal Front Apron Sash ----
  goldParts.push(
    buildScaledTorus(
      0.195 * S,
      0.022 * S,
      v(0, 0.378, 0.010),
      [Math.PI / 2, 0, 0],
      [bw('Pelvis', 0.85), bw('Spine_01', 0.15)],
      [1.04, 0.94, 1.0],
    ),
  );
  // Front belt buckle & cyan gem
  goldParts.push(buildEllipsoid(0.056 * S, 0.048 * S, 0.028 * S, [0, 0.378 * S, 0.205 * S], [bw('Pelvis', 0.9), bw('Spine_01', 0.1)], 14, 12));
  gemParts.push(buildDiamondGem(0.022 * S, 0.042 * S, v(0, 0.378, 0.230), [0, 0, 0], [bw('Pelvis', 0.9), bw('Spine_01', 0.1)]));

  // Crimson & gold front apron sash hanging cleanly between legs
  redArmorParts.push(
    loftS(
      [
        { center: v(0, 0.365, 0.185), rx: 0.068, ry: 0.022, forward: new THREE.Vector3(0, -1, 0.18), weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.265, 0.202), rx: 0.060, ry: 0.019, forward: new THREE.Vector3(0, -1, 0.10), weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.175, 0.205), rx: 0.018, ry: 0.012, forward: new THREE.Vector3(0, -1, 0.0), weights: [bw('Pelvis', 1.0)] },
      ],
      { radialSegments: 14, capStart: true, capEnd: true },
    ),
  );
  // Gold hem border on front apron sash
  goldParts.push(
    buildScaledTorus(
      0.058 * S,
      0.010 * S,
      v(0, 0.275, 0.200),
      [0, 0, 0],
      [bw('Pelvis', 1.0)],
      [1.08, 1.48, 0.36],
    ),
  );

  // Side crimson-gold tasset flaps over hips
  for (const sgn of [-1, 1] as const) {
    const legB: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    redArmorParts.push(
      buildEllipsoid(
        0.032 * S,
        0.088 * S,
        0.095 * S,
        [sgn * 0.198 * S, 0.305 * S, 0.015 * S],
        [bw('Pelvis', 0.72), bw(legB, 0.28)],
        16,
        12,
      ),
    );
    goldParts.push(
      buildScaledTorus(
        0.086 * S,
        0.011 * S,
        v(sgn * 0.205, 0.305, 0.015),
        [0, Math.PI / 2, sgn * -0.14],
        [bw('Pelvis', 0.72), bw(legB, 0.28)],
        [1.06, 1.0, 0.32],
      ),
    );
  }


  // =========================================================
  // 5B. TIERED EVOLUTION UPGRADES (Lv. 3 Youngling -> Lv. 15 Ultimate)
  // =========================================================
  const T = cfg.armorTier;
  const solarGoldParts: THREE.BufferGeometry[] = [];
  const capeParts: THREE.BufferGeometry[] = [];
  const capeTrimParts: THREE.BufferGeometry[] = [];

  if (T >= 1) {
    // --- Youngling (Lv. 3-4): Winged diadem curls, shoulder crests, royal apron diamond, shin guard fins ---
    for (const sgn of [-1, 1] as const) {
      // Swept gold wing-curls flanking forehead diadem
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.21, 1.025, 0.21),
          v(sgn * 0.34, 1.13, 0.08),
          0.056 * S,
          0.024 * S,
          0.16,
          new THREE.Vector3(0, 0.3, 1),
          [bw('Head', 1.0)],
          [bw('Head', 1.0)],
          sgn * 0.05,
          12,
          0.12,
        ),
      );
      // Shoulder pauldron upward golden crest + cyan gem stud
      const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.20, 0.59, 0.03),
          v(sgn * 0.32, 0.67, -0.02),
          0.068 * S,
          0.026 * S,
          0.14,
          new THREE.Vector3(0, 0.25, 1),
          [bw('Spine_02', 0.55), bw(armBone, 0.45)],
          [bw('Spine_02', 0.40), bw(armBone, 0.60)],
          0,
          12,
          0.14,
        ),
      );
      gemParts.push(buildDiamondGem(0.020 * S, 0.038 * S, v(sgn * 0.268, 0.562, 0.072), [0, sgn * 0.45, 0], [bw('Spine_02', 0.5), bw(armBone, 0.5)]));
      // Ankle guard outer golden feather fin
      const hindBone: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.148, 0.115, 0.015),
          v(sgn * 0.228, 0.185, -0.045),
          0.052 * S,
          0.020 * S,
          0.12,
          new THREE.Vector3(0, 0.2, 1),
          [bw(hindBone, 1.0)],
          [bw(hindBone, 1.0)],
          0,
          10,
          0.12,
        ),
      );
    }
    // Extended royal front apron tip + golden diamond badge
    gemParts.push(buildDiamondGem(0.022 * S, 0.046 * S, v(0, 0.275, 0.228), [0, 0, 0], [bw('Pelvis', 1.0)]));
  }

  if (T >= 2) {
    // --- Awakened (Lv. 5-7): 3-prong crown spikes, winged pauldrons, chest star rays, back waist banner, wing trim ---
    for (const sgn of [-1, 1] as const) {
      // Side crown spikes flanking forehead diadem
      goldParts.push(
        loftS(
          [
            { center: v(sgn * 0.115, 1.03, 0.305), rx: 0.034, ry: 0.022, forward: new THREE.Vector3(sgn * 0.32, 1, -0.22), weights: [bw('Head', 1.0)] },
            { center: v(sgn * 0.165, 1.135, 0.278), rx: 0.024, ry: 0.016, forward: new THREE.Vector3(sgn * 0.38, 1, -0.26), weights: [bw('Head', 1.0)] },
            { center: v(sgn * 0.205, 1.215, 0.245), rx: 0.008, ry: 0.008, forward: new THREE.Vector3(sgn * 0.42, 1, -0.30), weights: [bw('Head', 1.0)] },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
      redArmorParts.push(
        buildEllipsoid(0.022 * S, 0.036 * S, 0.014 * S, [sgn * 0.145 * S, 1.085 * S, 0.302 * S], [bw('Head', 1.0)], 10, 8),
      );
      // Forearm wrist bracer fins
      const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.305, 0.39, 0.135),
          v(sgn * 0.385, 0.455, 0.065),
          0.056 * S,
          0.022 * S,
          0.14,
          new THREE.Vector3(0, 0.2, 1),
          [bw(armBone, 1.0)],
          [bw(armBone, 1.0)],
          0,
          10,
          0.10,
        ),
      );
      // Golden leading-edge wing trim arch along upper wing covert ridge
      const wRoot: GarudaBoneName = sgn > 0 ? 'Wing_Root_L' : 'Wing_Root_R';
      const wMid: GarudaBoneName = sgn > 0 ? 'Wing_Mid_L' : 'Wing_Mid_R';
      const wTip: GarudaBoneName = sgn > 0 ? 'Wing_Tip_L' : 'Wing_Tip_R';
      goldParts.push(
        loftS(
          [
            { center: v(sgn * 0.17, 0.56, -0.072), rx: 0.030, ry: 0.024, forward: new THREE.Vector3(sgn * 0.72, 0.52, -0.20), weights: [bw(wRoot, 0.72), bw('Spine_02', 0.28)] },
            { center: v(sgn * 0.32 * W, 0.69 * W, -0.125), rx: 0.028, ry: 0.022, forward: new THREE.Vector3(sgn * 0.70, 0.65, -0.18), weights: [bw(wRoot, 0.42), bw(wMid, 0.58)] },
            { center: v(sgn * 0.45 * W, 0.80 * W, -0.168), rx: 0.020, ry: 0.016, forward: new THREE.Vector3(sgn * 0.62, 0.72, -0.15), weights: [bw(wMid, 0.72), bw(wTip, 0.28)] },
            { center: v(sgn * 0.52 * W, 0.90 * W, -0.190), rx: 0.010, ry: 0.010, forward: new THREE.Vector3(sgn * 0.55, 0.82, -0.12), weights: [bw(wMid, 0.22), bw(wTip, 0.78)] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
    }

    // Golden Nusantara star sunburst rays behind chest shield gem
    const rayCount = T >= 5 ? 8 : 4;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + Math.PI / 4;
      const rLen = T >= 5 ? 0.145 : 0.118;
      goldParts.push(
        buildFeatherBlade(
          v(Math.cos(a) * 0.055, 0.515 + Math.sin(a) * 0.055, 0.228),
          v(Math.cos(a) * rLen, 0.515 + Math.sin(a) * rLen, 0.220),
          0.036 * S,
          0.018 * S,
          0.05,
          new THREE.Vector3(0, 0, 1),
          [bw('Spine_02', 0.70), bw('Spine_01', 0.30)],
          [bw('Spine_02', 0.70), bw('Spine_01', 0.30)],
          0,
          10,
          0.06,
        ),
      );
    }

    // Heroic back waist crimson-and-gold half-cape banner (safely above/behind tail!)
    if (T === 2) {
      capeParts.push(
        buildFeatherBlade(
          v(0, 0.42, -0.155),
          v(0, 0.26, -0.44),
          0.28 * S,
          0.026 * S,
          0.16,
          new THREE.Vector3(0, 0.88, 0.46),
          [bw('Pelvis', 0.70), bw('Spine_01', 0.30)],
          [bw('Tail_01', 0.45), bw('Pelvis', 0.55)],
          0,
          14,
          0.32,
        ),
      );
      capeTrimParts.push(
        buildScaledTorus(
          0.125 * S,
          0.012 * S,
          v(0, 0.34, -0.28),
          [Math.PI / 2 - 0.5, 0, 0],
          [bw('Pelvis', 0.72), bw('Tail_01', 0.28)],
          [1.22, 1.0, 0.45],
        ),
      );
    }
  }

  if (T >= 3) {
    // --- Ascendant (Lv. 8-10): 5-point crown, armored knee greaves, full flowing royal cape, golden halo ring ---
    for (const sgn of [-1, 1] as const) {
      // Second taller tier outer crown wing spikes
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.19, 1.03, 0.23),
          v(sgn * 0.36, 1.24, 0.08),
          0.068 * S,
          0.028 * S,
          0.18,
          new THREE.Vector3(0, 0.28, 1),
          [bw('Head', 1.0)],
          [bw('Head', 1.0)],
          sgn * 0.04,
          12,
          0.09,
        ),
      );
      // Armored double-layered sweeping winged pauldrons
      const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
      redArmorParts.push(
        buildFeatherBlade(
          v(sgn * 0.21, 0.60, 0.02),
          v(sgn * 0.42, 0.73, -0.05),
          0.115 * S,
          0.042 * S,
          0.14,
          new THREE.Vector3(0, 0.25, 1),
          [bw('Spine_02', 0.55), bw(armBone, 0.45)],
          [bw(armBone, 0.65), bw('Spine_02', 0.35)],
          sgn * 0.04,
          14,
          0.14,
        ),
      );
      goldParts.push(
        buildFeatherBlade(
          v(sgn * 0.22, 0.62, 0.04),
          v(sgn * 0.40, 0.77, -0.02),
          0.072 * S,
          0.026 * S,
          0.16,
          new THREE.Vector3(0, 0.25, 1),
          [bw('Spine_02', 0.55), bw(armBone, 0.45)],
          [bw(armBone, 0.65), bw('Spine_02', 0.35)],
          sgn * 0.04,
          12,
          0.10,
        ),
      );
      // Full armored knee-high crimson-and-gold greaves
      const hindBone: GarudaBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
      const fx = sgn * 0.115;
      redArmorParts.push(
        loftS(
          [
            { center: v(fx, 0.255, 0.022), rx: 0.076, ry: 0.072, forward: new THREE.Vector3(0, -1, 0.05), weights: [bw(hindBone, 0.85), bw('Pelvis', 0.15)] },
            { center: v(fx, 0.175, 0.024), rx: 0.064, ry: 0.060, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(hindBone, 0.95), bw('Pelvis', 0.05)] },
            { center: v(fx, 0.105, 0.020), rx: 0.050, ry: 0.048, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hindBone, 1.0)] },
          ],
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        buildScaledTorus(0.074 * S, 0.015 * S, v(fx, 0.255, 0.024), [Math.PI / 2, 0, 0], [bw(hindBone, 0.85), bw('Pelvis', 0.15)], [1.0, 1.0, 1.0]),
      );
      gemParts.push(buildDiamondGem(0.020 * S, 0.042 * S, v(fx, 0.215, 0.095), [0, 0, 0], [bw(hindBone, 0.92), bw('Pelvis', 0.08)]));

      // Lush curved golden solar feather accent hugging outer wing primaries (Ascendant+)
      const wMid: GarudaBoneName = sgn > 0 ? 'Wing_Mid_L' : 'Wing_Mid_R';
      const wTip: GarudaBoneName = sgn > 0 ? 'Wing_Tip_L' : 'Wing_Tip_R';
      solarGoldParts.push(
        buildFeatherBlade(
          v(sgn * 0.40 * W, 0.76 * W, -0.215),
          v(sgn * 0.84 * W, 1.28 * W, -0.335),
          0.165 * S,
          0.042 * S,
          0.10,
          new THREE.Vector3(sgn * -0.12, 0.06, 1),
          [bw(wMid, 0.5), bw(wTip, 0.5)],
          [bw(wTip, 1.0)],
          sgn * 0.045,
          14,
          0.12,
        ),
      );
    }

    // Flowing royal crimson-and-gold cape anchored behind shoulders & sweeping cleanly past tail
    const capeWidthMul = T >= 5 ? 1.38 : T >= 4 ? 1.18 : 1.0;
    const capeLenMul = T >= 5 ? 1.16 : T >= 4 ? 1.08 : 1.0;
    // Left, Center, Right cascading royal mantle panels draping gracefully down!
    const capePanels = [
      { ang: 0, w: 0.42 * capeWidthMul, zDrop: -0.34 * capeLenMul, yDrop: 0.06, layerOff: -0.018 },
      { ang: 0.42, w: 0.30 * capeWidthMul, zDrop: -0.30 * capeLenMul, yDrop: 0.10, layerOff: 0.0 },
      { ang: -0.42, w: 0.30 * capeWidthMul, zDrop: -0.30 * capeLenMul, yDrop: 0.10, layerOff: 0.0 },
    ];
    for (const cp of capePanels) {
      const rx = Math.sin(cp.ang) * 0.15 * capeWidthMul;
      const tx = Math.sin(cp.ang) * 0.40 * capeWidthMul;
      const tz = -0.185 + cp.zDrop * Math.cos(cp.ang * 0.5) + cp.layerOff;
      const nrm = new THREE.Vector3(Math.sin(cp.ang) * 0.22, 0.55, -0.82);
      // Outer crimson royal mantle panel offset rearward with matched arch to avoid z-fighting
      capeParts.push(
        buildFeatherBlade(
          v(rx, 0.56, -0.185 + cp.layerOff),
          v(tx, cp.yDrop, tz - 0.022),
          cp.w * S,
          0.032 * S,
          0.14,
          nrm,
          [bw('Spine_02', 0.72), bw('Neck', 0.28)],
          [bw('Pelvis', 0.55), bw('Tail_01', 0.45)],
          0,
          16,
          0.48,
        ),
      );
      // Slightly wider & longer solid gold border sheet tucked forward (+0.022 along Z, same arch)
      // so the back shows clean crimson velvet framed by crisp gold side & hem borders with zero striping
      capeTrimParts.push(
        buildFeatherBlade(
          v(rx, 0.558, -0.163 + cp.layerOff),
          v(tx * 1.02, cp.yDrop - 0.032, tz),
          (cp.w + 0.068) * S,
          0.030 * S,
          0.14,
          nrm,
          [bw('Spine_02', 0.72), bw('Neck', 0.28)],
          [bw('Pelvis', 0.55), bw('Tail_01', 0.45)],
          0,
          16,
          0.52,
        ),
      );
    }
    // High golden shoulder clasp collar holding the royal cape
    capeTrimParts.push(
      buildScaledTorus(0.188 * S, 0.022 * S, v(0, 0.595, -0.02), [Math.PI / 2 - 0.14, 0, 0], [bw('Spine_02', 0.8), bw('Neck', 0.2)], [1.14, 1.04, 1.0]),
    );

    // Floating Golden Solar Halo Ring behind head/upper wings (Ascendant+)
    const haloR = T >= 5 ? 0.78 : T >= 4 ? 0.70 : 0.60;
    const haloY = T >= 5 ? 1.02 : T >= 4 ? 0.98 : 0.95;
    const haloTube = T >= 5 ? 0.032 : T >= 4 ? 0.026 : 0.020;
    solarGoldParts.push(
      buildScaledTorus(haloR * S, haloTube * S, v(0, haloY, -0.33), [0.08, 0, 0], [bw('Spine_02', 0.78), bw('Neck', 0.22)], [1.0, 1.0, 0.85]),
    );
  }

  if (T >= 4) {
    // --- Mythic (Lv. 11-14): Heavy hero gauntlets, outer winged crown, dual halo ring, 8 floating energy shards ---
    for (const sgn of [-1, 1] as const) {
      const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
      // Bulky heroic armored forearm gauntlets with glowing cyan power knuckles!
      redArmorParts.push(
        loftS(
          [
            { center: v(sgn * 0.275, 0.44, 0.105), rx: 0.072, ry: 0.068, forward: new THREE.Vector3(sgn * 0.45, -0.65, 0.55), weights: [bw(armBone, 1.0)] },
            { center: v(sgn * 0.305, 0.365, 0.155), rx: 0.088, ry: 0.082, forward: new THREE.Vector3(sgn * 0.25, -0.7, 0.65), weights: [bw(armBone, 1.0)] },
            { center: v(sgn * 0.295, 0.315, 0.185), rx: 0.078, ry: 0.068, forward: new THREE.Vector3(sgn * 0.1, -0.75, 0.65), weights: [bw(armBone, 1.0)] },
          ],
          { radialSegments: 16, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        buildScaledTorus(0.082 * S, 0.018 * S, v(sgn * 0.295, 0.405, 0.132), [Math.PI / 2 - 0.55, 0, -sgn * 0.25], [bw(armBone, 1.0)], [1.0, 1.0, 1.0]),
      );
      gemParts.push(buildDiamondGem(0.026 * S, 0.052 * S, v(sgn * 0.318, 0.355, 0.228), [0, sgn * 0.35, 0], [bw(armBone, 1.0)]));
      // Twin outer royal crown side gems
      gemParts.push(buildDiamondGem(0.022 * S, 0.044 * S, v(sgn * 0.165, 1.052, 0.298), [0.1, sgn * 0.32, 0], [bw('Head', 1.0)]));
      // Extra glowing golden wing shards floating beside wings
      const wMid: GarudaBoneName = sgn > 0 ? 'Wing_Mid_L' : 'Wing_Mid_R';
      const wTip: GarudaBoneName = sgn > 0 ? 'Wing_Tip_L' : 'Wing_Tip_R';
      const shardCount = T >= 5 ? 6 : 4;
      for (let k = 0; k < shardCount; k++) {
        const frac = k / Math.max(1, shardCount - 1);
        const sx = sgn * (0.86 + Math.sin(frac * Math.PI) * 0.16 + (T >= 5 ? 0.08 : 0)) * W;
        const sy = 0.62 + frac * 0.88 * W;
        const sz = -0.26 - frac * 0.12;
        solarGoldParts.push(
          buildDiamondGem(
            (T >= 5 ? 0.052 : 0.038) * S,
            (T >= 5 ? 0.22 : 0.16) * S,
            v(sx, sy, sz),
            [0.12, sgn * 0.25, sgn * (-0.52 + frac * 0.42)],
            [bw(frac > 0.45 ? wTip : wMid, 1.0)],
          ),
        );
      }
    }
    // Inner glowing solar ring forming double halo (Mythic+)
    solarGoldParts.push(
      buildScaledTorus((T >= 5 ? 0.60 : 0.52) * S, (T >= 5 ? 0.022 : 0.016) * S, v(0, T >= 5 ? 1.02 : 0.98, -0.34), [0.08, 0, 0], [bw('Spine_02', 0.8), bw('Neck', 0.2)], [1.0, 1.0, 0.85]),
    );
  }

  if (T >= 5) {
    // --- Ultimate (Lv. 15 Sovereign Guardian of Nusantara!): Standing high collar, 7-point Sun Crown, massive shoulder wing-shields, triple wing flares! ---
    // Standing high royal sovereign collar behind head/neck
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.34;
      const sx = Math.sin(ang) * 0.22;
      const sz = -Math.cos(ang) * 0.18 - 0.03;
      const collarStagger = (Math.abs(i) % 2) * -0.012;
      const collarNrm = new THREE.Vector3(Math.sin(ang), 0.18, -Math.cos(ang));
      const collarTipY = 0.88 + (1 - Math.abs(i) / 3) * 0.12;
      // Outer crimson collar blade offset rearward with matched arch
      capeParts.push(
        buildFeatherBlade(
          v(sx, 0.60, sz - 0.024 + collarStagger),
          v(sx * 1.55, collarTipY, sz - 0.144 + collarStagger),
          0.145 * S,
          0.030 * S,
          0.18,
          collarNrm,
          [bw('Spine_02', 0.7), bw('Neck', 0.3)],
          [bw('Neck', 0.7), bw('Spine_02', 0.3)],
          0,
          12,
          0.26,
        ),
      );
      // Solid gold rim sheet cleanly separated forward (+0.022) so rear shows zero z-fighting
      capeTrimParts.push(
        buildFeatherBlade(
          v(sx * 1.02, 0.60, sz - 0.002 + collarStagger),
          v(sx * 1.58, collarTipY + 0.024, sz - 0.122 + collarStagger),
          0.178 * S,
          0.028 * S,
          0.18,
          collarNrm,
          [bw('Spine_02', 0.7), bw('Neck', 0.3)],
          [bw('Neck', 0.7), bw('Spine_02', 0.3)],
          0,
          12,
          0.28,
        ),
      );
    }

    // 7-point Supreme Sun Crown central flame peak + upper sovereign arch
    solarGoldParts.push(
      buildFeatherBlade(
        v(0, 1.09, 0.32),
        v(0, 1.36, 0.24),
        0.095 * S,
        0.032 * S,
        0.16,
        new THREE.Vector3(0, 0.2, 1),
        [bw('Head', 1.0)],
        [bw('Head', 1.0)],
        0,
        12,
        0.08,
      ),
    );
    for (const sgn of [-1, 1] as const) {
      // Colossal triple golden shoulder blades
      const armBone: GarudaBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
      solarGoldParts.push(
        buildFeatherBlade(
          v(sgn * 0.25, 0.64, 0.02),
          v(sgn * 0.56, 0.88, -0.06),
          0.112 * S,
          0.032 * S,
          0.16,
          new THREE.Vector3(0, 0.24, 1),
          [bw('Spine_02', 0.55), bw(armBone, 0.45)],
          [bw(armBone, 0.65), bw('Spine_02', 0.35)],
          sgn * 0.05,
          12,
          0.10,
        ),
      );
      // Giant sovereign solar wing flare primaries
      const wMid: GarudaBoneName = sgn > 0 ? 'Wing_Mid_L' : 'Wing_Mid_R';
      const wTip: GarudaBoneName = sgn > 0 ? 'Wing_Tip_L' : 'Wing_Tip_R';
      solarGoldParts.push(
        buildFeatherBlade(
          v(sgn * 0.38 * W, 0.68 * W, -0.21),
          v(sgn * 0.96 * W, 1.14 * W, -0.31),
          0.175 * S,
          0.040 * S,
          0.10,
          new THREE.Vector3(sgn * -0.12, 0.06, 1),
          [bw(wMid, 0.5), bw(wTip, 0.5)],
          [bw(wTip, 1.0)],
          sgn * 0.04,
          14,
          0.13,
        ),
      );
      solarGoldParts.push(
        buildFeatherBlade(
          v(sgn * 0.32 * W, 0.56 * W, -0.19),
          v(sgn * 0.94 * W, 0.88 * W, -0.27),
          0.165 * S,
          0.038 * S,
          0.09,
          new THREE.Vector3(sgn * -0.12, 0.06, 1),
          [bw(wMid, 0.6), bw(wTip, 0.4)],
          [bw(wTip, 0.7), bw(wMid, 0.3)],
          sgn * 0.035,
          14,
          0.14,
        ),
      );
    }

    // 3 Spiraling molten golden-amber energy ribbons encircling the sovereign Garuda!
    const ribbonTex = bakeGarudaGoldRibbonTexture(256);
    const ribbonMat = new THREE.MeshStandardMaterial({
      name: 'Garuda_Ultimate_Ribbon',
      map: ribbonTex.map,
      emissiveMap: ribbonTex.emissiveMap,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 1.55,
      transparent: true,
      alphaTest: 0.02,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let r = 0; r < 3; r++) {
      const baseAng = (r / 3) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const ang = baseAng + t * Math.PI * 2.15;
        const rad = (0.58 + Math.sin(t * Math.PI) * 0.28) * S;
        const yy = (0.14 + t * 1.18) * S;
        pts.push(new THREE.Vector3(Math.cos(ang) * rad, yy, Math.sin(ang) * rad * 0.86));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tGeo = new THREE.TubeGeometry(curve, 36, 0.028 * S, 8, false);
      skinStaticGeometry(tGeo, [bw('Spine_01', 0.55), bw('Pelvis', 0.45)]);
      rootGroup.add(makeSkinnedMesh(`Garuda_Solar_Ribbon_${r}`, tGeo, ribbonMat, skeleton, false));
    }

    // Radiant CircleGeometry Sunburst Aura Disc behind upper body/wings (zero square edges!)
    const auraTex = bakeGarudaSolarHaloTexture(512);
    const auraMat = new THREE.MeshStandardMaterial({
      name: 'Garuda_Solar_Halo_Disc',
      map: auraTex.map,
      emissiveMap: auraTex.emissiveMap,
      emissive: new THREE.Color('#FBBF24'),
      emissiveIntensity: 1.35,
      transparent: true,
      alphaTest: 0.01,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloDiscGeo = new THREE.CircleGeometry(0.92 * S, 48);
    haloDiscGeo.translate(0, 1.02 * S, -0.38 * S);
    skinStaticGeometry(haloDiscGeo, [bw('Spine_02', 0.78), bw('Neck', 0.22)]);
    rootGroup.add(makeSkinnedMesh('Garuda_Solar_Halo_Disc', haloDiscGeo, auraMat, skeleton, false));

    // Sacred Golden Nusantara Floor Mandala Circle (CircleGeometry strictly flat at y=0.006*S!)
    const floorTex = bakeGarudaArcaneFloorTexture(512);
    const floorMat = new THREE.MeshStandardMaterial({
      name: 'Garuda_Mandala_Floor',
      map: floorTex.map,
      emissiveMap: floorTex.emissiveMap,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: 1.25,
      transparent: true,
      alphaTest: 0.01,
      roughness: 1.0,
      metalness: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const floorGeo = new THREE.CircleGeometry(0.92 * S, 64);
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, 0.006 * S, 0.02 * S);
    skinStaticGeometry(floorGeo, [bw('Root', 1.0)]);
    rootGroup.add(makeSkinnedMesh('Garuda_Mandala_Floor', floorGeo, floorMat, skeleton, false));
  }

  if (solarGoldParts.length > 0) {
    const solarMat = new THREE.MeshStandardMaterial({
      name: 'Garuda_Solar_Gold_Emissive',
      map: goldTex.map,
      emissive: new THREE.Color('#F59E0B'),
      emissiveIntensity: T >= 5 ? 1.35 : 0.85,
      roughness: 0.16,
      metalness: 0.85,
    });
    rootGroup.add(makeSkinnedMesh('Garuda_Solar_Gold_VFX', mergeSkinnedGeometries(solarGoldParts), solarMat, skeleton, false));
  }
  if (capeParts.length > 0) {
    const capeMat = new THREE.MeshStandardMaterial({
      name: 'Garuda_Royal_Cape_Crimson',
      map: redArmorTex.map,
      normalMap: redArmorTex.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.46,
      metalness: 0.22,
    });
    rootGroup.add(makeSkinnedMesh('Garuda_Royal_Cape', mergeSkinnedGeometries(capeParts), capeMat, skeleton));
  }
  if (capeTrimParts.length > 0) {
    rootGroup.add(makeSkinnedMesh('Garuda_Royal_Cape_Trim_Gold', mergeSkinnedGeometries(capeTrimParts), goldMat, skeleton));
  }

  rootGroup.add(makeSkinnedMesh('Garuda_Armor_Gold', mergeSkinnedGeometries(goldParts), goldMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Garuda_Armor_Crimson', mergeSkinnedGeometries(redArmorParts), redArmorMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Garuda_Gems_Cyan', mergeSkinnedGeometries(gemParts), cyanGemMat, skeleton, false));

  // =========================================================
  // 6. ALL 10 STANDARD ANIMATION CLIPS (21-bone rig + Blink)
  // =========================================================
  const qTrack = (boneName: GarudaBoneName, times: number[], eulers: [number, number, number][]) => {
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
      qTrack('Spine_01', [0, 1.2, 2.4], [[0, 0, 0], [0.035, 0, 0], [0, 0, 0]]),
      qTrack('Neck', [0, 1.2, 2.4], [[0, 0, 0], [0.025, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [-0.03, 0.06, 0.02], [-0.02, -0.05, -0.02], [0, 0, 0]]),
      qTrack('Jaw', [0, 1.2, 2.4], [[0, 0, 0], [0.05, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 1.2, 2.4], [[0, 0, 0], [0.08, 0.03, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 1.2, 2.4], [[0, 0, 0], [0.06, -0.03, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 1.2, 2.4], [[0, 0, 0.03], [0, -0.04, -0.05], [0, 0, 0.03]]),
      qTrack('Wing_Root_R', [0, 1.2, 2.4], [[0, 0, -0.03], [0, 0.04, 0.05], [0, 0, -0.03]]),
      qTrack('Front_Leg_L', [0, 1.2, 2.4], [[0, 0, 0.02], [-0.04, 0, 0.05], [0, 0, 0.02]]),
      qTrack('Front_Leg_R', [0, 1.2, 2.4], [[0, 0, -0.02], [-0.04, 0, -0.05], [0, 0, -0.02]]),
    ]),
    new THREE.AnimationClip('Blink', 2.2, [
      new THREE.NumberKeyframeTrack('Garuda_Eyelids.morphTargetInfluences[Blink]', [0, 0.85, 0.94, 1.04, 2.2], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.6, [
      qTrack('Head', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [-0.05, 0.28, 0.06], [0, 0, 0], [-0.05, -0.28, -0.06], [0, 0, 0]]),
      qTrack('Neck', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [0, 0.12, 0], [0, 0, 0], [0, -0.12, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 2.2, [
      qTrack('Tail_01', [0, 0.55, 1.1, 1.65, 2.2], [[0, 0, 0], [0.06, 0.18, 0], [0, 0, 0], [0.06, -0.18, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.55, 1.1, 1.65, 2.2], [[0, 0, 0], [0.05, 0.20, 0], [0, 0, 0], [0.05, -0.20, 0], [0, 0, 0]]),
      qTrack('Tail_03', [0, 0.55, 1.1, 1.65, 2.2], [[0, 0, 0], [0.04, 0.18, 0], [0, 0, 0], [0.04, -0.18, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      qTrack('Wing_Root_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.08, -0.18, 0.38], [0, 0, -0.16], [0.08, -0.18, 0.36], [0, 0, 0]]),
      qTrack('Wing_Mid_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, 0.22], [0, 0, -0.18], [0, 0, 0.22], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.08, 0.18, -0.38], [0, 0, 0.16], [0.08, 0.18, -0.36], [0, 0, 0]]),
      qTrack('Wing_Mid_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, -0.22], [0, 0, 0.18], [0, 0, -0.22], [0, 0, 0]]),
      qTrack('Spine_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.06, 0, 0], [0.04, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.6, [
      qTrack('Wing_Root_L', [0, 0.7, 1.6], [[0, 0, 0], [0.16, 0.42, 0.14], [0, 0, 0]]),
      qTrack('Wing_Mid_L', [0, 0.7, 1.6], [[0, 0, 0], [0.06, 0.26, 0.22], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.7, 1.6], [[0, 0, 0], [0.16, -0.42, -0.14], [0, 0, 0]]),
      qTrack('Wing_Mid_R', [0, 0.7, 1.6], [[0, 0, 0], [0.06, -0.26, -0.22], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.4, [
      qTrack('Pelvis', [0, 0.3, 0.7, 1.0, 1.4], [[0, 0, 0], [-0.06, 0, 0.06], [0, 0, -0.06], [-0.05, 0, 0.05], [0, 0, 0]]),
      qTrack('Head', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.14, 0.14, 0.06], [-0.10, -0.14, -0.06], [-0.12, 0.08, 0.04], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.22, 0, 0], [0.06, 0, 0], [0.20, 0, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.08, -0.14, 0.32], [0, 0, 0.06], [0.08, -0.14, 0.30], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.08, 0.14, -0.32], [0, 0, -0.06], [0.08, 0.14, -0.30], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.35, 0, 0.25], [-0.10, 0, 0.10], [-0.35, 0, 0.25], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.35, 0, -0.25], [-0.10, 0, -0.10], [-0.35, 0, -0.25], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.6, [
      qTrack('Neck', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.24, 0, 0], [0.10, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.18, 0, 0], [-0.04, 0, 0], [0.16, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.3, 0.55, 0.8, 1.05, 1.3, 1.6], [[0, 0, 0], [0.24, 0, 0], [0, 0, 0], [0.22, 0, 0], [0, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [0.12, 0.10, 0], [0, -0.10, 0], [0.12, 0.10, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.2, [
      qTrack('Hind_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.32, 0, 0], [0, 0, 0], [-0.28, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.28, 0, 0], [0, 0, 0], [0.32, 0, 0], [0, 0, 0]]),
      qTrack('Pelvis', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.02, 0.06, 0.05], [0, 0, 0], [0.02, -0.06, -0.05], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, 0.08], [0, 0, -0.04], [0, 0, 0.08], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, -0.08], [0, 0, 0.04], [0, 0, -0.08], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, -0.10, 0], [0, 0, 0], [0, 0.10, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 2.0, [
      qTrack('Spine_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.10, 0, 0], [-0.14, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.12, 0, 0], [-0.22, 0, 0], [-0.10, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.02, 0, 0], [0.28, 0, 0], [0.12, 0, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.08, -0.25, -0.18], [0.12, -0.18, 0.45], [0.06, -0.10, 0.25], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.08, 0.25, 0.18], [0.12, 0.18, -0.45], [0.06, 0.10, -0.25], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.1, 0, -0.1], [-0.45, 0, 0.35], [-0.25, 0, 0.18], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.1, 0, 0.1], [-0.45, 0, -0.35], [-0.25, 0, -0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.08, 0, 0], [0.22, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerGarudaStageEntry(stageKey: GarudaStageKey) {
  const cfg = GARUDA_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildGarudaStage(cfg);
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
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.30, distanceMul: cfg.shotDistanceMul + 0.16 },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.70, distanceMul: cfg.shotDistanceMul + 0.14 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.32, distanceMul: cfg.shotDistanceMul + 0.16 },
        ],
      },
    );

    return {
      assets: [
        {
          glbFilename: cfg.glbFilename,
          posesSheetFilename: `${cfg.shotPrefix}-poses-sheet.png`,
          validationOptions: {
            requiredBones: [...GARUDA_BONE_NAMES],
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
        petId: 'pet_garuda_pkn',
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
        pipelineVersion: 'v3.6.1-garuda-evolution',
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

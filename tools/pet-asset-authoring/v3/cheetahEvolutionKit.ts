import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
  type LoftRing,
} from './organicMeshKit';
import {
  bakeCheetahEyeTextures,
  bakeCheetahFurTextures,
  bakeCheetahScarfTextures,
  bakeGoldArmorTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export const CHEETAH_BONE_NAMES = [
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

export type CheetahBoneName = (typeof CHEETAH_BONE_NAMES)[number];
export type CheetahStageKey =
  | 'starter'
  | 'youngling'
  | 'awakened'
  | 'ascendant'
  | 'mythic'
  | 'ultimate';

export interface CheetahStageConfig {
  key: CheetahStageKey;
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
  gearTier: 0 | 1 | 2 | 3 | 4 | 5;
  shotDistanceMul: number;
}

export const CHEETAH_STAGE_CONFIGS: Record<CheetahStageKey, CheetahStageConfig> = {
  starter: {
    key: 'starter',
    stageNum: 1,
    levelRange: [1, 2],
    stageName: 'Starter',
    revisionId: 'citah-lari-starter-lv1-r1',
    glbFilename: 'citah-lari-starter-lv1.glb',
    shotPrefix: 'citah-lari-starter',
    displayName: 'Citah Lari · Starter (Lv. 1–2)',
    bodyScale: 1.0,
    tailScale: 1.0,
    earScale: 1.0,
    gearTier: 0,
    shotDistanceMul: 2.38,
  },
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Youngling',
    revisionId: 'citah-lari-youngling-lv3-r1',
    glbFilename: 'citah-lari-youngling-lv3.glb',
    shotPrefix: 'citah-lari-youngling',
    displayName: 'Citah Lari · Youngling (Lv. 3–4)',
    bodyScale: 1.15,
    tailScale: 1.05,
    earScale: 1.02,
    gearTier: 1,
    shotDistanceMul: 2.40,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Awakened',
    revisionId: 'citah-lari-awakened-lv5-r1',
    glbFilename: 'citah-lari-awakened-lv5.glb',
    shotPrefix: 'citah-lari-awakened',
    displayName: 'Citah Lari · Awakened (Lv. 5–7)',
    bodyScale: 1.32,
    tailScale: 1.12,
    earScale: 1.04,
    gearTier: 2,
    shotDistanceMul: 2.44,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Ascendant',
    revisionId: 'citah-lari-ascendant-lv8-r1',
    glbFilename: 'citah-lari-ascendant-lv8.glb',
    shotPrefix: 'citah-lari-ascendant',
    displayName: 'Citah Lari · Ascendant (Lv. 8–10)',
    bodyScale: 1.54,
    tailScale: 1.18,
    earScale: 1.06,
    gearTier: 3,
    shotDistanceMul: 2.50,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Mythic',
    revisionId: 'citah-lari-mythic-lv11-r1',
    glbFilename: 'citah-lari-mythic-lv11.glb',
    shotPrefix: 'citah-lari-mythic',
    displayName: 'Citah Lari · Mythic (Lv. 11–14)',
    bodyScale: 1.84,
    tailScale: 1.24,
    earScale: 1.08,
    gearTier: 4,
    shotDistanceMul: 2.56,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Ultimate',
    revisionId: 'citah-lari-ultimate-lv15-r1',
    glbFilename: 'citah-lari-ultimate-lv15.glb',
    shotPrefix: 'citah-lari-ultimate',
    displayName: 'Citah Lari · Ultimate (Lv. 15)',
    bodyScale: 2.45,
    tailScale: 1.34,
    earScale: 1.12,
    gearTier: 5,
    shotDistanceMul: 2.82,
  },
};

const BONE_INDEX: Record<CheetahBoneName, number> = CHEETAH_BONE_NAMES.reduce(
  (acc, name, idx) => {
    acc[name] = idx;
    return acc;
  },
  {} as Record<CheetahBoneName, number>,
);

const bw = (bone: CheetahBoneName, weight: number): BoneWeightSample => ({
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

/**
 * Paper-flush organic cheetah spot curved cleanly to sit tangent on the head ellipsoid (zero bulge!).
 */
function buildSurfaceSpot(
  origin: THREE.Vector3,
  radii: [number, number, number],
  dir: THREE.Vector3,
  spotRadiusU: number,
  spotRadiusV: number,
  rollRad: number,
  weights: BoneWeightSample[],
): THREE.BufferGeometry {
  const d = dir.clone().normalize();
  const px = d.x * radii[0];
  const py = d.y * radii[1];
  const pz = d.z * radii[2];
  const normal = new THREE.Vector3(
    px / (radii[0] * radii[0]),
    py / (radii[1] * radii[1]),
    pz / (radii[2] * radii[2]),
  ).normalize();
  // Very thin cap seated right along the ellipsoid surface (+0.0012 out, deeply recessed inside)
  const thick = 0.0014;
  const center = new THREE.Vector3(origin.x + px, origin.y + py, origin.z + pz).addScaledVector(
    normal,
    -thick * 0.15,
  );

  const geo = new THREE.SphereGeometry(1, 12, 8);
  geo.scale(spotRadiusU, spotRadiusV, thick);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  if (rollRad !== 0) {
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rollRad));
  }
  const m = new THREE.Matrix4().compose(center, q, new THREE.Vector3(1, 1, 1));
  geo.applyMatrix4(m);
  return skinStaticGeometry(geo, weights);
}

function buildLoftedRibbon(
  points: THREE.Vector3[],
  widthFn: (t: number) => number,
  thickFn: (t: number) => number,
  weightsFn: (t: number) => BoneWeightSample[],
  steps = 16,
  radialSegments = 10,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const rings: LoftRing[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPoint(t);
    const tangent = curve.getTangent(t).normalize();
    rings.push({
      center: pt,
      rx: Math.max(0.002, widthFn(t)),
      ry: Math.max(0.002, thickFn(t)),
      forward: tangent,
      weights: weightsFn(t),
    });
  }
  return buildLoftedMesh(rings, { radialSegments, capStart: true, capEnd: true });
}

function buildCheetahSkeleton(S: number): {
  skeleton: THREE.Skeleton;
  rootBone: THREE.Bone;
  bones: Record<CheetahBoneName, THREE.Bone>;
} {
  const mk = (name: CheetahBoneName, x: number, y: number, z: number, parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x * S, y * S, z * S);
    if (parent) parent.add(b);
    return b;
  };

  const Root = mk('Root', 0, 0, 0);
  const Pelvis = mk('Pelvis', 0, 0.255, -0.095, Root);
  const Spine_01 = mk('Spine_01', 0, 0.045, 0.135, Pelvis);
  const Spine_02 = mk('Spine_02', 0, 0.058, 0.135, Spine_01);
  const Neck = mk('Neck', 0, 0.105, 0.045, Spine_02);
  const Head = mk('Head', 0, 0.145, 0.025, Neck);
  const Jaw = mk('Jaw', 0, -0.068, 0.135, Head);
  const Ear_L = mk('Ear_L', 0.148, 0.145, -0.015, Head);
  const Ear_R = mk('Ear_R', -0.148, 0.145, -0.015, Head);
  const Tail_01 = mk('Tail_01', 0, 0.025, -0.125, Pelvis);
  const Tail_02 = mk('Tail_02', 0, 0.088, -0.175, Tail_01);
  const Tail_03 = mk('Tail_03', 0, 0.180, -0.120, Tail_02);
  const Tail_Tip = mk('Tail_Tip', 0, 0.165, -0.030, Tail_03);
  const Front_Leg_L = mk('Front_Leg_L', 0.112, -0.102, 0.065, Spine_02);
  const Front_Leg_R = mk('Front_Leg_R', -0.112, -0.102, 0.065, Spine_02);
  const Front_Paw_L = mk('Front_Paw_L', 0, -0.215, 0.022, Front_Leg_L);
  const Front_Paw_R = mk('Front_Paw_R', 0, -0.215, 0.022, Front_Leg_R);
  const Hind_Leg_L = mk('Hind_Leg_L', 0.120, -0.038, -0.015, Pelvis);
  const Hind_Leg_R = mk('Hind_Leg_R', -0.120, -0.038, -0.015, Pelvis);
  const Hind_Paw_L = mk('Hind_Paw_L', 0, -0.180, 0.025, Hind_Leg_L);
  const Hind_Paw_R = mk('Hind_Paw_R', 0, -0.180, 0.025, Hind_Leg_R);

  const bones: Record<CheetahBoneName, THREE.Bone> = {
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

  const boneList = CHEETAH_BONE_NAMES.map((n) => bones[n]);
  Root.updateMatrixWorld(true);
  return { skeleton: new THREE.Skeleton(boneList), rootBone: Root, bones };
}

function buildCheetahStage(cfg: CheetahStageConfig): {
  rootGroup: THREE.Group;
  clips: THREE.AnimationClip[];
} {
  const S = cfg.bodyScale;
  const TS = cfg.tailScale;
  const ES = cfg.earScale;

  const rootGroup = new THREE.Group();
  rootGroup.name = `CitahLari_${cfg.stageName}`;

  const { skeleton, rootBone } = buildCheetahSkeleton(S);
  rootGroup.add(rootBone);

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
  const loftS = (
    rings: LoftRing[],
    opts: { radialSegments?: number; capStart?: boolean; capEnd?: boolean } = {},
  ) =>
    buildLoftedMesh(
      rings.map((r) => ({ ...r, rx: r.rx * S, ry: r.ry * S })),
      opts,
    );

  // =========================================================
  // 1. PBR TEXTURES & MATERIALS
  // =========================================================
  const goldenTex = bakeCheetahFurTextures(512, 'golden');
  const headTex = bakeCheetahFurTextures(512, 'head');
  const creamTex = bakeCheetahFurTextures(512, 'cream');
  const tailTex = bakeCheetahFurTextures(512, 'tail');
  const earOuterTex = bakeCheetahFurTextures(256, 'ear_outer');
  const earInnerTex = bakeCheetahFurTextures(256, 'ear_inner');
  const eyeTex = bakeCheetahEyeTextures(512);
  const scarfTex = bakeCheetahScarfTextures(256);
  const goldTex = bakeGoldArmorTextures(256);

  const goldenFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Golden',
    map: goldenTex.map,
    normalMap: goldenTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: goldenTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const headFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Head',
    map: headTex.map,
    normalMap: headTex.normalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: headTex.roughnessMap,
    roughness: 0.76,
    metalness: 0.0,
  });

  const creamFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Cream',
    map: creamTex.map,
    normalMap: creamTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: creamTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.0,
  });

  const tailFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Tail',
    map: tailTex.map,
    normalMap: tailTex.normalMap,
    normalScale: new THREE.Vector2(0.44, 0.44),
    roughnessMap: tailTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const earOuterMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahEar_Outer',
    map: earOuterTex.map,
    normalMap: earOuterTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: earOuterTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const earInnerMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahEar_Inner',
    map: earInnerTex.map,
    normalMap: earInnerTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: earInnerTex.roughnessMap,
    roughness: 0.84,
    metalness: 0.0,
  });

  // Smooth warm golden-amber fur (no spots) for subtle crown hair tuft & blink eyelids
  const smoothGoldMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_SmoothGold',
    color: 0xf4a624,
    roughness: 0.78,
    metalness: 0.0,
  });

  const darkSpotMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_DarkEspresso',
    color: 0x2a160c,
    roughness: 0.76,
    metalness: 0.0,
  });

  const noseMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Nose',
    color: 0x24120c,
    roughness: 0.22,
    metalness: 0.05,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Mouth',
    color: 0x5c181d,
    roughness: 0.65,
    metalness: 0.0,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Tongue',
    color: 0xf47285,
    roughness: 0.45,
    metalness: 0.0,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Cheetah_Eye',
    map: eyeTex.map,
    roughnessMap: eyeTex.roughnessMap,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const scarfMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_ScarfCrimson',
    map: scarfTex.map,
    normalMap: scarfTex.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughnessMap: scarfTex.roughnessMap,
    roughness: 0.66,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.20,
    metalness: 0.92,
  });

  const rubyGemMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Cheetah_RubyGem',
    color: 0xc81e1e,
    emissive: 0x450a0a,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  // =========================================================
  // 2. PLUSH ROUNDED TORSO, RUMP, CHEST & ADORABLE HEAD
  // =========================================================
  const goldenBodyParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const smoothGoldParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  // Smooth rounded rump dome seamlessly overlapping torso (-Z has zero flat wall!)
  goldenBodyParts.push(
    buildEllipsoid([0.160 * S, 0.145 * S, 0.155 * S], v(0, 0.264, -0.175), 24, 18, () => [
      bw('Pelvis', 0.92),
      bw('Spine_01', 0.08),
    ]),
  );

  // Continuous sleek-yet-plump cheetah cub torso sweeping smoothly through belly to chest & neck
  goldenBodyParts.push(
    loftS(
      [
        { center: v(0, 0.264, -0.220), rx: 0.130, ry: 0.122, forward: new THREE.Vector3(0, 0.10, 0.99), weights: [bw('Pelvis', 0.96), bw('Spine_01', 0.04)] },
        { center: v(0, 0.266, -0.120), rx: 0.166, ry: 0.150, forward: new THREE.Vector3(0, 0.06, 0.99), weights: [bw('Pelvis', 0.65), bw('Spine_01', 0.35)] },
        { center: v(0, 0.274, 0.005), rx: 0.176, ry: 0.156, forward: new THREE.Vector3(0, 0.12, 0.99), weights: [bw('Spine_01', 0.72), bw('Spine_02', 0.28)] },
        { center: v(0, 0.300, 0.118), rx: 0.178, ry: 0.162, forward: new THREE.Vector3(0, 0.28, 0.96), weights: [bw('Spine_01', 0.22), bw('Spine_02', 0.78)] },
        { center: v(0, 0.362, 0.195), rx: 0.164, ry: 0.148, forward: new THREE.Vector3(0, 0.62, 0.78), weights: [bw('Spine_02', 0.66), bw('Neck', 0.34)] },
        { center: v(0, 0.448, 0.212), rx: 0.134, ry: 0.126, forward: new THREE.Vector3(0, 0.94, 0.34), weights: [bw('Neck', 0.78), bw('Spine_02', 0.22)] },
        { center: v(0, 0.530, 0.212), rx: 0.122, ry: 0.116, forward: new THREE.Vector3(0, 0.98, 0.16), weights: [bw('Neck', 0.40), bw('Head', 0.60)] },
      ],
      { radialSegments: 26, capStart: true, capEnd: true },
    ),
  );

  // Soft plush rounded cream belly & chest pillow (smoothly rounded, zero angular belly keel!)
  creamParts.push(
    buildEllipsoid([0.146 * S, 0.106 * S, 0.215 * S], v(0, 0.214, 0.032), 24, 16, () => [
      bw('Spine_01', 0.55),
      bw('Spine_02', 0.35),
      bw('Pelvis', 0.10),
    ]),
    buildEllipsoid([0.156 * S, 0.142 * S, 0.140 * S], v(0, 0.312, 0.205), 24, 18, () => [
      bw('Spine_02', 0.74),
      bw('Neck', 0.26),
    ]),
    buildEllipsoid([0.122 * S, 0.095 * S, 0.105 * S], v(0, 0.415, 0.226), 20, 14, () => [
      bw('Neck', 0.75),
      bw('Spine_02', 0.25),
    ]),
  );

  // Adorable plush rounded feline cub head (smooth silhouette with gentle wide lower cheeks!)
  const headCenter = v(0, 0.642, 0.214);
  const headRadii: [number, number, number] = [0.244 * S, 0.202 * S, 0.212 * S];
  headParts.push(
    buildEllipsoid(headRadii, headCenter, 32, 24, () => [bw('Head', 0.96), bw('Neck', 0.04)]),
  );

  // Smooth cream lower cheek volume blended naturally into head (no protruding bumper balls!)
  for (const sgn of [-1, 1]) {
    creamParts.push(
      buildEllipsoid(
        [0.122 * S, 0.082 * S, 0.114 * S],
        v(sgn * 0.126, 0.552, 0.292),
        18,
        14,
        () => [bw('Head', 1.0)],
      ),
    );
  }

  // Soft cream muzzle / whisker pads + gentle rounded chin
  creamParts.push(
    buildEllipsoid([0.104 * S, 0.068 * S, 0.096 * S], v(0, 0.562, 0.368), 20, 14, () => [
      bw('Head', 0.95),
      bw('Jaw', 0.05),
    ]),
    buildEllipsoid([0.058 * S, 0.048 * S, 0.054 * S], v(0.048, 0.556, 0.394), 16, 12, () => [
      bw('Head', 1.0),
    ]),
    buildEllipsoid([0.058 * S, 0.048 * S, 0.054 * S], v(-0.048, 0.556, 0.394), 16, 12, () => [
      bw('Head', 1.0),
    ]),
    buildEllipsoid([0.068 * S, 0.044 * S, 0.070 * S], v(0, 0.506, 0.368), 16, 12, () => [
      bw('Jaw', 0.85),
      bw('Head', 0.15),
    ]),
  );

  // Natural asymmetric paper-flush forehead cheetah spots (zero bulging or domino pattern!)
  const headSpots: Array<{ dir: [number, number, number]; ru: number; rv: number; roll: number }> = [
    { dir: [-0.05, 0.72, 0.69], ru: 0.017, rv: 0.014, roll: 0.1 },
    { dir: [-0.28, 0.67, 0.69], ru: 0.015, rv: 0.012, roll: 0.35 },
    { dir: [0.24, 0.69, 0.68], ru: 0.016, rv: 0.013, roll: -0.25 },
    { dir: [-0.46, 0.52, 0.72], ru: 0.013, rv: 0.011, roll: 0.4 },
    { dir: [0.46, 0.50, 0.73], ru: 0.014, rv: 0.011, roll: -0.4 },
    { dir: [0.06, 0.88, 0.47], ru: 0.018, rv: 0.014, roll: -0.15 },
    { dir: [-0.26, 0.87, 0.42], ru: 0.015, rv: 0.013, roll: 0.3 },
    { dir: [0.34, 0.84, 0.42], ru: 0.015, rv: 0.012, roll: -0.3 },
    // Natural cheek temple spots
    { dir: [-0.82, 0.06, 0.57], ru: 0.015, rv: 0.012, roll: 0.2 },
    { dir: [0.82, 0.06, 0.57], ru: 0.015, rv: 0.012, roll: -0.2 },
    { dir: [-0.86, 0.24, 0.45], ru: 0.014, rv: 0.011, roll: 0.35 },
    { dir: [0.86, 0.24, 0.45], ru: 0.014, rv: 0.011, roll: -0.35 },
    // Natural asymmetric back-of-head spots (never a dice pattern!)
    { dir: [-0.22, 0.62, -0.75], ru: 0.016, rv: 0.013, roll: 0.25 },
    { dir: [0.32, 0.44, -0.84], ru: 0.015, rv: 0.012, roll: -0.4 },
    { dir: [-0.48, 0.26, -0.84], ru: 0.014, rv: 0.011, roll: 0.35 },
    { dir: [0.16, 0.18, -0.97], ru: 0.015, rv: 0.012, roll: 0.15 },
  ];
  for (const sp of headSpots) {
    darkParts.push(
      buildSurfaceSpot(
        headCenter,
        headRadii,
        new THREE.Vector3(sp.dir[0], sp.dir[1], sp.dir[2]),
        sp.ru * S,
        sp.rv * S,
        sp.roll,
        [bw('Head', 1.0)],
      ),
    );
  }

  // Soft plush warm-gold forehead crown tuft (smooth fur, no speckles!)
  smoothGoldParts.push(
    buildLoftedRibbon(
      [v(0, 0.818, 0.232), v(0, 0.856, 0.244), v(0, 0.876, 0.268)],
      (t) => (0.046 * Math.sin(Math.pow(1 - t * 0.85, 0.65) * Math.PI * 0.5)) * S,
      (t) => (0.028 * (1 - t * 0.72)) * S,
      () => [bw('Head', 1.0)],
      10,
      12,
    ),
    buildLoftedRibbon(
      [v(0.026, 0.816, 0.226), v(0.048, 0.848, 0.238), v(0.058, 0.864, 0.256)],
      (t) => (0.028 * (1 - t * 0.80)) * S,
      (t) => (0.018 * (1 - t * 0.76)) * S,
      () => [bw('Head', 1.0)],
      8,
      10,
    ),
  );

  // =========================================================
  // 3. SIGNATURE ROUNDED CHEETAH EARS (Deeply Seated, Espresso Rim + Peach Inner)
  // =========================================================
  const earOuterParts: THREE.BufferGeometry[] = [];
  const earInnerParts: THREE.BufferGeometry[] = [];

  for (const sgn of [-1, 1]) {
    const earBone: CheetahBoneName = sgn > 0 ? 'Ear_L' : 'Ear_R';
    const outerGeo = new THREE.SphereGeometry(1, 20, 16);
    outerGeo.scale(0.088 * ES * S, 0.104 * ES * S, 0.048 * ES * S);
    const eMat = new THREE.Matrix4().compose(
      v(sgn * 0.166, 0.802, 0.186),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, sgn * 0.32, -sgn * 0.40)),
      new THREE.Vector3(1, 1, 1),
    );
    outerGeo.applyMatrix4(eMat);
    earOuterParts.push(skinStaticGeometry(outerGeo, [bw(earBone, 0.88), bw('Head', 0.12)]));

    const innerGeo = new THREE.SphereGeometry(1, 16, 12);
    innerGeo.scale(0.060 * ES * S, 0.070 * ES * S, 0.028 * ES * S);
    const iMat = new THREE.Matrix4().compose(
      v(sgn * 0.162, 0.796, 0.212),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, sgn * 0.32, -sgn * 0.40)),
      new THREE.Vector3(1, 1, 1),
    );
    innerGeo.applyMatrix4(iMat);
    earInnerParts.push(skinStaticGeometry(innerGeo, [bw(earBone, 0.88), bw('Head', 0.12)]));
  }

  // =========================================================
  // 4. BIG GLOSSY EYES, BLINK MORPH, BOLD TEAR STRIPES, NOSE & SMILE
  // =========================================================
  const makeCheetahEye = (sgn: number) => {
    const g = new THREE.SphereGeometry(0.078 * S, 26, 20);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / (0.078 * S);
      const py = pos.getY(i) / (0.078 * S);
      uv.setXY(i, 0.5 + px * 0.44, 0.5 - py * 0.44);
    }
    uv.needsUpdate = true;
    g.scale(1.0, 1.07, 0.64);
    g.rotateY(sgn * 0.26);
    g.rotateX(-0.04);
    g.translate(sgn * 0.100 * S, 0.652 * S, 0.382 * S);
    return skinStaticGeometry(g, [bw('Head', 1.0)]);
  };
  const eyesGeo = mergeSkinnedGeometries([makeCheetahEye(1), makeCheetahEye(-1)]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Eyes', eyesGeo, eyeMat, skeleton));

  // Clean recessed Blink eyelids (tucked neatly above lash line when open!)
  const buildEyelidPair = (closed: boolean): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const sgn of [-1, 1]) {
      const phiLen = closed ? Math.PI : Math.PI * 0.18;
      const lid = new THREE.SphereGeometry(0.080 * S, 18, 12, 0, Math.PI * 2, 0.02, phiLen);
      lid.scale(1.01, 1.06, 0.66);
      lid.rotateX(closed ? 0.06 : -0.45);
      lid.rotateY(sgn * 0.26);
      lid.translate(sgn * 0.100 * S, (closed ? 0.652 : 0.658) * S, (closed ? 0.385 : 0.368) * S);
      parts.push(skinStaticGeometry(lid, [bw('Head', 1.0)]));
    }
    return mergeSkinnedGeometries(parts);
  };
  const lidOpen = buildEyelidPair(false);
  const lidClosed = buildEyelidPair(true);
  lidOpen.morphAttributes.position = [
    new THREE.Float32BufferAttribute(lidClosed.getAttribute('position').array.slice(), 3),
  ];
  const eyelidMesh = makeSkinnedMesh('Cheetah_Eyelids', lidOpen, smoothGoldMat, skeleton);
  eyelidMesh.morphTargetDictionary = { Blink: 0 };
  eyelidMesh.morphTargetInfluences = [0];
  rootGroup.add(eyelidMesh);

  for (const sgn of [-1, 1]) {
    // Crisp dark upper lash arch hugging top rim of each eye cleanly
    darkParts.push(
      buildLoftedRibbon(
        [
          v(sgn * 0.044, 0.692, 0.408),
          v(sgn * 0.095, 0.722, 0.418),
          v(sgn * 0.154, 0.702, 0.390),
          v(sgn * 0.178, 0.674, 0.356),
        ],
        (t) => (0.0115 + 0.005 * Math.sin(t * Math.PI)) * S,
        (t) => (0.008 + 0.003 * Math.sin(t * Math.PI)) * S,
        () => [bw('Head', 1.0)],
        14,
        8,
      ),
    );

    // Cute eager arched dark eyebrows seated flush on golden forehead (no floating white puffs!)
    darkParts.push(
      buildLoftedRibbon(
        [
          v(sgn * 0.056, 0.752, 0.376),
          v(sgn * 0.104, 0.768, 0.374),
          v(sgn * 0.150, 0.744, 0.348),
        ],
        (t) => (0.0105 * (1 - 0.32 * Math.abs(t - 0.5))) * S,
        () => 0.006 * S,
        () => [bw('Head', 1.0)],
        10,
        8,
      ),
    );

    // ICONIC BOLD CHEETAH TEAR STRIPES curving cleanly OUTSIDE the cream muzzle!
    darkParts.push(
      buildLoftedRibbon(
        [
          v(sgn * 0.046, 0.620, 0.422),
          v(sgn * 0.052, 0.592, 0.448),
          v(sgn * 0.064, 0.562, 0.456),
          v(sgn * 0.068, 0.534, 0.444),
        ],
        (t) => (0.0135 - t * 0.002 + 0.0025 * Math.sin(t * Math.PI)) * S,
        (t) => (0.0085 - t * 0.0015) * S,
        () => [bw('Head', 1.0)],
        16,
        10,
      ),
    );

    // Tiny adorable whisker dots on muzzle pads
    for (const [dx, dy, dz] of [
      [0.050, 0.554, 0.448],
      [0.068, 0.548, 0.440],
      [0.060, 0.566, 0.444],
    ]) {
      darkParts.push(
        buildEllipsoid([0.0038 * S, 0.0038 * S, 0.0038 * S], v(sgn * dx, dy, dz), 6, 5, () => [bw('Head', 1.0)]),
      );
    }
  }

  // Glossy dark-chocolate rounded cat nose
  const noseGeo = buildEllipsoid([0.031 * S, 0.022 * S, 0.024 * S], v(0, 0.580, 0.450), 16, 12, () => [bw('Head', 1.0)]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Nose', noseGeo, noseMat, skeleton));

  // Happy cute cat W-smile + soft open rosy mouth peek
  darkParts.push(
    buildLoftedRibbon(
      [v(0, 0.564, 0.450), v(0, 0.542, 0.448)],
      () => 0.0052 * S,
      () => 0.0042 * S,
      () => [bw('Head', 1.0)],
      6,
      6,
    ),
    buildLoftedRibbon(
      [
        v(-0.048, 0.538, 0.434),
        v(-0.022, 0.530, 0.446),
        v(0, 0.540, 0.450),
        v(0.022, 0.530, 0.446),
        v(0.048, 0.538, 0.434),
      ],
      () => 0.0052 * S,
      () => 0.0048 * S,
      () => [bw('Head', 1.0)],
      14,
      6,
    ),
  );

  const mouthCavityGeo = buildEllipsoid([0.028 * S, 0.018 * S, 0.016 * S], v(0, 0.519, 0.429), 12, 8, () => [
    bw('Jaw', 0.72),
    bw('Head', 0.28),
  ]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Mouth', mouthCavityGeo, mouthInnerMat, skeleton));
  const tongueGeo = buildEllipsoid([0.019 * S, 0.010 * S, 0.014 * S], v(0, 0.510, 0.436), 10, 8, () => [
    bw('Jaw', 0.85),
    bw('Head', 0.15),
  ]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Tongue', tongueGeo, tongueMat, skeleton));

  // =========================================================
  // 5. FOUR SMOOTH PLUSH CHEETAH LEGS & PAWS (Zero sharp joints, minY ~ 0.002!)
  // =========================================================
  for (const sgn of [-1, 1]) {
    const fLeg: CheetahBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    const fPaw: CheetahBoneName = sgn > 0 ? 'Front_Paw_L' : 'Front_Paw_R';
    const hLeg: CheetahBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const hPaw: CheetahBoneName = sgn > 0 ? 'Hind_Paw_L' : 'Hind_Paw_R';

    // Rounded plush shoulder dome blending front leg smoothly into torso flank
    goldenBodyParts.push(
      buildEllipsoid([0.088 * S, 0.098 * S, 0.102 * S], v(sgn * 0.096, 0.290, 0.132), 18, 14, () => [
        bw('Spine_02', 0.55),
        bw(fLeg, 0.45),
      ]),
    );

    // Smooth curved front leg (6 rings)
    goldenBodyParts.push(
      loftS(
        [
          { center: v(sgn * 0.112, 0.305, 0.132), rx: 0.072, ry: 0.080, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw('Spine_02', 0.45), bw(fLeg, 0.55)] },
          { center: v(sgn * 0.112, 0.245, 0.142), rx: 0.062, ry: 0.066, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(fLeg, 0.80), bw('Spine_02', 0.20)] },
          { center: v(sgn * 0.112, 0.180, 0.150), rx: 0.054, ry: 0.056, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(fLeg, 0.88), bw(fPaw, 0.12)] },
          { center: v(sgn * 0.112, 0.118, 0.158), rx: 0.049, ry: 0.050, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(fLeg, 0.52), bw(fPaw, 0.48)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    // Soft rounded cream ankle sock & paw
    creamParts.push(
      buildEllipsoid([0.050 * S, 0.032 * S, 0.050 * S], v(sgn * 0.112, 0.116, 0.158), 16, 10, () => [
        bw(fLeg, 0.45),
        bw(fPaw, 0.55),
      ]),
      loftS(
        [
          { center: v(sgn * 0.112, 0.116, 0.158), rx: 0.049, ry: 0.050, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(fLeg, 0.45), bw(fPaw, 0.55)] },
          { center: v(sgn * 0.112, 0.068, 0.168), rx: 0.048, ry: 0.047, forward: new THREE.Vector3(0, -1, 0.14), weights: [bw(fPaw, 1.0)] },
          { center: v(sgn * 0.112, 0.034, 0.186), rx: 0.049, ry: 0.032, forward: new THREE.Vector3(0, -0.78, 0.62), weights: [bw(fPaw, 1.0)] },
          { center: v(sgn * 0.112, 0.024, 0.208), rx: 0.050, ry: 0.022, forward: new THREE.Vector3(0, -0.25, 0.96), weights: [bw(fPaw, 1.0)] },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.112 + toeIdx * 0.025;
      const tz = 0.232 + (toeIdx === 0 ? 0.011 : 0);
      creamParts.push(
        buildEllipsoid([0.019 * S, 0.021 * S, 0.028 * S], v(tx, 0.023, tz), 12, 10, () => [bw(fPaw, 1.0)]),
      );
      darkParts.push(
        buildEllipsoid([0.0068 * S, 0.0068 * S, 0.012 * S], v(tx, 0.012, tz + 0.021), 8, 6, () => [bw(fPaw, 1.0)]),
      );
    }

    // Smooth rounded muscular haunch dome blending hind leg seamlessly into rump!
    goldenBodyParts.push(
      buildEllipsoid([0.098 * S, 0.108 * S, 0.122 * S], v(sgn * 0.098, 0.270, -0.148), 20, 16, () => [
        bw('Pelvis', 0.56),
        bw(hLeg, 0.44),
      ]),
    );
    // Smooth curved hind leg (no triangular hock kink!)
    goldenBodyParts.push(
      loftS(
        [
          { center: v(sgn * 0.120, 0.268, -0.145), rx: 0.082, ry: 0.088, forward: new THREE.Vector3(0, -0.92, -0.38), weights: [bw('Pelvis', 0.48), bw(hLeg, 0.52)] },
          { center: v(sgn * 0.120, 0.212, -0.158), rx: 0.068, ry: 0.072, forward: new THREE.Vector3(0, -0.98, 0.08), weights: [bw(hLeg, 0.85), bw(hPaw, 0.15)] },
          { center: v(sgn * 0.120, 0.160, -0.142), rx: 0.056, ry: 0.058, forward: new THREE.Vector3(0, -0.96, 0.28), weights: [bw(hLeg, 0.72), bw(hPaw, 0.28)] },
          { center: v(sgn * 0.120, 0.116, -0.118), rx: 0.050, ry: 0.051, forward: new THREE.Vector3(0, -0.98, 0.18), weights: [bw(hLeg, 0.50), bw(hPaw, 0.50)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    // Soft rounded cream hind sock & paw
    creamParts.push(
      buildEllipsoid([0.051 * S, 0.032 * S, 0.051 * S], v(sgn * 0.120, 0.115, -0.118), 16, 10, () => [
        bw(hLeg, 0.45),
        bw(hPaw, 0.55),
      ]),
      loftS(
        [
          { center: v(sgn * 0.120, 0.115, -0.118), rx: 0.050, ry: 0.051, forward: new THREE.Vector3(0, -1, 0.12), weights: [bw(hLeg, 0.48), bw(hPaw, 0.52)] },
          { center: v(sgn * 0.120, 0.068, -0.105), rx: 0.049, ry: 0.048, forward: new THREE.Vector3(0, -1, 0.16), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.120, 0.034, -0.088), rx: 0.050, ry: 0.032, forward: new THREE.Vector3(0, -0.78, 0.62), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.120, 0.024, -0.066), rx: 0.051, ry: 0.022, forward: new THREE.Vector3(0, -0.25, 0.96), weights: [bw(hPaw, 1.0)] },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.120 + toeIdx * 0.026;
      const tz = -0.040 + (toeIdx === 0 ? 0.011 : 0);
      creamParts.push(
        buildEllipsoid([0.019 * S, 0.021 * S, 0.028 * S], v(tx, 0.023, tz), 12, 10, () => [bw(hPaw, 1.0)]),
      );
      darkParts.push(
        buildEllipsoid([0.0068 * S, 0.0068 * S, 0.012 * S], v(tx, 0.012, tz + 0.021), 8, 6, () => [bw(hPaw, 1.0)]),
      );
    }
  }

  // =========================================================
  // 6. ICONIC LONG RINGED CHEETAH TAIL (Plush rounded tip!)
  // =========================================================
  const tailCurve = new THREE.CatmullRomCurve3([
    v(0, 0.264, -0.145),
    v(0, 0.252, -0.305 * TS),
    v(0, 0.302 * (0.94 + 0.06 * TS), -0.478 * TS),
    v(0, 0.435 * (0.92 + 0.08 * TS), -0.578 * TS),
    v(0, 0.608 * (0.90 + 0.10 * TS), -0.548 * TS),
    v(0, 0.720 * (0.90 + 0.10 * TS), -0.468 * TS),
    v(0, 0.742 * (0.90 + 0.10 * TS), -0.408 * TS),
  ]);
  const tailRings: LoftRing[] = [];
  const tSteps = 30;
  for (let i = 0; i <= tSteps; i++) {
    const t = i / tSteps;
    const pt = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t).normalize();
    const shaftR =
      t < 0.76 ? 0.070 - t * 0.016 : 0.058 + 0.009 * Math.sin(((t - 0.76) / 0.24) * Math.PI);
    // Smooth hemispherical tip cap (zero pointy cone bump!)
    const tipTaper =
      t > 0.88 ? Math.max(0.012, shaftR * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.88) / 0.125, 2)))) : shaftR;
    const weights: BoneWeightSample[] =
      t < 0.18
        ? [bw('Pelvis', 0.68 - t * 2.0), bw('Tail_01', 0.32 + t * 2.0)]
        : t < 0.46
          ? [bw('Tail_01', 0.52), bw('Tail_02', 0.48)]
          : t < 0.76
            ? [bw('Tail_02', 0.40), bw('Tail_03', 0.60)]
            : [bw('Tail_03', 0.35), bw('Tail_Tip', 0.65)];
    tailRings.push({
      center: pt,
      rx: tipTaper * S,
      ry: tipTaper * 1.03 * S,
      forward: tangent,
      weights,
    });
  }
  const mainTailGeo = buildLoftedMesh(tailRings, { radialSegments: 24, capStart: true, capEnd: true });
  rootGroup.add(makeSkinnedMesh('Cheetah_Tail_Ringed', mainTailGeo, tailFurMat, skeleton));

  // =========================================================
  // 7. VELVETY CRIMSON RUNNER SCARF / BANDANA & PROUD GOLD DIAMOND CLASP
  // =========================================================
  const scarfParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];

  // Smooth rounded crimson neck collar (no corduroy ribs!)
  const collarRing = new THREE.TorusGeometry(0.156 * S, 0.044 * S, 20, 44);
  collarRing.rotateX(Math.PI / 2 + 0.22);
  collarRing.scale(1.02, 1.0, 1.08);
  collarRing.translate(0, 0.448 * S, 0.214 * S);
  scarfParts.push(skinStaticGeometry(collarRing, [bw('Neck', 0.72), bw('Spine_02', 0.28)]));

  const collarFold = new THREE.TorusGeometry(0.148 * S, 0.026 * S, 16, 40);
  collarFold.rotateX(Math.PI / 2 + 0.24);
  collarFold.scale(1.03, 1.0, 1.06);
  collarFold.translate(0, 0.472 * S, 0.216 * S);
  scarfParts.push(skinStaticGeometry(collarFold, [bw('Neck', 0.80), bw('Spine_02', 0.20)]));

  // Front triangular bandana bib draping cleanly down over the cream chest!
  const bibShape = new THREE.Shape();
  bibShape.moveTo(-0.118 * S, 0.068 * S);
  bibShape.quadraticCurveTo(0, 0.088 * S, 0.118 * S, 0.068 * S);
  bibShape.quadraticCurveTo(0.068 * S, -0.026 * S, 0, -0.102 * S);
  bibShape.quadraticCurveTo(-0.068 * S, -0.026 * S, -0.118 * S, 0.068 * S);
  const bibGeo = new THREE.ExtrudeGeometry(bibShape, {
    depth: 0.024 * S,
    bevelEnabled: true,
    bevelThickness: 0.009 * S,
    bevelSize: 0.007 * S,
    bevelSegments: 3,
    curveSegments: 16,
  });
  bibGeo.center();
  const bibPos = bibGeo.attributes.position;
  for (let i = 0; i < bibPos.count; i++) {
    const x = bibPos.getX(i);
    const y = bibPos.getY(i);
    const z = bibPos.getZ(i);
    const curveBack = -(x * x) / (0.28 * S) - Math.max(0, y) * 0.16;
    bibPos.setZ(i, z + curveBack);
  }
  bibGeo.computeVertexNormals();
  bibGeo.rotateX(-0.32);
  bibGeo.translate(0, 0.368 * S, 0.380 * S);
  scarfParts.push(skinStaticGeometry(bibGeo, [bw('Spine_02', 0.72), bw('Neck', 0.28)]));

  // PROUD gleaming beveled gold diamond clasp OUTSIDE the front of the collar (zero clipping!)
  const diamondOuter = new THREE.OctahedronGeometry(0.052 * S, 0);
  diamondOuter.scale(0.84, 1.08, 0.44);
  diamondOuter.rotateX(-0.18);
  diamondOuter.translate(0, 0.422 * S, 0.432 * S);
  goldParts.push(skinStaticGeometry(diamondOuter, [bw('Neck', 0.65), bw('Spine_02', 0.35)]));

  // Glowing ruby inner diamond gem seated crisply on the front face of the gold clasp
  const diamondGem = new THREE.OctahedronGeometry(0.031 * S, 0);
  diamondGem.scale(0.80, 1.02, 0.42);
  diamondGem.rotateX(-0.18);
  diamondGem.translate(0, 0.422 * S, 0.446 * S);
  gemParts.push(skinStaticGeometry(diamondGem, [bw('Neck', 0.65), bw('Spine_02', 0.35)]));

  // Back knot + TWO dynamic flowing crimson scarf tails streaming back!
  scarfParts.push(
    buildEllipsoid([0.048 * S, 0.044 * S, 0.044 * S], v(-0.02, 0.452, 0.068), 14, 12, () => [
      bw('Neck', 0.8),
      bw('Spine_02', 0.2),
    ]),
  );
  scarfParts.push(
    buildLoftedRibbon(
      [
        v(-0.032, 0.458, 0.068),
        v(-0.145, 0.505, -0.028),
        v(-0.255, 0.525, -0.155),
        v(-0.345, 0.585, -0.275),
        v(-0.395, 0.648, -0.355),
      ],
      (t) =>
        (0.042 + 0.056 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.88)) *
        (t > 0.90 ? 1 - (t - 0.90) * 6 : 1) *
        S,
      (t) => (0.014 - t * 0.004) * S,
      (t) => (t < 0.35 ? [bw('Neck', 0.7), bw('Spine_02', 0.3)] : [bw('Spine_02', 0.82), bw('Spine_01', 0.18)]),
      18,
      12,
    ),
  );
  scarfParts.push(
    buildLoftedRibbon(
      [
        v(-0.015, 0.436, 0.064),
        v(-0.118, 0.422, -0.048),
        v(-0.228, 0.398, -0.185),
        v(-0.312, 0.372, -0.305),
      ],
      (t) =>
        (0.032 + 0.038 * Math.sin(Math.pow(t, 0.75) * Math.PI * 0.9)) *
        (t > 0.90 ? 1 - (t - 0.90) * 6 : 1) *
        S,
      (t) => (0.011 - t * 0.003) * S,
      (t) => (t < 0.35 ? [bw('Neck', 0.65), bw('Spine_02', 0.35)] : [bw('Spine_02', 0.75), bw('Spine_01', 0.25)]),
      14,
      12,
    ),
  );

  // =========================================================
  // 8. ASSEMBLE SKINNED MESHES
  // =========================================================
  rootGroup.add(makeSkinnedMesh('Cheetah_Body_Golden', mergeSkinnedGeometries(goldenBodyParts), goldenFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Head_Golden', mergeSkinnedGeometries(headParts), headFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Crown_Tuft', mergeSkinnedGeometries(smoothGoldParts), smoothGoldMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Fur_Cream', mergeSkinnedGeometries(creamParts), creamFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Ears_Outer', mergeSkinnedGeometries(earOuterParts), earOuterMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Ears_Inner', mergeSkinnedGeometries(earInnerParts), earInnerMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Spots_Details', mergeSkinnedGeometries(darkParts), darkSpotMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Scarf_Crimson', mergeSkinnedGeometries(scarfParts), scarfMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Scarf_GoldClasp', mergeSkinnedGeometries(goldParts), goldMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Scarf_RubyGem', mergeSkinnedGeometries(gemParts), rubyGemMat, skeleton));

  // Ensure grounded cleanly flush with podium (minY = 0.002 * S)
  rootGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rootGroup);
  if (box.min.y < 0.002 * S) {
    rootBone.position.y += 0.002 * S - box.min.y;
  }

  // =========================================================
  // 9. STANDARD 10 ANIMATION CLIPS (energetic cheetah speed personality!)
  // =========================================================
  const qTrack = (bone: CheetahBoneName, times: number[], eulerRad: [number, number, number][]) => {
    const vals: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of eulerRad) {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, vals);
  };

  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      qTrack('Spine_01', [0, 1.2, 2.4], [[0, 0, 0], [0.03, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 1.2, 2.4], [[0, 0, 0], [-0.04, 0.05, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [-0.05, 0, 0.06], [0.04, 0, -0.04], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [0.04, 0, 0.04], [-0.05, 0, -0.06], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.04, 0.14, 0], [0, 0, 0], [0.04, -0.14, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0, 0.16, 0.06], [0, 0, 0], [0, -0.16, -0.06], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Blink', 1.0, [
      new THREE.NumberKeyframeTrack('Cheetah_Eyelids.morphTargetInfluences[Blink]', [0, 0.35, 0.45, 0.56, 1.0], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.4, [
      qTrack('Neck', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0, 0.14, 0], [0, 0, 0], [0, -0.14, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [-0.05, 0.24, 0.05], [0, 0, 0], [-0.05, -0.24, -0.05], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 1.8, [
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.05, 0.28, 0], [0, 0, 0], [0.05, -0.28, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0, 0.30, 0.08], [0, 0, 0], [0, -0.30, -0.08], [0, 0, 0]]),
      qTrack('Tail_03', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0, 0.24, 0.10], [0, 0, 0], [0, -0.24, -0.10], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.4, [
      qTrack('Spine_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.10, 0, 0], [-0.08, 0, 0], [0.06, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.36, 0, 0.08], [0.12, 0, 0], [-0.26, 0, 0.06], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0, 0], [-0.36, 0, -0.08], [0.08, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.14, 0.20, 0], [0.05, -0.20, 0], [0.14, 0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.8, [
      qTrack('Spine_01', [0, 0.9, 1.8], [[0, 0, 0], [0.14, 0, 0], [0, 0, 0]]),
      qTrack('Neck', [0, 0.9, 1.8], [[0, 0, 0], [-0.10, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.9, 1.8], [[0, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.9, 1.8], [[0, 0, 0], [-0.18, 0, 0.14], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.9, 1.8], [[0, 0, 0], [-0.18, 0, -0.14], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.9, 1.8], [[0, 0, 0], [-0.22, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.6, [
      qTrack('Spine_01', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [-0.10, 0, 0], [0.06, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [-0.12, 0.12, 0.10], [0.04, -0.10, -0.06], [-0.10, 0.08, 0.08], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [-0.30, 0, 0.08], [0, 0, 0], [-0.24, 0, 0.06], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.4, 0.8, 1.2, 1.6], [[0, 0, 0], [-0.16, 0, -0.05], [-0.28, 0, -0.08], [0, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.25, 0.5, 0.75, 1.0, 1.3, 1.6], [[0, 0, 0], [0.08, 0.34, 0], [0.08, -0.34, 0], [0.08, 0.34, 0], [0.08, -0.34, 0], [0.04, 0.20, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.6, [
      qTrack('Neck', [0, 0.45, 0.9, 1.3, 1.6], [[0, 0, 0], [0.24, 0, 0], [0.18, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.45, 0.9, 1.3, 1.6], [[0, 0, 0], [0.22, 0, 0], [0.14, 0, 0], [0.20, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.35, 0.55, 0.75, 0.95, 1.15, 1.6], [[0, 0, 0], [0.26, 0, 0], [0.05, 0, 0], [0.24, 0, 0], [0.05, 0, 0], [0.20, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.0, [
      qTrack('Spine_01', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.08, 0, 0], [-0.04, 0, 0], [0.08, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [-0.34, 0, 0], [0, 0, 0], [0.28, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.28, 0, 0], [0, 0, 0], [-0.34, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_L', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.26, 0, 0], [0, 0, 0], [-0.32, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [-0.32, 0, 0], [0, 0, 0], [0.26, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.06, 0.20, 0], [0, 0, 0], [0.06, -0.20, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 2.0, [
      qTrack('Spine_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.12, 0, 0], [-0.16, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0], [-0.22, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.02, 0, 0], [0.28, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.10, 0, 0], [-0.46, 0, 0.12], [-0.20, 0, 0.05], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.10, 0, 0], [-0.46, 0, -0.12], [-0.20, 0, -0.05], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.10, 0, 0], [0.24, 0.22, 0], [0.08, -0.12, 0], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerCheetahStageEntry(stageKey: CheetahStageKey) {
  const cfg = CHEETAH_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildCheetahStage(cfg);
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
            requiredBones: [...CHEETAH_BONE_NAMES],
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
        petId: 'pet_cheetah_pjok',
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
        pipelineVersion: 'v3.8.0-citah-lari',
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

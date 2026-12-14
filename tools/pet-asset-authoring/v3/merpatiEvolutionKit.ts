import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeCrystalTextures,
  bakeDovePlumageTextures,
  bakeDoveWingFeatherTextures,
  bakeGoldArmorTextures,
  bakeMagicBookTextures,
  bakeOrangeBeakFootTextures,
  bakeSapphireEyeTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export type MerpatiEvolutionStageKey = 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

export const AVIAN_BONE_NAMES = [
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
  'Hind_Leg_L',
  'Hind_Leg_R',
  'Wing_Root_L',
  'Wing_Mid_L',
  'Wing_Tip_L',
  'Wing_Root_R',
  'Wing_Mid_R',
  'Wing_Tip_R',
] as const;

export type AvianBoneName = (typeof AVIAN_BONE_NAMES)[number];

export interface MerpatiStageConfig {
  key: MerpatiEvolutionStageKey;
  stageNum: 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  wingSpanScale: number;
  wingRaiseY: number;
  headLiftY: number;
  crestMode: 'blue_tuft' | 'blue_cap' | 'tiara' | 'mythic_crown' | 'ultimate_crown';
  hasBookBadge: boolean;
  hasChestArmor: boolean;
  hasShoulderArmor: boolean;
  hasLegGreaves: boolean;
  hasWingGoldFiligree: boolean;
  floatingBookCount: 0 | 1 | 2;
  haloLevel: 0 | 1 | 2;
  primaryStops: [string, string, string];
  primaryEmissiveIntensity: number;
  shotDistanceMul: number;
}

export const MERPATI_EVOLUTION_CONFIGS: Record<MerpatiEvolutionStageKey, MerpatiStageConfig> = {
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Level 3-4 (Youngling · Sayap Mulai Tumbuh & Lencana Buku)',
    revisionId: 'merpati-pustaka-youngling-lv3-r2',
    glbFilename: 'merpati-pustaka-youngling-lv3.glb',
    shotPrefix: 'merpati-pustaka-youngling',
    displayName: 'Merpati Pustaka (Youngling Lv. 3-4)',
    bodyScale: 1.09,
    wingSpanScale: 1.24,
    wingRaiseY: 0.06,
    headLiftY: 0.02,
    crestMode: 'blue_tuft',
    hasBookBadge: true,
    hasChestArmor: false,
    hasShoulderArmor: false,
    hasLegGreaves: false,
    hasWingGoldFiligree: false,
    floatingBookCount: 0,
    haloLevel: 0,
    primaryStops: ['#1E3A8A', '#2563EB', '#93C5FD'],
    primaryEmissiveIntensity: 0.22,
    shotDistanceMul: 2.34,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Level 5-7 (Awakened · Jambul Biru-Emas & Kipas Sayap Luas)',
    revisionId: 'merpati-pustaka-awakened-lv5-r2',
    glbFilename: 'merpati-pustaka-awakened-lv5.glb',
    shotPrefix: 'merpati-pustaka-awakened',
    displayName: 'Merpati Pustaka (Awakened Lv. 5-7)',
    bodyScale: 1.21,
    wingSpanScale: 1.48,
    wingRaiseY: 0.12,
    headLiftY: 0.03,
    crestMode: 'blue_cap',
    hasBookBadge: true,
    hasChestArmor: false,
    hasShoulderArmor: true,
    hasLegGreaves: false,
    hasWingGoldFiligree: false,
    floatingBookCount: 0,
    haloLevel: 0,
    primaryStops: ['#1E3A8A', '#1D4ED8', '#7DD3FC'],
    primaryEmissiveIntensity: 0.28,
    shotDistanceMul: 2.38,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Level 8-10 (Ascendant · Zirah Emas Safir & Tiara Kebijaksanaan)',
    revisionId: 'merpati-pustaka-ascendant-lv8-r2',
    glbFilename: 'merpati-pustaka-ascendant-lv8.glb',
    shotPrefix: 'merpati-pustaka-ascendant',
    displayName: 'Merpati Pustaka (Ascendant Lv. 8-10)',
    bodyScale: 1.36,
    wingSpanScale: 1.66,
    wingRaiseY: 0.18,
    headLiftY: 0.04,
    crestMode: 'tiara',
    hasBookBadge: true,
    hasChestArmor: true,
    hasShoulderArmor: true,
    hasLegGreaves: true,
    hasWingGoldFiligree: false,
    floatingBookCount: 0,
    haloLevel: 1,
    primaryStops: ['#1E3A8A', '#2563EB', '#BAE6FD'],
    primaryEmissiveIntensity: 0.34,
    shotDistanceMul: 2.40,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Level 11-14 (Mythic · Mahkota Agung, Sayap Bercahaya & Kitab Melayang)',
    revisionId: 'merpati-pustaka-mythic-lv11-r2',
    glbFilename: 'merpati-pustaka-mythic-lv11.glb',
    shotPrefix: 'merpati-pustaka-mythic',
    displayName: 'Merpati Pustaka (Mythic Lv. 11-14)',
    bodyScale: 1.54,
    wingSpanScale: 1.84,
    wingRaiseY: 0.24,
    headLiftY: 0.05,
    crestMode: 'mythic_crown',
    hasBookBadge: true,
    hasChestArmor: true,
    hasShoulderArmor: true,
    hasLegGreaves: true,
    hasWingGoldFiligree: true,
    floatingBookCount: 1,
    haloLevel: 1,
    primaryStops: ['#1D4ED8', '#38BDF8', '#E0F2FE'],
    primaryEmissiveIntensity: 0.44,
    shotDistanceMul: 2.42,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Level 15 (Ultimate · Merpati Pustaka Legendaris Pembawa Pengetahuan!)',
    revisionId: 'merpati-pustaka-ultimate-lv15-r2',
    glbFilename: 'merpati-pustaka-ultimate-lv15.glb',
    shotPrefix: 'merpati-pustaka-ultimate',
    displayName: 'Merpati Pustaka Legendaris (Ultimate Lv. 15)',
    bodyScale: 1.94,
    wingSpanScale: 2.02,
    wingRaiseY: 0.30,
    headLiftY: 0.07,
    crestMode: 'ultimate_crown',
    hasBookBadge: true,
    hasChestArmor: true,
    hasShoulderArmor: true,
    hasLegGreaves: true,
    hasWingGoldFiligree: true,
    floatingBookCount: 2,
    haloLevel: 2,
    primaryStops: ['#1E40AF', '#38BDF8', '#F0F9FF'],
    primaryEmissiveIntensity: 0.56,
    shotDistanceMul: 2.46,
  },
};

function buildConeOrTuft(
  stations: Array<{ center: THREE.Vector3; rx: number; ry: number }>,
  weights: BoneWeightSample[],
  radialSegments = 16,
): THREE.BufferGeometry {
  return buildLoftedMesh(
    stations.map((s) => ({ ...s, weights })),
    { radialSegments, capStart: true, capEnd: true },
  );
}

function buildAvianFeatherBlade(
  rootPos: THREE.Vector3,
  tipPos: THREE.Vector3,
  width: number,
  thickness: number,
  archHeight: number,
  faceNormal: THREE.Vector3,
  weightsRoot: BoneWeightSample[],
  weightsTip: BoneWeightSample[],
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

  const stations = [
    { t: 0.0, wMul: 0.44, thMul: 0.90, lift: 0.0 },
    { t: 0.22, wMul: 0.88, thMul: 1.0, lift: 0.55 * archHeight },
    { t: 0.55, wMul: 1.0, thMul: 0.88, lift: 0.95 * archHeight },
    { t: 0.80, wMul: 0.86, thMul: 0.65, lift: 0.68 * archHeight },
    { t: 0.93, wMul: 0.54, thMul: 0.40, lift: 0.28 * archHeight },
    { t: 1.0, wMul: 0.16, thMul: 0.20, lift: 0.0 },
  ];

  const rings = stations.map((st) => {
    const center = rootPos
      .clone()
      .lerp(tipPos, st.t)
      .addScaledVector(nrm, st.lift * len);
    const wSum = weightsRoot.map((w) => ({ boneIndex: w.boneIndex, weight: w.weight * (1 - st.t) }));
    for (const wt of weightsTip) {
      const existing = wSum.find((item) => item.boneIndex === wt.boneIndex);
      if (existing) existing.weight += wt.weight * st.t;
      else wSum.push({ boneIndex: wt.boneIndex, weight: wt.weight * st.t });
    }
    return {
      center,
      rx: width * 0.5 * st.wMul,
      ry: thickness * 0.5 * st.thMul,
      forward: fwd,
      up: nrm,
      weights: wSum,
    };
  });

  const geo = buildLoftedMesh(rings, { radialSegments: 16, capStart: true, capEnd: true });
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const uOrig = uv.getX(i);
    const vOrig = uv.getY(i);
    const vCentered = 0.5 + 0.45 * Math.cos(uOrig * Math.PI * 2);
    uv.setXY(i, THREE.MathUtils.clamp(vOrig, 0.01, 0.99), THREE.MathUtils.clamp(vCentered, 0.02, 0.98));
  }
  uv.needsUpdate = true;
  return geo;
}

function skinStaticGeometry(geo: THREE.BufferGeometry, weights: BoneWeightSample[]): THREE.BufferGeometry {
  const count = geo.getAttribute('position').count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  const w0 = weights[0]?.weight ?? 1;
  const i0 = weights[0]?.boneIndex ?? 0;
  const w1 = weights[1]?.weight ?? 0;
  const i1 = weights[1]?.boneIndex ?? 0;
  for (let i = 0; i < count; i++) {
    skinIndices[i * 4] = i0;
    skinWeights[i * 4] = w0;
    skinIndices[i * 4 + 1] = i1;
    skinWeights[i * 4 + 1] = w1;
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

function buildSkinnedTorusRing(
  majorRadius: number,
  tubeRadius: number,
  center: THREE.Vector3,
  tiltEuler: [number, number, number],
  weights: BoneWeightSample[],
  scaleZ = 0.72,
  arc = Math.PI * 2,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(majorRadius, tubeRadius, 16, 48, arc);
  geo.scale(1, 1, scaleZ);
  geo.rotateX(tiltEuler[0]);
  geo.rotateY(tiltEuler[1]);
  geo.rotateZ(tiltEuler[2]);
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

/**
 * Builds a volumetric open magic knowledge book (gold hardcovers + curved glowing pages)
 * positioned & tilted in world space and cleanly bound to bone weights.
 */
function buildSkinnedOpenBook(
  center: THREE.Vector3,
  euler: [number, number, number],
  width: number,
  height: number,
  weights: BoneWeightSample[],
): { coverGeo: THREE.BufferGeometry; pagesGeo: THREE.BufferGeometry } {
  const rotMat = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(euler[0], euler[1], euler[2], 'XYZ'));
  const toWorld = (v: THREE.Vector3) => v.applyMatrix4(rotMat).add(center);
  const coverParts: THREE.BufferGeometry[] = [];
  const pageParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    // Rich golden beveled hardcover board
    const board = new THREE.BoxGeometry(width * 0.54, height, width * 0.075);
    board.translate(side * width * 0.27, 0, -width * 0.03);
    board.rotateY(side * -0.38);
    board.applyMatrix4(rotMat);
    board.translate(center.x, center.y, center.z);
    coverParts.push(skinStaticGeometry(board, weights));

    // Curved parchment page slab with continuous left-or-right-half UVs (0..0.48 or 0.52..1.0)
    const page = new THREE.BoxGeometry(width * 0.48, height * 0.87, width * 0.068, 4, 2, 1);
    const uvAttr = page.getAttribute('uv') as THREE.BufferAttribute;
    const posAttr = page.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const tX = px / (width * 0.48) + 0.5;
      const arch = Math.sin(tX * Math.PI) * width * 0.035;
      posAttr.setZ(i, posAttr.getZ(i) + arch);
      const uHalf = side < 0 ? tX * 0.48 : 0.52 + tX * 0.48;
      const vNorm = py / (height * 0.87) + 0.5;
      uvAttr.setXY(i, uHalf, vNorm);
    }
    uvAttr.needsUpdate = true;
    posAttr.needsUpdate = true;
    page.computeVertexNormals();
    page.translate(side * width * 0.24, 0, width * 0.035);
    page.rotateY(side * -0.34);
    page.applyMatrix4(rotMat);
    page.translate(center.x, center.y, center.z);
    pageParts.push(skinStaticGeometry(page, weights));
  }
  const spine = buildLoftedMesh(
    [
      { center: toWorld(new THREE.Vector3(0, -height * 0.49, -width * 0.05)), rx: width * 0.065, ry: width * 0.048, weights },
      { center: toWorld(new THREE.Vector3(0, height * 0.49, -width * 0.05)), rx: width * 0.065, ry: width * 0.048, weights },
    ],
    { radialSegments: 12, capStart: true, capEnd: true },
  );
  coverParts.push(spine);
  return {
    coverGeo: mergeSkinnedGeometries(coverParts),
    pagesGeo: mergeSkinnedGeometries(pageParts),
  };
}

function buildAvianSkeleton(cfg: MerpatiStageConfig): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<AvianBoneName, number>;
  pelvisPos: [number, number, number];
} {
  const s = cfg.bodyScale;
  const boneMap = new Map<AvianBoneName, THREE.Bone>();
  for (const name of AVIAN_BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    boneMap.set(name, b);
  }
  const get = (n: AvianBoneName) => boneMap.get(n)!;
  const pelvisPos: [number, number, number] = [0, 0.24 * s, -0.02 * s];

  get('Root').position.set(0, 0, 0);
  get('Pelvis').position.set(...pelvisPos);
  get('Spine_01').position.set(0, 0.12 * s, 0.03 * s);
  get('Spine_02').position.set(0, 0.14 * s, 0.03 * s);
  get('Neck').position.set(0, 0.11 * s, 0.02 * s);
  get('Head').position.set(0, (0.105 + cfg.headLiftY * 0.4) * s, 0.015 * s);
  get('Jaw').position.set(0, -0.042 * s, 0.21 * s);

  get('Tail_01').position.set(0, 0.02 * s, -0.15 * s);
  get('Tail_02').position.set(0, 0.04 * s, -0.07 * s);
  get('Tail_03').position.set(0, 0.05 * s, -0.07 * s);
  get('Tail_Tip').position.set(0, 0.05 * s, -0.05 * s);

  get('Hind_Leg_L').position.set(-0.112 * s, -0.07 * s, 0.030 * s);
  get('Hind_Leg_R').position.set(0.112 * s, -0.07 * s, 0.030 * s);

  get('Wing_Root_L').position.set(-0.175 * s, -0.055 * s, -0.020 * s);
  get('Wing_Mid_L').position.set(-0.095 * s * cfg.wingSpanScale, 0.035 * s, -0.045 * s);
  get('Wing_Tip_L').position.set(-0.090 * s * cfg.wingSpanScale, 0.055 * s, -0.055 * s);

  get('Wing_Root_R').position.set(0.175 * s, -0.055 * s, -0.020 * s);
  get('Wing_Mid_R').position.set(0.095 * s * cfg.wingSpanScale, 0.035 * s, -0.045 * s);
  get('Wing_Tip_R').position.set(0.090 * s * cfg.wingSpanScale, 0.055 * s, -0.055 * s);

  get('Root').add(get('Pelvis'));
  get('Pelvis').add(get('Spine_01'), get('Tail_01'), get('Hind_Leg_L'), get('Hind_Leg_R'));
  get('Spine_01').add(get('Spine_02'));
  get('Spine_02').add(get('Neck'), get('Wing_Root_L'), get('Wing_Root_R'));
  get('Neck').add(get('Head'));
  get('Head').add(get('Jaw'));
  get('Tail_01').add(get('Tail_02'));
  get('Tail_02').add(get('Tail_03'));
  get('Tail_03').add(get('Tail_Tip'));
  get('Wing_Root_L').add(get('Wing_Mid_L'));
  get('Wing_Mid_L').add(get('Wing_Tip_L'));
  get('Wing_Root_R').add(get('Wing_Mid_R'));
  get('Wing_Mid_R').add(get('Wing_Tip_R'));

  get('Root').updateMatrixWorld(true);
  const bones = AVIAN_BONE_NAMES.map((n) => get(n));
  const byName = Object.fromEntries(AVIAN_BONE_NAMES.map((n, i) => [n, i])) as Record<AvianBoneName, number>;
  return { rootBone: get('Root'), bones, byName, pelvisPos };
}

function qTrack(nodeName: AvianBoneName, times: number[], eulers: Array<[number, number, number]>, smooth = false) {
  const values: number[] = [];
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  const track = new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
  if (smooth) track.setInterpolation(THREE.InterpolateSmooth);
  return track;
}

function posTrack(
  nodeName: AvianBoneName,
  times: number[],
  offsets: Array<[number, number, number]>,
  base: [number, number, number],
) {
  const values: number[] = [];
  for (const [ox, oy, oz] of offsets) {
    values.push(base[0] + ox, base[1] + oy, base[2] + oz);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

function wingSpanWeights(u: number, bRoot: number, bMid: number, bTip: number): BoneWeightSample[] {
  let wRoot = 0;
  let wMid = 0;
  let wTip = 0;
  if (u < 0.44) {
    const t = u / 0.44;
    wRoot = 1 - t * 0.70;
    wMid = t * 0.70;
  } else {
    const t = (u - 0.44) / 0.56;
    wRoot = Math.max(0, 0.30 * (1 - t));
    wMid = 0.70 * (1 - t) + 0.16 * t;
    wTip = 1 - wRoot - wMid;
  }
  return [
    { boneIndex: bRoot, weight: wRoot },
    { boneIndex: bMid, weight: wMid },
    { boneIndex: bTip, weight: wTip },
  ];
}

export function buildMerpatiEvolutionStage(cfg: MerpatiStageConfig) {
  const s = cfg.bodyScale;
  const rootGroup = new THREE.Group();
  rootGroup.name = `pet_dove_indo_${cfg.key}`;
  const { rootBone, bones, byName, pelvisPos } = buildAvianSkeleton(cfg);
  rootGroup.add(rootBone);
  const skeleton = new THREE.Skeleton(bones);

  // =========================================================================
  // 1. AVIAN PBR TEXTURES & MATERIALS
  // =========================================================================
  const plumageTex = bakeDovePlumageTextures(512);
  const plumageMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Plumage_White',
    map: plumageTex.map,
    normalMap: plumageTex.normalMap,
    normalScale: new THREE.Vector2(0.08, 0.08),
    roughnessMap: plumageTex.roughnessMap,
    aoMap: plumageTex.aoMap,
    aoMapIntensity: 0.18,
    roughness: 0.76,
    metalness: 0.01,
    color: '#FFFFFF',
  });

  const cobaltFeatherTex = bakeDoveWingFeatherTextures(512, cfg.primaryStops);
  const cobaltFeatherMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Feathers_Cobalt',
    map: cobaltFeatherTex.map,
    normalMap: cobaltFeatherTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: cobaltFeatherTex.roughnessMap,
    emissiveMap: cobaltFeatherTex.emissiveMap,
    emissive: new THREE.Color('#38BDF8'),
    emissiveIntensity: cfg.primaryEmissiveIntensity,
    roughness: 0.50,
    metalness: 0.05,
  });

  const whiteWingTex = bakeDoveWingFeatherTextures(512, ['#E2E8F0', '#F8FAFC', '#FFFFFF']);
  const whiteWingMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Wing_Coverts_White',
    map: whiteWingTex.map,
    normalMap: whiteWingTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: whiteWingTex.roughnessMap,
    roughness: 0.66,
    metalness: 0.02,
  });

  const collarTex = bakeDoveWingFeatherTextures(256, ['#1E3A8A', '#1D4ED8', '#60A5FA']);
  const collarMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Collar_Blue',
    map: collarTex.map,
    normalMap: collarTex.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.44,
    metalness: 0.08,
  });

  const goldTex = bakeGoldArmorTextures(256);
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Armor_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.22,
    metalness: 0.88,
    emissive: '#B45309',
    emissiveIntensity: cfg.stageNum >= 11 ? 0.22 : 0.14,
  });

  const gemTex = bakeCrystalTextures(256, { primary: '#38BDF8', highlight: '#E0F2FE', deep: '#0284C7' });
  const gemMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Crystal_Sapphire',
    map: gemTex.map,
    emissiveMap: gemTex.emissiveMap,
    emissive: '#38BDF8',
    emissiveIntensity: cfg.stageNum >= 11 ? 0.72 : 0.55,
    roughness: 0.12,
    metalness: 0.22,
  });

  const bookPageTex = bakeMagicBookTextures(256, 'arcane_violet');
  const bookPageMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Book_Pages',
    map: bookPageTex.map,
    emissiveMap: bookPageTex.emissiveMap,
    emissive: '#E879F9',
    emissiveIntensity: 0.46,
    roughness: 0.42,
    metalness: 0.04,
  });

  const orangeTex = bakeOrangeBeakFootTextures(256);
  const beakFootMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Beak_Feet_Orange',
    map: orangeTex.map,
    normalMap: orangeTex.normalMap,
    normalScale: new THREE.Vector2(0.20, 0.20),
    roughnessMap: orangeTex.roughnessMap,
    roughness: 0.36,
    metalness: 0.03,
  });

  const eyeTex = bakeSapphireEyeTextures(512);
  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Eyes_Sapphire',
    map: eyeTex.map,
    emissiveMap: eyeTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.26,
    roughness: 0.10,
    metalness: 0.05,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Eyelashes_Blink',
    color: '#0F172A',
    roughness: 0.36,
    metalness: 0.04,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Cheek_Blush',
    color: '#FBB6CE',
    roughness: 0.78,
    metalness: 0.0,
  });

  const clawMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Claws_Ivory',
    color: '#FEF3C7',
    roughness: 0.32,
    metalness: 0.04,
  });

  // =========================================================================
  // 2. SCALED CATMULL-ROM TORSO, CHUBBY HEAD & STAGE-SPECIFIC HEAD CREST
  // =========================================================================
  const headCenter = new THREE.Vector3(0, (0.700 + cfg.headLiftY) * s, 0.056 * s);
  const [hx, hy, hz] = [0.250 * s, 0.226 * s, 0.234 * s];

  const rawCtrl = [
    { pos: new THREE.Vector3(0, 0.288 * s, -0.212 * s), rx: 0.052 * s, ry: 0.048 * s },
    { pos: new THREE.Vector3(0, 0.248 * s, -0.138 * s), rx: 0.148 * s, ry: 0.136 * s },
    { pos: new THREE.Vector3(0, 0.236 * s, -0.045 * s), rx: 0.212 * s, ry: 0.190 * s },
    { pos: new THREE.Vector3(0, 0.295 * s, 0.025 * s), rx: 0.230 * s, ry: 0.208 * s },
    { pos: new THREE.Vector3(0, 0.388 * s, 0.046 * s), rx: 0.216 * s, ry: 0.198 * s },
    { pos: new THREE.Vector3(0, 0.482 * s, 0.048 * s), rx: 0.180 * s, ry: 0.168 * s },
    { pos: new THREE.Vector3(0, 0.566 * s, 0.050 * s), rx: 0.144 * s, ry: 0.136 * s },
    { pos: new THREE.Vector3(0, (0.642 + cfg.headLiftY * 0.4) * s, 0.056 * s), rx: 0.132 * s, ry: 0.126 * s },
  ];
  const centerCurve = new THREE.CatmullRomCurve3(rawCtrl.map((c) => c.pos));
  const radCurve = new THREE.CatmullRomCurve3(
    rawCtrl.map((c, idx) => new THREE.Vector3(idx / (rawCtrl.length - 1), c.rx, c.ry)),
  );

  const bodyStations = [];
  const sliceCount = 24;
  for (let i = 0; i <= sliceCount; i++) {
    const t = i / sliceCount;
    const center = centerCurve.getPoint(t);
    const radPt = radCurve.getPoint(t);
    const rx = Math.max(0.03 * s, radPt.y);
    const ry = Math.max(0.03 * s, radPt.z);
    let weights: BoneWeightSample[];
    if (t < 0.16) {
      const k = t / 0.16;
      weights = [
        { boneIndex: byName.Tail_01, weight: 0.68 * (1 - k) },
        { boneIndex: byName.Pelvis, weight: 0.32 + 0.68 * k },
      ];
    } else if (t < 0.42) {
      const k = (t - 0.16) / 0.26;
      weights = [
        { boneIndex: byName.Pelvis, weight: 1 - k * 0.65 },
        { boneIndex: byName.Spine_01, weight: k * 0.65 },
      ];
    } else if (t < 0.68) {
      const k = (t - 0.42) / 0.26;
      weights = [
        { boneIndex: byName.Spine_01, weight: 0.35 * (1 - k) },
        { boneIndex: byName.Spine_02, weight: 0.65 + 0.35 * k },
      ];
    } else if (t < 0.88) {
      const k = (t - 0.68) / 0.20;
      weights = [
        { boneIndex: byName.Spine_02, weight: 0.55 * (1 - k) },
        { boneIndex: byName.Neck, weight: 0.45 + 0.55 * k },
      ];
    } else {
      const k = (t - 0.88) / 0.12;
      weights = [
        { boneIndex: byName.Neck, weight: 0.65 * (1 - k) },
        { boneIndex: byName.Head, weight: 0.35 + 0.65 * k },
      ];
    }
    bodyStations.push({ center, rx, ry, weights });
  }
  const bodyLoft = buildLoftedMesh(bodyStations, { radialSegments: 42, uvRepeatU: 1, uvRepeatV: 1 });

  const sculptHead = (p: THREE.Vector3, _nx: number, ny: number, nz: number) => {
    if (ny < 0.04 && ny > -0.52) {
      p.x *= 1 + 0.08 * Math.exp(-Math.pow((ny + 0.18) / 0.28, 2));
    }
    if (nz > 0.25 && ny > -0.35 && ny < 0.22) {
      p.z += 0.014 * s * Math.exp(-Math.pow((ny + 0.06) / 0.24, 2));
    }
    p.add(headCenter);
  };

  const evalHeadSurface = (nx: number, ny: number, nz: number) => {
    const inv = 1 / Math.max(1e-5, Math.hypot(nx, ny, nz));
    const ux = nx * inv;
    const uy = ny * inv;
    const uz = nz * inv;
    const v = new THREE.Vector3(ux * hx, uy * hy, uz * hz);
    sculptHead(v, ux, uy, uz);
    return v;
  };

  const headGeo = buildSculptedEllipsoid(
    hx,
    hy,
    hz,
    46,
    34,
    sculptHead,
    (p) => {
      const neckBlend =
        p.y < headCenter.y - 0.12 * s ? Math.min(0.45, (headCenter.y - 0.12 * s - p.y) * (2.4 / s)) : 0;
      return [
        { boneIndex: byName.Head, weight: 1 - neckBlend },
        { boneIndex: byName.Neck, weight: neckBlend },
      ];
    },
  );

  // Soft white head crown plumes (grow slightly taller per stage)
  const tuftBase = headCenter.clone().add(new THREE.Vector3(0.004 * s, hy * 0.88, 0.006 * s));
  const crownScale = cfg.stageNum >= 11 ? 1.24 : cfg.stageNum >= 5 ? 1.12 : 1.04;
  const crownTufts: THREE.BufferGeometry[] = [
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(0, -0.025 * s, 0.015 * s)),
      tuftBase.clone().add(new THREE.Vector3(0.026 * s * crownScale, 0.112 * s * crownScale, -0.095 * s)),
      0.064 * s,
      0.032 * s,
      0.16,
      new THREE.Vector3(0.1, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(-0.024 * s, -0.028 * s, 0.008 * s)),
      tuftBase.clone().add(new THREE.Vector3(-0.035 * s * crownScale, 0.082 * s * crownScale, -0.068 * s)),
      0.052 * s,
      0.026 * s,
      0.14,
      new THREE.Vector3(-0.2, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(0.026 * s, -0.028 * s, 0.008 * s)),
      tuftBase.clone().add(new THREE.Vector3(0.060 * s * crownScale, 0.078 * s * crownScale, -0.065 * s)),
      0.050 * s,
      0.025 * s,
      0.14,
      new THREE.Vector3(0.25, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
  ];

  // Thigh feather puffs
  const thighPuffs: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const xFoot = side * 0.112 * s;
    thighPuffs.push(
      buildLoftedMesh(
        [
          {
            center: new THREE.Vector3(xFoot * 0.64, 0.255 * s, 0.020 * s),
            rx: 0.092 * s,
            ry: 0.094 * s,
            weights: [
              { boneIndex: byName.Pelvis, weight: 0.80 },
              { boneIndex: legBone, weight: 0.20 },
            ],
          },
          {
            center: new THREE.Vector3(xFoot * 0.88, 0.195 * s, 0.026 * s),
            rx: 0.072 * s,
            ry: 0.076 * s,
            weights: [
              { boneIndex: byName.Pelvis, weight: 0.40 },
              { boneIndex: legBone, weight: 0.60 },
            ],
          },
          {
            center: new THREE.Vector3(xFoot, 0.135 * s, 0.026 * s),
            rx: 0.048 * s,
            ry: 0.050 * s,
            weights: [{ boneIndex: legBone, weight: 1 }],
          },
          {
            center: new THREE.Vector3(xFoot, 0.105 * s, 0.026 * s),
            rx: 0.028 * s,
            ry: 0.028 * s,
            weights: [{ boneIndex: legBone, weight: 1 }],
          },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
  }
  const bodyPlumageGeo = mergeSkinnedGeometries([bodyLoft, headGeo, ...crownTufts, ...thighPuffs]);

  // =========================================================================
  // 3. EXPRESSIVE SAPPHIRE EYES, LASHES, BLINK, FLUSH BLUSH & ORANGE BEAK
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const blushGeos: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const eyeSocketPt = evalHeadSurface(side * 0.43, 0.08, 0.88);
    const eyeCenter = eyeSocketPt.clone().add(new THREE.Vector3(side * -0.003 * s, 0.004 * s, -0.015 * s));
    const eyeYaw = side * 0.18;
    const eyeRoll = side * -0.04;
    const rotateEyeLocal = (p: THREE.Vector3) => {
      const xr = p.x * Math.cos(eyeRoll) - p.y * Math.sin(eyeRoll);
      const yr = p.x * Math.sin(eyeRoll) + p.y * Math.cos(eyeRoll);
      const xy = xr * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
      const zy = -xr * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
      return new THREE.Vector3(xy, yr, zy);
    };

    const rxE = 0.074 * s;
    const ryE = 0.084 * s;
    const rzE = 0.050 * s;

    const eyeGeo = buildSculptedEllipsoid(
      rxE,
      ryE,
      rzE,
      30,
      24,
      (p) => {
        p.copy(rotateEyeLocal(p)).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const ePos = eyeGeo.getAttribute('position') as THREE.BufferAttribute;
    const eUv = eyeGeo.getAttribute('uv') as THREE.BufferAttribute;
    const tmpV = new THREE.Vector3();
    for (let i = 0; i < ePos.count; i++) {
      tmpV.set(ePos.getX(i), ePos.getY(i), ePos.getZ(i)).sub(eyeCenter);
      const lx = tmpV.x * Math.cos(eyeYaw) - tmpV.z * Math.sin(eyeYaw);
      const lz = tmpV.x * Math.sin(eyeYaw) + tmpV.z * Math.cos(eyeYaw);
      const ly = tmpV.y;
      const rNorm = Math.hypot(lx / rxE, ly / ryE);
      const backPush = lz < 0 ? 1 + (-lz / rzE) * 1.2 : 1;
      const sc = rNorm > 1e-4 ? Math.min(1.4, rNorm * backPush) / rNorm : 1;
      const u = 0.5 + (lx / rxE) * 0.41 * sc;
      const v = 0.5 - (ly / ryE) * 0.41 * sc;
      eUv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    }
    eUv.needsUpdate = true;
    eyeGeos.push(eyeGeo);

    const lashPts: Array<[number, number]> = [];
    for (let k = 0; k <= 14; k++) {
      const ang = THREE.MathUtils.lerp(Math.PI * 0.14, Math.PI * 0.86, k / 14);
      lashPts.push([-Math.cos(ang) * (rxE * 0.97), Math.sin(ang) * (ryE * 0.99)]);
    }
    const lashGeo = buildLoftedMesh(
      lashPts.map(([lx, ly], idx) => {
        const u2 = Math.min(0.94, (lx * lx) / ((rxE * 1.01) ** 2) + (ly * ly) / ((ryE * 1.01) ** 2));
        const lz = rzE * 1.02 * Math.sqrt(Math.max(0.04, 1 - u2)) + 0.0025 * s;
        const p = rotateEyeLocal(new THREE.Vector3(lx, ly, lz));
        const edgeFade = Math.sin((idx / (lashPts.length - 1)) * Math.PI);
        const taper = (0.002 + edgeFade * 0.0036) * s;
        return {
          center: p.add(eyeCenter),
          rx: taper,
          ry: taper,
          weights: [{ boneIndex: byName.Head, weight: 1 }],
        };
      }),
      { radialSegments: 10 },
    );

    const eyelidGeo = buildSculptedEllipsoid(
      rxE * 1.06,
      ryE * 1.05,
      rzE * 1.08,
      24,
      18,
      (p, _nx, ny, nz) => {
        if (ny < -0.05 || nz < -0.1) {
          p.set(0, 0.02 * s, -0.088 * s);
        } else {
          p.multiplyScalar(0.56);
          p.z -= 0.088 * s;
        }
        const x = p.x * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
        const z = -p.x * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
        p.set(x, p.y, z).add(eyeCenter);
      },
      () => [{ boneIndex: byName.Head, weight: 1 }],
    );

    const lidPos = eyelidGeo.getAttribute('position') as THREE.BufferAttribute;
    const blinkLid = new Float32Array(lidPos.count * 3);
    for (let i = 0; i < lidPos.count; i++) {
      const vx = lidPos.getX(i);
      const vy = lidPos.getY(i);
      const vz = lidPos.getZ(i);
      const dx = vx - eyeCenter.x;
      const dy = vy - eyeCenter.y;
      const dz = vz - eyeCenter.z;
      if (dy > -0.01 * s) {
        blinkLid[i * 3] = eyeCenter.x + dx * 1.45;
        blinkLid[i * 3 + 1] = eyeCenter.y - dy * 1.25;
        blinkLid[i * 3 + 2] = eyeCenter.z + dz + 0.095 * s;
      } else {
        blinkLid[i * 3] = vx;
        blinkLid[i * 3 + 1] = vy;
        blinkLid[i * 3 + 2] = vz;
      }
    }
    const lidBlinkAttr = new THREE.BufferAttribute(blinkLid, 3);
    lidBlinkAttr.name = 'Blink';
    eyelidGeo.morphAttributes.position = [lidBlinkAttr];

    const cheekPt = evalHeadSurface(side * 0.56, -0.22, 0.78);
    const cheekYaw = side * 0.50;
    blushGeos.push(
      buildSculptedEllipsoid(
        0.036 * s,
        0.019 * s,
        0.008 * s,
        18,
        12,
        (p) => {
          const rx = p.x * Math.cos(cheekYaw) + p.z * Math.sin(cheekYaw);
          const rz = -p.x * Math.sin(cheekYaw) + p.z * Math.cos(cheekYaw);
          p.set(rx, p.y, rz).add(cheekPt);
        },
        () => [{ boneIndex: byName.Head, weight: 1 }],
      ),
    );

    lashGeos.push(lashGeo, eyelidGeo);
  }

  const beakRoot = evalHeadSurface(0, -0.08, 0.99);
  const upperBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(new THREE.Vector3(0, 0.006 * s, -0.025 * s)), rx: 0.054 * s, ry: 0.034 * s, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, 0.004 * s, 0.016 * s)), rx: 0.046 * s, ry: 0.028 * s, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.002 * s, 0.050 * s)), rx: 0.032 * s, ry: 0.020 * s, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.010 * s, 0.076 * s)), rx: 0.014 * s, ry: 0.010 * s, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.014 * s, 0.088 * s)), rx: 0.004 * s, ry: 0.004 * s, weights: [{ boneIndex: byName.Head, weight: 1 }] },
    ],
    { radialSegments: 24, capStart: true, capEnd: true },
  );

  const lowerBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.018 * s, -0.022 * s)), rx: 0.042 * s, ry: 0.018 * s, weights: [{ boneIndex: byName.Head, weight: 0.45 }, { boneIndex: byName.Jaw, weight: 0.55 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.020 * s, 0.014 * s)), rx: 0.034 * s, ry: 0.015 * s, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.018 * s, 0.046 * s)), rx: 0.020 * s, ry: 0.010 * s, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.016 * s, 0.068 * s)), rx: 0.005 * s, ry: 0.004 * s, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
    ],
    { radialSegments: 20, capStart: true, capEnd: true },
  );

  // =========================================================================
  // 4. COLLAR, CHEST ARMOR, PAULDRONS, CROWNS, BOOK EMBLEMS & FLOATING TOMES
  // =========================================================================
  const collarRingPts: Array<[number, number, number, number, number]> = [
    [-0.160 * s, 0.518 * s, 0.032 * s, 0.028 * s, 0.024 * s],
    [-0.126 * s, 0.510 * s, 0.132 * s, 0.030 * s, 0.024 * s],
    [-0.062 * s, 0.494 * s, 0.190 * s, 0.032 * s, 0.024 * s],
    [0.0, 0.482 * s, 0.210 * s, 0.036 * s, 0.026 * s],
    [0.062 * s, 0.494 * s, 0.190 * s, 0.032 * s, 0.024 * s],
    [0.126 * s, 0.510 * s, 0.132 * s, 0.030 * s, 0.024 * s],
    [0.160 * s, 0.518 * s, 0.032 * s, 0.028 * s, 0.024 * s],
    [0.114 * s, 0.522 * s, -0.082 * s, 0.030 * s, 0.026 * s],
    [0.0, 0.525 * s, -0.112 * s, 0.032 * s, 0.026 * s],
    [-0.114 * s, 0.522 * s, -0.082 * s, 0.030 * s, 0.026 * s],
    [-0.160 * s, 0.518 * s, 0.032 * s, 0.028 * s, 0.024 * s],
  ];
  const collarParts: THREE.BufferGeometry[] = [
    buildLoftedMesh(
      collarRingPts.map(([x, y, z, rx, ry]) => ({
        center: new THREE.Vector3(x, y, z),
        rx,
        ry,
        weights: [
          { boneIndex: byName.Spine_02, weight: 0.68 },
          { boneIndex: byName.Neck, weight: 0.32 },
        ],
      })),
      { radialSegments: 20, capStart: false, capEnd: false },
    ),
  ];

  const goldParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];
  const bookPageParts: THREE.BufferGeometry[] = [];
  const blueCrestFeathers: THREE.BufferGeometry[] = [];

  const chestWeights: BoneWeightSample[] = [
    { boneIndex: byName.Spine_02, weight: 0.72 },
    { boneIndex: byName.Spine_01, weight: 0.28 },
  ];
  const headWeights: BoneWeightSample[] = [{ boneIndex: byName.Head, weight: 1 }];

  // Chest Open Knowledge Book Emblem (grows & becomes richer from Lv. 3 -> Lv. 15)
  if (cfg.hasBookBadge) {
    const bookScale = cfg.stageNum >= 11 ? 1.24 : cfg.stageNum >= 8 ? 1.12 : 1.0;
    const badgeCenter = new THREE.Vector3(0, 0.446 * s, (cfg.hasChestArmor ? 0.244 : 0.224) * s);
    const { coverGeo, pagesGeo } = buildSkinnedOpenBook(
      badgeCenter,
      [-0.14, 0, 0],
      0.112 * s * bookScale,
      0.084 * s * bookScale,
      chestWeights,
    );
    goldParts.push(coverGeo);
    bookPageParts.push(pagesGeo);
  }

  // Chestplate Armor (Ascendant Lv. 8+ -> Mythic -> Ultimate)
  if (cfg.hasChestArmor) {
    goldParts.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(-0.145 * s, 0.470 * s, 0.125 * s), rx: 0.032 * s, ry: 0.022 * s, weights: chestWeights },
          { center: new THREE.Vector3(-0.088 * s, 0.422 * s, 0.215 * s), rx: 0.044 * s, ry: 0.026 * s, weights: chestWeights },
          { center: new THREE.Vector3(0.0, 0.388 * s, 0.244 * s), rx: 0.068 * s, ry: 0.030 * s, weights: chestWeights },
          { center: new THREE.Vector3(0.088 * s, 0.422 * s, 0.215 * s), rx: 0.044 * s, ry: 0.026 * s, weights: chestWeights },
          { center: new THREE.Vector3(0.145 * s, 0.470 * s, 0.125 * s), rx: 0.032 * s, ry: 0.022 * s, weights: chestWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // Lower chest V-shield & sapphire diamond at sternum below chest book
    const lowerGemPos = new THREE.Vector3(0, 0.352 * s, 0.254 * s);
    goldParts.push(buildSkinnedTorusRing(0.028 * s, 0.008 * s, lowerGemPos, [-0.15, 0, 0], chestWeights));
    gemParts.push(
      buildSculptedEllipsoid(0.022 * s, 0.026 * s, 0.014 * s, 16, 12, (p) => p.add(lowerGemPos), () => chestWeights),
    );
  }

  // Shoulder Winged Armor Pauldrons (Sculpted crescent shoulder shields, not spheres!)
  if (cfg.hasShoulderArmor) {
    for (const side of [-1, 1] as const) {
      const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
      const shW: BoneWeightSample[] = [
        { boneIndex: byName.Spine_02, weight: 0.42 },
        { boneIndex: bRoot, weight: 0.58 },
      ];
      const pauldronScale = cfg.stageNum >= 11 ? 1.18 : cfg.stageNum >= 8 ? 1.04 : 0.78;
      goldParts.push(
        buildLoftedMesh(
          [
            {
              center: new THREE.Vector3(side * 0.148 * s, 0.492 * s, 0.048 * s),
              rx: 0.022 * s * pauldronScale,
              ry: 0.016 * s * pauldronScale,
              weights: shW,
            },
            {
              center: new THREE.Vector3(side * 0.196 * s, 0.468 * s, 0.028 * s),
              rx: 0.048 * s * pauldronScale,
              ry: 0.028 * s * pauldronScale,
              weights: shW,
            },
            {
              center: new THREE.Vector3(side * 0.252 * s, 0.442 * s, -0.008 * s),
              rx: 0.034 * s * pauldronScale,
              ry: 0.018 * s * pauldronScale,
              weights: shW,
            },
          ],
          { radialSegments: 16, capStart: true, capEnd: true },
        ),
      );
      if (cfg.stageNum >= 8) {
        collarParts.push(
          buildLoftedMesh(
            [
              {
                center: new THREE.Vector3(side * 0.178 * s, 0.486 * s, 0.042 * s),
                rx: 0.018 * s * pauldronScale,
                ry: 0.012 * s * pauldronScale,
                weights: shW,
              },
              {
                center: new THREE.Vector3(side * 0.232 * s, 0.456 * s, 0.012 * s),
                rx: 0.022 * s * pauldronScale,
                ry: 0.014 * s * pauldronScale,
                weights: shW,
              },
            ],
            { radialSegments: 12, capStart: true, capEnd: true },
          ),
        );
        gemParts.push(
          buildSculptedEllipsoid(
            0.020 * s * pauldronScale,
            0.026 * s * pauldronScale,
            0.015 * s * pauldronScale,
            14,
            10,
            (p) => p.add(new THREE.Vector3(side * 0.205 * s, 0.472 * s, 0.056 * s)),
            () => shW,
          ),
        );
      }
    }
  }

  // Head Crest / Tiara / Mythic Crown / Ultimate Sovereign Crown
  if (cfg.crestMode === 'blue_tuft' || cfg.crestMode === 'blue_cap') {
    const capWidth = cfg.crestMode === 'blue_cap' ? 0.095 * s : 0.064 * s;
    blueCrestFeathers.push(
      buildAvianFeatherBlade(
        headCenter.clone().add(new THREE.Vector3(0, hy * 0.52, hz * 0.72)),
        headCenter.clone().add(new THREE.Vector3(0, hy * 1.05, -0.04 * s)),
        capWidth,
        0.024 * s,
        0.18,
        new THREE.Vector3(0, 0.85, 0.52),
        headWeights,
        headWeights,
      ),
    );
    if (cfg.crestMode === 'blue_cap') {
      for (const side of [-1, 1] as const) {
        blueCrestFeathers.push(
          buildAvianFeatherBlade(
            headCenter.clone().add(new THREE.Vector3(side * 0.035 * s, hy * 0.52, hz * 0.64)),
            headCenter.clone().add(new THREE.Vector3(side * 0.115 * s, hy * 0.92, -0.05 * s)),
            0.068 * s,
            0.020 * s,
            0.14,
            new THREE.Vector3(side * 0.4, 0.85, 0.3),
            headWeights,
            headWeights,
          ),
        );
      }
      const gemP = headCenter.clone().add(new THREE.Vector3(0, hy * 0.58, hz * 0.88));
      goldParts.push(buildSkinnedTorusRing(0.022 * s, 0.006 * s, gemP, [-0.35, 0, 0], headWeights));
      gemParts.push(buildSculptedEllipsoid(0.016 * s, 0.020 * s, 0.012 * s, 14, 10, (p) => p.add(gemP), () => headWeights));
    }
  } else {
    const isUltimate = cfg.crestMode === 'ultimate_crown';
    const isMythic = cfg.crestMode === 'mythic_crown';
    const crownRadius = (isUltimate ? 0.165 : isMythic ? 0.148 : 0.132) * s;
    const crownY = headCenter.y + hy * (isUltimate ? 0.76 : 0.68);
    const crownZ = headCenter.z + 0.030 * s;

    for (const side of [-1, 0, 1] as const) {
      blueCrestFeathers.push(
        buildAvianFeatherBlade(
          headCenter.clone().add(new THREE.Vector3(side * 0.04 * s, hy * 0.56, hz * 0.66)),
          headCenter.clone().add(new THREE.Vector3(side * 0.12 * s, hy * 1.16, -0.06 * s)),
          0.070 * s,
          0.022 * s,
          0.16,
          new THREE.Vector3(side * 0.3, 0.85, 0.4),
          headWeights,
          headWeights,
        ),
      );
    }

    goldParts.push(
      buildSkinnedTorusRing(crownRadius, 0.016 * s, new THREE.Vector3(0, crownY, crownZ), [Math.PI * 0.42, 0, 0], headWeights, 1.0),
    );
    collarParts.push(
      buildSkinnedTorusRing(crownRadius * 0.96, 0.010 * s, new THREE.Vector3(0, crownY + 0.010 * s, crownZ), [Math.PI * 0.42, 0, 0], headWeights, 1.0),
    );

    const spireAngles = isUltimate
      ? [-0.96, -0.60, -0.30, 0, 0.30, 0.60, 0.96]
      : isMythic
        ? [-0.72, -0.36, 0, 0.36, 0.72]
        : [-0.46, 0, 0.46];
    for (const ang of spireAngles) {
      const centerBonus = ang === 0 ? 1.50 : Math.abs(ang) < 0.4 ? 1.14 : 0.86;
      const hSpire = (isUltimate ? 0.132 : isMythic ? 0.102 : 0.072) * s * centerBonus;
      const sx = Math.sin(ang) * crownRadius;
      const sz = crownZ + Math.cos(ang) * crownRadius;
      goldParts.push(
        buildConeOrTuft(
          [
            { center: new THREE.Vector3(sx, crownY - 0.008 * s, sz), rx: 0.030 * s, ry: 0.018 * s },
            { center: new THREE.Vector3(sx * 1.12, crownY + hSpire * 0.56, sz + 0.006 * s), rx: 0.021 * s, ry: 0.013 * s },
            { center: new THREE.Vector3(sx * 1.24, crownY + hSpire, sz + 0.004 * s), rx: 0.005 * s, ry: 0.004 * s },
          ],
          headWeights,
          6,
        ),
      );
      if (ang === 0 || (isUltimate && Math.abs(ang) < 0.35)) {
        gemParts.push(
          buildSculptedEllipsoid(
            0.020 * s * (ang === 0 ? 1.25 : 0.85),
            0.028 * s * (ang === 0 ? 1.25 : 0.85),
            0.016 * s,
            14,
            10,
            (p) => p.add(new THREE.Vector3(sx, crownY + hSpire * 0.28, sz + 0.015 * s)),
            () => headWeights,
          ),
        );
      }
    }

    // Elevated Celestial Wisdom Halo Arch behind crown (open lower arch so it NEVER clips neck/back!)
    const arcSpan = Math.PI * 1.46;
    const arcRotZ = -(arcSpan - Math.PI) / 2;
    if (cfg.haloLevel >= 2) {
      const haloCenter = headCenter.clone().add(new THREE.Vector3(0, hy * 1.05, -0.115 * s));
      goldParts.push(buildSkinnedTorusRing(0.31 * s, 0.011 * s, haloCenter, [0.12, 0, arcRotZ], headWeights, 1.0, arcSpan));
      gemParts.push(buildSkinnedTorusRing(0.355 * s, 0.006 * s, haloCenter, [0.12, 0, arcRotZ], headWeights, 1.0, arcSpan));
    } else if (cfg.haloLevel === 1 && isMythic) {
      const haloCenter = headCenter.clone().add(new THREE.Vector3(0, hy * 0.98, -0.11 * s));
      gemParts.push(buildSkinnedTorusRing(0.26 * s, 0.007 * s, haloCenter, [0.14, 0, arcRotZ], headWeights, 1.0, arcSpan));
    }
  }

  // Leg Greaves / Ankle Bracers (Ascendant -> Ultimate)
  if (cfg.hasLegGreaves) {
    for (const side of [-1, 1] as const) {
      const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
      const xFoot = side * 0.112 * s;
      const zFoot = 0.028 * s;
      const greave = buildLoftedMesh(
        [
          { center: new THREE.Vector3(xFoot, 0.120 * s, zFoot), rx: 0.036 * s, ry: 0.036 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.056 * s, zFoot), rx: 0.030 * s, ry: 0.030 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      );
      goldParts.push(greave);
      gemParts.push(
        buildSculptedEllipsoid(
          0.014 * s,
          0.018 * s,
          0.012 * s,
          12,
          10,
          (p) => p.add(new THREE.Vector3(xFoot, 0.088 * s, zFoot + 0.028 * s)),
          () => [{ boneIndex: legBone, weight: 1 }],
        ),
      );
    }
  }

  // Floating Open Magic Books (1 for Mythic, 2 symmetrical in clear foreground/hip lanes for Ultimate)
  if (cfg.floatingBookCount >= 1) {
    const bookPlacements: Array<{ pos: THREE.Vector3; rot: [number, number, number] }> =
      cfg.floatingBookCount === 2
        ? [
            { pos: new THREE.Vector3(-0.54 * s, 0.34 * s, 0.38 * s), rot: [-0.28, 0.48, 0.14] },
            { pos: new THREE.Vector3(0.54 * s, 0.38 * s, 0.38 * s), rot: [-0.24, -0.48, -0.14] },
          ]
        : [{ pos: new THREE.Vector3(-0.50 * s, 0.36 * s, 0.35 * s), rot: [-0.26, 0.44, 0.14] }];

    for (const bp of bookPlacements) {
      const { coverGeo, pagesGeo } = buildSkinnedOpenBook(
        bp.pos,
        bp.rot,
        0.18 * s,
        0.14 * s,
        [{ boneIndex: byName.Pelvis, weight: 1 }],
      );
      goldParts.push(coverGeo);
      bookPageParts.push(pagesGeo);
    }
  }

  // =========================================================================
  // 5. LAYERED AVIAN WINGS (White Coverts + Vivid Royal-to-Cyan Primaries)
  // =========================================================================
  const whiteWingParts: THREE.BufferGeometry[] = [];
  const blueWingParts: THREE.BufferGeometry[] = [];
  const wsp = cfg.wingSpanScale;

  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
    const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;

    const shoulder = new THREE.Vector3(side * 0.175 * s, 0.425 * s, 0.008 * s);
    const elbow = new THREE.Vector3(side * 0.242 * s * (0.6 + 0.4 * wsp), (0.415 + cfg.wingRaiseY * 0.28) * s, -0.052 * s);
    const wrist = new THREE.Vector3(side * 0.315 * s * wsp, (0.470 + cfg.wingRaiseY * 0.65) * s, -0.105 * s);

    whiteWingParts.push(
      buildLoftedMesh(
        [
          { center: shoulder.clone().add(new THREE.Vector3(side * -0.018 * s, 0.002 * s, 0.006 * s)), rx: 0.056 * s, ry: 0.052 * s, weights: wingSpanWeights(0.0, bRoot, bMid, bTip) },
          { center: elbow, rx: 0.046 * s, ry: 0.036 * s, weights: wingSpanWeights(0.45, bRoot, bMid, bTip) },
          { center: wrist, rx: 0.030 * s, ry: 0.022 * s, weights: wingSpanWeights(0.80, bRoot, bMid, bTip) },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );

    if (cfg.hasWingGoldFiligree) {
      goldParts.push(
        buildLoftedMesh(
          [
            { center: shoulder.clone().add(new THREE.Vector3(0, 0.030 * s, 0.022 * s)), rx: 0.022 * s, ry: 0.018 * s, weights: wingSpanWeights(0.08, bRoot, bMid, bTip) },
            { center: elbow.clone().add(new THREE.Vector3(0, 0.032 * s, 0.018 * s)), rx: 0.018 * s, ry: 0.014 * s, weights: wingSpanWeights(0.48, bRoot, bMid, bTip) },
            { center: wrist.clone().add(new THREE.Vector3(0, 0.024 * s, 0.010 * s)), rx: 0.012 * s, ry: 0.010 * s, weights: wingSpanWeights(0.80, bRoot, bMid, bTip) },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
    }

    const wingFaceNormal = new THREE.Vector3(side * 0.45, 0.18, 0.87).normalize();
    const covertCount = cfg.stageNum >= 11 ? 7 : 6;
    for (let idx = 0; idx < covertCount; idx++) {
      const f = idx / (covertCount - 1);
      const rPt = shoulder.clone().lerp(wrist, f * 0.92).add(new THREE.Vector3(0, 0.018 * s, 0.020 * s));
      const tPt = new THREE.Vector3(
        side * (0.245 + f * 0.220) * s * (0.45 + 0.55 * wsp),
        (0.355 + f * 0.220 + cfg.wingRaiseY * (0.2 + 0.65 * f)) * s,
        (-0.075 - f * 0.085) * s,
      );
      whiteWingParts.push(
        buildAvianFeatherBlade(
          rPt,
          tPt,
          0.098 * s,
          0.024 * s,
          0.042,
          wingFaceNormal,
          wingSpanWeights(0.08 + f * 0.60, bRoot, bMid, bTip),
          wingSpanWeights(0.36 + f * 0.60, bRoot, bMid, bTip),
        ),
      );
    }

    const primaryCount = cfg.stageNum >= 15 ? 10 : cfg.stageNum >= 11 ? 9 : cfg.stageNum >= 5 ? 8 : 7;
    for (let idx = 0; idx < primaryCount; idx++) {
      const f = idx / (primaryCount - 1); // 0 inner secondary -> 1 outer primary tip
      const rPt = shoulder.clone().lerp(wrist, 0.20 + f * 0.80).add(new THREE.Vector3(0, -0.008 * s, -0.016 * s));
      const tPt = new THREE.Vector3(
        side * (0.265 + f * 0.245) * s * wsp,
        (0.280 + f * 0.380 + cfg.wingRaiseY * (0.1 + 0.95 * f)) * s,
        (-0.155 - Math.sin(f * Math.PI) * 0.055) * s,
      );
      blueWingParts.push(
        buildAvianFeatherBlade(
          rPt,
          tPt,
          0.096 * s,
          0.020 * s,
          0.036,
          wingFaceNormal,
          wingSpanWeights(0.14 + f * 0.58, bRoot, bMid, bTip),
          wingSpanWeights(0.42 + f * 0.58, bRoot, bMid, bTip),
        ),
      );
    }
  }

  // =========================================================================
  // 6. CLEAN LAYERED TAIL FAN
  // =========================================================================
  const whiteTailParts: THREE.BufferGeometry[] = [];
  const blueTailParts: THREE.BufferGeometry[] = [];
  const tailRoot = new THREE.Vector3(0, 0.275 * s, -0.190 * s);
  const tailWeightsBase: BoneWeightSample[] = [
    { boneIndex: byName.Tail_01, weight: 0.65 },
    { boneIndex: byName.Tail_02, weight: 0.35 },
  ];
  const tailWeightsTip: BoneWeightSample[] = [
    { boneIndex: byName.Tail_03, weight: 0.45 },
    { boneIndex: byName.Tail_Tip, weight: 0.55 },
  ];
  const tailMul = 0.92 + (cfg.wingSpanScale - 1) * 0.35;

  for (const [tx, ty, tz, w] of [
    [-0.125, 0.445, -0.375, 0.088],
    [-0.062, 0.485, -0.405, 0.092],
    [0.0, 0.502, -0.415, 0.094],
    [0.062, 0.485, -0.405, 0.092],
    [0.125, 0.445, -0.375, 0.088],
  ] as const) {
    blueTailParts.push(
      buildAvianFeatherBlade(
        tailRoot.clone().add(new THREE.Vector3(tx * 0.24 * s, 0.0, 0.0)),
        new THREE.Vector3(tx * s * tailMul, ty * s * (0.95 + 0.08 * tailMul), tz * s * tailMul),
        w * s,
        0.020 * s,
        0.04,
        new THREE.Vector3(0, 0.85, 0.52),
        tailWeightsBase,
        tailWeightsTip,
      ),
    );
  }
  for (const [tx, ty, tz, w] of [
    [-0.048, 0.375, -0.285, 0.078],
    [0.0, 0.395, -0.300, 0.084],
    [0.048, 0.375, -0.285, 0.078],
  ] as const) {
    whiteTailParts.push(
      buildAvianFeatherBlade(
        tailRoot.clone().add(new THREE.Vector3(tx * 0.25 * s, 0.032 * s, 0.015 * s)),
        new THREE.Vector3(tx * s * tailMul, ty * s, tz * s * tailMul),
        w * s,
        0.022 * s,
        0.03,
        new THREE.Vector3(0, 0.85, 0.52),
        tailWeightsBase,
        [
          { boneIndex: byName.Tail_02, weight: 0.5 },
          { boneIndex: byName.Tail_03, weight: 0.5 },
        ],
      ),
    );
  }

  // =========================================================================
  // 7. GROUNDED ORANGE AVIAN SHANKS, TOES & CLAWS (minY ≈ 0.002m)
  // =========================================================================
  const footParts: THREE.BufferGeometry[] = [];
  const clawParts: THREE.BufferGeometry[] = [];
  const toeAngles = [-0.36, 0, 0.36] as const;

  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const xFoot = side * 0.112 * s;
    const zFoot = 0.028 * s;

    footParts.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(xFoot, 0.135 * s, zFoot - 0.004 * s), rx: 0.026 * s, ry: 0.026 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.075 * s, zFoot - 0.004 * s), rx: 0.021 * s, ry: 0.021 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.024 * s, zFoot + 0.004 * s), rx: 0.028 * s, ry: 0.026 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.009 * Math.min(1.4, s), zFoot + 0.006 * s), rx: 0.024 * s, ry: 0.020 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );

    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = (ang === 0 ? 0.068 : 0.056) * s;
      const basePos = new THREE.Vector3(xFoot + dx * 0.012 * s, 0.018 * s, zFoot + 0.010 * s + dz * 0.012 * s);
      const midPos = basePos.clone().add(new THREE.Vector3(dx * reach * 0.55, -0.003 * s, dz * reach * 0.55));
      const tipPos = new THREE.Vector3(basePos.x + dx * reach, 0.010 * Math.min(1.3, s), basePos.z + dz * reach);
      footParts.push(
        buildLoftedMesh(
          [
            { center: basePos, rx: 0.016 * s, ry: 0.013 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: midPos, rx: 0.014 * s, ry: 0.011 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tipPos, rx: 0.010 * s, ry: 0.009 * Math.min(1.3, s), weights: [{ boneIndex: legBone, weight: 1 }] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
      clawParts.push(
        buildConeOrTuft(
          [
            { center: tipPos.clone(), rx: 0.008 * s, ry: 0.008 * Math.min(1.3, s) },
            { center: new THREE.Vector3(tipPos.x + dx * 0.014 * s, 0.006, tipPos.z + dz * 0.014 * s), rx: 0.002 * s, ry: 0.002 },
          ],
          [{ boneIndex: legBone, weight: 1 }],
          10,
        ),
      );
    }

    const backBase = new THREE.Vector3(xFoot, 0.020 * s, zFoot - 0.006 * s);
    const backTip = new THREE.Vector3(xFoot, 0.012 * Math.min(1.3, s), zFoot - 0.044 * s);
    footParts.push(
      buildLoftedMesh(
        [
          { center: backBase, rx: 0.014 * s, ry: 0.012 * s, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: backTip, rx: 0.009 * s, ry: 0.008 * Math.min(1.3, s), weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
    clawParts.push(
      buildConeOrTuft(
        [
          { center: backTip, rx: 0.007 * s, ry: 0.007 * Math.min(1.3, s) },
          { center: new THREE.Vector3(backTip.x, 0.006, backTip.z - 0.011 * s), rx: 0.002 * s, ry: 0.002 },
        ],
        [{ boneIndex: legBone, weight: 1 }],
        8,
      ),
    );
  }

  // =========================================================================
  // 8. BIND SKINNED MESHES
  // =========================================================================
  const attachSkinned = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.bind(skeleton);
    mesh.updateMorphTargets();
    rootGroup.add(mesh);
  };

  attachSkinned('Merpati_Body_Plumage', bodyPlumageGeo, plumageMat);
  attachSkinned('Merpati_Wings_Coverts', mergeSkinnedGeometries([...whiteWingParts, ...whiteTailParts]), whiteWingMat);
  attachSkinned(
    'Merpati_Wings_Tail_Cobalt',
    mergeSkinnedGeometries([...blueWingParts, ...blueTailParts, ...blueCrestFeathers]),
    cobaltFeatherMat,
  );
  attachSkinned('Merpati_Collar', mergeSkinnedGeometries(collarParts), collarMat);
  if (goldParts.length > 0) attachSkinned('Merpati_Armor_Gold', mergeSkinnedGeometries(goldParts), goldMat);
  if (gemParts.length > 0) attachSkinned('Merpati_Crystal_Sapphire', mergeSkinnedGeometries(gemParts), gemMat);
  if (bookPageParts.length > 0) attachSkinned('Merpati_Book_Pages', mergeSkinnedGeometries(bookPageParts), bookPageMat);
  attachSkinned('Merpati_Beak_Feet', mergeSkinnedGeometries([upperBeakGeo, lowerBeakGeo, ...footParts]), beakFootMat);
  attachSkinned('Merpati_Claws', mergeSkinnedGeometries(clawParts), clawMat);
  attachSkinned('Merpati_Eyes', mergeSkinnedGeometries(eyeGeos), eyeMat);
  attachSkinned('Merpati_Eyelashes_Lids', mergeSkinnedGeometries(lashGeos), lashMat);
  attachSkinned('Merpati_Blush', mergeSkinnedGeometries(blushGeos), blushMat);

  // =========================================================================
  // 9. SHARED 10 ANIMATION CLIPS (Avian Rig Contract)
  // =========================================================================
  const bobH = 0.015 * s;
  const happyJump = 0.075 * s;
  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      posTrack('Pelvis', [0, 1.2, 2.4], [[0, 0, 0], [0, bobH, 0], [0, 0, 0]], pelvisPos),
      qTrack('Spine_01', [0, 1.2, 2.4], [[0, 0, 0], [-0.03, 0, 0], [0, 0, 0]], true),
      qTrack('Neck', [0, 1.2, 2.4], [[0, 0, 0], [0.03, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [-0.02, 0.06, 0.03], [-0.01, -0.05, -0.02], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 1.2, 2.4], [[0, 0, 0], [0.08, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 1.2, 2.4], [[0, 0, 0.04], [0, -0.03, -0.06], [0, 0, 0.04]], true),
      qTrack('Wing_Root_R', [0, 1.2, 2.4], [[0, 0, -0.04], [0, 0.03, 0.06], [0, 0, -0.04]], true),
    ]),
    new THREE.AnimationClip('Blink', 2.2, [
      new THREE.NumberKeyframeTrack(
        'Merpati_Eyelashes_Lids.morphTargetInfluences[Blink]',
        [0, 0.85, 0.93, 1.03, 2.2],
        [0, 0, 1, 0, 0],
      ),
    ]),
    new THREE.AnimationClip('Head_Look', 2.6, [
      qTrack('Head', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [-0.05, 0.30, 0.06], [0, 0, 0], [-0.05, -0.30, -0.06], [0, 0, 0]], true),
      qTrack('Neck', [0, 0.65, 1.3, 1.95, 2.6], [[0, 0, 0], [0, 0.12, 0], [0, 0, 0], [0, -0.12, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Tail_Sway', 1.8, [
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.10, 0.14, 0], [0, 0, 0], [-0.06, -0.14, 0], [0, 0, 0]], true),
      qTrack('Tail_02', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.12, 0.18, 0], [0, 0, 0], [-0.08, -0.18, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.1, [
      qTrack('Wing_Root_L', [0, 0.30, 0.78, 1.1], [[0, 0, 0.05], [0, -0.12, -0.44], [0, 0.06, 0.22], [0, 0, 0.05]], true),
      qTrack('Wing_Mid_L', [0, 0.30, 0.78, 1.1], [[0, 0, 0], [0, -0.06, -0.18], [0, 0.06, 0.16], [0, 0, 0]], true),
      qTrack('Wing_Tip_L', [0, 0.30, 0.78, 1.1], [[0, 0, 0], [0, 0, -0.14], [0, 0, 0.12], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.30, 0.78, 1.1], [[0, 0, -0.05], [0, 0.12, 0.44], [0, -0.06, -0.22], [0, 0, -0.05]], true),
      qTrack('Wing_Mid_R', [0, 0.30, 0.78, 1.1], [[0, 0, 0], [0, 0.06, 0.18], [0, -0.06, -0.16], [0, 0, 0]], true),
      qTrack('Wing_Tip_R', [0, 0.30, 0.78, 1.1], [[0, 0, 0], [0, 0, 0.14], [0, 0, -0.12], [0, 0, 0]], true),
      qTrack('Spine_02', [0, 0.30, 0.78, 1.1], [[0, 0, 0], [-0.05, 0, 0], [0.03, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.0, [
      qTrack('Wing_Root_L', [0, 0.5, 1.0], [[0, 0, 0], [0.08, 0.38, 0.24], [0.08, 0.38, 0.24]], true),
      qTrack('Wing_Mid_L', [0, 0.5, 1.0], [[0, 0, 0], [0.04, 0.22, 0.14], [0.04, 0.22, 0.14]], true),
      qTrack('Wing_Root_R', [0, 0.5, 1.0], [[0, 0, 0], [0.08, -0.38, -0.24], [0.08, -0.38, -0.24]], true),
      qTrack('Wing_Mid_R', [0, 0.5, 1.0], [[0, 0, 0], [0.04, -0.22, -0.14], [0.04, -0.22, -0.14]], true),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.4, [
      posTrack('Pelvis', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, happyJump, 0], [0, 0, 0], [0, happyJump * 0.75, 0], [0, 0, 0]], pelvisPos),
      qTrack('Head', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.10, 0.08, 0.08], [0, 0, 0], [-0.09, -0.08, -0.08], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.16, 0, 0], [0.02, 0, 0], [0.14, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, -0.12, -0.36], [0, 0, 0.12], [0, -0.10, -0.30], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0.12, 0.36], [0, 0, -0.12], [0, 0.10, 0.30], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0.20, 0], [0, -0.18, 0], [0.10, 0.16, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.5, [
      qTrack('Spine_02', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.18, 0, 0], [0.04, 0, 0], [0.16, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.14, 0, 0], [0.02, 0, 0], [0.12, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.32, 0.56, 0.80, 1.04, 1.28, 1.5], [[0, 0, 0], [0.22, 0, 0], [0.02, 0, 0], [0.20, 0, 0], [0.02, 0, 0], [0.16, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Walk', 1.0, [
      qTrack('Hind_Leg_L', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [-0.30, 0, 0], [0, 0, 0], [0.26, 0, 0], [0, 0, 0]], true),
      qTrack('Hind_Leg_R', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.26, 0, 0], [0, 0, 0], [-0.30, 0, 0], [0, 0, 0]], true),
      qTrack('Pelvis', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0, 0, 0.06], [0, 0, 0], [0, 0, -0.06], [0, 0, 0]], true),
      qTrack('Head', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.06, 0, 0], [0, 0, 0], [0.06, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 1.8, [
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.14, 0, 0], [-0.07, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.18, 0, 0], [-0.09, 0, 0], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0.22, 0, 0], [0.10, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.16, -0.42], [0, -0.08, -0.22], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0.16, 0.42], [0, 0.08, 0.22], [0, 0, 0]], true),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerMerpatiStageEntry(stageKey: MerpatiEvolutionStageKey) {
  const cfg = MERPATI_EVOLUTION_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildMerpatiEvolutionStage(cfg);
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
          { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: cfg.shotDistanceMul - 0.04 },
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.30, distanceMul: cfg.shotDistanceMul + 0.04 },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.85, distanceMul: cfg.shotDistanceMul - 0.06 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.32, distanceMul: cfg.shotDistanceMul - 0.04 },
        ],
      },
    );

    return {
      assets: [
        {
          glbFilename: cfg.glbFilename,
          posesSheetFilename: `${cfg.shotPrefix}-poses-sheet.png`,
          validationOptions: {
            requiredBones: [...AVIAN_BONE_NAMES],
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
        petId: 'pet_dove_indo',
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
        pipelineVersion: 'v3.3.2-avian',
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

import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeCrystalTextures,
  bakeDoveWingFeatherTextures,
  bakeGoldArmorTextures,
  bakeOrangeBeakFootTextures,
  bakeOwlCapeFabricTextures,
  bakeOwlMathScrollTextures,
  bakeOwlPlumageTextures,
  bakePocketCalculatorTextures,
  bakeSapphireEyeTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export type OwlEvolutionStageKey = 'starter' | 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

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

export interface OwlStageConfig {
  key: OwlEvolutionStageKey;
  stageNum: 1 | 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  hasGlasses: boolean;
  headgear: 'cap' | 'tall_cap' | 'hood_circlet' | 'mythic_crown' | 'ultimate_crown';
  cloakLengthMul: number;
  ornateRobe: boolean;
  hasFrontStole: boolean;
  armorTier: 0 | 1 | 2 | 3;
  backWingTier: 'none' | 'budding' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';
  wingSpanMul: number;
  hasFloatingScrolls: boolean;
  haloCount: 0 | 1 | 2;
  calcTier: 'starter' | 'awakened' | 'mythic' | 'ultimate';
  wingStops: [string, string, string];
  wingEmissive: string;
  wingEmissiveIntensity: number;
  shotDistanceMul: number;
}

export const OWL_EVOLUTION_CONFIGS: Record<OwlEvolutionStageKey, OwlStageConfig> = {
  starter: {
    key: 'starter',
    stageNum: 1,
    levelRange: [1, 2],
    stageName: 'Level 1-2 (Starter · Si Burung Hantu Kecil Pencinta Ilmu)',
    revisionId: 'burung-hantu-starter-lv1-r1',
    glbFilename: 'burung-hantu-starter-lv1.glb',
    shotPrefix: 'burung-hantu-starter',
    displayName: 'Burung Hantu Kalkulator (Starter Lv. 1-2)',
    bodyScale: 1.0,
    hasGlasses: false,
    headgear: 'cap',
    cloakLengthMul: 1.0,
    ornateRobe: false,
    hasFrontStole: false,
    armorTier: 0,
    backWingTier: 'none',
    wingSpanMul: 1.0,
    hasFloatingScrolls: false,
    haloCount: 0,
    calcTier: 'starter',
    wingStops: ['#5C2812', '#854D27', '#FEF3C7'],
    wingEmissive: '#FDE68A',
    wingEmissiveIntensity: 0.0,
    shotDistanceMul: 2.34,
  },
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Level 3-4 (Youngling · Kacamata Bulat & Jubah Akademis)',
    revisionId: 'burung-hantu-youngling-lv3-r2',
    glbFilename: 'burung-hantu-youngling-lv3.glb',
    shotPrefix: 'burung-hantu-youngling',
    displayName: 'Burung Hantu Kalkulator (Youngling Lv. 3-4)',
    bodyScale: 1.16,
    hasGlasses: true,
    headgear: 'cap',
    cloakLengthMul: 1.10,
    ornateRobe: false,
    hasFrontStole: false,
    armorTier: 0,
    backWingTier: 'budding',
    wingSpanMul: 1.0,
    hasFloatingScrolls: false,
    haloCount: 0,
    calcTier: 'starter',
    wingStops: ['#5C2812', '#854D27', '#FEF3C7'],
    wingEmissive: '#FDE68A',
    wingEmissiveIntensity: 0.04,
    shotDistanceMul: 2.34,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Level 5-7 (Awakened · Sayap Bercahaya & Jubah Emas)',
    revisionId: 'burung-hantu-awakened-lv5-r2',
    glbFilename: 'burung-hantu-awakened-lv5.glb',
    shotPrefix: 'burung-hantu-awakened',
    displayName: 'Burung Hantu Kalkulator (Awakened Lv. 5-7)',
    bodyScale: 1.34,
    hasGlasses: true,
    headgear: 'tall_cap',
    cloakLengthMul: 1.18,
    ornateRobe: true,
    hasFrontStole: true,
    armorTier: 0,
    backWingTier: 'awakened',
    wingSpanMul: 1.18,
    hasFloatingScrolls: false,
    haloCount: 0,
    calcTier: 'awakened',
    wingStops: ['#581C87', '#C026D3', '#FDE047'],
    wingEmissive: '#E879F9',
    wingEmissiveIntensity: 0.24,
    shotDistanceMul: 2.36,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Level 8-10 (Ascendant · Tudung Emas & Sayap Mekar)',
    revisionId: 'burung-hantu-ascendant-lv8-r2',
    glbFilename: 'burung-hantu-ascendant-lv8.glb',
    shotPrefix: 'burung-hantu-ascendant',
    displayName: 'Burung Hantu Kalkulator (Ascendant Lv. 8-10)',
    bodyScale: 1.56,
    hasGlasses: false,
    headgear: 'hood_circlet',
    cloakLengthMul: 1.24,
    ornateRobe: true,
    hasFrontStole: true,
    armorTier: 1,
    backWingTier: 'ascendant',
    wingSpanMul: 1.48,
    hasFloatingScrolls: false,
    haloCount: 0,
    calcTier: 'awakened',
    wingStops: ['#4C1D95', '#A855F7', '#FBCFE8'],
    wingEmissive: '#D946EF',
    wingEmissiveIntensity: 0.30,
    shotDistanceMul: 2.38,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Level 11-14 (Mythic · Mahkota Raja, Zirah Emas & Aura)',
    revisionId: 'burung-hantu-mythic-lv11-r2',
    glbFilename: 'burung-hantu-mythic-lv11.glb',
    shotPrefix: 'burung-hantu-mythic',
    displayName: 'Burung Hantu Kalkulator (Mythic Lv. 11-14)',
    bodyScale: 1.84,
    hasGlasses: false,
    headgear: 'mythic_crown',
    cloakLengthMul: 1.28,
    ornateRobe: true,
    hasFrontStole: true,
    armorTier: 2,
    backWingTier: 'mythic',
    wingSpanMul: 1.78,
    hasFloatingScrolls: false,
    haloCount: 1,
    calcTier: 'mythic',
    wingStops: ['#6D28D9', '#EC4899', '#FDE047'],
    wingEmissive: '#F472B6',
    wingEmissiveIntensity: 0.36,
    shotDistanceMul: 2.40,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Level 15 (Ultimate · Penjaga Ilmu Pengetahuan Agung)',
    revisionId: 'burung-hantu-ultimate-lv15-r2',
    glbFilename: 'burung-hantu-ultimate-lv15.glb',
    shotPrefix: 'burung-hantu-ultimate',
    displayName: 'Burung Hantu Kalkulator Agung (Ultimate Lv. 15)',
    bodyScale: 2.42,
    hasGlasses: false,
    headgear: 'ultimate_crown',
    cloakLengthMul: 1.32,
    ornateRobe: true,
    hasFrontStole: true,
    armorTier: 3,
    backWingTier: 'ultimate',
    wingSpanMul: 2.15,
    hasFloatingScrolls: true,
    haloCount: 2,
    calcTier: 'ultimate',
    wingStops: ['#7E22CE', '#F43F5E', '#FEF08A'],
    wingEmissive: '#FBBF24',
    wingEmissiveIntensity: 0.44,
    shotDistanceMul: 2.42,
  },
};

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
  const wNorm = weights.slice(0, 4);
  let sum = wNorm.reduce((a, b) => a + b.weight, 0);
  if (sum <= 0) sum = 1;
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) {
      skinIndices[i * 4 + k] = wNorm[k]?.boneIndex ?? 0;
      skinWeights[i * 4 + k] = wNorm[k] ? wNorm[k].weight / sum : 0;
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geo;
}

function buildRoundedBevelRectGeo(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.005,
  bevelThickness = 0.005,
  curveSegments = 8,
): THREE.BufferGeometry {
  const hw = width * 0.5 - bevelSize;
  const hh = height * 0.5 - bevelSize;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const innerDepth = Math.max(0.002, depth - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function buildSkinnedTorusRing(
  majorRadius: number,
  tubeRadius: number,
  center: THREE.Vector3,
  tiltX: number,
  weights: BoneWeightSample[],
  scaleZ = 0.72,
  arcRad = Math.PI * 2,
  rotZ = 0,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(majorRadius, tubeRadius, 18, 44, arcRad);
  geo.scale(1, 1, scaleZ);
  if (rotZ !== 0) geo.rotateZ(rotZ);
  geo.rotateX(tiltX);
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

function buildCrownSpike(
  baseCenter: THREE.Vector3,
  baseRadius: number,
  tipOffset: THREE.Vector3,
  weights: BoneWeightSample[],
): THREE.BufferGeometry {
  const p0 = baseCenter.clone();
  const p1 = baseCenter.clone().addScaledVector(tipOffset, 0.45);
  const p2 = baseCenter.clone().addScaledVector(tipOffset, 0.85);
  const p3 = baseCenter.clone().add(tipOffset);
  return buildLoftedMesh(
    [
      { center: p0, rx: baseRadius, ry: baseRadius * 0.72, weights },
      { center: p1, rx: baseRadius * 0.66, ry: baseRadius * 0.48, weights },
      { center: p2, rx: baseRadius * 0.28, ry: baseRadius * 0.22, weights },
      { center: p3, rx: baseRadius * 0.08, ry: baseRadius * 0.08, weights },
    ],
    { radialSegments: 12, capStart: true, capEnd: true },
  );
}

function buildFacetedGem(
  center: THREE.Vector3,
  rx: number,
  ry: number,
  rz: number,
  weights: BoneWeightSample[],
): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(1, 1);
  geo.scale(rx, ry, rz);
  geo.translate(center.x, center.y, center.z);
  geo.computeVertexNormals();
  return skinStaticGeometry(geo, weights);
}

function buildContinuousCloakShell(
  rows: Array<{ y: number; zMid: number; halfW: number; thick: number; archLift: number }>,
  cols: number,
  maxAngleDeg: number,
  pleatAmp: number,
  weightFn: (pt: THREE.Vector3) => BoneWeightSample[],
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];
  const rowCount = rows.length - 1;
  const gridVerts = (rowCount + 1) * (cols + 1);
  const stride = cols + 1;

  const evalShellPt = (rIdx: number, cIdx: number, sideSign: 1 | -1) => {
    const row = rows[rIdx];
    const u = cIdx / cols;
    const v = rIdx / rowCount;
    const ang = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-maxAngleDeg, maxAngleDeg, u));
    const pleat = Math.cos(u * Math.PI * 10) * pleatAmp * (0.35 + v * 0.65);
    const px = Math.sin(ang) * (row.halfW + pleat * 0.35);
    const pzBase = row.zMid + (1 - Math.cos(ang)) * row.archLift;
    const outNorm = new THREE.Vector3(Math.sin(ang) * 0.38, 0.06, -Math.cos(ang)).normalize();
    const halfT = row.thick * 0.5;
    const pt = new THREE.Vector3(px, row.y, pzBase).addScaledVector(outNorm, sideSign * (halfT + pleat * 0.5 * sideSign));
    return { pt, u, v };
  };

  for (const sideSign of [1, -1] as const) {
    for (let r = 0; r <= rowCount; r++) {
      for (let c = 0; c <= cols; c++) {
        const { pt, u, v } = evalShellPt(r, c, sideSign);
        positions.push(pt.x, pt.y, pt.z);
        uvs.push(u, v);
        const wList = weightFn(pt).slice(0, 4);
        let sum = wList.reduce((acc, w) => acc + w.weight, 0);
        if (sum <= 0) sum = 1;
        for (let k = 0; k < 4; k++) {
          skinIndices.push(wList[k]?.boneIndex ?? 0);
          skinWeights.push(wList[k] ? wList[k].weight / sum : 0);
        }
      }
    }
  }

  for (let r = 0; r < rowCount; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
      const oa = gridVerts + a;
      const ob = gridVerts + b;
      const od = gridVerts + d;
      const oe = gridVerts + e;
      indices.push(oa, oe, ob, oa, od, oe);
    }
  }

  for (let c = 0; c < cols; c++) {
    const aT = c;
    const bT = c + 1;
    const oaT = gridVerts + aT;
    const obT = gridVerts + bT;
    indices.push(aT, oaT, obT, aT, obT, bT);
    const rB = rowCount * stride;
    const aB = rB + c;
    const bB = aB + 1;
    const oaB = gridVerts + aB;
    const obB = gridVerts + bB;
    indices.push(aB, bB, obB, aB, obB, oaB);
  }
  for (let r = 0; r < rowCount; r++) {
    const aL = r * stride;
    const dL = (r + 1) * stride;
    const oaL = gridVerts + aL;
    const odL = gridVerts + dL;
    indices.push(aL, dL, odL, aL, odL, oaL);
    const aR = r * stride + cols;
    const dR = (r + 1) * stride + cols;
    const oaR = gridVerts + aR;
    const odR = gridVerts + dR;
    indices.push(aR, oaR, odR, aR, odR, dR);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildOwlSkeleton(S: number) {
  const bones: THREE.Bone[] = [];
  const byName = {} as Record<AvianBoneName, number>;
  const make = (name: AvianBoneName, pos: [number, number, number], parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(pos[0] * S, pos[1] * S, pos[2] * S);
    if (parent) parent.add(b);
    byName[name] = bones.length;
    bones.push(b);
    return b;
  };
  const root = make('Root', [0, 0, 0]);
  const pelvis = make('Pelvis', [0, 0.255, 0], root);
  const s1 = make('Spine_01', [0, 0.095, 0.008], pelvis);
  const s2 = make('Spine_02', [0, 0.130, 0.008], s1);
  const neck = make('Neck', [0, 0.088, 0.006], s2);
  const head = make('Head', [0, 0.092, 0.012], neck);
  make('Jaw', [0, -0.045, 0.170], head);
  const t1 = make('Tail_01', [0, -0.035, -0.175], pelvis);
  const t2 = make('Tail_02', [0, -0.010, -0.085], t1);
  const t3 = make('Tail_03', [0, 0.004, -0.075], t2);
  make('Tail_Tip', [0, 0.008, -0.065], t3);
  make('Hind_Leg_L', [-0.112, -0.145, 0.025], pelvis);
  make('Hind_Leg_R', [0.112, -0.145, 0.025], pelvis);
  const wRootL = make('Wing_Root_L', [-0.168, -0.018, 0.008], s2);
  const wMidL = make('Wing_Mid_L', [-0.088, -0.072, 0.048], wRootL);
  make('Wing_Tip_L', [-0.036, -0.028, 0.056], wMidL);
  const wRootR = make('Wing_Root_R', [0.168, -0.018, 0.010], s2);
  const wMidR = make('Wing_Mid_R', [0.100, -0.065, 0.108], wRootR);
  make('Wing_Tip_R', [0.020, -0.015, 0.096], wMidR);
  root.updateMatrixWorld(true);
  return { rootBone: root, bones, byName };
}

export function buildOwlEvolutionStage(cfg: OwlStageConfig) {
  const S = cfg.bodyScale;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
  const { rootBone, bones, byName } = buildOwlSkeleton(S);
  const rootGroup = new THREE.Group();
  rootGroup.name = `BurungHantuKalkulator_${cfg.key}`;
  rootGroup.add(rootBone);

  const skeleton = new THREE.Skeleton(bones);
  bones.forEach((b) => b.updateMatrixWorld(true));

  const torsoWeight = (yWorld: number): BoneWeightSample[] => {
    const y = yWorld / S;
    if (y < 0.295) {
      const k = THREE.MathUtils.clamp((y - 0.14) / 0.155, 0, 1);
      return [
        { boneIndex: byName.Pelvis, weight: 1 - k * 0.48 },
        { boneIndex: byName.Spine_01, weight: k * 0.48 },
      ];
    }
    if (y < 0.435) {
      const k = (y - 0.295) / 0.14;
      return [
        { boneIndex: byName.Spine_01, weight: 1 - k },
        { boneIndex: byName.Spine_02, weight: k },
      ];
    }
    const k = THREE.MathUtils.clamp((y - 0.435) / 0.125, 0, 1);
    return [
      { boneIndex: byName.Spine_02, weight: 1 - k * 0.55 },
      { boneIndex: byName.Neck, weight: k * 0.55 },
    ];
  };

  const wingSpanWeights = (u: number, bRoot: number, bMid: number, bTip: number): BoneWeightSample[] => {
    const t = THREE.MathUtils.clamp(u, 0, 1);
    if (t < 0.28) {
      const k = t / 0.28;
      return [
        { boneIndex: byName.Spine_02, weight: 0.45 * (1 - k) },
        { boneIndex: bRoot, weight: 0.55 + 0.35 * k },
        { boneIndex: bMid, weight: 0.10 * k },
      ];
    }
    if (t < 0.68) {
      const k = (t - 0.28) / 0.40;
      return [
        { boneIndex: bRoot, weight: 0.68 * (1 - k) },
        { boneIndex: bMid, weight: 0.32 + 0.68 * k },
      ];
    }
    const k = (t - 0.68) / 0.32;
    return [
      { boneIndex: bMid, weight: 1 - k * 0.72 },
      { boneIndex: bTip, weight: k * 0.72 },
    ];
  };

  // =========================================================================
  // 1. BAKED PBR MATERIALS
  // =========================================================================
  const brownOwlTex = bakeOwlPlumageTextures(512, 'chestnut_brown');
  const owlBrownMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Plumage_Brown',
    map: brownOwlTex.map,
    normalMap: brownOwlTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: brownOwlTex.roughnessMap,
    roughness: 0.80,
    metalness: 0.01,
    color: '#FFFFFF',
  });

  const creamOwlTex = bakeOwlPlumageTextures(512, 'cream_belly');
  const owlCreamMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Face_Belly_Cream',
    map: creamOwlTex.map,
    normalMap: creamOwlTex.normalMap,
    normalScale: new THREE.Vector2(0.12, 0.12),
    roughnessMap: creamOwlTex.roughnessMap,
    roughness: 0.84,
    metalness: 0.01,
    color: '#FFFFFF',
  });

  const handFeatherTex = bakeDoveWingFeatherTextures(512, ['#5C2812', '#854D27', '#FEF3C7']);
  const owlHandFeatherMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Hand_Feathers',
    map: handFeatherTex.map,
    normalMap: handFeatherTex.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: handFeatherTex.roughnessMap,
    roughness: 0.66,
    metalness: 0.02,
  });

  const magicWingTex = bakeDoveWingFeatherTextures(512, cfg.wingStops);
  const owlMagicWingMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Magic_Wing_Feathers',
    map: magicWingTex.map,
    normalMap: magicWingTex.normalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: magicWingTex.roughnessMap,
    emissiveMap: magicWingTex.emissiveMap,
    emissive: cfg.wingEmissive,
    emissiveIntensity: cfg.wingEmissiveIntensity,
    roughness: 0.56,
    metalness: 0.08,
  });

  const capeTex = bakeOwlCapeFabricTextures(512, cfg.ornateRobe);
  const capeMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Cape_RoyalPurple',
    map: capeTex.map,
    normalMap: capeTex.normalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: capeTex.roughnessMap,
    roughness: 0.60,
    metalness: 0.10,
  });

  const goldTex = bakeGoldArmorTextures(256);
  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Gold_Trim',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.20,
    metalness: 0.92,
    emissive: '#B45309',
    emissiveIntensity: 0.16,
  });

  const gemPalette =
    cfg.armorTier >= 2
      ? { primary: '#38BDF8', highlight: '#E0F2FE', deep: '#0369A1' }
      : { primary: '#EF4444', highlight: '#FECACA', deep: '#991B1B' };
  const gemTex = bakeCrystalTextures(256, gemPalette);
  const gemMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Gem_Clasp',
    map: gemTex.map,
    emissiveMap: gemTex.emissiveMap,
    emissive: gemPalette.primary,
    emissiveIntensity: cfg.armorTier >= 2 ? 0.62 : 0.48,
    roughness: 0.12,
    metalness: 0.24,
  });

  const orangeTex = bakeOrangeBeakFootTextures(256);
  const beakFootMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Beak_Talons_Orange',
    map: orangeTex.map,
    normalMap: orangeTex.normalMap,
    normalScale: new THREE.Vector2(0.20, 0.20),
    roughnessMap: orangeTex.roughnessMap,
    roughness: 0.36,
    metalness: 0.04,
  });

  const eyeTex = bakeSapphireEyeTextures(512);
  const eyeMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Eyes_Sapphire',
    map: eyeTex.map,
    emissiveMap: eyeTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: 0.20,
    roughness: 0.08,
    metalness: 0.05,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Eyelash_Dark',
    color: '#1E1B18',
    roughness: 0.38,
    metalness: 0.08,
  });

  const blushMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Cheek_Blush',
    color: '#FDA4AF',
    roughness: 0.85,
    metalness: 0.0,
  });

  const talonClawMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Talon_Claw',
    color: '#FFFBEB',
    roughness: 0.24,
    metalness: 0.05,
  });

  const calcFaceTex = bakePocketCalculatorTextures(512, cfg.calcTier);
  const calcBodyColor = cfg.calcTier === 'ultimate' ? '#38BDF8' : '#2563EB';
  const calcBodyMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Calculator_Case',
    color: calcBodyColor,
    emissive: cfg.calcTier === 'ultimate' || cfg.calcTier === 'mythic' ? '#0EA5E9' : '#000000',
    emissiveIntensity: cfg.calcTier === 'ultimate' ? 0.32 : cfg.calcTier === 'mythic' ? 0.18 : 0.0,
    roughness: 0.28,
    metalness: 0.18,
  });

  const calcScreenFaceMat = new THREE.MeshStandardMaterial({
    name: 'Owl_Calculator_Face',
    map: calcFaceTex.map,
    emissiveMap: calcFaceTex.emissiveMap,
    emissive: '#FFFFFF',
    emissiveIntensity: cfg.calcTier === 'ultimate' ? 0.56 : cfg.calcTier === 'mythic' ? 0.48 : 0.38,
    roughnessMap: calcFaceTex.roughnessMap,
    roughness: 0.20,
    metalness: 0.06,
  });

  const scrollTex = cfg.hasFloatingScrolls ? bakeOwlMathScrollTextures(512) : null;
  const scrollMat = scrollTex
    ? new THREE.MeshStandardMaterial({
        name: 'Owl_Math_Scroll_Parchment',
        map: scrollTex.map,
        emissiveMap: scrollTex.emissiveMap,
        emissive: '#FBBF24',
        emissiveIntensity: 0.26,
        roughnessMap: scrollTex.roughnessMap,
        roughness: 0.62,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
    : null;

  const auraTex = cfg.haloCount > 0 ? bakeCrystalTextures(256, { primary: '#FBBF24', highlight: '#FBCFE8', deep: '#D97706' }) : null;
  const auraMat = auraTex
    ? new THREE.MeshStandardMaterial({
        name: 'Owl_Arcane_Aura_Gold',
        map: auraTex.map,
        emissiveMap: auraTex.emissiveMap,
        emissive: '#FBBF24',
        emissiveIntensity: cfg.haloCount === 2 ? 0.78 : 0.55,
        roughness: 0.16,
        metalness: 0.55,
      })
    : null;

  // =========================================================================
  // 2. PLUMP OWL TORSO, CREAM BELLY, HEAD, HEART FACIAL MASK & UNIFIED V-BROW
  // =========================================================================
  const brownBodyParts: THREE.BufferGeometry[] = [];
  const creamBodyParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];
  const magicWingParts: THREE.BufferGeometry[] = [];

  const bodyStations = [
    { y: 0.142, rx: 0.118, ry: 0.110, z: -0.008 },
    { y: 0.198, rx: 0.188, ry: 0.170, z: 0.002 },
    { y: 0.275, rx: 0.220, ry: 0.196, z: 0.010 },
    { y: 0.365, rx: 0.208, ry: 0.184, z: 0.014 },
    { y: 0.458, rx: 0.166, ry: 0.150, z: 0.016 },
    { y: 0.535, rx: 0.126, ry: 0.116, z: 0.018 },
  ];
  const bodyCurve = new THREE.CatmullRomCurve3(bodyStations.map((s) => V(0, s.y, s.z)));
  const torsoSamples = 24;
  const torsoRings = Array.from({ length: torsoSamples }, (_, i) => {
    const t = i / (torsoSamples - 1);
    const pos = bodyCurve.getPoint(t);
    const fIdx = t * (bodyStations.length - 1);
    const lo = Math.floor(fIdx);
    const hi = Math.min(bodyStations.length - 1, lo + 1);
    const alpha = fIdx - lo;
    return {
      center: pos,
      rx: THREE.MathUtils.lerp(bodyStations[lo].rx, bodyStations[hi].rx, alpha) * S,
      ry: THREE.MathUtils.lerp(bodyStations[lo].ry, bodyStations[hi].ry, alpha) * S,
      weights: torsoWeight(pos.y),
    };
  });
  brownBodyParts.push(buildLoftedMesh(torsoRings, { radialSegments: 32, capStart: true, capEnd: true }));

  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const thighW: BoneWeightSample[] = [
      { boneIndex: byName.Pelvis, weight: 0.62 },
      { boneIndex: legBone, weight: 0.38 },
    ];
    const cuffW: BoneWeightSample[] = [
      { boneIndex: byName.Pelvis, weight: 0.25 },
      { boneIndex: legBone, weight: 0.75 },
    ];
    brownBodyParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.104, 0.228, 0.014), rx: 0.072 * S, ry: 0.068 * S, weights: thighW },
          { center: V(side * 0.110, 0.174, 0.020), rx: 0.058 * S, ry: 0.054 * S, weights: thighW },
          { center: V(side * 0.112, 0.132, 0.024), rx: 0.038 * S, ry: 0.036 * S, weights: cuffW },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    const cuffCenter = V(side * 0.112, 0.128, 0.024);
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.35;
      const dx = Math.cos(ang) * 0.022 * S;
      const dz = Math.sin(ang) * 0.022 * S;
      creamBodyParts.push(
        buildSculptedEllipsoid(
          0.026 * S,
          0.017 * S,
          0.025 * S,
          16,
          12,
          (p) => p.add(cuffCenter).add(new THREE.Vector3(dx, 0, dz)),
          () => cuffW,
        ),
      );
    }
  }

  creamBodyParts.push(
    buildSculptedEllipsoid(
      0.168 * S,
      0.148 * S,
      0.088 * S,
      28,
      22,
      (p) => p.add(V(0, 0.278, 0.136)),
      (p) => torsoWeight(p.y),
    ),
  );

  const headCenter = V(0, 0.655, 0.026);
  const hx = 0.264 * S;
  const hy = 0.214 * S;
  const hz = 0.228 * S;
  const headWeightFn = (p: THREE.Vector3): BoneWeightSample[] => {
    const neckBlend = THREE.MathUtils.clamp((0.535 * S - p.y) / (0.095 * S), 0, 1);
    return neckBlend > 0.02
      ? [
          { boneIndex: byName.Head, weight: 1 - neckBlend * 0.55 },
          { boneIndex: byName.Neck, weight: neckBlend * 0.55 },
        ]
      : [{ boneIndex: byName.Head, weight: 1 }];
  };

  brownBodyParts.push(
    buildSculptedEllipsoid(
      hx,
      hy,
      hz,
      44,
      34,
      (p, _nx, ny, nz) => {
        if (ny < 0.05) p.x *= 1 + (-ny) * 0.04;
        if (nz > 0.2) p.z *= 0.96;
        p.add(headCenter);
      },
      headWeightFn,
    ),
  );

  const evalHeadSurface = (nx: number, ny: number, nz: number) => {
    const d = new THREE.Vector3(nx, ny, nz).normalize();
    return new THREE.Vector3(d.x * hx, d.y * hy, d.z * hz).add(headCenter);
  };

  const tuftScale =
    cfg.headgear === 'ultimate_crown'
      ? 1.38
      : cfg.headgear === 'mythic_crown'
        ? 1.24
        : cfg.headgear === 'hood_circlet'
          ? 1.15
          : 1.0;

  for (const side of [-1, 1] as const) {
    const headOnlyW: BoneWeightSample[] = [{ boneIndex: byName.Head, weight: 1 }];
    const earAnchor = headCenter.clone().add(V(side * 0.194, 0.118, -0.022));
    const earCurve = new THREE.CatmullRomCurve3([
      earAnchor,
      earAnchor.clone().add(V(side * 0.042 * tuftScale, 0.042 * tuftScale, -0.028 * tuftScale)),
      earAnchor.clone().add(V(side * 0.095 * tuftScale, 0.092 * tuftScale, -0.068 * tuftScale)),
      earAnchor.clone().add(V(side * 0.146 * tuftScale, 0.128 * tuftScale, -0.105 * tuftScale)),
    ]);
    brownBodyParts.push(
      buildLoftedMesh(
        [0, 0.34, 0.70, 1.0].map((t, idx) => ({
          center: earCurve.getPoint(t),
          rx: [0.048, 0.042, 0.028, 0.008][idx] * S * (0.95 + (tuftScale - 1) * 0.35),
          ry: [0.036, 0.032, 0.022, 0.007][idx] * S * (0.95 + (tuftScale - 1) * 0.35),
          weights: headOnlyW,
        })),
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    const lowerTuftCurve = new THREE.CatmullRomCurve3([
      earAnchor.clone().add(V(side * 0.008, -0.016, 0.006)),
      earAnchor.clone().add(V(side * 0.062 * tuftScale, 0.024 * tuftScale, -0.030 * tuftScale)),
      earAnchor.clone().add(V(side * 0.114 * tuftScale, 0.060 * tuftScale, -0.066 * tuftScale)),
    ]);
    brownBodyParts.push(
      buildLoftedMesh(
        [0, 0.50, 1.0].map((t, idx) => ({
          center: lowerTuftCurve.getPoint(t),
          rx: [0.036, 0.028, 0.007][idx] * S,
          ry: [0.024, 0.019, 0.006][idx] * S,
          weights: headOnlyW,
        })),
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    const upperAccentTip = earAnchor.clone().add(V(side * 0.120 * tuftScale, 0.132 * tuftScale, -0.088 * tuftScale));
    if (cfg.armorTier >= 1) {
      goldParts.push(
        buildLoftedMesh(
          [
            { center: earAnchor.clone().add(V(side * 0.025, 0.028, -0.014)), rx: 0.014 * S, ry: 0.010 * S, weights: headOnlyW },
            { center: upperAccentTip.clone().add(V(side * 0.010, 0.012, -0.008)), rx: 0.005 * S, ry: 0.004 * S, weights: headOnlyW },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
    }
    brownBodyParts.push(
      buildLoftedMesh(
        [
          { center: earAnchor.clone().add(V(0, 0.010, -0.006)), rx: 0.026 * S, ry: 0.022 * S, weights: headOnlyW },
          { center: earAnchor.clone().lerp(upperAccentTip, 0.55), rx: 0.022 * S, ry: 0.016 * S, weights: headOnlyW },
          { center: upperAccentTip, rx: 0.006 * S, ry: 0.005 * S, weights: headOnlyW },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }

  for (const side of [-1, 1] as const) {
    const discCenter = evalHeadSurface(side * 0.36, -0.03, 0.87);
    const yaw = side * 0.18;
    const roll = side * -0.10;
    creamBodyParts.push(
      buildSculptedEllipsoid(
        0.136 * S,
        0.134 * S,
        0.044 * S,
        34,
        24,
        (p) => {
          const xr = p.x * Math.cos(roll) - p.y * Math.sin(roll);
          const yr = p.x * Math.sin(roll) + p.y * Math.cos(roll);
          const xy = xr * Math.cos(yaw) + p.z * Math.sin(yaw);
          const zy = -xr * Math.sin(yaw) + p.z * Math.cos(yaw);
          p.set(xy, yr, zy).add(discCenter);
        },
        () => [{ boneIndex: byName.Head, weight: 1 }],
      ),
    );
  }
  creamBodyParts.push(
    buildSculptedEllipsoid(
      0.092 * S,
      0.068 * S,
      0.040 * S,
      20,
      14,
      (p) => p.add(evalHeadSurface(0, -0.22, 0.94)),
      () => [{ boneIndex: byName.Head, weight: 1 }],
    ),
  );

  {
    const browPts: Array<{ pt: THREE.Vector3; rx: number; ry: number }> = [];
    const halfN = 9;
    for (let i = -halfN; i <= halfN; i++) {
      const u = i / halfN;
      const absU = Math.abs(u);
      const nx = u * 0.84;
      const ny = -0.06 + Math.pow(absU, 0.86) * 0.44;
      const nz = 0.84 - absU * 0.24;
      const surf = evalHeadSurface(nx, ny, nz).add(V(0, 0.008, 0.011));
      const taper = Math.sin(((i + halfN) / (halfN * 2)) * Math.PI);
      const radius = (0.015 + taper * 0.012) * S;
      browPts.push({ pt: surf, rx: radius, ry: radius * 0.78 });
    }
    brownBodyParts.push(
      buildLoftedMesh(
        browPts.map((b) => ({
          center: b.pt,
          rx: b.rx,
          ry: b.ry,
          weights: [{ boneIndex: byName.Head, weight: 1 }],
        })),
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
  }

  // =========================================================================
  // 3. SAPPHIRE EYES (BLINK MORPH), LASHES, ROUND GLASSES (LV 3-7) & BEAK
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const blushGeos: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const eyeSocketPt = evalHeadSurface(side * 0.42, 0.02, 0.89);
    const eyeCenter = eyeSocketPt.clone().add(V(side * 0.004, 0.002, 0.008));
    const eyeYaw = side * 0.16;
    const eyeRoll = side * -0.03;
    const rotateEyeLocal = (p: THREE.Vector3) => {
      const xr = p.x * Math.cos(eyeRoll) - p.y * Math.sin(eyeRoll);
      const yr = p.x * Math.sin(eyeRoll) + p.y * Math.cos(eyeRoll);
      const xy = xr * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
      const zy = -xr * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
      return new THREE.Vector3(xy, yr, zy);
    };

    const rxE = 0.078 * S;
    const ryE = 0.088 * S;
    const rzE = 0.046 * S;
    const eyeGeo = buildSculptedEllipsoid(
      rxE,
      ryE,
      rzE,
      32,
      26,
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
      const scale = rNorm > 1e-4 ? Math.min(1.4, rNorm * backPush) / rNorm : 1;
      const u = 0.5 + (lx / rxE) * 0.41 * scale;
      const v = 0.5 - (ly / ryE) * 0.41 * scale;
      eUv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    }
    eUv.needsUpdate = true;
    eyeGeos.push(eyeGeo);

    const lashPts: Array<[number, number]> = [];
    for (let k = 0; k <= 16; k++) {
      const ang = THREE.MathUtils.lerp(Math.PI * 0.12, Math.PI * 0.88, k / 16);
      lashPts.push([-Math.cos(ang) * (rxE * 0.98), Math.sin(ang) * (ryE * 0.99)]);
    }
    const lashGeo = buildLoftedMesh(
      lashPts.map(([lx, ly], idx) => {
        const u2 = Math.min(0.94, (lx * lx) / ((rxE * 1.01) ** 2) + (ly * ly) / ((ryE * 1.01) ** 2));
        const lz = rzE * 1.02 * Math.sqrt(Math.max(0.04, 1 - u2)) + 0.0025 * S;
        const p = rotateEyeLocal(new THREE.Vector3(lx, ly, lz));
        const edgeFade = Math.sin((idx / (lashPts.length - 1)) * Math.PI);
        const taper = (0.0022 + edgeFade * 0.0040) * S;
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
          p.set(0, 0.02 * S, -0.088 * S);
        } else {
          p.multiplyScalar(0.56);
          p.z -= 0.088 * S;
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
      if (dz > -0.02 * S) {
        blinkLid[i * 3] = dx * 0.08;
        blinkLid[i * 3 + 1] = -Math.abs(dy) * 0.88 - 0.014 * S;
        blinkLid[i * 3 + 2] = 0.086 * S;
      }
    }
    const lidBlinkAttr = new THREE.BufferAttribute(blinkLid, 3);
    lidBlinkAttr.name = 'Blink';
    eyelidGeo.morphAttributes.position = [lidBlinkAttr];

    if (cfg.hasGlasses) {
      const headOnlyW: BoneWeightSample[] = [{ boneIndex: byName.Head, weight: 1 }];
      const lensCenter = eyeCenter.clone().add(rotateEyeLocal(V(0, 0.002, 0.052)));
      const rimPts: THREE.Vector3[] = [];
      const rimSteps = 28;
      for (let k = 0; k <= rimSteps; k++) {
        const ang = (k / rimSteps) * Math.PI * 2;
        const pLocal = new THREE.Vector3(Math.cos(ang) * 0.094 * S, Math.sin(ang) * 0.094 * S, 0);
        rimPts.push(rotateEyeLocal(pLocal).add(lensCenter));
      }
      lashGeos.push(
        buildLoftedMesh(
          rimPts.map((pt) => ({ center: pt, rx: 0.0075 * S, ry: 0.0065 * S, weights: headOnlyW })),
          { radialSegments: 10 },
        ),
      );
      const outerRimPt = rotateEyeLocal(V(side * 0.094, 0.010, -0.002)).add(lensCenter);
      const templeBackPt = evalHeadSurface(side * 0.96, 0.05, 0.25);
      goldParts.push(
        buildLoftedMesh(
          [
            { center: outerRimPt, rx: 0.005 * S, ry: 0.005 * S, weights: headOnlyW },
            { center: outerRimPt.clone().lerp(templeBackPt, 0.55).add(V(side * 0.012, 0, 0)), rx: 0.0045 * S, ry: 0.0045 * S, weights: headOnlyW },
            { center: templeBackPt, rx: 0.004 * S, ry: 0.004 * S, weights: headOnlyW },
          ],
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );
    }

    const cheekPt = headCenter.clone().add(V(side * 0.142, -0.068, 0.204));
    const cheekYaw = side * 0.36;
    blushGeos.push(
      buildSculptedEllipsoid(
        0.030 * S,
        0.016 * S,
        0.014 * S,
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

  if (cfg.hasGlasses) {
    const headOnlyW: BoneWeightSample[] = [{ boneIndex: byName.Head, weight: 1 }];
    const bridgeL = evalHeadSurface(-0.42, 0.02, 0.89).add(V(0.078, 0.014, 0.072));
    const bridgeMid = evalHeadSurface(0, 0.02, 0.97).add(V(0, 0.022, 0.076));
    const bridgeR = evalHeadSurface(0.42, 0.02, 0.89).add(V(-0.078, 0.014, 0.072));
    goldParts.push(
      buildLoftedMesh(
        [
          { center: bridgeL, rx: 0.006 * S, ry: 0.006 * S, weights: headOnlyW },
          { center: bridgeMid, rx: 0.007 * S, ry: 0.006 * S, weights: headOnlyW },
          { center: bridgeR, rx: 0.006 * S, ry: 0.006 * S, weights: headOnlyW },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
  }

  const beakRoot = evalHeadSurface(0, -0.14, 0.99);
  const upperBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(V(0, 0.016, -0.014)), rx: 0.044 * S, ry: 0.034 * S, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(V(0, 0.008, 0.022)), rx: 0.036 * S, ry: 0.028 * S, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(V(0, -0.010, 0.052)), rx: 0.022 * S, ry: 0.018 * S, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(V(0, -0.032, 0.068)), rx: 0.005 * S, ry: 0.005 * S, weights: [{ boneIndex: byName.Head, weight: 1 }] },
    ],
    { radialSegments: 24, capStart: true, capEnd: true },
  );
  const lowerBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(V(0, -0.016, -0.010)), rx: 0.034 * S, ry: 0.016 * S, weights: [{ boneIndex: byName.Head, weight: 0.45 }, { boneIndex: byName.Jaw, weight: 0.55 }] },
      { center: beakRoot.clone().add(V(0, -0.020, 0.020)), rx: 0.024 * S, ry: 0.012 * S, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
      { center: beakRoot.clone().add(V(0, -0.022, 0.045)), rx: 0.006 * S, ry: 0.005 * S, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
    ],
    { radialSegments: 18, capStart: true, capEnd: true },
  );

  // =========================================================================
  // 4. EVOLVING HEADGEAR, SCHOLAR CAPE & ARMOR
  // =========================================================================
  const headWeightsPure: BoneWeightSample[] = [{ boneIndex: byName.Head, weight: 1 }];
  const capParts: THREE.BufferGeometry[] = [];
  const capeParts: THREE.BufferGeometry[] = [];
  const capPos = headCenter.clone().add(V(0, 0.214 * 0.80, -0.012));

  if (cfg.headgear === 'cap' || cfg.headgear === 'tall_cap') {
    const capMul = cfg.headgear === 'tall_cap' ? 1.09 : cfg.key === 'youngling' ? 1.04 : 1.0;
    const capTiltX = -0.14;
    capParts.push(
      buildSculptedEllipsoid(
        0.168 * S * capMul,
        0.070 * S * capMul,
        0.162 * S * capMul,
        28,
        18,
        (p) => {
          p.applyAxisAngle(new THREE.Vector3(1, 0, 0), capTiltX);
          p.add(capPos.clone().add(V(0, -0.018, 0)));
        },
        () => headWeightsPure,
      ),
    );
    const boardGeo = buildRoundedBevelRectGeo(0.326 * S * capMul, 0.326 * S * capMul, 0.024 * S, 0.022 * S, 0.006 * S, 0.006 * S, 6);
    boardGeo.rotateX(Math.PI * 0.5);
    boardGeo.rotateY(Math.PI * 0.25);
    boardGeo.rotateX(capTiltX);
    boardGeo.translate(capPos.x, capPos.y + 0.036 * S * capMul, capPos.z);
    capParts.push(skinStaticGeometry(boardGeo, headWeightsPure));

    const rimGeo = buildRoundedBevelRectGeo(0.336 * S * capMul, 0.336 * S * capMul, 0.012 * S, 0.024 * S, 0.004 * S, 0.004 * S, 6);
    rimGeo.rotateX(Math.PI * 0.5);
    rimGeo.rotateY(Math.PI * 0.25);
    rimGeo.rotateX(capTiltX);
    rimGeo.translate(capPos.x, capPos.y + 0.033 * S * capMul, capPos.z);
    goldParts.push(skinStaticGeometry(rimGeo, headWeightsPure));

    const capTopWorld = (lx: number, ly: number, lz: number) =>
      new THREE.Vector3(lx * S * capMul, ly * S * capMul, lz * S * capMul)
        .applyEuler(new THREE.Euler(capTiltX, 0, 0))
        .add(capPos);

    goldParts.push(
      buildSculptedEllipsoid(0.028 * S, 0.011 * S, 0.028 * S, 18, 12, (p) => p.add(capTopWorld(0, 0.050, 0)), () => headWeightsPure),
      buildSculptedEllipsoid(0.016 * S, 0.010 * S, 0.016 * S, 14, 10, (p) => p.add(capTopWorld(0, 0.058, 0)), () => headWeightsPure),
    );
    const tasselCordPts = [
      capTopWorld(0, 0.052, 0),
      capTopWorld(-0.10, 0.050, 0.014),
      capTopWorld(-0.195, 0.038, 0.026),
      capTopWorld(-0.228, -0.022, 0.036),
      capTopWorld(-0.236, -0.078, 0.042),
    ];
    goldParts.push(
      buildLoftedMesh(
        tasselCordPts.map((pt) => ({ center: pt, rx: 0.008 * S, ry: 0.008 * S, weights: headWeightsPure })),
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
    const tasselKnot = capTopWorld(-0.236, -0.080, 0.042);
    goldParts.push(buildSculptedEllipsoid(0.015 * S, 0.016 * S, 0.015 * S, 14, 10, (p) => p.add(tasselKnot), () => headWeightsPure));
    for (const [dx, dz] of [
      [-0.009, -0.005],
      [-0.004, 0.007],
      [0.0, 0.0],
      [0.005, -0.007],
      [0.009, 0.005],
    ]) {
      goldParts.push(
        buildLoftedMesh(
          [
            { center: tasselKnot.clone().add(V(dx * 0.4, -0.006, dz * 0.4)), rx: 0.005 * S, ry: 0.005 * S, weights: headWeightsPure },
            { center: tasselKnot.clone().add(V(dx * 1.1, -0.062, dz * 1.1)), rx: 0.004 * S, ry: 0.004 * S, weights: headWeightsPure },
          ],
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );
    }
    if (cfg.headgear === 'tall_cap') {
      gemParts.push(buildFacetedGem(capTopWorld(0, -0.020, 0.162), 0.016 * S, 0.022 * S, 0.010 * S, headWeightsPure));
    }
  } else {
    const crownBaseCenter = headCenter.clone().add(V(0, 0.158, -0.004));
    capParts.push(
      buildSculptedEllipsoid(
        0.162 * S,
        0.088 * S,
        0.156 * S,
        28,
        18,
        (p) => p.add(crownBaseCenter.clone().add(V(0, 0.018, -0.010))),
        () => headWeightsPure,
      ),
    );
    const browPeakPts = [
      headCenter.clone().add(V(-0.145, 0.135, 0.085)),
      headCenter.clone().add(V(-0.072, 0.148, 0.145)),
      headCenter.clone().add(V(0.0, 0.118, 0.188)),
      headCenter.clone().add(V(0.072, 0.148, 0.145)),
      headCenter.clone().add(V(0.145, 0.135, 0.085)),
    ];
    capParts.push(
      buildLoftedMesh(
        browPeakPts.map((pt, i) => ({
          center: pt,
          rx: (i === 2 ? 0.024 : 0.018) * S,
          ry: (i === 2 ? 0.026 : 0.016) * S,
          weights: headWeightsPure,
        })),
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    goldParts.push(
      buildLoftedMesh(
        browPeakPts.map((pt, i) => ({
          center: pt.clone().add(V(0, -0.008, 0.012)),
          rx: (i === 2 ? 0.013 : 0.009) * S,
          ry: (i === 2 ? 0.013 : 0.009) * S,
          weights: headWeightsPure,
        })),
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
    gemParts.push(buildFacetedGem(headCenter.clone().add(V(0, 0.148, 0.190)), 0.022 * S, 0.030 * S, 0.014 * S, headWeightsPure));

    if (cfg.headgear === 'hood_circlet') {
      // Horizontal circlet band wrapping around crown base!
      goldParts.push(buildSkinnedTorusRing(0.158 * S, 0.018 * S, crownBaseCenter.clone().add(V(0, 0.014, 0)), Math.PI * 0.5 - 0.08, headWeightsPure, 0.94));
      goldParts.push(buildCrownSpike(crownBaseCenter.clone().add(V(0, 0.018, 0.132)), 0.022 * S, V(0, 0.095, 0.012), headWeightsPure));
      for (const s of [-1, 1] as const) {
        goldParts.push(buildCrownSpike(crownBaseCenter.clone().add(V(s * 0.088, 0.018, 0.098)), 0.018 * S, V(s * 0.032, 0.072, 0.008), headWeightsPure));
      }
    } else {
      const isUlt = cfg.headgear === 'ultimate_crown';
      const crownRingR = (isUlt ? 0.166 : 0.158) * S;
      const crownCenter = crownBaseCenter.clone().add(V(0, 0.022, 0));
      // Horizontal royal crown base rings cleanly seated around crown perimeter!
      goldParts.push(buildSkinnedTorusRing(crownRingR, 0.020 * S, crownCenter, Math.PI * 0.5 - 0.06, headWeightsPure, 0.94));
      goldParts.push(buildSkinnedTorusRing(crownRingR * 1.03, 0.011 * S, crownCenter.clone().add(V(0, 0.022, 0)), Math.PI * 0.5 - 0.06, headWeightsPure, 0.94));

      const prongAngles = isUlt ? [0, -0.45, 0.45, -0.92, 0.92, -1.42, 1.42] : [0, -0.56, 0.56, -1.16, 1.16];
      for (const ang of prongAngles) {
        const isCenter = Math.abs(ang) < 0.01;
        const distWeight = 1 - Math.abs(ang) / 1.8;
        const height = (isCenter ? (isUlt ? 0.175 : 0.132) : (isUlt ? 0.090 + distWeight * 0.048 : 0.075 + distWeight * 0.032)) * S;
        const px = Math.sin(ang) * crownRingR;
        const pz = Math.cos(ang) * crownRingR * 0.94;
        const basePt = crownCenter.clone().add(new THREE.Vector3(px, 0.016 * S, pz));
        const tipDelta = new THREE.Vector3(Math.sin(ang) * 0.026 * S, height, Math.cos(ang) * 0.018 * S);
        goldParts.push(buildCrownSpike(basePt, (isCenter ? 0.030 : 0.021) * S, tipDelta, headWeightsPure));
        if (isCenter || Math.abs(ang) < 1.0) {
          gemParts.push(
            buildFacetedGem(
              basePt.clone().add(tipDelta).add(new THREE.Vector3(0, (isCenter ? 0.016 : 0.008) * S, 0)),
              (isCenter ? 0.024 : 0.014) * S,
              (isCenter ? 0.034 : 0.018) * S,
              (isCenter ? 0.018 : 0.012) * S,
              headWeightsPure,
            ),
          );
        }
      }
      for (const ang of [-0.52, 0, 0.52]) {
        const gPt = crownCenter.clone().add(new THREE.Vector3(Math.sin(ang) * crownRingR * 1.04, 0.010 * S, Math.cos(ang) * crownRingR * 0.98));
        gemParts.push(buildFacetedGem(gPt, 0.014 * S, 0.018 * S, 0.012 * S, headWeightsPure));
      }
    }
  }

  const capeWeight = (pt: THREE.Vector3): BoneWeightSample[] => {
    const tY = THREE.MathUtils.clamp((pt.y / S - 0.14) / 0.36, 0, 1);
    if (pt.z / S > 0.06 && pt.y / S > 0.42) {
      return [
        { boneIndex: byName.Spine_02, weight: 0.72 },
        { boneIndex: byName.Neck, weight: 0.28 },
      ];
    }
    return [
      { boneIndex: byName.Pelvis, weight: (1 - tY) * 0.68 },
      { boneIndex: byName.Spine_01, weight: 0.32 + tY * 0.34 },
      { boneIndex: byName.Spine_02, weight: tY * 0.34 },
    ];
  };

  const collarStations: Array<{ pts: [number, number, number]; rx: number; ry: number }> = [
    { pts: [-0.018, 0.448, 0.194], rx: 0.016, ry: 0.012 },
    { pts: [-0.095, 0.474, 0.146], rx: 0.026, ry: 0.018 },
    { pts: [-0.168, 0.488, 0.032], rx: 0.034, ry: 0.021 },
    { pts: [-0.138, 0.496, -0.100], rx: 0.036, ry: 0.022 },
    { pts: [0.0, 0.502, -0.132], rx: 0.038, ry: 0.024 },
    { pts: [0.138, 0.496, -0.100], rx: 0.036, ry: 0.022 },
    { pts: [0.168, 0.488, 0.032], rx: 0.034, ry: 0.021 },
    { pts: [0.095, 0.474, 0.146], rx: 0.026, ry: 0.018 },
    { pts: [0.018, 0.448, 0.194], rx: 0.016, ry: 0.012 },
  ];
  capeParts.push(
    buildLoftedMesh(
      collarStations.map((st) => {
        const pt = V(st.pts[0], st.pts[1], st.pts[2]);
        return { center: pt, rx: st.rx * S, ry: st.ry * S, weights: capeWeight(pt) };
      }),
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  goldParts.push(
    buildLoftedMesh(
      collarStations.map((st) => {
        const pt = V(st.pts[0] * 1.02, st.pts[1] - 0.012, st.pts[2] + (st.pts[2] > 0 ? 0.010 : -0.008));
        return { center: pt, rx: 0.008 * S, ry: 0.008 * S, weights: capeWeight(pt) };
      }),
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );

  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const sleeveW: BoneWeightSample[] = [
      { boneIndex: byName.Spine_02, weight: 0.65 },
      { boneIndex: bRoot, weight: 0.35 },
    ];
    const sleeveArc = [
      V(side * 0.145, 0.478, -0.075),
      V(side * 0.194, 0.464, -0.025),
      V(side * 0.218, 0.442, 0.028),
      V(side * 0.198, 0.452, 0.088),
      V(side * 0.142, 0.468, 0.120),
    ];
    capeParts.push(
      buildLoftedMesh(
        sleeveArc.map((pt, idx) => ({
          center: pt,
          rx: (0.025 + Math.sin((idx / 4) * Math.PI) * 0.015) * S,
          ry: (0.017 + Math.sin((idx / 4) * Math.PI) * 0.010) * S,
          weights: sleeveW,
        })),
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    goldParts.push(
      buildLoftedMesh(
        sleeveArc.map((pt) => ({
          center: pt.clone().add(V(side * 0.010, -0.014, 0.004)),
          rx: 0.0075 * S,
          ry: 0.0075 * S,
          weights: sleeveW,
        })),
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );

    if (cfg.armorTier >= 1) {
      const pauldronScale = 1 + (cfg.armorTier - 1) * 0.16;
      goldParts.push(
        buildSculptedEllipsoid(
          0.074 * S * pauldronScale,
          0.036 * S * pauldronScale,
          0.088 * S * pauldronScale,
          24,
          16,
          (p) => {
            p.applyAxisAngle(new THREE.Vector3(0, 0, 1), side * -0.42);
            p.add(V(side * 0.212, 0.468, 0.022));
          },
          () => sleeveW,
        ),
      );
      goldParts.push(
        buildCrownSpike(V(side * 0.228, 0.476, 0.018), 0.022 * S * pauldronScale, V(side * 0.064 * pauldronScale, 0.056 * pauldronScale, -0.020), sleeveW),
      );
      if (cfg.armorTier >= 2) {
        gemParts.push(buildFacetedGem(V(side * 0.236, 0.478, 0.034), 0.016 * S, 0.020 * S, 0.014 * S, sleeveW));
      }
    }
  }

  if (cfg.hasFrontStole) {
    for (const side of [-1, 1] as const) {
      const stolePts = [
        V(side * 0.120, 0.446, 0.140),
        V(side * 0.132, 0.365, 0.172),
        V(side * 0.138, 0.278, 0.178),
        V(side * 0.134, 0.194, 0.156),
      ];
      capeParts.push(
        buildLoftedMesh(
          stolePts.map((pt, i) => ({
            center: pt,
            rx: (0.034 + i * 0.005) * S,
            ry: 0.013 * S,
            weights: torsoWeight(pt.y),
          })),
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        buildLoftedMesh(
          stolePts.map((pt) => ({
            center: pt.clone().add(V(side * -0.024, 0, 0.012)),
            rx: 0.0065 * S,
            ry: 0.0065 * S,
            weights: torsoWeight(pt.y),
          })),
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );
    }
  }

  if (cfg.armorTier >= 2) {
    const beltWeights = torsoWeight(0.245 * S);
    for (const side of [-1, 1] as const) {
      goldParts.push(
        buildLoftedMesh(
          [
            { center: V(0, 0.398, 0.206), rx: 0.020 * S, ry: 0.014 * S, weights: torsoWeight(0.398 * S) },
            { center: V(side * 0.092, 0.432, 0.172), rx: 0.018 * S, ry: 0.012 * S, weights: torsoWeight(0.432 * S) },
            { center: V(side * 0.156, 0.456, 0.092), rx: 0.016 * S, ry: 0.012 * S, weights: torsoWeight(0.456 * S) },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
    }
    const beltPts: THREE.Vector3[] = [];
    for (let i = -4; i <= 4; i++) {
      const ang = (i / 4) * 0.85;
      beltPts.push(V(Math.sin(ang) * 0.214, 0.242 - Math.abs(i) * 0.004, Math.cos(ang) * 0.194));
    }
    goldParts.push(
      buildLoftedMesh(
        beltPts.map((pt) => ({ center: pt, rx: 0.012 * S, ry: 0.012 * S, weights: beltWeights })),
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
    gemParts.push(buildFacetedGem(V(0, 0.244, 0.202), 0.022 * S, 0.024 * S, 0.014 * S, beltWeights));
  }

  const hemDrop = THREE.MathUtils.lerp(0.194, 0.135, THREE.MathUtils.clamp((cfg.cloakLengthMul - 1) / 0.35, 0, 1));
  const cloakRows = [
    { y: 0.492 * S, zMid: -0.132 * S, halfW: 0.165 * S, thick: 0.022 * S, archLift: 0.11 * S },
    { y: 0.415 * S, zMid: -0.174 * S, halfW: 0.204 * S, thick: 0.022 * S, archLift: 0.12 * S },
    { y: 0.332 * S, zMid: -0.202 * S, halfW: 0.236 * S * cfg.cloakLengthMul * 0.94, thick: 0.020 * S, archLift: 0.13 * S },
    { y: 0.248 * S, zMid: -0.220 * S, halfW: 0.262 * S * cfg.cloakLengthMul * 0.96, thick: 0.019 * S, archLift: 0.135 * S },
    { y: hemDrop * S, zMid: -0.230 * S, halfW: 0.282 * S * cfg.cloakLengthMul, thick: 0.017 * S, archLift: 0.145 * S },
  ];
  capeParts.push(buildContinuousCloakShell(cloakRows, 28, 60, 0.008 * S, capeWeight));
  const hemRow = cloakRows[cloakRows.length - 1];
  const hemPts: THREE.Vector3[] = [];
  for (let idx = 0; idx <= 20; idx++) {
    const u = idx / 20;
    const ang = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-60, 60, u));
    const pleat = Math.cos(u * Math.PI * 10) * 0.005 * S;
    hemPts.push(
      new THREE.Vector3(
        Math.sin(ang) * hemRow.halfW,
        hemRow.y - 0.005 * S,
        hemRow.zMid + (1 - Math.cos(ang)) * hemRow.archLift - 0.006 * S + pleat,
      ),
    );
  }
  goldParts.push(
    buildLoftedMesh(
      hemPts.map((pt) => ({ center: pt, rx: 0.0095 * S, ry: 0.0095 * S, weights: capeWeight(pt) })),
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );

  const claspWeights: BoneWeightSample[] = [
    { boneIndex: byName.Spine_02, weight: 0.72 },
    { boneIndex: byName.Spine_01, weight: 0.28 },
  ];
  const claspCenter = V(0, 0.448, 0.204);
  goldParts.push(buildSkinnedTorusRing(0.032 * S, 0.009 * S, claspCenter, -0.20, claspWeights));
  goldParts.push(buildSkinnedTorusRing(0.021 * S, 0.004 * S, claspCenter.clone().add(V(0, 0, 0.004)), -0.20, claspWeights));
  gemParts.push(
    buildSculptedEllipsoid(
      0.021 * S,
      0.023 * S,
      0.014 * S,
      22,
      14,
      (p) => {
        p.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.20);
        p.add(claspCenter.clone().add(V(0, 0, 0.006)));
      },
      () => claspWeights,
    ),
  );

  // =========================================================================
  // 5. CLEARLY VISIBLE ARMS / HANDS + EVOLVING MAJESTIC WINGS + CALCULATOR
  // =========================================================================
  const handFeatherParts: THREE.BufferGeometry[] = [];

  {
    const bRoot = byName.Wing_Root_L;
    const bMid = byName.Wing_Mid_L;
    const bTip = byName.Wing_Tip_L;
    const armCurveL = new THREE.CatmullRomCurve3([
      V(-0.115, 0.442, 0.012),
      V(-0.174, 0.432, 0.018),
      V(-0.232, 0.386, 0.044),
      V(-0.264, 0.348, 0.078),
      V(-0.278, 0.334, 0.112),
      V(-0.284, 0.330, 0.138),
    ]);
    const armStations = 14;
    const armRadii = [0.056, 0.052, 0.048, 0.044, 0.040, 0.038, 0.036, 0.035, 0.034, 0.033, 0.032, 0.030, 0.028, 0.022];
    brownBodyParts.push(
      buildLoftedMesh(
        Array.from({ length: armStations }, (_, idx) => {
          const u = idx / (armStations - 1);
          return {
            center: armCurveL.getPoint(u),
            rx: armRadii[idx] * S,
            ry: armRadii[idx] * 0.88 * S,
            weights: wingSpanWeights(u, bRoot, bMid, bTip),
          };
        }),
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    if (cfg.armorTier >= 1) {
      goldParts.push(buildSkinnedTorusRing(0.034 * S, 0.008 * S, V(-0.276, 0.335, 0.112), 0.35, wingSpanWeights(0.76, bRoot, bMid, bTip), 0.85));
    }

    const palmL = V(-0.282, 0.330, 0.136);
    const lNormal = new THREE.Vector3(-0.68, 0.25, 0.69).normalize();
    const fingerSpecsL: Array<{ rootOff: [number, number, number]; tip: [number, number, number]; w: number }> = [
      { rootOff: [0.008, 0.014, 0.004], tip: [-0.262, 0.378, 0.184], w: 0.038 },
      { rootOff: [0.002, 0.006, 0.010], tip: [-0.296, 0.348, 0.205], w: 0.044 },
      { rootOff: [-0.004, -0.004, 0.008], tip: [-0.308, 0.312, 0.194], w: 0.044 },
      { rootOff: [-0.008, -0.012, 0.002], tip: [-0.298, 0.282, 0.165], w: 0.040 },
    ];
    for (const sp of fingerSpecsL) {
      handFeatherParts.push(
        buildAvianFeatherBlade(
          palmL.clone().add(V(...sp.rootOff)),
          V(...sp.tip),
          sp.w * S,
          0.018 * S,
          0.020 * S,
          lNormal,
          wingSpanWeights(0.62, bRoot, bMid, bTip),
          wingSpanWeights(0.98, bRoot, bMid, bTip),
        ),
      );
    }
    for (let i = 0; i < 3; i++) {
      const f = i / 2;
      const rPt = armCurveL.getPoint(0.28 + f * 0.28);
      const tPt = rPt.clone().add(V(-0.046 - f * 0.012, -0.045, -0.032));
      handFeatherParts.push(
        buildAvianFeatherBlade(
          rPt,
          tPt,
          0.056 * S,
          0.018 * S,
          0.022 * S,
          new THREE.Vector3(-0.82, 0.22, 0.52),
          wingSpanWeights(0.25 + f * 0.25, bRoot, bMid, bTip),
          wingSpanWeights(0.55 + f * 0.25, bRoot, bMid, bTip),
        ),
      );
    }
  }

  const calcPos = V(0.226, 0.348, 0.222);
  const calcEuler = new THREE.Euler(-0.14, -0.28, -0.08, 'XYZ');
  {
    const bRoot = byName.Wing_Root_R;
    const bMid = byName.Wing_Mid_R;
    const bTip = byName.Wing_Tip_R;
    const armCurveR = new THREE.CatmullRomCurve3([
      V(0.115, 0.442, 0.012),
      V(0.174, 0.432, 0.020),
      V(0.236, 0.382, 0.064),
      V(0.272, 0.344, 0.125),
      V(0.292, 0.336, 0.184),
      V(0.298, 0.338, 0.214),
    ]);
    const armStations = 14;
    const armRadii = [0.056, 0.052, 0.048, 0.044, 0.041, 0.039, 0.038, 0.037, 0.036, 0.035, 0.034, 0.032, 0.030, 0.024];
    brownBodyParts.push(
      buildLoftedMesh(
        Array.from({ length: armStations }, (_, idx) => {
          const u = idx / (armStations - 1);
          return {
            center: armCurveR.getPoint(u),
            rx: armRadii[idx] * S,
            ry: armRadii[idx] * 0.88 * S,
            weights: wingSpanWeights(u, bRoot, bMid, bTip),
          };
        }),
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    if (cfg.armorTier >= 1) {
      goldParts.push(buildSkinnedTorusRing(0.035 * S, 0.008 * S, V(0.289, 0.337, 0.174), 0.35, wingSpanWeights(0.76, bRoot, bMid, bTip), 0.85));
    }

    const palmR = V(0.294, 0.338, 0.212);
    const rNormal = new THREE.Vector3(0.55, 0.20, 0.81).normalize();
    const gripFingersR: Array<{ root: THREE.Vector3; tip: THREE.Vector3; w: number }> = [
      { root: palmR.clone().add(V(-0.002, 0.026, 0.004)), tip: V(0.282, 0.396, 0.248), w: 0.036 },
      { root: palmR.clone().add(V(0.002, 0.006, 0.008)), tip: V(0.286, 0.354, 0.256), w: 0.040 },
      { root: palmR.clone().add(V(0.0, -0.014, 0.006)), tip: V(0.280, 0.312, 0.252), w: 0.040 },
      { root: palmR.clone().add(V(-0.010, -0.024, 0.014)), tip: V(0.254, 0.284, 0.248), w: 0.038 },
    ];
    for (const gf of gripFingersR) {
      handFeatherParts.push(
        buildAvianFeatherBlade(
          gf.root,
          gf.tip,
          gf.w * S,
          0.018 * S,
          0.018 * S,
          rNormal,
          wingSpanWeights(0.65, bRoot, bMid, bTip),
          wingSpanWeights(0.98, bRoot, bMid, bTip),
        ),
      );
    }
    for (let i = 0; i < 3; i++) {
      const f = i / 2;
      const rPt = armCurveR.getPoint(0.28 + f * 0.28);
      const tPt = rPt.clone().add(V(0.046 + f * 0.010, -0.042, -0.022));
      handFeatherParts.push(
        buildAvianFeatherBlade(
          rPt,
          tPt,
          0.056 * S,
          0.018 * S,
          0.022 * S,
          new THREE.Vector3(0.82, 0.22, 0.52),
          wingSpanWeights(0.25 + f * 0.25, bRoot, bMid, bTip),
          wingSpanWeights(0.55 + f * 0.25, bRoot, bMid, bTip),
        ),
      );
    }
  }

  if (cfg.backWingTier !== 'none') {
    for (const side of [-1, 1] as const) {
      const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
      const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
      const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;
      const shoulderOrigin = V(side * 0.175, 0.445, -0.068);
      const wingWBase: BoneWeightSample[] = [
        { boneIndex: byName.Spine_02, weight: 0.42 },
        { boneIndex: bRoot, weight: 0.58 },
      ];
      const wingWTip: BoneWeightSample[] = [
        { boneIndex: bRoot, weight: 0.42 },
        { boneIndex: bMid, weight: 0.42 },
        { boneIndex: bTip, weight: 0.16 },
      ];

      if (cfg.backWingTier === 'budding') {
        for (let i = 0; i < 3; i++) {
          const f = i / 2;
          const tip = shoulderOrigin.clone().add(V(side * (0.14 + f * 0.045), 0.06 - f * 0.08, -0.08 - f * 0.03));
          handFeatherParts.push(
            buildAvianFeatherBlade(
              shoulderOrigin.clone().add(V(0, -f * 0.025, 0)),
              tip,
              0.064 * S,
              0.018 * S,
              0.028 * S,
              new THREE.Vector3(side * 0.25, 0.35, -0.90),
              wingWBase,
              wingWTip,
            ),
          );
        }
      } else {
        const primaryCount =
          cfg.backWingTier === 'ultimate' ? 11 : cfg.backWingTier === 'mythic' ? 9 : cfg.backWingTier === 'ascendant' ? 8 : 6;
        const span = cfg.wingSpanMul;
        for (let i = 0; i < primaryCount; i++) {
          const f = i / (primaryCount - 1);
          const angleUp = THREE.MathUtils.lerp(0.68, -0.44, f);
          const len = THREE.MathUtils.lerp(0.36, 0.18, Math.pow(f, 1.35)) * span;
          const outX = side * (Math.cos(angleUp) * len + 0.08);
          const outY = Math.sin(angleUp) * len + 0.05;
          const outZ = -0.09 - (1 - f) * 0.06 * span;
          const rPt = shoulderOrigin.clone().add(V(side * 0.02, -f * 0.045, -0.01));
          const tPt = shoulderOrigin.clone().add(V(outX, outY, outZ));
          const fWidth = (cfg.backWingTier === 'ultimate' ? 0.072 : 0.062) * S;
          magicWingParts.push(
            buildAvianFeatherBlade(
              rPt,
              tPt,
              fWidth,
              0.018 * S,
              0.032 * S,
              new THREE.Vector3(side * 0.16, 0.38, -0.91),
              wingWBase,
              wingWTip,
            ),
          );
        }
        if (cfg.armorTier >= 1) {
          const wingPlatePts = [
            shoulderOrigin.clone().add(V(side * 0.015, 0.020, 0.004)),
            shoulderOrigin.clone().add(V(side * 0.12 * span, 0.11 * span, -0.03 * span)),
            shoulderOrigin.clone().add(V(side * 0.24 * span, 0.18 * span, -0.06 * span)),
          ];
          goldParts.push(
            buildLoftedMesh(
              wingPlatePts.map((pt, idx) => ({
                center: pt,
                rx: [0.028, 0.024, 0.008][idx] * S,
                ry: [0.016, 0.014, 0.006][idx] * S,
                weights: idx === 0 ? wingWBase : wingWTip,
              })),
              { radialSegments: 12, capStart: true, capEnd: true },
            ),
          );
        }
        if (cfg.backWingTier === 'ultimate') {
          for (let i = 0; i < 6; i++) {
            const f = i / 5;
            const angleUp = THREE.MathUtils.lerp(0.55, -0.25, f);
            const len = THREE.MathUtils.lerp(0.24, 0.13, f) * span;
            const rPt = shoulderOrigin.clone().add(V(side * 0.025, -f * 0.03, 0.010));
            const tPt = shoulderOrigin.clone().add(V(side * (Math.cos(angleUp) * len + 0.06), Math.sin(angleUp) * len + 0.03, -0.05 * span));
            goldParts.push(
              buildAvianFeatherBlade(
                rPt,
                tPt,
                0.044 * S,
                0.015 * S,
                0.024 * S,
                new THREE.Vector3(side * 0.18, 0.35, -0.92),
                wingWBase,
                wingWTip,
              ),
            );
          }
        }
      }
    }
  }

  const calcWeights: BoneWeightSample[] = [
    { boneIndex: byName.Wing_Mid_R, weight: 0.65 },
    { boneIndex: byName.Wing_Root_R, weight: 0.20 },
    { boneIndex: byName.Spine_02, weight: 0.15 },
  ];
  const calcMat4 = new THREE.Matrix4().makeTranslation(calcPos.x, calcPos.y, calcPos.z).multiply(
    new THREE.Matrix4().makeRotationFromEuler(calcEuler),
  );
  const calcHousing = buildRoundedBevelRectGeo(0.140 * S, 0.178 * S, 0.028 * S, 0.014 * S, 0.005 * S, 0.005 * S, 6);
  calcHousing.applyMatrix4(calcMat4);
  const calcCaseSkinned = skinStaticGeometry(calcHousing, calcWeights);

  const calcGoldBezel = buildRoundedBevelRectGeo(0.146 * S, 0.184 * S, 0.014 * S, 0.016 * S, 0.003 * S, 0.003 * S, 6);
  calcGoldBezel.translate(0, 0, -0.003 * S);
  calcGoldBezel.applyMatrix4(calcMat4);
  goldParts.push(skinStaticGeometry(calcGoldBezel, calcWeights));

  const calcFaceParts: THREE.BufferGeometry[] = [];
  const calcW = 0.128 * S;
  const calcH = 0.166 * S;
  const calcFaceGeo = new THREE.PlaneGeometry(calcW, calcH);
  {
    const uvAttr = calcFaceGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uvAttr.count; i++) uvAttr.setY(i, 1 - uvAttr.getY(i));
    uvAttr.needsUpdate = true;
  }
  calcFaceGeo.translate(0, 0, 0.0155 * S);
  calcFaceGeo.applyMatrix4(calcMat4);
  calcFaceParts.push(skinStaticGeometry(calcFaceGeo, calcWeights));

  const padXNorm = 0.10;
  const gridTopNorm = 0.40;
  const gridW = 0.80;
  const gridH = 0.52;
  const cellWNorm = gridW / 4;
  const cellHNorm = gridH / 4;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const u0 = padXNorm + c * cellWNorm + 6 / 512;
      const u1 = padXNorm + (c + 1) * cellWNorm - 6 / 512;
      const v0 = gridTopNorm + r * cellHNorm + 6 / 512;
      const v1 = gridTopNorm + (r + 1) * cellHNorm - 6 / 512;
      const bx = ((u0 + u1) * 0.5 - 0.5) * calcW;
      const by = (0.5 - (v0 + v1) * 0.5) * calcH;
      const bw = (u1 - u0) * calcW * 0.90;
      const bh = (v1 - v0) * calcH * 0.90;
      const keyGeo = buildRoundedBevelRectGeo(bw, bh, 0.0055 * S, 0.003 * S, 0.0012 * S, 0.0012 * S, 4);
      const kPos = keyGeo.getAttribute('position') as THREE.BufferAttribute;
      const kUv = keyGeo.getAttribute('uv') as THREE.BufferAttribute;
      for (let vi = 0; vi < kPos.count; vi++) {
        const lu = THREE.MathUtils.clamp(kPos.getX(vi) / bw + 0.5, 0.04, 0.96);
        const lv = THREE.MathUtils.clamp(0.5 - kPos.getY(vi) / bh, 0.04, 0.96);
        kUv.setXY(vi, THREE.MathUtils.lerp(u0, u1, lu), THREE.MathUtils.lerp(v0, v1, lv));
      }
      kUv.needsUpdate = true;
      keyGeo.translate(bx, by, 0.0175 * S);
      keyGeo.applyMatrix4(calcMat4);
      calcFaceParts.push(skinStaticGeometry(keyGeo, calcWeights));
    }
  }
  const calcFaceSkinned = mergeSkinnedGeometries(calcFaceParts);

  // =========================================================================
  // 6. TWIN FLOATING MATH SCROLLS & HALOS
  // =========================================================================
  const scrollParts: THREE.BufferGeometry[] = [];
  if (cfg.hasFloatingScrolls && scrollMat) {
    for (const side of [-1, 1] as const) {
      const sWeights: BoneWeightSample[] = [
        { boneIndex: byName.Spine_02, weight: 0.72 },
        { boneIndex: side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R, weight: 0.28 },
      ];
      const scCenter = V(side * 0.495, side < 0 ? 0.310 : 0.285, 0.135);
      const scTiltY = side * -0.34;
      const scTiltZ = side * 0.16;
      const scMat4 = new THREE.Matrix4()
        .makeTranslation(scCenter.x, scCenter.y, scCenter.z)
        .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.18, scTiltY, scTiltZ)));

      const sheetGeo = new THREE.PlaneGeometry(0.135 * S, 0.165 * S, 8, 8);
      const shPos = sheetGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < shPos.count; i++) {
        const py = shPos.getY(i) / S;
        shPos.setZ(i, Math.sin((py / 0.085) * Math.PI * 0.65) * 0.010 * S);
      }
      sheetGeo.computeVertexNormals();
      sheetGeo.applyMatrix4(scMat4);
      scrollParts.push(skinStaticGeometry(sheetGeo, sWeights));

      for (const endY of [-0.085, 0.085]) {
        const roller = new THREE.CylinderGeometry(0.011 * S, 0.011 * S, 0.168 * S, 14);
        roller.rotateZ(Math.PI * 0.5);
        roller.translate(0, endY * S, 0.004 * S);
        roller.applyMatrix4(scMat4);
        goldParts.push(skinStaticGeometry(roller, sWeights));
      }
    }
  }

  const auraParts: THREE.BufferGeometry[] = [];
  if (cfg.haloCount >= 1 && auraMat) {
    const crownHaloW: BoneWeightSample[] = [
      { boneIndex: byName.Spine_02, weight: 0.65 },
      { boneIndex: byName.Head, weight: 0.35 },
    ];
    auraParts.push(
      buildSkinnedTorusRing(
        0.345 * S,
        0.014 * S,
        V(0, 0.675, -0.155),
        0.08,
        crownHaloW,
        0.92,
        Math.PI * 1.48,
        -Math.PI * 0.24,
      ),
    );
  }
  if (cfg.haloCount === 2 && auraMat) {
    const rootWeights: BoneWeightSample[] = [{ boneIndex: byName.Root, weight: 1 }];
    auraParts.push(buildSkinnedTorusRing(0.395 * S, 0.013 * S, V(0, 0.055, 0), Math.PI * 0.5, rootWeights, 1.0));
  }

  // =========================================================================
  // 7. TAIL FEATHERS & ARTICULATED 3-TOED TALONS
  // =========================================================================
  const tailRoot = V(0, 0.185, -0.165);
  const tailWBase: BoneWeightSample[] = [
    { boneIndex: byName.Tail_01, weight: 0.65 },
    { boneIndex: byName.Tail_02, weight: 0.35 },
  ];
  const tailWTip: BoneWeightSample[] = [
    { boneIndex: byName.Tail_03, weight: 0.45 },
    { boneIndex: byName.Tail_Tip, weight: 0.55 },
  ];
  for (const [tx, ty, tz, w] of [
    [0.0, 0.154, -0.336, 0.084],
    [-0.050, 0.148, -0.320, 0.074],
    [0.050, 0.148, -0.320, 0.074],
  ]) {
    handFeatherParts.push(
      buildAvianFeatherBlade(
        tailRoot,
        V(tx, ty, tz),
        w * S,
        0.020 * S,
        0.032 * S,
        new THREE.Vector3(0, 0.94, 0.34),
        tailWBase,
        tailWTip,
      ),
    );
  }

  const beakFootParts: THREE.BufferGeometry[] = [upperBeakGeo, lowerBeakGeo];
  const clawParts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const xFoot = side * 0.112 * S;
    const zFoot = 0.025 * S;
    beakFootParts.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(xFoot, 0.128 * S, zFoot), rx: 0.024 * S, ry: 0.024 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.082 * S, zFoot + 0.001 * S), rx: 0.020 * S, ry: 0.020 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.044 * S, zFoot + 0.003 * S), rx: 0.022 * S, ry: 0.021 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.024 * S, zFoot + 0.006 * S), rx: 0.027 * S, ry: 0.025 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.012 * S, zFoot + 0.006 * S), rx: 0.022 * S, ry: 0.018 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    if (cfg.armorTier >= 2) {
      goldParts.push(
        buildSkinnedTorusRing(0.028 * S, 0.007 * S, new THREE.Vector3(xFoot, 0.088 * S, zFoot + 0.001 * S), Math.PI * 0.5, [{ boneIndex: legBone, weight: 1 }], 1.0),
      );
    }

    const toeSpecs = [
      { yaw: side * -0.45, len: 0.070, rad: 0.015 },
      { yaw: 0.0, len: 0.080, rad: 0.016 },
      { yaw: side * 0.45, len: 0.070, rad: 0.015 },
      { yaw: Math.PI, len: 0.046, rad: 0.014 },
    ];
    for (const toe of toeSpecs) {
      const dir = new THREE.Vector3(Math.sin(toe.yaw), 0, Math.cos(toe.yaw));
      const tRoot = new THREE.Vector3(xFoot, 0.022 * S, zFoot + 0.005 * S).addScaledVector(dir, 0.004 * S);
      const tKnuckle = tRoot.clone().addScaledVector(dir, toe.len * 0.34 * S).add(V(0, 0.004, 0));
      const tMid = tRoot.clone().addScaledVector(dir, toe.len * 0.68 * S).add(V(0, 0.002, 0));
      const tTip = tRoot.clone().addScaledVector(dir, toe.len * S).setY(0.011 * S);
      beakFootParts.push(
        buildLoftedMesh(
          [
            { center: tRoot, rx: toe.rad * 1.15 * S, ry: toe.rad * 1.00 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tKnuckle, rx: toe.rad * 1.02 * S, ry: toe.rad * 0.92 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tMid, rx: toe.rad * 0.92 * S, ry: toe.rad * 0.84 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tTip, rx: toe.rad * 0.72 * S, ry: toe.rad * 0.65 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          ],
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
      clawParts.push(
        buildLoftedMesh(
          [
            { center: tTip.clone().addScaledVector(dir, -0.002 * S), rx: toe.rad * 0.58 * S, ry: toe.rad * 0.58 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tTip.clone().addScaledVector(dir, 0.010 * S).setY(0.009 * S), rx: toe.rad * 0.36 * S, ry: toe.rad * 0.34 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tTip.clone().addScaledVector(dir, 0.018 * S).setY(0.003 * S), rx: 0.002 * S, ry: 0.002 * S, weights: [{ boneIndex: legBone, weight: 1 }] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
    }
  }

  // =========================================================================
  // 8. MERGE SKINNED MESHES & BIND SKELETON
  // =========================================================================
  const bindMesh = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.bind(skeleton, new THREE.Matrix4());
    rootGroup.add(m);
    return m;
  };

  bindMesh('Owl_Plumage_Brown_Mesh', mergeSkinnedGeometries(brownBodyParts), owlBrownMat);
  bindMesh('Owl_Face_Belly_Cream_Mesh', mergeSkinnedGeometries(creamBodyParts), owlCreamMat);
  bindMesh('Owl_Hand_Feathers_Mesh', mergeSkinnedGeometries(handFeatherParts), owlHandFeatherMat);
  if (magicWingParts.length > 0) {
    bindMesh('Owl_Magic_Wings_Mesh', mergeSkinnedGeometries(magicWingParts), owlMagicWingMat);
  }
  bindMesh('Owl_Cape_Cap_Mesh', mergeSkinnedGeometries(capeParts.concat(capParts)), capeMat);
  bindMesh('Owl_Gold_Mesh', mergeSkinnedGeometries(goldParts), goldMat);
  bindMesh('Owl_Gem_Mesh', mergeSkinnedGeometries(gemParts), gemMat);
  bindMesh('Owl_Calculator_Case_Mesh', calcCaseSkinned, calcBodyMat);
  bindMesh('Owl_Calculator_Face_Mesh', calcFaceSkinned, calcScreenFaceMat);
  bindMesh('Owl_Beak_Feet_Mesh', mergeSkinnedGeometries(beakFootParts), beakFootMat);
  bindMesh('Owl_Talon_Claws_Mesh', mergeSkinnedGeometries(clawParts), talonClawMat);
  bindMesh('Owl_Eyes_Mesh', mergeSkinnedGeometries(eyeGeos), eyeMat);
  bindMesh('Owl_Blush_Mesh', mergeSkinnedGeometries(blushGeos), blushMat);
  if (scrollParts.length > 0 && scrollMat) {
    bindMesh('Owl_Math_Scrolls_Mesh', mergeSkinnedGeometries(scrollParts), scrollMat);
  }
  if (auraParts.length > 0 && auraMat) {
    bindMesh('Owl_Arcane_Halo_Mesh', mergeSkinnedGeometries(auraParts), auraMat);
  }

  const lashMorphGeo = mergeSkinnedGeometries(lashGeos);
  const lashMesh = bindMesh('Owl_Lashes_Eyelids_Mesh', lashMorphGeo, lashMat);
  lashMesh.morphTargetInfluences = [0];

  // =========================================================================
  // 9. SHARED 10-CLIP AVIAN ANIMATION SUITE
  // =========================================================================
  const qTrack = (boneName: AvianBoneName, times: number[], eulersDegOrRad: Array<[number, number, number]>, isRad = false) => {
    const vals: number[] = [];
    const baseQ = bones[byName[boneName]].quaternion.clone();
    for (const [rx, ry, rz] of eulersDegOrRad) {
      const f = isRad ? 1 : Math.PI / 180;
      const dq = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * f, ry * f, rz * f, 'XYZ'));
      const q = baseQ.clone().multiply(dq);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
  };

  const posTrack = (boneName: AvianBoneName, times: number[], deltas: Array<[number, number, number]>, base: THREE.Vector3) => {
    const vals: number[] = [];
    for (const [dx, dy, dz] of deltas) {
      vals.push(base.x + dx * S, base.y + dy * S, base.z + dz * S);
    }
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, vals);
  };

  const pelvisPos = bones[byName.Pelvis].position.clone();
  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      posTrack('Pelvis', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.012, 0], [0, 0, 0]], pelvisPos),
      qTrack('Spine_02', [0, 1.2, 2.4], [[0, 0, 0], [-0.035, 0, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [0.02, 0.06, 0.03], [0.02, -0.05, -0.02], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 1.2, 2.4], [[0, 0, 0], [0.06, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 1.2, 2.4], [[0, 0, 0], [0, 0, -0.05], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 1.2, 2.4], [[0, 0, 0], [-0.04, 0, 0.04], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Blink', 2.2, [
      new THREE.NumberKeyframeTrack('Owl_Lashes_Eyelids_Mesh.morphTargetInfluences[Blink]', [0, 0.85, 0.94, 1.03, 2.2], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.8, [
      qTrack('Neck', [0, 0.7, 1.4, 2.1, 2.8], [[0, 0, 0], [0.04, 0.20, 0], [0, 0, 0], [0.03, -0.20, 0], [0, 0, 0]], true),
      qTrack('Head', [0, 0.7, 1.4, 2.1, 2.8], [[0, 0, 0], [0.05, 0.26, 0.12], [0, 0, 0], [0.04, -0.26, -0.12], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Tail_Sway', 1.8, [
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.06, 0.16, 0], [0, 0, 0], [0.06, -0.16, 0], [0, 0, 0]], true),
      qTrack('Tail_02', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.05, 0.14, 0], [0, 0, 0], [0.05, -0.14, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      posTrack('Pelvis', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.032, 0], [0, 0, 0], [0, 0.026, 0], [0, 0, 0]], pelvisPos),
      qTrack('Wing_Root_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, -0.14, -0.44], [0, 0, 0.06], [0, -0.12, -0.36], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.14, 0.06, 0.22], [0, 0, -0.04], [-0.12, 0.05, 0.18], [0, 0, 0]], true),
      qTrack('Head', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.06, 0, 0], [0, 0, 0], [-0.05, 0, 0], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.4, [
      qTrack('Wing_Root_L', [0, 0.7, 1.4], [[0, 0, 0], [0, 0.06, 0.14], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.7, 1.4], [[0, 0, 0], [0.06, -0.08, -0.08], [0, 0, 0]], true),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.4, [
      posTrack('Pelvis', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0.08, 0], [0, 0, 0], [0, 0.06, 0], [0, 0, 0]], pelvisPos),
      qTrack('Head', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.10, 0.10, 0.09], [0, 0, 0], [-0.09, -0.10, -0.09], [0, 0, 0]], true),
      qTrack('Jaw', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.16, 0, 0], [0.02, 0, 0], [0.14, 0, 0], [0, 0, 0]], true),
      qTrack('Wing_Root_L', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, -0.12, -0.36], [0, 0, 0.06], [0, -0.10, -0.30], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.14, 0, 0.18], [0, 0, -0.04], [-0.12, 0, 0.15], [0, 0, 0]], true),
      qTrack('Tail_01', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.10, 0.18, 0], [0, -0.16, 0], [0.08, 0.14, 0], [0, 0, 0]], true),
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
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.14, -0.38], [0, -0.07, -0.18], [0, 0, 0]], true),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.16, 0.06, 0.22], [-0.08, 0.03, 0.11], [0, 0, 0]], true),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerOwlStageEntry(stageKey: OwlEvolutionStageKey) {
  const cfg = OWL_EVOLUTION_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildOwlEvolutionStage(cfg);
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
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.30, distanceMul: cfg.shotDistanceMul + 0.18 },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.70, distanceMul: cfg.shotDistanceMul + 0.14 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.32, distanceMul: cfg.shotDistanceMul + 0.18 },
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
        petId: 'pet_owl_math',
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
        pipelineVersion: 'v3.3.2-avian-owl-evolution',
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

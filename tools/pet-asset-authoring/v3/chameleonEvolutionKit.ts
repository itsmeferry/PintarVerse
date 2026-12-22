import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeChameleonBackpackTextures,
  bakeChameleonEyeTextures,
  bakeChameleonScaleTextures,
  bakeChameleonTailCoilTextures,
  bakeCrystalTextures,
  bakeGoldArmorTextures,
  bakeHologramScienceTabletTextures,
  bakeLabCoatFabricTextures,
  bakePlasmaRibbonTexture,
  bakeUltimateArcaneCircleTexture,
  bakeUltimateHaloDiscTexture,
  bakeUltimateRoyalCoatTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export const CHAMELEON_BONE_NAMES = [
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

export type ChameleonBoneName = (typeof CHAMELEON_BONE_NAMES)[number];
export type ChameleonStageKey = 'starter' | 'youngling' | 'awakened' | 'ascendant' | 'mythic' | 'ultimate';

export interface ChameleonStageConfig {
  key: ChameleonStageKey;
  stageNum: 1 | 3 | 5 | 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  coatTier: 0 | 1 | 2 | 3 | 4 | 5;
  coatBottomY: number;
  ornateGoldFiligree: boolean;
  royalCloakLining: boolean;
  goggleMode: 'brow' | 'brow_tech' | 'brow_gold' | 'brow_crystal' | 'lowered_visor';
  crestTier: 0 | 1 | 2 | 3 | 4 | 5;
  armorTier: 0 | 1 | 2 | 3 | 4;
  bootsTier: 0 | 1 | 2 | 3 | 4;
  tubeCount: 1 | 2;
  hasPowerHose: boolean;
  rightHandProp: 'none' | 'flask' | 'analyzer' | 'holo_tablet' | 'dimensional_tablet' | 'atom_hologram';
  wingTier: 0 | 1 | 2 | 3;
  wingSpanLocal: number;
  haloCount: 0 | 1 | 2;
  shotDistanceMul: number;
}

export const CHAMELEON_STAGE_CONFIGS: Record<ChameleonStageKey, ChameleonStageConfig> = {
  starter: {
    key: 'starter',
    stageNum: 1,
    levelRange: [1, 2],
    stageName: 'Starter (Level 1–2)',
    revisionId: 'bunglon-sains-starter-lv1-r3',
    glbFilename: 'bunglon-sains-starter-lv1.glb',
    shotPrefix: 'bunglon-sains-starter',
    displayName: 'Bunglon Sains',
    bodyScale: 1.0,
    coatTier: 0,
    coatBottomY: 0.222,
    ornateGoldFiligree: false,
    royalCloakLining: false,
    goggleMode: 'brow',
    crestTier: 0,
    armorTier: 0,
    bootsTier: 0,
    tubeCount: 1,
    hasPowerHose: false,
    rightHandProp: 'none',
    wingTier: 0,
    wingSpanLocal: 0,
    haloCount: 0,
    shotDistanceMul: 2.54,
  },
  youngling: {
    key: 'youngling',
    stageNum: 3,
    levelRange: [3, 4],
    stageName: 'Youngling (Level 3–4 · Mulai Bereksperimen)',
    revisionId: 'bunglon-sains-youngling-lv3-r1',
    glbFilename: 'bunglon-sains-youngling-lv3.glb',
    shotPrefix: 'bunglon-sains-youngling',
    displayName: 'Bunglon Sains',
    bodyScale: 1.15,
    coatTier: 1,
    coatBottomY: 0.194,
    ornateGoldFiligree: false,
    royalCloakLining: false,
    goggleMode: 'brow',
    crestTier: 1,
    armorTier: 0,
    bootsTier: 0,
    tubeCount: 2,
    hasPowerHose: false,
    rightHandProp: 'flask',
    wingTier: 0,
    wingSpanLocal: 0,
    haloCount: 0,
    shotDistanceMul: 2.56,
  },
  awakened: {
    key: 'awakened',
    stageNum: 5,
    levelRange: [5, 7],
    stageName: 'Awakened (Level 5–7 · Menganalisis Fenomena Alam)',
    revisionId: 'bunglon-sains-awakened-lv5-r1',
    glbFilename: 'bunglon-sains-awakened-lv5.glb',
    shotPrefix: 'bunglon-sains-awakened',
    displayName: 'Bunglon Sains',
    bodyScale: 1.32,
    coatTier: 2,
    coatBottomY: 0.174,
    ornateGoldFiligree: true,
    royalCloakLining: false,
    goggleMode: 'brow_tech',
    crestTier: 2,
    armorTier: 1,
    bootsTier: 1,
    tubeCount: 2,
    hasPowerHose: true,
    rightHandProp: 'analyzer',
    wingTier: 0,
    wingSpanLocal: 0,
    haloCount: 0,
    shotDistanceMul: 2.58,
  },
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Ascendant (Level 8–10 · Menguasai Teknologi Sains)',
    revisionId: 'bunglon-sains-ascendant-lv8-r1',
    glbFilename: 'bunglon-sains-ascendant-lv8.glb',
    shotPrefix: 'bunglon-sains-ascendant',
    displayName: 'Bunglon Sains',
    bodyScale: 1.54,
    coatTier: 3,
    coatBottomY: 0.156,
    ornateGoldFiligree: true,
    royalCloakLining: false,
    goggleMode: 'brow_gold',
    crestTier: 3,
    armorTier: 2,
    bootsTier: 2,
    tubeCount: 2,
    hasPowerHose: true,
    rightHandProp: 'holo_tablet',
    wingTier: 1,
    wingSpanLocal: 0.44,
    haloCount: 0,
    shotDistanceMul: 2.48,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Mythic (Level 11–14 · Menjelajah Dimensi Ilmu)',
    revisionId: 'bunglon-sains-mythic-lv11-r1',
    glbFilename: 'bunglon-sains-mythic-lv11.glb',
    shotPrefix: 'bunglon-sains-mythic',
    displayName: 'Bunglon Sains',
    bodyScale: 1.85,
    coatTier: 4,
    coatBottomY: 0.132,
    ornateGoldFiligree: true,
    royalCloakLining: true,
    goggleMode: 'brow_crystal',
    crestTier: 4,
    armorTier: 3,
    bootsTier: 3,
    tubeCount: 2,
    hasPowerHose: true,
    rightHandProp: 'dimensional_tablet',
    wingTier: 2,
    wingSpanLocal: 0.61,
    haloCount: 1,
    shotDistanceMul: 2.42,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Ultimate (Level 15 · Penguasa Pengetahuan)',
    revisionId: 'bunglon-sains-ultimate-lv15-r2',
    glbFilename: 'bunglon-sains-ultimate-lv15.glb',
    shotPrefix: 'bunglon-sains-ultimate',
    displayName: 'Bunglon Sains',
    bodyScale: 2.88,
    coatTier: 5,
    coatBottomY: 0.086,
    ornateGoldFiligree: true,
    royalCloakLining: true,
    goggleMode: 'lowered_visor',
    crestTier: 5,
    armorTier: 4,
    bootsTier: 4,
    tubeCount: 2,
    hasPowerHose: true,
    rightHandProp: 'atom_hologram',
    wingTier: 3,
    wingSpanLocal: 0.66,
    haloCount: 2,
    shotDistanceMul: 2.34,
  },
};

function makeChameleonSkeleton(cfg: ChameleonStageConfig) {
  const s = cfg.bodyScale;
  const byName: Record<ChameleonBoneName, THREE.Bone> = {} as Record<ChameleonBoneName, THREE.Bone>;
  for (const name of CHAMELEON_BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    byName[name] = b;
  }
  const get = (n: ChameleonBoneName) => byName[n];
  const setLocal = (n: ChameleonBoneName, parent: ChameleonBoneName | null, x: number, y: number, z: number) => {
    const b = get(n);
    b.position.set(x * s, y * s, z * s);
    if (parent) get(parent).add(b);
  };

  setLocal('Root', null, 0, 0, 0);
  setLocal('Pelvis', 'Root', 0, 0.23, 0);
  setLocal('Spine_01', 'Pelvis', 0, 0.11, 0);
  setLocal('Spine_02', 'Spine_01', 0, 0.11, 0.005);
  setLocal('Neck', 'Spine_02', 0, 0.08, 0.01);
  setLocal('Head', 'Neck', 0, 0.125, 0.015);
  setLocal('Jaw', 'Head', 0, -0.075, 0.09);

  setLocal('Tail_01', 'Pelvis', 0, 0.022, -0.062);
  setLocal('Tail_02', 'Tail_01', 0, -0.014, -0.145);
  setLocal('Tail_03', 'Tail_02', 0, 0.112, -0.165);
  setLocal('Tail_Tip', 'Tail_03', 0, 0.048, 0.055);

  setLocal('Front_Leg_L', 'Spine_02', -0.165, -0.03, 0.015);
  setLocal('Front_Leg_R', 'Spine_02', 0.165, -0.03, 0.015);

  setLocal('Hind_Leg_L', 'Pelvis', -0.102, -0.05, 0.012);
  setLocal('Hind_Leg_R', 'Pelvis', 0.102, -0.05, 0.012);

  const wSpan = cfg.wingTier > 0 ? cfg.wingSpanLocal * 0.45 : 0.05;
  const wRootX = cfg.wingTier > 0 ? 0.115 : 0.09;
  const wRootY = cfg.wingTier > 0 ? 0.025 : 0.01;
  const wRootZ = cfg.wingTier > 0 ? -0.155 : -0.13;
  setLocal('Wing_Root_L', 'Spine_02', -wRootX, wRootY, wRootZ);
  setLocal('Wing_Mid_L', 'Wing_Root_L', -wSpan * 0.9, 0.08, -0.06);
  setLocal('Wing_Tip_L', 'Wing_Mid_L', -wSpan * 0.9, 0.10, -0.05);
  setLocal('Wing_Root_R', 'Spine_02', wRootX, wRootY, wRootZ);
  setLocal('Wing_Mid_R', 'Wing_Root_R', wSpan * 0.9, 0.08, -0.06);
  setLocal('Wing_Tip_R', 'Wing_Mid_R', wSpan * 0.9, 0.10, -0.05);

  get('Root').updateMatrixWorld(true);
  const bones = CHAMELEON_BONE_NAMES.map((n) => get(n));
  const idx = Object.fromEntries(CHAMELEON_BONE_NAMES.map((n, i) => [n, i])) as Record<ChameleonBoneName, number>;
  const worldPos = Object.fromEntries(
    CHAMELEON_BONE_NAMES.map((n) => {
      const v = new THREE.Vector3();
      get(n).getWorldPosition(v);
      return [n, v];
    }),
  ) as Record<ChameleonBoneName, THREE.Vector3>;

  return { rootBone: get('Root'), skeleton: new THREE.Skeleton(bones), bones, idx, worldPos };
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

function buildSkinnedTorusRing(
  majorRadius: number,
  tubeRadius: number,
  center: THREE.Vector3,
  tiltX: number,
  tiltY: number,
  weights: BoneWeightSample[],
  scaleZ = 0.85,
  arcRad = Math.PI * 2,
  tiltZ = 0,
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(majorRadius, tubeRadius, 18, 44, arcRad);
  geo.scale(1, 1, scaleZ);
  geo.rotateX(tiltX);
  geo.rotateY(tiltY);
  if (tiltZ !== 0) geo.rotateZ(tiltZ);
  geo.translate(center.x, center.y, center.z);
  geo.computeVertexNormals();
  return skinStaticGeometry(geo, weights);
}

function buildContinuousLabCoatShell(
  rows: Array<{ y: number; zMid: number; rx: number; rz: number; thick: number }>,
  cols: number,
  openFrontHalfDeg: number,
  pleatAmp: number,
  weightFn: (pt: THREE.Vector3) => BoneWeightSample[],
  scaleRefOverride?: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const rowCount = rows.length - 1;
  const stride = cols + 1;
  const gridVerts = (rowCount + 1) * stride;
  const startDeg = openFrontHalfDeg;
  const endDeg = 360 - openFrontHalfDeg;
  const scaleRef = scaleRefOverride ?? (rows[0].y / 0.494);
  const isStarterLength = rows[rows.length - 1].y >= 0.220 * scaleRef;

  const evalPt = (rIdx: number, cIdx: number, sideSign: 1 | -1) => {
    const row = rows[rIdx];
    const u = cIdx / cols;
    const v = rIdx / rowCount;
    const deg = THREE.MathUtils.lerp(startDeg, endDeg, u);
    const rad = THREE.MathUtils.degToRad(deg);
    const pleat = Math.sin(u * Math.PI * 8) * pleatAmp * (0.25 + v * 0.75);
    const dirX = Math.sin(rad);
    const dirZ = Math.cos(rad);
    const px = dirX * (row.rx + pleat * 0.45);
    const pz = row.zMid + dirZ * (row.rz + pleat * 0.45);

    const angFromBack = Math.abs(deg - 180);
    let ventLift = 0;
    let ventFlare = 0;
    if (isStarterLength) {
      if (angFromBack < 38 && v > 0.44) {
        const archBell = Math.pow(Math.cos((angFromBack / 38) * Math.PI * 0.5), 1.45);
        const lowFrac = (v - 0.44) / 0.56;
        ventLift = archBell * lowFrac * 0.098 * scaleRef;
        ventFlare = archBell * lowFrac * 0.010 * scaleRef;
      }
    } else if (angFromBack < 44 && v > 0.36) {
      const archBell = Math.pow(Math.cos((angFromBack / 44) * Math.PI * 0.5), 1.35);
      const lowFrac = (v - 0.36) / 0.64;
      const desiredTailClearY = 0.296 * scaleRef;
      const maxLift = Math.max(0.08 * scaleRef, desiredTailClearY - row.y);
      ventLift = archBell * lowFrac * maxLift;
      ventFlare = archBell * lowFrac * 0.022 * scaleRef;
    }

    const outNorm = new THREE.Vector3(dirX, 0.04, dirZ).normalize();
    const halfT = row.thick * 0.5;
    const pt = new THREE.Vector3(px, row.y + ventLift, pz - ventFlare).addScaledVector(outNorm, sideSign * halfT);
    return { pt, u, v };
  };

  for (const sideSign of [1, -1] as const) {
    for (let r = 0; r <= rowCount; r++) {
      for (let c = 0; c <= cols; c++) {
        const { pt, u, v } = evalPt(r, c, sideSign);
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
    const a = c;
    const b = c + 1;
    const oa = gridVerts + c;
    const ob = gridVerts + c + 1;
    indices.push(a, ob, b, a, oa, ob);

    const bot = rowCount * stride;
    const ba = bot + c;
    const bb = bot + c + 1;
    const boa = gridVerts + bot + c;
    const bob = gridVerts + bot + c + 1;
    indices.push(ba, bb, bob, ba, bob, boa);
  }

  for (let r = 0; r < rowCount; r++) {
    const l0 = r * stride;
    const l1 = (r + 1) * stride;
    const lo0 = gridVerts + l0;
    const lo1 = gridVerts + l1;
    indices.push(l0, lo1, lo0, l0, l1, lo1);

    const r0 = r * stride + cols;
    const r1 = (r + 1) * stride + cols;
    const ro0 = gridVerts + r0;
    const ro1 = gridVerts + r1;
    indices.push(r0, ro0, ro1, r0, ro1, r1);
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

function buildRoundedBox(
  w: number,
  h: number,
  d: number,
  r: number,
  center: THREE.Vector3,
  weights: BoneWeightSample[],
  rotX = 0,
  rotY = 0,
  rotZ = 0,
): THREE.BufferGeometry {
  const hw = Math.max(0.005, w * 0.5 - r * 0.4);
  const hh = Math.max(0.005, h * 0.5 - r * 0.4);
  const cr = Math.min(r * 0.5, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const innerD = Math.max(0.004, d - r * 0.8);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: r * 0.4,
    bevelThickness: r * 0.4,
    curveSegments: 8,
  });
  geo.translate(0, 0, -innerD * 0.5);
  if (rotX !== 0) geo.rotateX(rotX);
  if (rotY !== 0) geo.rotateY(rotY);
  if (rotZ !== 0) geo.rotateZ(rotZ);
  geo.translate(center.x, center.y, center.z);
  geo.computeVertexNormals();
  return skinStaticGeometry(geo, weights);
}

function buildCenteredEllipsoid(
  center: THREE.Vector3,
  radii: [number, number, number],
  wSeg: number,
  hSeg: number,
  weightFn: BoneWeightSample[] | ((pt: THREE.Vector3) => BoneWeightSample[]),
  sculptFn?: (pt: THREE.Vector3) => THREE.Vector3,
): THREE.BufferGeometry {
  const resolver = typeof weightFn === 'function' ? weightFn : () => weightFn;
  return buildSculptedEllipsoid(
    radii[0],
    radii[1],
    radii[2],
    wSeg,
    hSeg,
    (p: THREE.Vector3) => {
      p.add(center);
      if (sculptFn) {
        const res = sculptFn(p.clone());
        p.copy(res);
      }
    },
    (p: THREE.Vector3) => resolver(p),
  );
}

function buildArticulatedDigit(
  pts: Array<{ pos: THREE.Vector3; r: number }>,
  weights: BoneWeightSample[],
  radialSegments = 12,
): THREE.BufferGeometry {
  return buildLoftedMesh(
    pts.map((p) => ({
      center: p.pos,
      rx: p.r,
      ry: p.r * 0.92,
      weights,
    })),
    { radialSegments, capStart: true, capEnd: true },
  );
}

function buildCrystalWingBlade(
  root: THREE.Vector3,
  tip: THREE.Vector3,
  halfWidth: number,
  thickness: number,
  normalHint: THREE.Vector3,
  weights: BoneWeightSample[],
): THREE.BufferGeometry {
  const axis = tip.clone().sub(root);
  const len = axis.length();
  const forward = axis.clone().normalize();
  const side = new THREE.Vector3().crossVectors(forward, normalHint).normalize();
  const up = new THREE.Vector3().crossVectors(side, forward).normalize();

  const p0 = root.clone();
  const p1 = root.clone().addScaledVector(forward, len * 0.16);
  const p2 = root.clone().addScaledVector(forward, len * 0.62);
  const p3 = tip.clone();

  return buildLoftedMesh(
    [
      { center: p0, rx: halfWidth * 0.35, ry: thickness * 0.55, forward, up, weights },
      { center: p1, rx: halfWidth, ry: thickness, forward, up, weights },
      { center: p2, rx: halfWidth * 0.86, ry: thickness * 0.80, forward, up, weights },
      { center: p3, rx: halfWidth * 0.08, ry: thickness * 0.12, forward, up, weights },
    ],
    { radialSegments: 6, capStart: true, capEnd: true },
  );
}

function buildEnergyRibbon(
  curve: THREE.CatmullRomCurve3,
  halfWidthMax: number,
  segments: number,
  weightFn: (pt: THREE.Vector3) => BoneWeightSample[],
  outwardAxis: THREE.Vector3 = new THREE.Vector3(0, 0, 1),
  twistTurns = 0.0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const pt = curve.getPoint(u);
    const tangent = curve.getTangent(u).normalize();
    let side = new THREE.Vector3().crossVectors(tangent, outwardAxis);
    if (side.lengthSq() < 1e-4) {
      side = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(1, 0, 0));
    }
    side.normalize();
    if (twistTurns !== 0) {
      side.applyAxisAngle(tangent, u * Math.PI * 2 * twistTurns);
    }
    const widthProfile = Math.pow(Math.sin(u * Math.PI), 0.55);
    const hw = halfWidthMax * (0.18 + 0.82 * widthProfile);

    const p0 = pt.clone().addScaledVector(side, -hw);
    const p1 = pt.clone().addScaledVector(side, hw);
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    uvs.push(u, 0, u, 1);

    for (const vertPt of [p0, p1]) {
      const wList = weightFn(vertPt).slice(0, 4);
      let sum = wList.reduce((acc, w) => acc + w.weight, 0);
      if (sum <= 0) sum = 1;
      for (let k = 0; k < 4; k++) {
        skinIndices.push(wList[k]?.boneIndex ?? 0);
        skinWeights.push(wList[k] ? wList[k].weight / sum : 0);
      }
    }
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, d, a, d, c);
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

function buildDiamondSpark(
  center: THREE.Vector3,
  radius: number,
  height: number,
  weights: BoneWeightSample[],
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(radius, 0);
  geo.scale(0.68, height / Math.max(1e-4, radius), 0.68);
  const eul = new THREE.Euler(rx, ry, rz);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(eul));
  geo.translate(center.x, center.y, center.z);
  return skinStaticGeometry(geo, weights);
}

export function buildChameleonStage(cfg: ChameleonStageConfig) {
  const s = cfg.bodyScale;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x * s, y * s, z * s);
  const loftS: typeof buildLoftedMesh = (rings, opts) =>
    buildLoftedMesh(rings.map((r) => ({ ...r, rx: r.rx * s, ry: r.ry * s })), opts);
  const { rootBone, skeleton, idx, worldPos } = makeChameleonSkeleton(cfg);

  const skinTex = bakeChameleonScaleTextures(512, 'emerald_skin');
  const bellyTex = bakeChameleonScaleTextures(512, 'chartreuse_belly');
  const tailTex = bakeChameleonTailCoilTextures(512);
  const isUltimate = cfg.coatTier >= 5;
  const coatTex = isUltimate
    ? bakeUltimateRoyalCoatTextures(512)
    : bakeLabCoatFabricTextures(512, cfg.ornateGoldFiligree);
  const arcaneGroundTex = isUltimate ? bakeUltimateArcaneCircleTexture(512) : null;
  const haloDiscTex = isUltimate ? bakeUltimateHaloDiscTexture(512) : null;
  const plasmaRibbonTex = isUltimate ? bakePlasmaRibbonTexture(256) : null;
  const packTex = bakeChameleonBackpackTextures(512);
  const eyeTex = bakeChameleonEyeTextures(512);
  const goldTex = bakeGoldArmorTextures(256);
  const crystalTex =
    cfg.wingTier > 0 || cfg.crestTier >= 3
      ? bakeCrystalTextures(256, { primary: '#38BDF8', highlight: '#E0F2FE', deep: '#0284C7' })
      : null;
  const tabletTex =
    cfg.rightHandProp === 'analyzer'
      ? bakeHologramScienceTabletTextures(512, 'analyzer')
      : cfg.rightHandProp === 'holo_tablet'
        ? bakeHologramScienceTabletTextures(512, 'hologram')
        : cfg.rightHandProp === 'dimensional_tablet'
          ? bakeHologramScienceTabletTextures(512, 'dimensional')
          : null;

  const matSkin = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Emerald_Skin',
    map: skinTex.map,
    normalMap: skinTex.normalMap,
    normalScale: new THREE.Vector2(0.46, 0.46),
    roughnessMap: skinTex.roughnessMap,
    roughness: 0.60,
    metalness: 0.04,
  });

  const matBelly = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Chartreuse_Belly',
    map: bellyTex.map,
    normalMap: bellyTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: bellyTex.roughnessMap,
    roughness: 0.66,
    metalness: 0.02,
  });

  const matCrestCyan = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Teal_Crest',
    color: cfg.crestTier >= 3 ? '#22D3EE' : '#06B6D4',
    roughness: cfg.crestTier >= 3 ? 0.24 : 0.40,
    metalness: cfg.crestTier >= 3 ? 0.14 : 0.08,
    emissive: '#0891B2',
    emissiveIntensity: cfg.crestTier >= 3 ? 0.32 : 0.14,
  });

  const matTail = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Striped_Tail',
    map: tailTex.map,
    normalMap: tailTex.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: tailTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.04,
  });

  const matEye = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Eye_Gloss',
    map: eyeTex.map,
    roughnessMap: eyeTex.roughnessMap,
    roughness: 0.06,
    metalness: 0.0,
  });

  const matTurret = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Eye_Turret',
    color: '#E2FBE7',
    map: skinTex.map,
    normalMap: skinTex.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: skinTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.04,
  });

  const matMouth = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Smile_Interior',
    color: '#9F1239',
    roughness: 0.45,
    metalness: 0.02,
  });

  const matCoat = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Lab_Coat',
    map: coatTex.map,
    emissiveMap: isUltimate ? coatTex.emissiveMap : undefined,
    emissive: isUltimate ? '#38BDF8' : '#000000',
    emissiveIntensity: isUltimate ? 0.55 : 0.0,
    normalMap: coatTex.normalMap,
    normalScale: new THREE.Vector2(isUltimate ? 0.55 : 0.42, isUltimate ? 0.55 : 0.42),
    roughnessMap: coatTex.roughnessMap,
    roughness: isUltimate ? 0.52 : 0.62,
    metalness: isUltimate ? 0.12 : 0.04,
  });

  const matCoatInterior = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Coat_Interior',
    color: isUltimate ? '#1E3A8A' : cfg.royalCloakLining ? '#1E40AF' : '#CBD5E1',
    roughness: isUltimate ? 0.36 : cfg.royalCloakLining ? 0.48 : 0.72,
    metalness: isUltimate ? 0.24 : cfg.royalCloakLining ? 0.14 : 0.02,
    emissive: isUltimate ? '#1D4ED8' : '#000000',
    emissiveIntensity: isUltimate ? 0.18 : 0.0,
  });

  const matShirtCyan = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Cyan_Shirt',
    color: '#0EA5E9',
    roughness: 0.54,
    metalness: 0.05,
  });

  const matPantsNavy = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Navy_Shorts',
    color: '#1E293B',
    roughness: 0.62,
    metalness: 0.06,
  });

  const matCobaltArmor = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Cobalt_Armor',
    color: '#1D4ED8',
    roughness: 0.28,
    metalness: 0.56,
  });

  const matBackpack = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Field_Backpack',
    map: packTex.map,
    normalMap: packTex.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: packTex.roughnessMap,
    roughness: 0.52,
    metalness: 0.10,
  });

  const matChrome = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Chrome_Hardware',
    color: '#E2E8F0',
    roughness: 0.18,
    metalness: 0.88,
  });

  const matGogglePad = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Goggle_Strap_Pad',
    color: '#0F172A',
    roughness: 0.74,
    metalness: 0.08,
  });

  const matGoggleLens = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Goggle_Lens',
    color: cfg.goggleMode === 'lowered_visor' ? '#7DD3FC' : '#38BDF8',
    roughness: 0.08,
    metalness: 0.18,
    emissive: '#0EA5E9',
    emissiveIntensity: cfg.goggleMode === 'lowered_visor' ? 0.34 : 0.26,
    transparent: cfg.goggleMode === 'lowered_visor',
    opacity: cfg.goggleMode === 'lowered_visor' ? 0.28 : 1.0,
    depthWrite: cfg.goggleMode !== 'lowered_visor',
  });

  const matGlassFlask = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Flask_Glass',
    color: '#E0F2FE',
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.40,
    depthWrite: false,
  });

  const matPotion = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Cyan_Reagent',
    color: '#67E8F9',
    roughness: 0.14,
    metalness: 0.06,
    emissive: '#06B6D4',
    emissiveIntensity: 0.62,
  });

  const matPotionEmerald = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Emerald_Reagent',
    color: '#6EE7B7',
    roughness: 0.14,
    metalness: 0.06,
    emissive: '#10B981',
    emissiveIntensity: 0.56,
  });

  const matGold = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Gold_Badge',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.22,
    metalness: 0.88,
  });

  const matCrystalWing = crystalTex
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Crystal_Wings',
        map: crystalTex.map,
        emissiveMap: crystalTex.emissiveMap,
        color: '#7DD3FC',
        emissive: '#0284C7',
        emissiveIntensity: cfg.wingTier >= 3 ? 0.62 : cfg.wingTier >= 2 ? 0.50 : 0.38,
        roughness: 0.14,
        metalness: 0.12,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
      })
    : null;

  const matHoloGlow = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Holo_Science_Glow',
    color: '#F0F9FF',
    emissive: '#38BDF8',
    emissiveIntensity: 1.05,
    roughness: 0.12,
    metalness: 0.10,
  });

  const matHoloBeam = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Holo_Beam',
    color: '#67E8F9',
    emissive: '#06B6D4',
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.0,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const matTabletScreen = tabletTex
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Science_Tablet_Face',
        map: tabletTex.map,
        emissiveMap: tabletTex.emissiveMap,
        roughnessMap: tabletTex.roughnessMap,
        emissive: '#FFFFFF',
        emissiveIntensity: cfg.rightHandProp === 'analyzer' ? 0.65 : 0.95,
        roughness: 0.18,
        metalness: 0.08,
      })
    : null;

  const skinParts: THREE.BufferGeometry[] = [];
  const bellyParts: THREE.BufferGeometry[] = [];
  const crestParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const turretParts: THREE.BufferGeometry[] = [];
  const eyeParts: THREE.BufferGeometry[] = [];
  const mouthParts: THREE.BufferGeometry[] = [];
  const coatParts: THREE.BufferGeometry[] = [];
  const coatInnerParts: THREE.BufferGeometry[] = [];
  const shirtParts: THREE.BufferGeometry[] = [];
  const pantsParts: THREE.BufferGeometry[] = [];
  const cobaltArmorParts: THREE.BufferGeometry[] = [];
  const gogglePadParts: THREE.BufferGeometry[] = [];
  const packParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];
  const glassFlaskParts: THREE.BufferGeometry[] = [];
  const potionParts: THREE.BufferGeometry[] = [];
  const potionEmeraldParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const crystalWingParts: THREE.BufferGeometry[] = [];
  const holoGlowParts: THREE.BufferGeometry[] = [];
  const holoBeamParts: THREE.BufferGeometry[] = [];
  const matGoldGlow = isUltimate
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Gold_Energy_Glow',
        color: '#FEF08A',
        emissive: '#F59E0B',
        emissiveIntensity: 0.92,
        roughness: 0.14,
        metalness: 0.65,
      })
    : null;

  const matPlasmaRibbon = plasmaRibbonTex
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Plasma_Ribbon_VFX',
        map: plasmaRibbonTex.map,
        emissiveMap: plasmaRibbonTex.emissiveMap,
        color: '#38BDF8',
        emissive: '#06B6D4',
        emissiveIntensity: 1.12,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : null;

  const matArcaneGround = arcaneGroundTex
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Arcane_Ground_VFX',
        map: arcaneGroundTex.map,
        emissiveMap: arcaneGroundTex.emissiveMap,
        color: '#7DD3FC',
        emissive: '#0EA5E9',
        emissiveIntensity: 1.05,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : null;

  const matHaloDisc = haloDiscTex
    ? new THREE.MeshStandardMaterial({
        name: 'Chameleon_Halo_Aura_Disc_VFX',
        map: haloDiscTex.map,
        emissiveMap: haloDiscTex.emissiveMap,
        color: '#7DD3FC',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.92,
        roughness: 1.0,
        metalness: 0.0,
        transparent: true,
        opacity: 0.70,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    : null;

  const tabletFaceParts: THREE.BufferGeometry[] = [];
  const goldGlowParts: THREE.BufferGeometry[] = [];
  const plasmaRibbonParts: THREE.BufferGeometry[] = [];
  const arcaneGroundParts: THREE.BufferGeometry[] = [];
  const haloDiscParts: THREE.BufferGeometry[] = [];

  const bodySpineWeights = (pt: THREE.Vector3): BoneWeightSample[] => {
    const y = pt.y / s;
    if (y < 0.25) return [{ boneIndex: idx.Pelvis, weight: 0.78 }, { boneIndex: idx.Spine_01, weight: 0.22 }];
    if (y < 0.37) return [{ boneIndex: idx.Spine_01, weight: 0.74 }, { boneIndex: idx.Spine_02, weight: 0.26 }];
    if (y < 0.48) return [{ boneIndex: idx.Spine_02, weight: 0.80 }, { boneIndex: idx.Spine_01, weight: 0.20 }];
    return [{ boneIndex: idx.Spine_02, weight: 0.62 }, { boneIndex: idx.Neck, weight: 0.38 }];
  };

  const headBlendWeights = (pt: THREE.Vector3): BoneWeightSample[] => {
    const y = pt.y / s;
    if (y < 0.505) return [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Head, weight: 0.45 }];
    if (y < 0.565 && pt.z / s > 0.09) return [{ boneIndex: idx.Head, weight: 0.82 }, { boneIndex: idx.Jaw, weight: 0.18 }];
    return [{ boneIndex: idx.Head, weight: 0.94 }, { boneIndex: idx.Neck, weight: 0.06 }];
  };

  skinParts.push(
    loftS(
      [
        { center: V(0, 0.22, 0.005), rx: 0.148, ry: 0.130, weights: [{ boneIndex: idx.Pelvis, weight: 0.88 }, { boneIndex: idx.Spine_01, weight: 0.12 }] },
        { center: V(0, 0.31, 0.010), rx: 0.160, ry: 0.142, weights: [{ boneIndex: idx.Spine_01, weight: 0.78 }, { boneIndex: idx.Pelvis, weight: 0.22 }] },
        { center: V(0, 0.40, 0.015), rx: 0.152, ry: 0.134, weights: [{ boneIndex: idx.Spine_02, weight: 0.76 }, { boneIndex: idx.Spine_01, weight: 0.24 }] },
        { center: V(0, 0.47, 0.018), rx: 0.126, ry: 0.114, weights: [{ boneIndex: idx.Spine_02, weight: 0.55 }, { boneIndex: idx.Neck, weight: 0.45 }] },
        { center: V(0, 0.53, 0.020), rx: 0.112, ry: 0.105, weights: [{ boneIndex: idx.Neck, weight: 0.65 }, { boneIndex: idx.Head, weight: 0.35 }] },
      ],
      { radialSegments: 26, capStart: true, capEnd: true },
    ),
  );

  bellyParts.push(
    buildCenteredEllipsoid(V(0, 0.338, 0.072), [0.120 * s, 0.128 * s, 0.098 * s], 18, 22, bodySpineWeights, (pt) => {
      if (pt.z < 0.02 * s) pt.z = 0.02 * s;
      if (pt.y > 0.415 * s) pt.z -= (pt.y - 0.415 * s) * 0.55;
      return pt;
    }),
  );

  shirtParts.push(
    loftS(
      [
        { center: V(0, 0.416, 0.022), rx: 0.146, ry: 0.136, weights: [{ boneIndex: idx.Spine_02, weight: 0.72 }, { boneIndex: idx.Neck, weight: 0.28 }] },
        { center: V(0, 0.468, 0.020), rx: 0.134, ry: 0.124, weights: [{ boneIndex: idx.Spine_02, weight: 0.42 }, { boneIndex: idx.Neck, weight: 0.58 }] },
        { center: V(0, 0.508, 0.020), rx: 0.118, ry: 0.110, weights: [{ boneIndex: idx.Neck, weight: 0.72 }, { boneIndex: idx.Head, weight: 0.28 }] },
      ],
      { radialSegments: 24, capStart: true, capEnd: true },
    ),
    buildSkinnedTorusRing(0.110 * s, 0.012 * s, V(0, 0.504, 0.020), Math.PI * 0.5 - 0.10, 0, [{ boneIndex: idx.Neck, weight: 0.72 }, { boneIndex: idx.Head, weight: 0.28 }], 0.94),
  );

  if (cfg.armorTier === 0) {
    goldParts.push(
      buildCenteredEllipsoid(V(0.066, 0.432, 0.150), [0.016 * s, 0.016 * s, 0.008 * s], 10, 12, [
        { boneIndex: idx.Spine_02, weight: 0.85 },
        { boneIndex: idx.Neck, weight: 0.15 },
      ]),
    );
  } else {
    const chestCoreW: BoneWeightSample[] = [{ boneIndex: idx.Spine_02, weight: 0.82 }, { boneIndex: idx.Spine_01, weight: 0.18 }];
    goldParts.push(
      buildRoundedBox(0.056 * s, 0.056 * s, 0.018 * s, 0.008 * s, V(0, 0.420, 0.154), chestCoreW, 0, 0, Math.PI * 0.25),
    );
    potionParts.push(
      buildCenteredEllipsoid(V(0, 0.420, 0.163), [0.017 * s, 0.017 * s, 0.010 * s], 10, 12, chestCoreW),
    );
    if (cfg.armorTier >= 2) {
      for (const side of [-1, 1] as const) {
        goldParts.push(
          loftS(
            [
              { center: V(side * 0.018, 0.415, 0.145), rx: 0.010, ry: 0.008, weights: chestCoreW },
              { center: V(side * 0.062, 0.456, 0.136), rx: 0.012, ry: 0.008, weights: chestCoreW },
              { center: V(side * 0.104, 0.492, 0.095), rx: 0.011, ry: 0.008, weights: [{ boneIndex: idx.Spine_02, weight: 0.7 }, { boneIndex: idx.Neck, weight: 0.3 }] },
            ],
            { radialSegments: 10, capStart: true, capEnd: true },
          ),
        );
      }
    }
  }

  const headCenter = V(0, 0.655, 0.018);
  const headRadii = [0.228 * s, 0.192 * s, 0.214 * s] as const;
  skinParts.push(
    buildCenteredEllipsoid(
      headCenter,
      [headRadii[0], headRadii[1], headRadii[2]],
      30,
      36,
      headBlendWeights,
      (pos) => {
        const local = pos.clone().sub(headCenter);
        if (local.y < -0.02 * s) {
          local.x *= 1.045;
          local.z += Math.max(0, -local.y * 0.12);
        }
        if (local.z > 0.06 * s && local.y < 0.02 * s) {
          local.z *= 1.075;
        }
        return headCenter.clone().add(local);
      },
    ),
  );

  skinParts.push(
    loftS(
      [
        { center: V(0, 0.618, 0.135), rx: 0.155, ry: 0.058, weights: [{ boneIndex: idx.Head, weight: 0.88 }, { boneIndex: idx.Neck, weight: 0.12 }] },
        { center: V(0, 0.612, 0.192), rx: 0.125, ry: 0.046, weights: [{ boneIndex: idx.Head, weight: 0.96 }, { boneIndex: idx.Jaw, weight: 0.04 }] },
        { center: V(0, 0.608, 0.228), rx: 0.088, ry: 0.034, weights: [{ boneIndex: idx.Head, weight: 1.0 }] },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );
  for (const side of [-1, 1] as const) {
    skinParts.push(
      buildCenteredEllipsoid(V(side * 0.032, 0.625, 0.238), [0.012 * s, 0.010 * s, 0.010 * s], 8, 10, [{ boneIndex: idx.Head, weight: 1.0 }]),
    );
  }

  const jawWeights: BoneWeightSample[] = [
    { boneIndex: idx.Jaw, weight: 0.78 },
    { boneIndex: idx.Head, weight: 0.22 },
  ];
  bellyParts.push(
    loftS(
      [
        { center: V(0, 0.524, 0.090), rx: 0.114, ry: 0.024, weights: jawWeights },
        { center: V(0, 0.528, 0.142), rx: 0.082, ry: 0.018, weights: jawWeights },
        { center: V(0, 0.534, 0.178), rx: 0.048, ry: 0.012, weights: jawWeights },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );

  mouthParts.push(
    loftS(
      [
        { center: V(-0.072, 0.588, 0.220), rx: 0.0035, ry: 0.0035, weights: jawWeights },
        { center: V(-0.036, 0.575, 0.236), rx: 0.006, ry: 0.0045, weights: jawWeights },
        { center: V(0.000, 0.571, 0.241), rx: 0.0065, ry: 0.005, weights: jawWeights },
        { center: V(0.036, 0.575, 0.236), rx: 0.006, ry: 0.0045, weights: jawWeights },
        { center: V(0.072, 0.588, 0.220), rx: 0.0035, ry: 0.0035, weights: jawWeights },
      ],
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );

  const crestAnchorWeights: BoneWeightSample[] = [
    { boneIndex: idx.Head, weight: 0.94 },
    { boneIndex: idx.Neck, weight: 0.06 },
  ];
  const crestH = 1 + cfg.crestTier * 0.14;
  skinParts.push(
    loftS(
      [
        { center: V(0, 0.785, 0.045), rx: 0.076, ry: 0.058 * crestH, weights: crestAnchorWeights },
        { center: V(0, 0.842 + cfg.crestTier * 0.012, -0.025), rx: 0.054, ry: 0.062 * crestH, weights: crestAnchorWeights },
        { center: V(0, 0.884 + cfg.crestTier * 0.022, -0.098), rx: 0.034, ry: 0.050 * crestH, weights: crestAnchorWeights },
        { center: V(0, 0.892 + cfg.crestTier * 0.026, -0.156), rx: 0.018, ry: 0.030 * crestH, weights: crestAnchorWeights },
        { center: V(0, 0.876 + cfg.crestTier * 0.024, -0.186), rx: 0.008, ry: 0.012, weights: crestAnchorWeights },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );

  const spineLift = cfg.crestTier * 0.020;
  for (const sp of [
    { base: [0, 0.836, 0.008], tip: [0, 0.946 + spineLift * 0.95, -0.016], r: 0.028 + cfg.crestTier * 0.002 },
    { base: [0, 0.874 + spineLift * 0.4, -0.064], tip: [0, 0.978 + spineLift * 1.35, -0.100], r: 0.026 + cfg.crestTier * 0.0025 },
    { base: [0, 0.880 + spineLift * 0.4, -0.132], tip: [0, 0.952 + spineLift * 1.15, -0.184], r: 0.020 + cfg.crestTier * 0.002 },
  ]) {
    const spineTarget = cfg.crestTier >= 4 ? crystalWingParts : crestParts;
    spineTarget.push(
      loftS(
        [
          { center: V(sp.base[0], sp.base[1], sp.base[2]), rx: sp.r * 0.65, ry: sp.r, weights: crestAnchorWeights },
          { center: V((sp.base[0] + sp.tip[0]) * 0.5, (sp.base[1] + sp.tip[1]) * 0.5, (sp.base[2] + sp.tip[2]) * 0.5), rx: sp.r * 0.42, ry: sp.r * 0.58, weights: crestAnchorWeights },
          { center: V(sp.tip[0], sp.tip[1], sp.tip[2]), rx: sp.r * 0.12, ry: sp.r * 0.14, weights: crestAnchorWeights },
        ],
        { radialSegments: cfg.crestTier >= 3 ? 6 : 12, capStart: true, capEnd: true },
      ),
    );
  }

  for (const side of [-1, 1] as const) {
    skinParts.push(
      loftS(
        [
          { center: V(side * 0.175, 0.632, 0.018), rx: 0.056, ry: 0.054, weights: crestAnchorWeights },
          { center: V(side * (0.244 + cfg.crestTier * 0.007), 0.650 + cfg.crestTier * 0.006, -0.032), rx: 0.036, ry: 0.034, weights: crestAnchorWeights },
          { center: V(side * (0.288 + cfg.crestTier * 0.012), 0.675 + cfg.crestTier * 0.010, -0.082), rx: 0.012, ry: 0.012, weights: crestAnchorWeights },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    const cheekTarget = cfg.crestTier >= 4 ? crystalWingParts : crestParts;
    cheekTarget.push(
      loftS(
        [
          { center: V(side * 0.172, 0.692, -0.012), rx: 0.038, ry: 0.036, weights: crestAnchorWeights },
          { center: V(side * (0.236 + cfg.crestTier * 0.008), 0.732 + cfg.crestTier * 0.009, -0.062), rx: 0.022, ry: 0.022, weights: crestAnchorWeights },
          { center: V(side * (0.272 + cfg.crestTier * 0.014), 0.764 + cfg.crestTier * 0.016, -0.106), rx: 0.007, ry: 0.008, weights: crestAnchorWeights },
        ],
        { radialSegments: cfg.crestTier >= 3 ? 6 : 12, capStart: true, capEnd: true },
      ),
    );
  }

  if (cfg.crestTier >= 4) {
    goldParts.push(
      buildRoundedBox(0.048 * s, 0.052 * s, 0.024 * s, 0.008 * s, V(0, 0.792, 0.168), crestAnchorWeights, -0.32, 0, Math.PI * 0.25),
    );
    holoGlowParts.push(
      buildCenteredEllipsoid(V(0, 0.794, 0.182), [0.016 * s, 0.020 * s, 0.010 * s], 10, 10, crestAnchorWeights),
    );
    if (isUltimate) {
      goldParts.push(
        loftS(
          [
            { center: V(0, 0.808, 0.166), rx: 0.018, ry: 0.012, weights: crestAnchorWeights },
            { center: V(0, 0.868, 0.172), rx: 0.011, ry: 0.008, weights: crestAnchorWeights },
            { center: V(0, 0.908, 0.164), rx: 0.003, ry: 0.003, weights: crestAnchorWeights },
          ],
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );
      for (const side of [-1, 1] as const) {
        goldParts.push(
          loftS(
            [
              { center: V(side * 0.024, 0.792, 0.160), rx: 0.013, ry: 0.010, weights: crestAnchorWeights },
              { center: V(side * 0.072, 0.822, 0.132), rx: 0.010, ry: 0.008, weights: crestAnchorWeights },
              { center: V(side * 0.114, 0.862, 0.092), rx: 0.003, ry: 0.003, weights: crestAnchorWeights },
            ],
            { radialSegments: 8, capStart: true, capEnd: true },
          ),
        );
        holoGlowParts.push(
          buildDiamondSpark(V(side * 0.076, 0.828, 0.138), 0.010 * s, 0.018 * s, crestAnchorWeights, -0.2, 0, -side * 0.45),
        );
      }
      goldGlowParts.push(
        buildDiamondSpark(V(0, 0.918, 0.166), 0.012 * s, 0.022 * s, crestAnchorWeights),
      );
    }
  }

  const headOnlyWeights: BoneWeightSample[] = [{ boneIndex: idx.Head, weight: 1.0 }];
  for (const side of [-1, 1] as const) {
    const ec = V(side * 0.132, 0.674, 0.156);
    const eyeYaw = side * 0.16;
    const eyeDir = new THREE.Vector3(Math.sin(eyeYaw), 0.02, Math.cos(eyeYaw)).normalize();
    const ecBase = ec.clone().addScaledVector(eyeDir, -0.096 * s);

    turretParts.push(
      loftS(
        [
          { center: ecBase.clone().addScaledVector(eyeDir, 0.000), rx: 0.118, ry: 0.114, forward: eyeDir, weights: headOnlyWeights },
          { center: ecBase.clone().addScaledVector(eyeDir, 0.042 * s), rx: 0.104, ry: 0.100, forward: eyeDir, weights: headOnlyWeights },
          { center: ecBase.clone().addScaledVector(eyeDir, 0.082 * s), rx: 0.089, ry: 0.087, forward: eyeDir, weights: headOnlyWeights },
          { center: ecBase.clone().addScaledVector(eyeDir, 0.108 * s), rx: 0.076, ry: 0.075, forward: eyeDir, weights: headOnlyWeights },
        ],
        { radialSegments: 36, capStart: true, capEnd: true },
      ),
    );

    const rxE = 0.078 * s;
    const ryE = 0.078 * s;
    const rzE = 0.068 * s;
    const eyeGeo = new THREE.SphereGeometry(1, 28, 22);
    eyeGeo.scale(rxE, ryE, rzE);
    eyeGeo.rotateY(eyeYaw);
    eyeGeo.translate(ec.x, ec.y, ec.z);
    const ePos = eyeGeo.getAttribute('position') as THREE.BufferAttribute;
    const eUv = eyeGeo.getAttribute('uv') as THREE.BufferAttribute;
    const tmpV = new THREE.Vector3();
    for (let i = 0; i < ePos.count; i++) {
      tmpV.set(ePos.getX(i), ePos.getY(i), ePos.getZ(i)).sub(ec);
      const lx = tmpV.x * Math.cos(eyeYaw) - tmpV.z * Math.sin(eyeYaw);
      const lz = tmpV.x * Math.sin(eyeYaw) + tmpV.z * Math.cos(eyeYaw);
      const ly = tmpV.y;
      if (lz > 0) {
        const nx = lx / rxE;
        const ny = ly / ryE;
        eUv.setXY(i, 0.5 + nx * 0.45, 0.5 + ny * 0.45);
      } else {
        const r = Math.hypot(lx / rxE, ly / ryE) || 1;
        eUv.setXY(i, 0.5 + (lx / rxE / r) * 0.47, 0.5 + (ly / ryE / r) * 0.47);
      }
    }
    eyeParts.push(skinStaticGeometry(eyeGeo, headOnlyWeights));
  }

  const makeEyelidMesh = (): THREE.SkinnedMesh => {
    const buildLids = (closedAmt: number): THREE.BufferGeometry => {
      const halves: THREE.BufferGeometry[] = [];
      for (const side of [-1, 1] as const) {
        const ec = V(side * 0.132, 0.674, 0.156);
        const eyeYaw = side * 0.16;
        const baseLid = new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, THREE.MathUtils.lerp(0.62, 1.48, closedAmt));
        baseLid.scale(0.084 * s, 0.084 * s, 0.075 * s);
        baseLid.rotateX(THREE.MathUtils.lerp(-0.42, 0.08, closedAmt));
        baseLid.rotateY(eyeYaw);
        baseLid.translate(ec.x, ec.y, ec.z);
        halves.push(skinStaticGeometry(baseLid, headOnlyWeights));
      }
      return mergeSkinnedGeometries(halves);
    };
    const baseGeo = buildLids(0);
    const closedGeo = buildLids(1);
    const basePos = baseGeo.getAttribute('position') as THREE.BufferAttribute;
    const closedPos = closedGeo.getAttribute('position') as THREE.BufferAttribute;
    const delta = new Float32Array(basePos.count * 3);
    for (let i = 0; i < basePos.count * 3; i++) {
      delta[i] = closedPos.array[i] - basePos.array[i];
    }
    const morphAttr = new THREE.BufferAttribute(delta, 3);
    morphAttr.name = 'Blink';
    baseGeo.morphAttributes.position = [morphAttr];
    const m = new THREE.SkinnedMesh(baseGeo, matTurret);
    m.name = 'Chameleon_Lashes_Eyelids_Mesh';
    m.morphTargetDictionary = { Blink: 0 };
    m.morphTargetInfluences = [0];
    m.updateMorphTargets();
    return m;
  };

  if (cfg.goggleMode === 'lowered_visor') {
    const visorFrames: Record<string, { surf: THREE.Vector3; eyeDir: THREE.Vector3; rightVec: THREE.Vector3 }> = {};
    for (const side of [-1, 1] as const) {
      const ec = V(side * 0.132, 0.674, 0.156);
      const eyeYaw = side * 0.16;
      const eyeDir = new THREE.Vector3(Math.sin(eyeYaw), 0.02, Math.cos(eyeYaw)).normalize();
      const rightVec = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), eyeDir).normalize();
      const vCenter = ec.clone().addScaledVector(eyeDir, 0.072 * s);
      visorFrames[String(side)] = { surf: vCenter, eyeDir, rightVec };

      const rim = new THREE.TorusGeometry(0.088 * s, 0.014 * s, 14, 34);
      rim.scale(1.06, 0.98, 0.85);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), eyeDir);
      rim.applyQuaternion(q);
      rim.translate(vCenter.x, vCenter.y, vCenter.z);
      cobaltArmorParts.push(skinStaticGeometry(rim, headOnlyWeights));

      const goldRim = new THREE.TorusGeometry(0.095 * s, 0.006 * s, 12, 34);
      goldRim.scale(1.06, 0.98, 0.85);
      goldRim.applyQuaternion(q);
      goldRim.translate(vCenter.x + eyeDir.x * 0.004 * s, vCenter.y + eyeDir.y * 0.004 * s, vCenter.z + eyeDir.z * 0.004 * s);
      goldParts.push(skinStaticGeometry(goldRim, headOnlyWeights));

      const hudRing = new THREE.TorusGeometry(0.098 * s, 0.0034 * s, 10, 38);
      hudRing.scale(1.06, 0.98, 0.85);
      hudRing.applyQuaternion(q);
      hudRing.translate(vCenter.x + eyeDir.x * 0.010 * s, vCenter.y + eyeDir.y * 0.010 * s, vCenter.z + eyeDir.z * 0.010 * s);
      holoGlowParts.push(skinStaticGeometry(hudRing, headOnlyWeights));

      const lensGeo = new THREE.SphereGeometry(0.086 * s, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.42);
      lensGeo.scale(1.04, 0.34, 0.96);
      const lQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), eyeDir);
      lensGeo.applyQuaternion(lQuat);
      lensGeo.translate(vCenter.x, vCenter.y, vCenter.z);
      lensParts.push(skinStaticGeometry(lensGeo, headOnlyWeights));

      const sideMount = vCenter.clone().addScaledVector(rightVec, side * 0.096 * s);
      goldParts.push(
        loftS(
          [
            { center: sideMount, rx: 0.014, ry: 0.022, weights: headOnlyWeights },
            { center: sideMount.clone().add(V(side * 0.030, 0.020, -0.085)), rx: 0.011, ry: 0.018, weights: headOnlyWeights },
            { center: sideMount.clone().add(V(side * 0.012, 0.026, -0.175)), rx: 0.007, ry: 0.012, weights: headOnlyWeights },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
      holoGlowParts.push(
        buildCenteredEllipsoid(sideMount.clone().add(V(side * 0.008, 0, -0.004)), [0.007 * s, 0.014 * s, 0.010 * s], 8, 8, headOnlyWeights),
      );
    }

    const lF = visorFrames['-1'];
    const rF = visorFrames['1'];
    const lb = lF.surf.clone().addScaledVector(lF.rightVec, 0.082 * s).add(V(0, 0.012, 0));
    const rb = rF.surf.clone().addScaledVector(rF.rightVec, -0.082 * s).add(V(0, 0.012, 0));
    const mb = lb.clone().lerp(rb, 0.5).add(V(0, 0.018, 0.012));
    cobaltArmorParts.push(
      loftS(
        [
          { center: lb, rx: 0.012, ry: 0.014, weights: headOnlyWeights },
          { center: mb, rx: 0.015, ry: 0.016, weights: headOnlyWeights },
          { center: rb, rx: 0.012, ry: 0.014, weights: headOnlyWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
    goldParts.push(
      buildRoundedBox(0.036 * s, 0.022 * s, 0.014 * s, 0.005 * s, mb.clone().add(V(0, 0.004, 0.006)), headOnlyWeights),
    );
  } else {
    const browNormals: Record<string, { surf: THREE.Vector3; nVec: THREE.Vector3; rightVec: THREE.Vector3 }> = {};
    const bezelParts = cfg.goggleMode === 'brow_gold' || cfg.goggleMode === 'brow_crystal' ? goldParts : chromeParts;
    for (const side of [-1, 1] as const) {
      const rawDir = new THREE.Vector3(side * 0.088, 0.114, 0.128);
      const eNorm = Math.hypot(rawDir.x / headRadii[0], rawDir.y / headRadii[1], rawDir.z / headRadii[2]);
      const surf = headCenter.clone().addScaledVector(rawDir, 1 / eNorm);
      const rel = surf.clone().sub(headCenter);
      const nVec = new THREE.Vector3(
        rel.x / (headRadii[0] * headRadii[0]),
        rel.y / (headRadii[1] * headRadii[1]),
        rel.z / (headRadii[2] * headRadii[2]),
      ).normalize();
      const rightVec = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), nVec).normalize();
      browNormals[String(side)] = { surf, nVec, rightVec };

      gogglePadParts.push(
        buildLoftedMesh(
          [
            { center: surf.clone().addScaledVector(nVec, -0.026 * s), rx: 0.066 * s, ry: 0.062 * s, forward: nVec, weights: headOnlyWeights },
            { center: surf.clone().addScaledVector(nVec, -0.004 * s), rx: 0.065 * s, ry: 0.061 * s, forward: nVec, weights: headOnlyWeights },
            { center: surf.clone().addScaledVector(nVec, 0.012 * s), rx: 0.062 * s, ry: 0.058 * s, forward: nVec, weights: headOnlyWeights },
          ],
          { radialSegments: 28, capStart: true, capEnd: true },
        ),
      );

      bezelParts.push(
        buildLoftedMesh(
          [
            { center: surf.clone().addScaledVector(nVec, 0.010 * s), rx: 0.062 * s, ry: 0.058 * s, forward: nVec, weights: headOnlyWeights },
            { center: surf.clone().addScaledVector(nVec, 0.024 * s), rx: 0.064 * s, ry: 0.060 * s, forward: nVec, weights: headOnlyWeights },
            { center: surf.clone().addScaledVector(nVec, 0.032 * s), rx: 0.062 * s, ry: 0.058 * s, forward: nVec, weights: headOnlyWeights },
            { center: surf.clone().addScaledVector(nVec, 0.030 * s), rx: 0.053 * s, ry: 0.049 * s, forward: nVec, weights: headOnlyWeights },
          ],
          { radialSegments: 28, capStart: true, capEnd: true },
        ),
      );

      if (cfg.goggleMode !== 'brow') {
        const ringGeo = new THREE.TorusGeometry(0.057 * s, 0.0045 * s, 10, 28);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
        ringGeo.applyQuaternion(q);
        const rc = surf.clone().addScaledVector(nVec, 0.033 * s);
        ringGeo.translate(rc.x, rc.y, rc.z);
        holoGlowParts.push(skinStaticGeometry(ringGeo, headOnlyWeights));
      }

      const lensCenter = surf.clone().addScaledVector(nVec, 0.022 * s);
      const lensGeo = new THREE.SphereGeometry(0.052 * s, 22, 16);
      lensGeo.scale(1.0, 0.94, 0.34);
      const lQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
      lensGeo.applyQuaternion(lQuat);
      lensGeo.translate(lensCenter.x, lensCenter.y, lensCenter.z);
      lensParts.push(skinStaticGeometry(lensGeo, headOnlyWeights));

      const lugPos = surf.clone().addScaledVector(nVec, 0.006 * s).addScaledVector(rightVec, side * 0.059 * s);
      bezelParts.push(
        buildRoundedBox(0.018 * s, 0.030 * s, 0.024 * s, 0.005 * s, lugPos, headOnlyWeights, -0.35, -side * 0.45, 0),
      );
      goldParts.push(
        buildCenteredEllipsoid(
          lugPos.clone().addScaledVector(rightVec, side * 0.008 * s),
          [0.007 * s, 0.009 * s, 0.009 * s],
          8,
          10,
          headOnlyWeights,
        ),
      );
    }

    const leftCup = browNormals['-1'];
    const rightCup = browNormals['1'];
    const leftBridge = leftCup.surf.clone().addScaledVector(leftCup.nVec, 0.018 * s).addScaledVector(leftCup.rightVec, -0.056 * s);
    const rightBridge = rightCup.surf.clone().addScaledVector(rightCup.nVec, 0.018 * s).addScaledVector(rightCup.rightVec, 0.056 * s);
    const midBridge = leftBridge.clone().lerp(rightBridge, 0.5).add(V(0, 0.006, 0.014));
    bezelParts.push(
      buildLoftedMesh(
        [
          { center: leftBridge, rx: 0.009 * s, ry: 0.010 * s, weights: headOnlyWeights },
          { center: leftBridge.clone().lerp(midBridge, 0.5), rx: 0.010 * s, ry: 0.011 * s, weights: headOnlyWeights },
          { center: midBridge, rx: 0.011 * s, ry: 0.012 * s, weights: headOnlyWeights },
          { center: midBridge.clone().lerp(rightBridge, 0.5), rx: 0.010 * s, ry: 0.011 * s, weights: headOnlyWeights },
          { center: rightBridge, rx: 0.009 * s, ry: 0.010 * s, weights: headOnlyWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
    gogglePadParts.push(
      buildLoftedMesh(
        [
          { center: leftBridge.clone().addScaledVector(leftCup.nVec, -0.008 * s), rx: 0.011 * s, ry: 0.012 * s, weights: headOnlyWeights },
          { center: midBridge.clone().add(V(0, -0.006, -0.008)), rx: 0.012 * s, ry: 0.013 * s, weights: headOnlyWeights },
          { center: rightBridge.clone().addScaledVector(rightCup.nVec, -0.008 * s), rx: 0.011 * s, ry: 0.012 * s, weights: headOnlyWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );

    const strapCtrlPts: THREE.Vector3[] = [];
    const lLug = leftCup.surf.clone().addScaledVector(leftCup.nVec, 0.006 * s).addScaledVector(leftCup.rightVec, -0.059 * s);
    const rLug = rightCup.surf.clone().addScaledVector(rightCup.nVec, 0.006 * s).addScaledVector(rightCup.rightVec, 0.059 * s);
    const lAng = Math.atan2(lLug.x - headCenter.x, lLug.z - headCenter.z);
    const rAng = Math.atan2(rLug.x - headCenter.x, rLug.z - headCenter.z);
    const strapSteps = 44;
    for (let i = 0; i <= strapSteps; i++) {
      const u = i / strapSteps;
      if (i === 0) { strapCtrlPts.push(lLug.clone()); continue; }
      if (i === strapSteps) { strapCtrlPts.push(rLug.clone()); continue; }
      const ang = THREE.MathUtils.lerp(lAng, rAng - Math.PI * 2, u);
      const sideFade = Math.sin(u * Math.PI);
      const targetY = THREE.MathUtils.lerp(lLug.y, headCenter.y + 0.084 * s, sideFade);
      const relY = targetY - headCenter.y;
      const dirX = Math.sin(ang);
      const dirZ = Math.cos(ang);
      const horizR = Math.max(1e-4, Math.hypot(dirX / headRadii[0], dirZ / headRadii[2]));
      const yFrac = Math.min(0.88, Math.abs(relY) / headRadii[1]);
      const horizScale = Math.sqrt(Math.max(0.05, 1 - yFrac * yFrac)) / horizR * 1.022;
      strapCtrlPts.push(new THREE.Vector3(headCenter.x + dirX * horizScale, targetY, headCenter.z + dirZ * horizScale));
    }
    const strapCurve = new THREE.CatmullRomCurve3(strapCtrlPts);
    const strapRings = [];
    for (let i = 0; i <= 48; i++) {
      strapRings.push({
        center: strapCurve.getPoint(i / 48),
        rx: 0.007 * s,
        ry: 0.017 * s,
        up: new THREE.Vector3(0, 1, 0),
        weights: headOnlyWeights,
      });
    }
    gogglePadParts.push(buildLoftedMesh(strapRings, { radialSegments: 12, capStart: true, capEnd: true }));
    const backStrapPt = strapCurve.getPoint(0.5);
    bezelParts.push(
      buildRoundedBox(0.044 * s, 0.036 * s, 0.016 * s, 0.005 * s, backStrapPt.clone().add(V(0, 0, -0.004)), headOnlyWeights),
    );
  }

  const botY = cfg.coatBottomY;
  const flareAdd = isUltimate ? 0.135 : cfg.coatTier * 0.014;
  const coatOpenDeg = isUltimate ? 48 : cfg.coatTier >= 4 ? 42 : 36;
  const coatRows = [
    { y: 0.494 * s, zMid: 0.010 * s, rx: (isUltimate ? 0.146 : 0.138) * s, rz: (isUltimate ? 0.134 : 0.128) * s, thick: (isUltimate ? 0.022 : 0.018) * s },
    { y: 0.425 * s, zMid: 0.004 * s, rx: (isUltimate ? 0.184 : 0.172) * s, rz: (isUltimate ? 0.162 : 0.152) * s, thick: (isUltimate ? 0.022 : 0.018) * s },
    { y: 0.345 * s, zMid: -0.002 * s, rx: (0.182 + flareAdd * 0.35) * s, rz: (0.160 + flareAdd * 0.28) * s, thick: (isUltimate ? 0.022 : 0.018) * s },
    { y: THREE.MathUtils.lerp(0.345, botY, 0.52) * s, zMid: (isUltimate ? -0.020 : -0.004) * s, rx: (0.186 + flareAdd * 0.82) * s, rz: (0.166 + flareAdd * 0.62) * s, thick: (isUltimate ? 0.022 : 0.018) * s },
    { y: botY * s, zMid: (isUltimate ? -0.036 : -0.008) * s, rx: (0.190 + flareAdd * 1.48) * s, rz: (0.170 + flareAdd * 1.05) * s, thick: (isUltimate ? 0.022 : 0.018) * s },
  ];
  coatParts.push(
    buildContinuousLabCoatShell(
      coatRows,
      isUltimate ? 44 : 34,
      coatOpenDeg,
      (isUltimate ? 0.013 : 0.006) * s,
      bodySpineWeights,
    ),
  );

  if (cfg.royalCloakLining) {
    coatInnerParts.push(
      buildContinuousLabCoatShell(
        [
          { y: 0.345 * s, zMid: -0.002 * s, rx: (0.167 + flareAdd * 0.35) * s, rz: (0.145 + flareAdd * 0.28) * s, thick: 0.007 * s },
          { y: THREE.MathUtils.lerp(0.345, botY, 0.52) * s, zMid: (isUltimate ? -0.020 : -0.004) * s, rx: (0.171 + flareAdd * 0.82) * s, rz: (0.151 + flareAdd * 0.62) * s, thick: 0.007 * s },
          { y: (botY + 0.006) * s, zMid: (isUltimate ? -0.036 : -0.008) * s, rx: (0.175 + flareAdd * 1.48) * s, rz: (0.155 + flareAdd * 1.05) * s, thick: 0.007 * s },
        ],
        isUltimate ? 44 : 34,
        coatOpenDeg + 2,
        (isUltimate ? 0.008 : 0.004) * s,
        bodySpineWeights,
        s,
      ),
    );
  }

  if (isUltimate) {
    const hemSegs = 40;
    const hemGoldPts: THREE.Vector3[] = [];
    const hemGlowPts: THREE.Vector3[] = [];
    const botRow = coatRows[coatRows.length - 1];
    const startRad = THREE.MathUtils.degToRad(coatOpenDeg);
    const endRad = THREE.MathUtils.degToRad(360 - coatOpenDeg);
    for (let i = 0; i <= hemSegs; i++) {
      const u = i / hemSegs;
      const deg = THREE.MathUtils.lerp(coatOpenDeg, 360 - coatOpenDeg, u);
      const rad = THREE.MathUtils.lerp(startRad, endRad, u);
      const pleat = Math.sin(u * Math.PI * 8) * 0.013 * s;
      const angFromBack = Math.abs(deg - 180);
      let ventLift = 0;
      let ventFlare = 0;
      if (angFromBack < 44) {
        const archBell = Math.pow(Math.cos((angFromBack / 44) * Math.PI * 0.5), 1.35);
        ventLift = archBell * Math.max(0.08 * s, 0.296 * s - botRow.y);
        ventFlare = archBell * 0.022 * s;
      }
      const dirX = Math.sin(rad);
      const dirZ = Math.cos(rad);
      const px = dirX * (botRow.rx + pleat * 0.45 + 0.011 * s);
      const pz = botRow.zMid + dirZ * (botRow.rz + pleat * 0.45 + 0.011 * s) - ventFlare;
      hemGoldPts.push(new THREE.Vector3(px, botRow.y + ventLift + 0.008 * s, pz));
      hemGlowPts.push(new THREE.Vector3(px * 0.99, botRow.y + ventLift + 0.028 * s, pz));
    }
    const hemGoldCurve = new THREE.CatmullRomCurve3(hemGoldPts);
    const hemGlowCurve = new THREE.CatmullRomCurve3(hemGlowPts);
    const hgRings = [];
    const hcRings = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      hgRings.push({ center: hemGoldCurve.getPoint(t), rx: 0.012, ry: 0.012, weights: [{ boneIndex: idx.Pelvis, weight: 0.85 }, { boneIndex: idx.Spine_01, weight: 0.15 }] });
      hcRings.push({ center: hemGlowCurve.getPoint(t), rx: 0.006, ry: 0.006, weights: [{ boneIndex: idx.Pelvis, weight: 0.85 }, { boneIndex: idx.Spine_01, weight: 0.15 }] });
    }
    goldParts.push(loftS(hgRings, { radialSegments: 10, capStart: true, capEnd: true }));
    holoGlowParts.push(loftS(hcRings, { radialSegments: 8, capStart: true, capEnd: true }));

    for (const side of [-1, 1] as const) {
      const edgeDeg = side > 0 ? coatOpenDeg : 360 - coatOpenDeg;
      const edgeRad = THREE.MathUtils.degToRad(edgeDeg);
      const edgePts = coatRows.map((row) =>
        new THREE.Vector3(
          Math.sin(edgeRad) * (row.rx + 0.010 * s),
          row.y,
          row.zMid + Math.cos(edgeRad) * (row.rz + 0.010 * s),
        ),
      );
      const edgeCurve = new THREE.CatmullRomCurve3(edgePts);
      const eRings = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const p = edgeCurve.getPoint(t);
        eRings.push({
          center: p,
          rx: THREE.MathUtils.lerp(0.015, 0.018, t),
          ry: 0.012,
          weights: bodySpineWeights(p),
        });
      }
      goldParts.push(loftS(eRings, { radialSegments: 10, capStart: true, capEnd: true }));

      const embPos = edgeCurve.getPoint(0.74).add(V(side * 0.046, 0, -0.018));
      goldParts.push(
        buildRoundedBox(0.058 * s, 0.058 * s, 0.018 * s, 0.006 * s, embPos, [{ boneIndex: idx.Pelvis, weight: 0.72 }, { boneIndex: idx.Spine_01, weight: 0.28 }], 0, side * 0.78, Math.PI * 0.25),
      );
      holoGlowParts.push(
        buildDiamondSpark(embPos.clone().add(V(side * 0.012, 0, 0.010)), 0.018 * s, 0.028 * s, [{ boneIndex: idx.Pelvis, weight: 0.72 }, { boneIndex: idx.Spine_01, weight: 0.28 }], 0, side * 0.78, 0),
      );
    }
  }

  for (const side of [-1, 1] as const) {
    const collarH = isUltimate ? 0.078 : cfg.coatTier >= 4 ? 0.036 : cfg.coatTier >= 2 ? 0.014 : 0;
    coatParts.push(
      loftS(
        [
          { center: V(side * 0.094, 0.496 + (isUltimate ? 0.016 : collarH * 0.4), 0.092), rx: 0.026, ry: 0.012, up: V(side * 0.4, 0.3, 0.85), weights: [{ boneIndex: idx.Spine_02, weight: 0.60 }, { boneIndex: idx.Neck, weight: 0.40 }] },
          { center: V(side * 0.114, 0.450, 0.118), rx: 0.028, ry: 0.011, up: V(side * 0.45, 0.15, 0.88), weights: [{ boneIndex: idx.Spine_02, weight: 0.72 }, { boneIndex: idx.Spine_01, weight: 0.28 }] },
          { center: V(side * 0.126, 0.388, 0.128), rx: 0.026, ry: 0.010, up: V(side * 0.45, 0.1, 0.88), weights: [{ boneIndex: idx.Spine_01, weight: 0.68 }, { boneIndex: idx.Spine_02, weight: 0.32 }] },
          { center: V(side * 0.128, 0.335, 0.128), rx: 0.016, ry: 0.008, up: V(side * 0.45, 0.1, 0.88), weights: [{ boneIndex: idx.Spine_01, weight: 0.80 }, { boneIndex: idx.Pelvis, weight: 0.20 }] },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
      loftS(
        [
          { center: V(0, 0.506 + collarH, -0.098 - collarH * 0.2), rx: 0.024, ry: 0.014 + collarH * 0.45, up: V(0, 0.6, -0.8), weights: [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Spine_02, weight: 0.45 }] },
          { center: V(side * 0.088, 0.504 + collarH * 0.85, -0.052), rx: 0.026, ry: 0.014 + collarH * 0.4, up: V(side * 0.6, 0.5, -0.6), weights: [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Spine_02, weight: 0.45 }] },
          { center: V(side * 0.104, 0.498 + collarH * 0.55, 0.042), rx: 0.028, ry: 0.014 + collarH * 0.3, up: V(side * 0.85, 0.4, 0.2), weights: [{ boneIndex: idx.Neck, weight: 0.45 }, { boneIndex: idx.Spine_02, weight: 0.55 }] },
          { center: V(side * 0.088, 0.496 + collarH * 0.4, 0.095), rx: 0.024, ry: 0.012, up: V(side * 0.4, 0.3, 0.85), weights: [{ boneIndex: idx.Neck, weight: 0.40 }, { boneIndex: idx.Spine_02, weight: 0.60 }] },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
      buildRoundedBox(
        0.052 * s,
        0.052 * s,
        0.016 * s,
        0.008 * s,
        V(side * 0.146, 0.278, 0.102),
        [{ boneIndex: idx.Spine_01, weight: 0.72 }, { boneIndex: idx.Pelvis, weight: 0.28 }],
        0,
        side * 0.66,
        0,
      ),
    );
    (cfg.ornateGoldFiligree ? goldParts : shirtParts).push(
      buildRoundedBox(
        0.048 * s,
        0.010 * s,
        0.017 * s,
        0.004 * s,
        V(side * 0.146, 0.304, 0.104),
        [{ boneIndex: idx.Spine_01, weight: 0.72 }, { boneIndex: idx.Pelvis, weight: 0.28 }],
        0,
        side * 0.66,
        0,
      ),
    );

    if (isUltimate) {
      const collarW: BoneWeightSample[] = [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Spine_02, weight: 0.45 }];
      coatInnerParts.push(
        loftS(
          [
            { center: V(0, 0.506 + collarH * 0.88, -0.094 - collarH * 0.16), rx: 0.022, ry: 0.022, up: V(0, 0.6, -0.8), weights: collarW },
            { center: V(side * 0.106, 0.508 + collarH * 0.80, -0.046), rx: 0.024, ry: 0.020, up: V(side * 0.6, 0.5, -0.6), weights: collarW },
            { center: V(side * 0.118, 0.498 + collarH * 0.45, 0.048), rx: 0.022, ry: 0.018, up: V(side * 0.85, 0.4, 0.2), weights: collarW },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        loftS(
          [
            { center: V(0, 0.526 + collarH, -0.106 - collarH * 0.24), rx: 0.012, ry: 0.012, weights: collarW },
            { center: V(side * 0.114, 0.522 + collarH * 0.92, -0.056), rx: 0.012, ry: 0.012, weights: collarW },
            { center: V(side * 0.128, 0.504 + collarH * 0.52, 0.050), rx: 0.011, ry: 0.011, weights: collarW },
            { center: V(side * 0.102, 0.494 + collarH * 0.30, 0.104), rx: 0.010, ry: 0.010, weights: collarW },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
      holoGlowParts.push(
        buildDiamondSpark(V(side * 0.122, 0.514 + collarH * 0.68, 0.032), 0.012 * s, 0.022 * s, collarW, 0, side * 0.6, -side * 0.3),
      );
    }

    const armBone = side < 0 ? idx.Front_Leg_L : idx.Front_Leg_R;
    const sleeveDir = new THREE.Vector3(side * 0.72, -0.64, 0.24).normalize();
    const sShoulder = V(side * 0.140, 0.436, 0.010);
    const sCuff = V(side * 0.224, 0.368, 0.038);
    coatParts.push(
      loftS(
        [
          { center: sShoulder, rx: 0.068, ry: 0.064, forward: sleeveDir, weights: [{ boneIndex: idx.Spine_02, weight: 0.62 }, { boneIndex: armBone, weight: 0.38 }] },
          { center: sShoulder.clone().lerp(sCuff, 0.55), rx: 0.063, ry: 0.059, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.78 }, { boneIndex: idx.Spine_02, weight: 0.22 }] },
          { center: sCuff, rx: 0.058, ry: 0.054, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.90 }, { boneIndex: idx.Spine_02, weight: 0.10 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    (cfg.ornateGoldFiligree ? goldParts : shirtParts).push(
      loftS(
        [
          { center: sCuff.clone().addScaledVector(sleeveDir, -0.008 * s), rx: 0.060, ry: 0.056, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.90 }, { boneIndex: idx.Spine_02, weight: 0.10 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.004 * s), rx: 0.061, ry: 0.057, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.007 * s), rx: 0.050, ry: 0.047, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    coatInnerParts.push(
      loftS(
        [
          { center: sShoulder.clone().addScaledVector(sleeveDir, 0.004 * s), rx: 0.054, ry: 0.050, forward: sleeveDir, weights: [{ boneIndex: idx.Spine_02, weight: 0.60 }, { boneIndex: armBone, weight: 0.40 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.002 * s), rx: 0.052, ry: 0.048, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );

    if (cfg.armorTier >= 1) {
      const pW: BoneWeightSample[] = [{ boneIndex: idx.Spine_02, weight: 0.55 }, { boneIndex: armBone, weight: 0.45 }];
      const pCenter = V(side * 0.172, 0.468, 0.014);
      if (cfg.armorTier === 1) {
        goldParts.push(
          buildRoundedBox(0.068 * s, 0.016 * s, 0.052 * s, 0.006 * s, pCenter, pW, 0, 0, -side * 0.48),
        );
      } else {
        const pScale = 1 + (cfg.armorTier - 2) * 0.18;
        cobaltArmorParts.push(
          buildCenteredEllipsoid(pCenter, [0.068 * pScale * s, 0.038 * pScale * s, 0.064 * pScale * s], 14, 16, pW),
        );
        goldParts.push(
          buildRoundedBox(0.078 * pScale * s, 0.016 * pScale * s, 0.072 * pScale * s, 0.006 * s, pCenter.clone().add(V(side * 0.012, 0.016, 0)), pW, 0, 0, -side * 0.36),
        );
        if (cfg.armorTier >= 3) {
          (isUltimate ? holoGlowParts : potionParts).push(
            buildDiamondSpark(pCenter.clone().add(V(side * 0.028, 0.026, 0.036)), (isUltimate ? 0.016 : 0.012) * s, (isUltimate ? 0.026 : 0.018) * s, pW, 0, side * 0.45, -side * 0.25),
          );
        }
        if (isUltimate) {
          cobaltArmorParts.push(
            loftS(
              [
                { center: pCenter.clone().add(V(side * -0.012, 0.012, 0)), rx: 0.062, ry: 0.042, weights: pW },
                { center: pCenter.clone().add(V(side * 0.048, 0.036, -0.008)), rx: 0.052, ry: 0.026, weights: pW },
                { center: pCenter.clone().add(V(side * 0.098, 0.068, -0.020)), rx: 0.020, ry: 0.010, weights: pW },
              ],
              { radialSegments: 14, capStart: true, capEnd: true },
            ),
          );
          goldParts.push(
            loftS(
              [
                { center: pCenter.clone().add(V(side * -0.008, 0.026, 0.004)), rx: 0.066, ry: 0.014, weights: pW },
                { center: pCenter.clone().add(V(side * 0.052, 0.048, -0.006)), rx: 0.056, ry: 0.012, weights: pW },
                { center: pCenter.clone().add(V(side * 0.104, 0.076, -0.020)), rx: 0.018, ry: 0.008, weights: pW },
              ],
              { radialSegments: 12, capStart: true, capEnd: true },
            ),
          );
          holoGlowParts.push(
            buildSkinnedTorusRing(0.0625 * s, 0.005 * s, sCuff.clone().addScaledVector(sleeveDir, -0.004 * s), 0, 0, [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }], 1.0),
          );
        }
      }
    }
  }

  let rightPalmRef = V(0.288, 0.274, 0.138);
  let rightArmHandWeights: BoneWeightSample[] = [{ boneIndex: idx.Front_Leg_R, weight: 0.96 }, { boneIndex: idx.Spine_02, weight: 0.04 }];

  for (const side of [-1, 1] as const) {
    const armBone = side < 0 ? idx.Front_Leg_L : idx.Front_Leg_R;
    const armWeights: BoneWeightSample[] = [
      { boneIndex: armBone, weight: 0.88 },
      { boneIndex: idx.Spine_02, weight: 0.12 },
    ];
    const handWeights: BoneWeightSample[] = [
      { boneIndex: armBone, weight: 0.96 },
      { boneIndex: idx.Spine_02, weight: 0.04 },
    ];

    const shoulderInner = V(side * 0.155, 0.424, 0.015);
    const cuffExit = V(side * 0.218, 0.372, 0.038);
    let elbowPos = side < 0 ? V(-0.246, 0.336, 0.062) : V(0.250, 0.342, 0.072);
    let forearmMid = side < 0 ? V(-0.264, 0.310, 0.086) : V(0.268, 0.318, 0.098);
    let wristPos = side < 0 ? V(-0.278, 0.288, 0.106) : V(0.282, 0.298, 0.118);
    let palmEnd = side < 0 ? V(-0.284, 0.264, 0.126) : V(0.288, 0.274, 0.138);

    if (side > 0) {
      if (cfg.rightHandProp === 'flask') {
        elbowPos = V(0.248, 0.352, 0.088);
        forearmMid = V(0.268, 0.356, 0.128);
        wristPos = V(0.286, 0.365, 0.164);
        palmEnd = V(0.296, 0.372, 0.194);
      } else if (cfg.rightHandProp === 'analyzer') {
        elbowPos = V(0.248, 0.346, 0.086);
        forearmMid = V(0.272, 0.342, 0.126);
        wristPos = V(0.290, 0.348, 0.164);
        palmEnd = V(0.302, 0.356, 0.192);
      } else if (cfg.rightHandProp === 'holo_tablet' || cfg.rightHandProp === 'dimensional_tablet') {
        elbowPos = V(0.252, 0.352, 0.092);
        forearmMid = V(0.282, 0.360, 0.140);
        wristPos = V(0.304, 0.372, 0.180);
        palmEnd = V(0.318, 0.384, 0.212);
      } else if (cfg.rightHandProp === 'atom_hologram') {
        elbowPos = V(0.266, 0.394, 0.086);
        forearmMid = V(0.314, 0.416, 0.130);
        wristPos = V(0.348, 0.436, 0.166);
        palmEnd = V(0.372, 0.452, 0.194);
      }
      rightPalmRef = palmEnd.clone();
      rightArmHandWeights = handWeights;
    }

    skinParts.push(
      loftS(
        [
          { center: shoulderInner, rx: 0.049, ry: 0.046, weights: armWeights },
          { center: cuffExit, rx: 0.043, ry: 0.041, weights: armWeights },
          { center: elbowPos, rx: 0.036, ry: 0.034, weights: handWeights },
          { center: forearmMid, rx: 0.034, ry: 0.031, weights: handWeights },
          { center: wristPos, rx: 0.027, ry: 0.024, weights: handWeights },
          { center: palmEnd, rx: 0.034, ry: 0.020, weights: handWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );

    if (cfg.armorTier >= 3) {
      const wristDir = palmEnd.clone().sub(forearmMid).normalize();
      cobaltArmorParts.push(
        loftS(
          [
            { center: forearmMid, rx: 0.037, ry: 0.034, forward: wristDir, weights: handWeights },
            { center: wristPos, rx: 0.032, ry: 0.029, forward: wristDir, weights: handWeights },
          ],
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        loftS(
          [
            { center: wristPos.clone().addScaledVector(wristDir, -0.008 * s), rx: 0.034, ry: 0.031, forward: wristDir, weights: handWeights },
            { center: wristPos.clone().addScaledVector(wristDir, 0.004 * s), rx: 0.034, ry: 0.031, forward: wristDir, weights: handWeights },
          ],
          { radialSegments: 14, capStart: true, capEnd: true },
        ),
      );
    }

    const isUpwardPalm = side > 0 && cfg.rightHandProp === 'atom_hologram';
    const fingerDirs = isUpwardPalm
      ? [
          [-0.022, 0.008, 0.026],
          [0.000, 0.010, 0.032],
          [0.022, 0.008, 0.026],
        ]
      : [
          [-0.020, -0.024, 0.022],
          [0.000, -0.028, 0.028],
          [0.020, -0.023, 0.020],
        ];
    for (const [fx, fy, fz] of fingerDirs) {
      const fBase = palmEnd.clone().add(V(fx * 0.48, isUpwardPalm ? 0.002 : -0.004, 0.008));
      const fKnuckle = palmEnd.clone().add(V(fx * 0.86 + side * 0.006, fy * 0.52, fz * 0.58));
      const fTip = palmEnd.clone().add(V(fx * 1.04 + side * 0.010, fy, fz));
      skinParts.push(
        buildArticulatedDigit(
          [
            { pos: fBase, r: 0.011 * s },
            { pos: fKnuckle, r: 0.0095 * s },
            { pos: fTip, r: 0.0065 * s },
          ],
          handWeights,
        ),
      );
    }
    const thBase = palmEnd.clone().add(V(-side * 0.016, 0.002, 0.006));
    const thKnuckle = palmEnd.clone().add(V(-side * 0.026, isUpwardPalm ? 0.005 : -0.004, 0.018));
    const thTip = palmEnd.clone().add(V(-side * 0.030, isUpwardPalm ? 0.009 : -0.010, 0.028));
    skinParts.push(
      buildArticulatedDigit(
        [
          { pos: thBase, r: 0.011 * s },
          { pos: thKnuckle, r: 0.009 * s },
          { pos: thTip, r: 0.006 * s },
        ],
        handWeights,
      ),
    );
  }

  if (cfg.rightHandProp === 'flask') {
    const flaskNeck = rightPalmRef.clone().add(V(0.018, 0.016, 0.012));
    const flaskTop = flaskNeck.clone().add(V(0.005, 0.044, 0.006));
    const flaskBot = flaskNeck.clone().add(V(-0.006, -0.082, -0.008));
    const fAxis = flaskTop.clone().sub(flaskBot).normalize();
    glassFlaskParts.push(
      loftS(
        [
          { center: flaskBot, rx: 0.016, ry: 0.016, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskBot.clone().addScaledVector(fAxis, 0.012 * s), rx: 0.048, ry: 0.048, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskBot.clone().addScaledVector(fAxis, 0.042 * s), rx: 0.036, ry: 0.036, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskNeck, rx: 0.017, ry: 0.017, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskTop, rx: 0.018, ry: 0.018, forward: fAxis, weights: rightArmHandWeights },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    chromeParts.push(
      loftS(
        [
          { center: flaskTop.clone().addScaledVector(fAxis, -0.004 * s), rx: 0.022, ry: 0.022, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskTop.clone().addScaledVector(fAxis, 0.008 * s), rx: 0.022, ry: 0.022, forward: fAxis, weights: rightArmHandWeights },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );
    potionParts.push(
      loftS(
        [
          { center: flaskBot.clone().addScaledVector(fAxis, 0.008 * s), rx: 0.040, ry: 0.040, forward: fAxis, weights: rightArmHandWeights },
          { center: flaskBot.clone().addScaledVector(fAxis, 0.044 * s), rx: 0.028, ry: 0.028, forward: fAxis, weights: rightArmHandWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
      buildCenteredEllipsoid(flaskTop.clone().addScaledVector(fAxis, 0.018 * s), [0.009 * s, 0.009 * s, 0.009 * s], 8, 8, rightArmHandWeights),
      buildCenteredEllipsoid(flaskTop.clone().addScaledVector(fAxis, 0.036 * s), [0.006 * s, 0.006 * s, 0.006 * s], 8, 8, rightArmHandWeights),
    );
  } else if (cfg.rightHandProp === 'analyzer') {
    const tabCenter = rightPalmRef.clone().add(V(0.020, 0.042, 0.026));
    const rx = -0.24, ry = -0.34, rz = 0.06;
    cobaltArmorParts.push(
      buildRoundedBox(0.106 * s, 0.140 * s, 0.020 * s, 0.010 * s, tabCenter, rightArmHandWeights, rx, ry, rz),
    );
    if (matTabletScreen) {
      const scrGeo = new THREE.PlaneGeometry(0.088 * s, 0.122 * s);
      scrGeo.rotateX(rx); scrGeo.rotateY(ry); scrGeo.rotateZ(rz);
      const frontOff = new THREE.Vector3(0, 0, 0.0115 * s).applyEuler(new THREE.Euler(rx, ry, rz));
      scrGeo.translate(tabCenter.x + frontOff.x, tabCenter.y + frontOff.y, tabCenter.z + frontOff.z);
      tabletFaceParts.push(skinStaticGeometry(scrGeo, rightArmHandWeights));
    }
  } else if (cfg.rightHandProp === 'holo_tablet' || cfg.rightHandProp === 'dimensional_tablet') {
    const tabCenter = rightPalmRef.clone().add(V(0.026, 0.056, 0.030));
    const rx = -0.26, ry = -0.36, rz = 0.08;
    const isDim = cfg.rightHandProp === 'dimensional_tablet';
    const tw = (isDim ? 0.142 : 0.128) * s;
    const th = (isDim ? 0.168 : 0.152) * s;
    goldParts.push(
      buildRoundedBox(0.072 * s, 0.018 * s, 0.024 * s, 0.006 * s, rightPalmRef.clone().add(V(0.014, 0.014, 0.018)), rightArmHandWeights, rx, ry, rz),
    );
    cobaltArmorParts.push(
      buildRoundedBox(tw + 0.012 * s, th + 0.012 * s, 0.010 * s, 0.006 * s, tabCenter, rightArmHandWeights, rx, ry, rz),
    );
    if (matTabletScreen) {
      for (const sideSign of [1, -1]) {
        const scrGeo = new THREE.PlaneGeometry(tw, th);
        if (sideSign < 0) scrGeo.rotateY(Math.PI);
        scrGeo.rotateX(rx); scrGeo.rotateY(ry); scrGeo.rotateZ(rz);
        const off = new THREE.Vector3(0, 0, sideSign * 0.0065 * s).applyEuler(new THREE.Euler(rx, ry, rz));
        scrGeo.translate(tabCenter.x + off.x, tabCenter.y + off.y, tabCenter.z + off.z);
        tabletFaceParts.push(skinStaticGeometry(scrGeo, rightArmHandWeights));
      }
    }
    if (isDim) {
      holoGlowParts.push(
        buildSkinnedTorusRing(0.112 * s, 0.0045 * s, tabCenter, rx, ry, rightArmHandWeights, 1.0, Math.PI * 2, rz),
      );
    }
  } else if (cfg.rightHandProp === 'atom_hologram') {
    const emitterCenter = rightPalmRef.clone().add(V(0.008, 0.024, 0.012));
    const atomCenter = rightPalmRef.clone().add(V(0.016, 0.190, 0.018));
    goldParts.push(
      buildSkinnedTorusRing(0.034 * s, 0.007 * s, emitterCenter, Math.PI * 0.5, 0, rightArmHandWeights, 1.0),
    );
    holoGlowParts.push(
      buildCenteredEllipsoid(emitterCenter.clone().add(V(0, 0.004, 0)), [0.028 * s, 0.010 * s, 0.028 * s], 12, 12, rightArmHandWeights),
    );
    const coneGeo = new THREE.CylinderGeometry(0.112 * s, 0.028 * s, 0.155 * s, 24, 1, true);
    coneGeo.translate(atomCenter.x, (emitterCenter.y + atomCenter.y) * 0.5 - 0.01 * s, atomCenter.z);
    holoBeamParts.push(skinStaticGeometry(coneGeo, rightArmHandWeights));
    const coneInner = new THREE.CylinderGeometry(0.068 * s, 0.016 * s, 0.150 * s, 20, 1, true);
    coneInner.translate(atomCenter.x, (emitterCenter.y + atomCenter.y) * 0.5 - 0.01 * s, atomCenter.z);
    holoBeamParts.push(skinStaticGeometry(coneInner, rightArmHandWeights));

    holoGlowParts.push(
      buildCenteredEllipsoid(atomCenter, [0.032 * s, 0.032 * s, 0.032 * s], 16, 16, rightArmHandWeights),
      buildSkinnedTorusRing(0.138 * s, 0.0038 * s, atomCenter, Math.PI * 0.5, 0.12, rightArmHandWeights, 1.0),
    );
    for (const [rx, ry, rz, eAngle] of [
      [0.42, 0.22, 0.12, 0.5],
      [-0.54, 0.36, 1.04, 2.2],
      [0.24, -0.42, -1.04, -1.3],
    ] as Array<[number, number, number, number]>) {
      const orbitR = 0.128 * s;
      const orbGeo = new THREE.TorusGeometry(orbitR, 0.0062 * s, 12, 48);
      orbGeo.scale(1.0, 0.52, 1.0);
      const eul = new THREE.Euler(rx, ry, rz);
      orbGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(eul));
      orbGeo.translate(atomCenter.x, atomCenter.y, atomCenter.z);
      holoGlowParts.push(skinStaticGeometry(orbGeo, rightArmHandWeights));

      const eLocal = new THREE.Vector3(Math.cos(eAngle) * orbitR, Math.sin(eAngle) * orbitR * 0.52, 0).applyEuler(eul);
      goldGlowParts.push(
        buildCenteredEllipsoid(atomCenter.clone().add(eLocal), [0.016 * s, 0.016 * s, 0.016 * s], 10, 10, rightArmHandWeights),
      );
    }
    for (const [ox, oy, oz] of [
      [0.145, 0.065, 0.04],
      [-0.125, 0.095, -0.02],
      [0.095, -0.085, 0.08],
      [-0.085, 0.125, 0.06],
    ]) {
      holoGlowParts.push(
        buildDiamondSpark(atomCenter.clone().add(V(ox, oy, oz)), 0.012 * s, 0.022 * s, rightArmHandWeights, 0.3, 0.4, 0.2),
      );
    }
  }

  pantsParts.push(
    loftS(
      [
        { center: V(0, 0.278, 0.005), rx: 0.166, ry: 0.144, weights: [{ boneIndex: idx.Pelvis, weight: 0.58 }, { boneIndex: idx.Spine_01, weight: 0.42 }] },
        { center: V(0, 0.222, 0.002), rx: 0.164, ry: 0.140, weights: [{ boneIndex: idx.Pelvis, weight: 0.88 }, { boneIndex: idx.Spine_01, weight: 0.12 }] },
        { center: V(0, 0.204, 0.002), rx: 0.146, ry: 0.124, weights: [{ boneIndex: idx.Pelvis, weight: 0.92 }, { boneIndex: idx.Spine_01, weight: 0.08 }] },
      ],
      { radialSegments: 28, capStart: true, capEnd: true },
    ),
    loftS(
      [
        { center: V(0, 0.256, -0.105), rx: 0.082, ry: 0.082, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.82 }, { boneIndex: idx.Tail_01, weight: 0.18 }] },
        { center: V(0, 0.249, -0.146), rx: 0.072, ry: 0.074, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.70 }, { boneIndex: idx.Tail_01, weight: 0.30 }] },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );

  (cfg.ornateGoldFiligree ? cobaltArmorParts : shirtParts).push(
    buildSkinnedTorusRing(0.144 * s, 0.011 * s, V(0, 0.264, 0.005), Math.PI * 0.5, 0, [{ boneIndex: idx.Pelvis, weight: 0.65 }, { boneIndex: idx.Spine_01, weight: 0.35 }], 0.88),
  );
  const beltW: BoneWeightSample[] = [
    { boneIndex: idx.Pelvis, weight: 0.65 },
    { boneIndex: idx.Spine_01, weight: 0.35 },
  ];
  goldParts.push(
    buildRoundedBox((isUltimate ? 0.056 : 0.042) * s, (isUltimate ? 0.038 : 0.028) * s, 0.016 * s, 0.005 * s, V(0, 0.262, 0.130), beltW),
  );
  if (isUltimate) {
    holoGlowParts.push(
      buildDiamondSpark(V(0, 0.262, 0.145), 0.015 * s, 0.024 * s, beltW),
    );
    cobaltArmorParts.push(
      buildRoundedBox(0.084 * s, 0.072 * s, 0.016 * s, 0.006 * s, V(0, 0.220, 0.140), beltW, -0.10, 0, 0),
    );
    goldParts.push(
      buildRoundedBox(0.090 * s, 0.015 * s, 0.018 * s, 0.004 * s, V(0, 0.186, 0.144), beltW, -0.10, 0, 0),
    );
    for (const side of [-1, 1] as const) {
      cobaltArmorParts.push(
        buildRoundedBox(0.020 * s, 0.076 * s, 0.088 * s, 0.006 * s, V(side * 0.148, 0.218, 0.010), beltW, 0, 0, side * 0.14),
      );
      goldParts.push(
        buildRoundedBox(0.022 * s, 0.014 * s, 0.094 * s, 0.004 * s, V(side * 0.153, 0.182, 0.010), beltW, 0, 0, side * 0.14),
      );
    }
  }

  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? idx.Hind_Leg_L : idx.Hind_Leg_R;
    const legWeights: BoneWeightSample[] = [
      { boneIndex: legBone, weight: 0.86 },
      { boneIndex: idx.Pelvis, weight: 0.14 },
    ];
    const footWeights: BoneWeightSample[] = [{ boneIndex: legBone, weight: 1.0 }];

    pantsParts.push(
      loftS(
        [
          { center: V(side * 0.102, 0.228, 0.008), rx: 0.072, ry: 0.068, weights: [{ boneIndex: idx.Pelvis, weight: 0.65 }, { boneIndex: legBone, weight: 0.35 }] },
          { center: V(side * 0.104, 0.155, 0.012), rx: 0.064, ry: 0.061, weights: legWeights },
          { center: V(side * 0.104, 0.148, 0.012), rx: 0.066, ry: 0.063, weights: legWeights },
          { center: V(side * 0.104, 0.148, 0.012), rx: 0.052, ry: 0.050, weights: legWeights },
          { center: V(side * 0.104, 0.175, 0.012), rx: 0.048, ry: 0.046, weights: legWeights },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );

    skinParts.push(
      loftS(
        [
          { center: V(side * 0.104, 0.180, 0.012), rx: 0.048, ry: 0.046, weights: legWeights },
          { center: V(side * 0.106, 0.125, 0.016), rx: 0.046, ry: 0.045, weights: legWeights },
          { center: V(side * 0.108, 0.075, 0.018), rx: 0.042, ry: 0.042, weights: footWeights },
          { center: V(side * 0.108, 0.044, 0.020), rx: 0.043, ry: 0.044, weights: footWeights },
          { center: V(side * 0.108, 0.022, 0.024), rx: 0.048, ry: 0.046, weights: footWeights },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
      buildCenteredEllipsoid(
        V(side * 0.108, 0.025, 0.028),
        [0.058 * s, 0.0235 * s, 0.074 * s],
        18,
        22,
        footWeights,
        (pt) => {
          if (pt.y < 0.012 * s) {
            pt.y = THREE.MathUtils.lerp(pt.y, 0.002 * s, 0.65);
          }
          return pt;
        },
      ),
    );

    if (cfg.bootsTier >= 1) {
      const cuffTop = isUltimate ? 0.142 : cfg.bootsTier >= 3 ? 0.108 : 0.088;
      cobaltArmorParts.push(
        loftS(
          [
            { center: V(side * 0.108, cuffTop, 0.017), rx: isUltimate ? 0.054 : 0.049, ry: isUltimate ? 0.052 : 0.048, weights: footWeights },
            { center: V(side * 0.108, 0.046, 0.020), rx: isUltimate ? 0.053 : 0.049, ry: isUltimate ? 0.053 : 0.049, weights: footWeights },
          ],
          { radialSegments: 18, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        buildSkinnedTorusRing((isUltimate ? 0.055 : 0.0495) * s, (isUltimate ? 0.0075 : 0.0058) * s, V(side * 0.108, cuffTop, 0.017), Math.PI * 0.5, 0, footWeights, 0.96),
      );
      if (isUltimate) {
        goldParts.push(
          buildRoundedBox(0.044 * s, 0.038 * s, 0.018 * s, 0.005 * s, V(side * 0.108, cuffTop + 0.006, 0.068), footWeights, -0.18, 0, Math.PI * 0.25),
          buildRoundedBox(0.058 * s, 0.014 * s, 0.026 * s, 0.005 * s, V(side * 0.108, 0.042, 0.068), footWeights),
        );
        holoGlowParts.push(
          buildDiamondSpark(V(side * 0.108, cuffTop + 0.006, 0.080), 0.010 * s, 0.016 * s, footWeights),
        );
      }
    }

    for (const [dx, dz] of [
      [-0.036, 0.124],
      [0.000, 0.142],
      [0.036, 0.124],
    ]) {
      skinParts.push(
        buildArticulatedDigit(
          [
            { pos: V(side * 0.108 + dx * 0.45, 0.021, 0.072), r: 0.019 * s },
            { pos: V(side * 0.108 + dx * 0.80, 0.019, dz * 0.84), r: 0.017 * s },
            { pos: V(side * 0.108 + dx, 0.015, dz), r: 0.014 * s },
          ],
          footWeights,
        ),
      );
      goldParts.push(
        loftS(
          [
            { center: V(side * 0.108 + dx, 0.014, dz + 0.004), rx: 0.010, ry: 0.009, weights: footWeights },
            { center: V(side * 0.108 + dx * 1.06, 0.009, dz + 0.025), rx: 0.003, ry: 0.003, weights: footWeights },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
    }
  }

  const packWeights: BoneWeightSample[] = [
    { boneIndex: idx.Spine_02, weight: 0.68 },
    { boneIndex: idx.Spine_01, weight: 0.32 },
  ];
  const packScale = 1 + cfg.coatTier * 0.035;
  packParts.push(
    buildRoundedBox(0.21 * packScale * s, 0.19 * packScale * s, 0.095 * s, 0.034 * s, V(0, 0.388, -0.204), packWeights, 0.06, 0, 0),
    buildRoundedBox(0.22 * packScale * s, 0.066 * s, 0.104 * s, 0.024 * s, V(0, 0.458, -0.200), packWeights, 0.14, 0, 0),
  );
  for (const side of [-1, 1] as const) {
    (cfg.ornateGoldFiligree ? goldParts : chromeParts).push(
      buildRoundedBox(0.022 * s, 0.032 * s, 0.014 * s, 0.004 * s, V(side * 0.056, 0.415, -0.252), packWeights),
    );
    packParts.push(
      loftS(
        [
          { center: V(side * 0.076, 0.464, -0.158), rx: 0.015, ry: 0.007, up: V(0, 0.4, -0.9), weights: packWeights },
          { center: V(side * 0.098, 0.494, -0.050), rx: 0.015, ry: 0.007, up: V(0, 1, 0), weights: packWeights },
          { center: V(side * 0.106, 0.476, 0.056), rx: 0.014, ry: 0.007, up: V(0, 0.5, 0.85), weights: packWeights },
          { center: V(side * 0.122, 0.422, 0.072), rx: 0.012, ry: 0.006, up: V(0, 0, 1), weights: packWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }

  const tubeBot = V(0.118 * packScale, 0.352, -0.210);
  const tubeTop = V(0.128 * packScale, 0.492, -0.215);
  potionParts.push(
    loftS(
      [
        { center: tubeBot, rx: 0.012, ry: 0.012, weights: packWeights },
        { center: tubeBot.clone().add(V(0.001, 0.014, 0)), rx: 0.021, ry: 0.021, weights: packWeights },
        { center: tubeTop, rx: 0.021, ry: 0.021, weights: packWeights },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  chromeParts.push(
    loftS(
      [
        { center: tubeTop, rx: 0.024, ry: 0.024, weights: packWeights },
        { center: tubeTop.clone().add(V(0.002, 0.020, 0)), rx: 0.024, ry: 0.024, weights: packWeights },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  for (const hFrac of [0.28, 0.72]) {
    gogglePadParts.push(buildSkinnedTorusRing(0.024 * s, 0.006 * s, tubeBot.clone().lerp(tubeTop, hFrac), Math.PI * 0.5, 0, packWeights, 0.96));
  }

  if (cfg.tubeCount >= 2) {
    const t2Bot = V(-0.118 * packScale, 0.356, -0.210);
    const t2Top = V(-0.128 * packScale, 0.482, -0.215);
    potionEmeraldParts.push(
      loftS(
        [
          { center: t2Bot, rx: 0.010, ry: 0.010, weights: packWeights },
          { center: t2Bot.clone().add(V(-0.001, 0.014, 0)), rx: 0.019, ry: 0.019, weights: packWeights },
          { center: t2Top, rx: 0.019, ry: 0.019, weights: packWeights },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    chromeParts.push(
      loftS(
        [
          { center: t2Top, rx: 0.022, ry: 0.022, weights: packWeights },
          { center: t2Top.clone().add(V(-0.002, 0.018, 0)), rx: 0.022, ry: 0.022, weights: packWeights },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    for (const hFrac of [0.30, 0.72]) {
      gogglePadParts.push(buildSkinnedTorusRing(0.022 * s, 0.0055 * s, t2Bot.clone().lerp(t2Top, hFrac), Math.PI * 0.5, 0, packWeights, 0.96));
    }
  }
  if (cfg.hasPowerHose) {
    potionParts.push(
      buildCenteredEllipsoid(V(0, 0.402, -0.252), [0.026 * s, 0.026 * s, 0.014 * s], 10, 12, packWeights),
    );
    goldParts.push(
      buildSkinnedTorusRing(0.032 * s, 0.007 * s, V(0, 0.402, -0.250), 0, 0, packWeights, 0.7),
    );
  }

  if (cfg.wingTier > 0 && matCrystalWing) {
    const bladeCount = cfg.wingTier === 1 ? 3 : cfg.wingTier === 2 ? 5 : 7;
    const span = cfg.wingSpanLocal;
    for (const side of [-1, 1] as const) {
      const bRoot = side < 0 ? idx.Wing_Root_L : idx.Wing_Root_R;
      const bMid = side < 0 ? idx.Wing_Mid_L : idx.Wing_Mid_R;
      const bTip = side < 0 ? idx.Wing_Tip_L : idx.Wing_Tip_R;

      const rootPos = V(side * 0.115, 0.450, -0.175);
      const midPos = isUltimate
        ? V(side * (0.115 + span * 0.48), 0.720, -0.228)
        : V(side * (0.115 + span * 0.52), 0.560 + cfg.wingTier * 0.04, -0.215);
      const tipPos = isUltimate
        ? V(side * (0.115 + span * 0.86), 1.025, -0.268)
        : V(side * (0.115 + span), 0.675 + cfg.wingTier * 0.07, -0.245);

      const sparW = (u: number): BoneWeightSample[] => {
        if (u < 0.45) return [{ boneIndex: bRoot, weight: 1 - u / 0.45 }, { boneIndex: bMid, weight: u / 0.45 }];
        return [{ boneIndex: bMid, weight: 1 - (u - 0.45) / 0.55 }, { boneIndex: bTip, weight: (u - 0.45) / 0.55 }];
      };

      cobaltArmorParts.push(
        buildCenteredEllipsoid(rootPos, [0.042 * s, 0.042 * s, 0.038 * s], 12, 12, [{ boneIndex: idx.Spine_02, weight: 0.45 }, { boneIndex: bRoot, weight: 0.55 }]),
        loftS(
          [
            { center: rootPos, rx: 0.024, ry: 0.020, weights: sparW(0.08) },
            { center: midPos, rx: 0.020, ry: 0.017, weights: sparW(0.55) },
            { center: tipPos, rx: 0.008, ry: 0.008, weights: sparW(0.95) },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        loftS(
          [
            { center: rootPos.clone().add(V(0, 0.016, 0.010)), rx: 0.012, ry: 0.010, weights: sparW(0.1) },
            { center: midPos.clone().add(V(0, 0.016, 0.010)), rx: 0.011, ry: 0.009, weights: sparW(0.55) },
            { center: tipPos.clone().add(V(0, 0.008, 0.006)), rx: 0.005, ry: 0.005, weights: sparW(0.95) },
          ],
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );

      for (let b = 0; b < bladeCount; b++) {
        const frac = b / (bladeCount - 1);
        const anchor = rootPos.clone().lerp(midPos, THREE.MathUtils.lerp(0.28, 0.92, 1 - frac * 0.72));
        const outX = isUltimate
          ? side * THREE.MathUtils.lerp(span * 0.92, span * 0.42, frac)
          : side * THREE.MathUtils.lerp(span * 1.15, span * 0.48, frac);
        const outY = isUltimate
          ? THREE.MathUtils.lerp(0.68, 0.06, Math.pow(frac, 1.05))
          : THREE.MathUtils.lerp(0.36 + cfg.wingTier * 0.05, -0.02, Math.pow(frac, 1.1));
        const outZ = THREE.MathUtils.lerp(-0.10, -0.06, frac);
        const bladeTip = rootPos.clone().add(V(outX, outY, outZ));
        const bWidth = THREE.MathUtils.lerp(0.058, 0.036, frac) * (isUltimate ? 1.54 : 1 + cfg.wingTier * 0.14) * s;
        const bThick = (isUltimate ? 0.018 : 0.014) * s;
        const bw = sparW(THREE.MathUtils.clamp(1 - frac * 0.68, 0.15, 0.95));
        crystalWingParts.push(buildCrystalWingBlade(anchor, bladeTip, bWidth, bThick, new THREE.Vector3(0, 0.2, 1), bw));
      }

      if (isUltimate) {
        const arcCurve = new THREE.CatmullRomCurve3([
          V(side * 0.14, 0.46, -0.19),
          V(side * 0.48, 0.72, -0.25),
          V(side * 0.78, 1.08, -0.28),
          V(side * 0.56, 1.24, -0.21),
          V(side * 0.24, 1.14, -0.12),
        ]);
        plasmaRibbonParts.push(
          buildEnergyRibbon(arcCurve, 0.072 * s, 32, () => [{ boneIndex: bMid, weight: 0.65 }, { boneIndex: bTip, weight: 0.35 }], new THREE.Vector3(0, 0, 1)),
        );
        for (const [sx, sy, sz, szR, shH] of [
          [0.74, 1.06, -0.26, 0.022, 0.058],
          [0.82, 0.88, -0.24, 0.018, 0.048],
          [0.68, 0.66, -0.22, 0.015, 0.040],
          [0.58, 1.16, -0.20, 0.014, 0.036],
        ]) {
          crystalWingParts.push(
            buildDiamondSpark(V(side * sx, sy, sz), szR * s, shH * s, [{ boneIndex: bTip, weight: 0.72 }, { boneIndex: bMid, weight: 0.28 }], 0.15, side * 0.35, -side * 0.48),
          );
        }
      }
    }
  }

  if (cfg.haloCount > 0) {
    const haloWeights: BoneWeightSample[] = [
      { boneIndex: idx.Spine_02, weight: 0.72 },
      { boneIndex: idx.Neck, weight: 0.28 },
    ];
    const haloCenter = isUltimate ? V(0, 0.68, -0.26) : V(0, 0.62, -0.24);
    const haloConfigs =
      cfg.haloCount === 1
        ? [{ center: haloCenter, rad: 0.39 * s, tube: 0.0065 * s, rx: -0.12, ry: 0.0, rz: 0.0, nodes: 3, isGold: false }]
        : [
            { center: haloCenter, rad: 0.56 * s, tube: 0.009 * s, rx: -0.06, ry: 0.0, rz: 0.0, nodes: 6, isGold: false },
            { center: haloCenter, rad: 0.49 * s, tube: 0.0075 * s, rx: -0.16, ry: 0.24, rz: 0.16, nodes: 4, isGold: true },
            { center: haloCenter, rad: 0.43 * s, tube: 0.0068 * s, rx: 0.16, ry: -0.26, rz: -0.18, nodes: 4, isGold: false },
          ];
    for (const hc of haloConfigs) {
      (hc.isGold && matGoldGlow ? goldGlowParts : holoGlowParts).push(
        buildSkinnedTorusRing(hc.rad, hc.tube, hc.center, hc.rx, hc.ry, haloWeights, 1.0, Math.PI * 2, hc.rz),
      );
      const eul = new THREE.Euler(hc.rx, hc.ry, hc.rz);
      for (let n = 0; n < hc.nodes; n++) {
        const ang = (n / hc.nodes) * Math.PI * 2 + 0.4;
        const p = new THREE.Vector3(Math.cos(ang) * hc.rad, Math.sin(ang) * hc.rad, 0).applyEuler(eul).add(hc.center);
        if (isUltimate) {
          (hc.isGold ? holoGlowParts : goldGlowParts).push(
            buildDiamondSpark(p, 0.018 * s, 0.032 * s, haloWeights, hc.rx, hc.ry, ang),
          );
        } else {
          goldParts.push(buildCenteredEllipsoid(p, [0.015 * s, 0.015 * s, 0.015 * s], 8, 8, haloWeights));
        }
      }
    }

    if (isUltimate && matHaloDisc) {
      const discGeo = new THREE.CircleGeometry(0.58 * s, 64);
      discGeo.translate(haloCenter.x, haloCenter.y, haloCenter.z - 0.02 * s);
      haloDiscParts.push(skinStaticGeometry(discGeo, haloWeights));
    }
  }

  if (isUltimate) {
    const groundW: BoneWeightSample[] = [
      { boneIndex: idx.Root, weight: 0.84 },
      { boneIndex: idx.Pelvis, weight: 0.16 },
    ];
    if (matArcaneGround) {
      const circleGeo = new THREE.CircleGeometry(0.58 * s, 72);
      circleGeo.rotateX(-Math.PI / 2);
      circleGeo.translate(0, 0.024 * s, 0.01 * s);
      arcaneGroundParts.push(skinStaticGeometry(circleGeo, groundW));
    }
    holoGlowParts.push(
      buildSkinnedTorusRing(0.54 * s, 0.008 * s, V(0, 0.028, 0.01), Math.PI / 2, 0, groundW, 1.0),
    );
    goldGlowParts.push(
      buildSkinnedTorusRing(0.49 * s, 0.006 * s, V(0, 0.034, 0.01), Math.PI / 2, 0, groundW, 1.0),
    );

    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.25;
      const rad = i % 2 === 0 ? 0.50 : 0.42;
      const py = 0.08 + (i % 4) * 0.11;
      const spPos = V(Math.cos(a) * rad, py, Math.sin(a) * rad - 0.02);
      (i % 2 === 0 ? holoGlowParts : goldGlowParts).push(
        buildDiamondSpark(spPos, (i % 2 === 0 ? 0.016 : 0.013) * s, (i % 2 === 0 ? 0.034 : 0.026) * s, groundW, 0.15, a, 0),
      );
    }

    const ribbonDefs: Array<{ pts: Array<[number, number, number]>; w: number; axis: [number, number, number] }> = [
      {
        pts: [
          [-0.42, 0.08, 0.20],
          [-0.50, 0.26, -0.04],
          [-0.32, 0.50, -0.34],
          [0.08, 0.72, -0.38],
          [0.44, 0.90, -0.18],
          [0.34, 1.08, 0.06],
        ],
        w: 0.068,
        axis: [0, 0.4, 1],
      },
      {
        pts: [
          [0.46, 0.10, 0.16],
          [0.52, 0.30, -0.12],
          [0.24, 0.52, -0.44],
          [-0.22, 0.68, -0.38],
          [-0.48, 0.88, -0.12],
          [-0.32, 1.10, 0.08],
        ],
        w: 0.064,
        axis: [0, 0.4, 1],
      },
      {
        pts: [
          [-0.38, 0.18, -0.28],
          [-0.44, 0.38, -0.44],
          [-0.14, 0.62, -0.46],
          [0.28, 0.76, -0.38],
          [0.52, 0.54, -0.14],
          [0.42, 0.26, 0.16],
        ],
        w: 0.056,
        axis: [0, 1, 0.3],
      },
    ];
    for (const rd of ribbonDefs) {
      const c = new THREE.CatmullRomCurve3(rd.pts.map(([x, y, z]) => V(x, y, z)));
      plasmaRibbonParts.push(
        buildEnergyRibbon(c, rd.w * s, 40, bodySpineWeights, new THREE.Vector3(...rd.axis)),
      );
    }

    for (const [fx, fy, fz, rad, h, isGold] of [
      [-0.46, 0.58, 0.14, 0.018, 0.036, true],
      [0.48, 0.66, 0.10, 0.018, 0.036, false],
      [-0.38, 0.86, 0.18, 0.015, 0.030, false],
      [0.36, 0.94, 0.14, 0.015, 0.030, true],
      [0.02, 0.36, -0.50, 0.018, 0.036, false],
      [-0.16, 0.44, -0.46, 0.014, 0.028, true],
      [0.16, 0.48, -0.44, 0.014, 0.028, false],
    ] as Array<[number, number, number, number, number, boolean]>) {
      (isGold ? goldGlowParts : holoGlowParts).push(
        buildDiamondSpark(V(fx, fy, fz), rad * s, h * s, [{ boneIndex: idx.Spine_02, weight: 0.68 }, { boneIndex: idx.Pelvis, weight: 0.32 }], 0.2, 0.5, 0.15),
      );
    }
  }

  skinParts.push(
    loftS(
      [
        { center: V(0.000, 0.264, -0.025), rx: 0.094, ry: 0.088, forward: V(0, -0.12, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.90 }, { boneIndex: idx.Tail_01, weight: 0.10 }] },
        { center: V(0.000, 0.255, -0.095), rx: 0.082, ry: 0.079, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.75 }, { boneIndex: idx.Tail_01, weight: 0.25 }] },
        { center: V(0.000, 0.246, -0.155), rx: 0.068, ry: 0.068, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.55 }, { boneIndex: idx.Tail_01, weight: 0.45 }] },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );

  const tailControlPts = [
    V(0.000, 0.264, -0.015),
    V(0.000, 0.254, -0.092),
    V(0.000, 0.242, -0.165),
    V(0.000, 0.232, -0.252),
    V(0.000, 0.248, -0.342),
    V(0.000, 0.310, -0.405),
    V(0.000, 0.388, -0.400),
    V(0.000, 0.432, -0.342),
    V(0.000, 0.400, -0.294),
    V(0.000, 0.346, -0.304),
    V(0.000, 0.324, -0.340),
    V(0.000, 0.346, -0.358),
  ];
  const tailCurve = new THREE.CatmullRomCurve3(tailControlPts);
  const tailSlices = 68;
  const tailRings = [];

  for (let i = 0; i <= tailSlices; i++) {
    const t = i / tailSlices;
    const pt = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t).normalize();
    const outerUp = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(1, 0, 0)).normalize();
    if (outerUp.lengthSq() < 1e-4) outerUp.set(0, 1, 0);

    const rootBonus = Math.pow(Math.max(0, 1 - t / 0.22), 1.4) * 0.022 * s;
    const baseR = THREE.MathUtils.lerp(0.064, 0.015, Math.pow(t, 0.85)) * s + rootBonus;
    const ribFade = THREE.MathUtils.smoothstep(t, 0.14, 0.28);
    const ribPulse = 1 + Math.sin(t * Math.PI * 32) * 0.038 * ribFade;
    const r = baseR * ribPulse;

    let w: BoneWeightSample[];
    if (t < 0.24) {
      const b = t / 0.24;
      w = [{ boneIndex: idx.Pelvis, weight: (1 - b) * 0.72 + 0.10 }, { boneIndex: idx.Tail_01, weight: 0.18 + b * 0.72 }];
    } else if (t < 0.54) {
      const b = (t - 0.24) / 0.30;
      w = [{ boneIndex: idx.Tail_01, weight: 1 - b }, { boneIndex: idx.Tail_02, weight: b }];
    } else if (t < 0.82) {
      const b = (t - 0.54) / 0.28;
      w = [{ boneIndex: idx.Tail_02, weight: 1 - b }, { boneIndex: idx.Tail_03, weight: b }];
    } else {
      const b = (t - 0.82) / 0.18;
      w = [{ boneIndex: idx.Tail_03, weight: 1 - b }, { boneIndex: idx.Tail_Tip, weight: b }];
    }

    tailRings.push({
      center: pt,
      rx: r * 0.92,
      ry: r * 1.06,
      forward: tangent,
      up: outerUp,
      profile: (theta: number) => 1 + Math.max(0, Math.sin(theta)) * 0.10 * ribFade,
      weights: w,
    });
  }
  tailParts.push(buildLoftedMesh(tailRings, { radialSegments: 22, capStart: true, capEnd: true }));

  const beadCount = 18;
  for (let bIdx = 1; bIdx <= beadCount; bIdx++) {
    const t = THREE.MathUtils.lerp(0.22, 0.88, (bIdx - 1) / (beadCount - 1));
    const pt = tailCurve.getPoint(t);
    let outerDir: THREE.Vector3;
    if (t < 0.32) {
      outerDir = new THREE.Vector3(0, 1, -0.30).normalize();
    } else {
      const coilCore = V(0.000, 0.338, -0.342);
      outerDir = pt.clone().sub(coilCore).normalize();
    }
    const baseR = THREE.MathUtils.lerp(0.064, 0.015, Math.pow(t, 0.85)) * s;
    const beadCenter = pt.clone().addScaledVector(outerDir, baseR * 0.94);
    const beadRadius = baseR * (0.25 + cfg.crestTier * 0.018);
    const w = tailRings[Math.min(tailSlices, Math.round(t * tailSlices))].weights;
    const beadGeo = new THREE.SphereGeometry(beadRadius, 8, 8);
    beadGeo.scale(0.75, 1.32, 1.05);
    const bQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outerDir);
    beadGeo.applyQuaternion(bQuat);
    beadGeo.translate(beadCenter.x, beadCenter.y, beadCenter.z);
    crestParts.push(skinStaticGeometry(beadGeo, w));
  }

  const rootGroup = new THREE.Group();
  rootGroup.name = `${cfg.displayName}_${cfg.stageName}`;
  rootGroup.add(rootBone);

  const attachMesh = (name: string, parts: THREE.BufferGeometry[], mat: THREE.Material | null) => {
    if (parts.length === 0 || !mat) return;
    const merged = mergeSkinnedGeometries(parts);
    const m = new THREE.SkinnedMesh(merged, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.bind(skeleton);
    rootGroup.add(m);
  };

  attachMesh('Chameleon_Emerald_Body_Mesh', skinParts, matSkin);
  attachMesh('Chameleon_Chartreuse_Belly_Mesh', bellyParts, matBelly);
  attachMesh('Chameleon_Teal_Crests_Mesh', crestParts, matCrestCyan);
  attachMesh('Chameleon_Striped_Tail_Mesh', tailParts, matTail);
  attachMesh('Chameleon_Eye_Turrets_Mesh', turretParts, matTurret);
  attachMesh('Chameleon_Eyes_Mesh', eyeParts, matEye);

  const eyelidMesh = makeEyelidMesh();
  eyelidMesh.castShadow = true;
  eyelidMesh.receiveShadow = true;
  eyelidMesh.bind(skeleton);
  rootGroup.add(eyelidMesh);

  attachMesh('Chameleon_Mouth_Mesh', mouthParts, matMouth);
  attachMesh('Chameleon_Lab_Coat_Mesh', coatParts, matCoat);
  attachMesh('Chameleon_Coat_Lining_Mesh', coatInnerParts, matCoatInterior);
  attachMesh('Chameleon_Cyan_Shirt_Mesh', shirtParts, matShirtCyan);
  attachMesh('Chameleon_Navy_Shorts_Mesh', pantsParts, matPantsNavy);
  attachMesh('Chameleon_Cobalt_Armor_Mesh', cobaltArmorParts, matCobaltArmor);
  attachMesh('Chameleon_Goggle_Strap_Gasket_Mesh', gogglePadParts, matGogglePad);
  attachMesh('Chameleon_Backpack_Mesh', packParts, matBackpack);
  attachMesh('Chameleon_Chrome_Hardware_Mesh', chromeParts, matChrome);
  attachMesh('Chameleon_Goggle_Lenses_Mesh', lensParts, matGoggleLens);
  attachMesh('Chameleon_Flask_Glass_Mesh', glassFlaskParts, matGlassFlask);
  attachMesh('Chameleon_Test_Tube_Mesh', potionParts, matPotion);
  attachMesh('Chameleon_Emerald_Vial_Mesh', potionEmeraldParts, matPotionEmerald);
  attachMesh('Chameleon_Gold_Details_Mesh', goldParts, matGold);
  attachMesh('Chameleon_Crystal_Wings_Mesh', crystalWingParts, matCrystalWing);
  attachMesh('Chameleon_Science_Tablet_Face_Mesh', tabletFaceParts, matTabletScreen);
  attachMesh('Chameleon_Holo_Glow_Mesh', holoGlowParts, matHoloGlow);
  attachMesh('Chameleon_Holo_Beam_Mesh', holoBeamParts, matHoloBeam);
  attachMesh('Chameleon_Gold_Glow_Mesh', goldGlowParts, matGoldGlow);
  attachMesh('Chameleon_Plasma_Ribbons_Mesh', plasmaRibbonParts, matPlasmaRibbon);
  attachMesh('Chameleon_Arcane_Ground_Mesh', arcaneGroundParts, matArcaneGround);
  attachMesh('Chameleon_Halo_Disc_Mesh', haloDiscParts, matHaloDisc);

  const pelvisBase = worldPos.Pelvis.clone();
  const qTrack = (boneName: ChameleonBoneName, times: number[], eulerXYZ: Array<[number, number, number]>) => {
    const vals: number[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const [rx, ry, rz] of eulerXYZ) {
      e.set(rx, ry, rz, 'XYZ');
      q.setFromEuler(e);
      vals.push(q.x, q.y, q.z, q.w);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
  };
  const posTrack = (boneName: ChameleonBoneName, times: number[], offsets: Array<[number, number, number]>, base: THREE.Vector3) => {
    const vals: number[] = [];
    for (const [ox, oy, oz] of offsets) {
      vals.push(base.x + ox * s, base.y + oy * s, base.z + oz * s);
    }
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, vals);
  };

  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      posTrack('Pelvis', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.012, 0], [0, 0, 0]], pelvisBase),
      qTrack('Spine_02', [0, 1.2, 2.4], [[0, 0, 0], [-0.035, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [0.03, 0.07, 0.04], [0.02, -0.06, -0.03], [0, 0, 0]]),
      qTrack('Tail_01', [0, 1.2, 2.4], [[0, 0, 0], [0.03, 0.07, 0.02], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 1.2, 2.4], [[0, 0, 0], [0, 0, -0.05], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 1.2, 2.4], [[0, 0, 0], [-0.06, 0, 0.06], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.04, -0.04], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 1.2, 2.4], [[0, 0, 0], [0, -0.04, 0.04], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Blink', 2.2, [
      new THREE.NumberKeyframeTrack('Chameleon_Lashes_Eyelids_Mesh.morphTargetInfluences[Blink]', [0, 0.85, 0.94, 1.03, 2.2], [0, 0, 1, 0, 0]),
    ]),
    new THREE.AnimationClip('Head_Look', 2.8, [
      qTrack('Neck', [0, 0.7, 1.4, 2.1, 2.8], [[0, 0, 0], [0.04, 0.22, 0], [0, 0, 0], [0.03, -0.22, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.7, 1.4, 2.1, 2.8], [[0, 0, 0], [0.06, 0.28, 0.12], [0, 0, 0], [0.05, -0.28, -0.12], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Tail_Sway', 1.8, [
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.04, 0.11, 0.03], [0, 0, 0], [-0.04, -0.11, -0.03], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.06, 0.15, 0.04], [0, 0, 0], [-0.05, -0.15, -0.04], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      posTrack('Pelvis', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.034, 0], [0, 0, 0], [0, 0.026, 0], [0, 0, 0]], pelvisBase),
      qTrack('Wing_Root_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, -0.16, -0.28], [0, 0.08, 0.06], [0, -0.12, -0.22], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.16, 0.28], [0, -0.08, -0.06], [0, 0.12, 0.22], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, -0.32], [0, 0, 0.06], [0, 0, -0.26], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.14, 0, 0.30], [0, 0, -0.05], [-0.12, 0, 0.24], [0, 0, 0]]),
      qTrack('Head', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.07, 0, 0], [0, 0, 0], [-0.05, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.4, [
      qTrack('Wing_Root_L', [0, 0.7, 1.4], [[0, 0, 0], [0, 0.26, 0.10], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.7, 1.4], [[0, 0, 0], [0, -0.26, -0.10], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.7, 1.4], [[0, 0, 0], [0.08, 0.12, 0.12], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.7, 1.4], [[0, 0, 0], [0.08, -0.12, -0.12], [0, 0, 0]]),
      qTrack('Head', [0, 0.7, 1.4], [[0, 0, 0], [0.06, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.4, [
      posTrack('Pelvis', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0.075, 0], [0, 0, 0], [0, 0.055, 0], [0, 0, 0]], pelvisBase),
      qTrack('Head', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.10, 0.12, 0.08], [0, 0, 0], [-0.08, -0.12, -0.08], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.18, 0, 0], [0.02, 0, 0], [0.15, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0, -0.30], [0, 0, 0.05], [0, 0, -0.24], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.14, 0, 0.30], [0, 0, -0.05], [-0.12, 0, 0.24], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, -0.12, -0.22], [0, 0.04, 0.04], [0, -0.10, -0.18], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0.12, 0.22], [0, -0.04, -0.04], [0, 0.10, 0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.08, 0.15, 0.04], [0, -0.14, 0], [0.07, 0.12, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.5, [
      qTrack('Spine_02', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.16, 0, 0], [0.04, 0, 0], [0.14, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.14, 0, 0], [0.02, 0, 0], [0.12, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.32, 0.56, 0.80, 1.04, 1.28, 1.5], [[0, 0, 0], [0.24, 0, 0], [0.02, 0, 0], [0.20, 0, 0], [0.02, 0, 0], [0.16, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.0, [
      qTrack('Hind_Leg_L', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [-0.28, 0, 0], [0, 0, 0], [0.24, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.24, 0, 0], [0, 0, 0], [-0.28, 0, 0], [0, 0, 0]]),
      qTrack('Pelvis', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0, 0, 0.05], [0, 0, 0], [0, 0, -0.05], [0, 0, 0]]),
      qTrack('Head', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.05, 0, 0], [0, 0, 0], [0.05, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 1.8, [
      qTrack('Spine_02', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.12, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.16, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0.20, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
      qTrack('Wing_Root_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, -0.18, -0.32], [0, -0.09, -0.16], [0, 0, 0]]),
      qTrack('Wing_Root_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0.18, 0.32], [0, 0.09, 0.16], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0, -0.32], [0, 0, -0.16], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.14, 0, 0.32], [-0.07, 0, 0.16], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerChameleonStageEntry(stageKey: ChameleonStageKey) {
  const cfg = CHAMELEON_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildChameleonStage(cfg);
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
            requiredBones: [...CHAMELEON_BONE_NAMES],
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
        petId: 'pet_chameleon_ipas',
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
        pipelineVersion: 'v3.5.0-chameleon-evolution',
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

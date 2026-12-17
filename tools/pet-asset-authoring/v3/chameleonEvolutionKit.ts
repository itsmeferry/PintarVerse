import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeChameleonScaleTextures,
  bakeChameleonTailCoilTextures,
  bakeLabCoatFabricTextures,
  bakeChameleonBackpackTextures,
  bakeChameleonEyeTextures,
  bakeGoldArmorTextures,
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
export type ChameleonStageKey = 'starter';

export interface ChameleonStageConfig {
  key: ChameleonStageKey;
  stageNum: 1;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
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
    shotDistanceMul: 2.54,
  },
};

function makeChameleonSkeleton(s: number) {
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

  // Rear-directed coiled chameleon tail skeleton anchored cleanly inside Pelvis spine (-Z)
  setLocal('Tail_01', 'Pelvis', 0, 0.022, -0.062);
  setLocal('Tail_02', 'Tail_01', 0, -0.014, -0.145);
  setLocal('Tail_03', 'Tail_02', 0, 0.112, -0.165);
  setLocal('Tail_Tip', 'Tail_03', 0, 0.048, 0.055);

  // Arms anchored cleanly inside sleeve cuffs
  setLocal('Front_Leg_L', 'Spine_02', -0.165, -0.03, 0.015);
  setLocal('Front_Leg_R', 'Spine_02', 0.165, -0.03, 0.015);

  // Upright bipedal chameleon legs
  setLocal('Hind_Leg_L', 'Pelvis', -0.102, -0.05, 0.012);
  setLocal('Hind_Leg_R', 'Pelvis', 0.102, -0.05, 0.012);

  // Dorsal/backpack mounts for shared pipeline rig clips
  setLocal('Wing_Root_L', 'Spine_02', -0.09, 0.01, -0.13);
  setLocal('Wing_Mid_L', 'Wing_Root_L', -0.05, 0.02, -0.05);
  setLocal('Wing_Tip_L', 'Wing_Mid_L', -0.05, 0.02, -0.04);
  setLocal('Wing_Root_R', 'Spine_02', 0.09, 0.01, -0.13);
  setLocal('Wing_Mid_R', 'Wing_Root_R', 0.05, 0.02, -0.05);
  setLocal('Wing_Tip_R', 'Wing_Mid_R', 0.05, 0.02, -0.04);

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
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(majorRadius, tubeRadius, 18, 42, arcRad);
  geo.scale(1, 1, scaleZ);
  geo.rotateX(tiltX);
  geo.rotateY(tiltY);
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
    if (angFromBack < 38 && v > 0.44) {
      const archBell = Math.pow(Math.cos((angFromBack / 38) * Math.PI * 0.5), 1.45);
      const lowFrac = (v - 0.44) / 0.56;
      const scaleRef = rows[0].y / 0.494;
      ventLift = archBell * lowFrac * 0.098 * scaleRef;
      ventFlare = archBell * lowFrac * 0.010 * scaleRef;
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

/**
 * Helper to create a curved articulated finger/toe segment with smooth knuckle taper
 */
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

export function buildChameleonStage(cfg: ChameleonStageConfig) {
  const s = cfg.bodyScale;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x * s, y * s, z * s);

  const { rootBone, skeleton, idx, worldPos } = makeChameleonSkeleton(s);

  const skinTex = bakeChameleonScaleTextures(512, 'emerald_skin');
  const bellyTex = bakeChameleonScaleTextures(512, 'chartreuse_belly');
  const tailTex = bakeChameleonTailCoilTextures(512);
  const coatTex = bakeLabCoatFabricTextures(512, false);
  const packTex = bakeChameleonBackpackTextures(512);
  const eyeTex = bakeChameleonEyeTextures(512);
  const goldTex = bakeGoldArmorTextures(256);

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
    color: '#06B6D4',
    roughness: 0.40,
    metalness: 0.08,
    emissive: '#0891B2',
    emissiveIntensity: 0.14,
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
    name: 'Chameleon_White_LabCoat',
    map: coatTex.map,
    normalMap: coatTex.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: coatTex.roughnessMap,
    roughness: 0.72,
    metalness: 0.02,
  });

  const matCoatInterior = new THREE.MeshStandardMaterial({
    name: 'Chameleon_LabCoat_InnerShadow',
    color: '#CBD5E1',
    roughness: 0.85,
    metalness: 0.0,
  });

  const matShirtCyan = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Science_Shirt_Cyan',
    color: '#0EA5E9',
    roughness: 0.54,
    metalness: 0.04,
  });

  const matPantsNavy = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Explorer_Pants',
    color: '#0F172A',
    roughness: 0.62,
    metalness: 0.06,
  });

  const matGogglePad = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Goggle_Rubber_Pad',
    color: '#1E293B',
    roughness: 0.76,
    metalness: 0.05,
  });

  const matBackpack = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Science_Backpack',
    map: packTex.map,
    normalMap: packTex.normalMap,
    normalScale: new THREE.Vector2(0.38, 0.38),
    roughnessMap: packTex.roughnessMap,
    roughness: 0.58,
    metalness: 0.08,
  });

  const matChrome = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Chrome_Metal',
    color: '#E2E8F0',
    roughness: 0.20,
    metalness: 0.86,
  });

  const matGoggleLens = new THREE.MeshPhysicalMaterial({
    name: 'Chameleon_Goggle_Lens',
    color: '#7DD3FC',
    emissive: '#0284C7',
    emissiveIntensity: 0.22,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });

  const matPotion = new THREE.MeshPhysicalMaterial({
    name: 'Chameleon_Glowing_Potion',
    color: '#67E8F9',
    emissive: '#06B6D4',
    emissiveIntensity: 0.45,
    roughness: 0.12,
    metalness: 0.04,
    clearcoat: 0.85,
  });

  const matGold = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Gold_Trim',
    map: goldTex.map,
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.85,
  });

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
  const gogglePadParts: THREE.BufferGeometry[] = [];
  const packParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];
  const potionParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];

  const bodySpineWeights = (p: THREE.Vector3): BoneWeightSample[] => {
    const y = p.y / s;
    const tPelvis = THREE.MathUtils.clamp(1 - (y - 0.18) / 0.16, 0, 1);
    const tS1 = THREE.MathUtils.clamp(1 - Math.abs(y - 0.34) / 0.16, 0, 1);
    const tS2 = THREE.MathUtils.clamp(1 - Math.abs(y - 0.45) / 0.14, 0, 1);
    const tNeck = THREE.MathUtils.clamp((y - 0.48) / 0.14, 0, 1);
    return [
      { boneIndex: idx.Pelvis, weight: tPelvis * 0.8 + 0.08 },
      { boneIndex: idx.Spine_01, weight: tS1 + 0.15 },
      { boneIndex: idx.Spine_02, weight: tS2 + 0.12 },
      { boneIndex: idx.Neck, weight: tNeck },
    ];
  };

  const headBlendWeights = (p: THREE.Vector3): BoneWeightSample[] => {
    const y = p.y / s;
    const tNeck = THREE.MathUtils.clamp(1 - (y - 0.50) / 0.14, 0.08, 0.45);
    return [
      { boneIndex: idx.Head, weight: 1 - tNeck },
      { boneIndex: idx.Neck, weight: tNeck },
    ];
  };

  // 1. Torso, Neck Collar & Flush Contoured Belly Plastron
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.215, 0.000), rx: 0.148, ry: 0.128, weights: [{ boneIndex: idx.Pelvis, weight: 0.85 }, { boneIndex: idx.Spine_01, weight: 0.15 }] },
        { center: V(0, 0.290, 0.005), rx: 0.166, ry: 0.143, weights: [{ boneIndex: idx.Pelvis, weight: 0.42 }, { boneIndex: idx.Spine_01, weight: 0.58 }] },
        { center: V(0, 0.370, 0.010), rx: 0.160, ry: 0.140, weights: [{ boneIndex: idx.Spine_01, weight: 0.52 }, { boneIndex: idx.Spine_02, weight: 0.48 }] },
        { center: V(0, 0.445, 0.012), rx: 0.140, ry: 0.123, weights: [{ boneIndex: idx.Spine_02, weight: 0.66 }, { boneIndex: idx.Neck, weight: 0.34 }] },
        { center: V(0, 0.515, 0.018), rx: 0.106, ry: 0.098, weights: [{ boneIndex: idx.Neck, weight: 0.62 }, { boneIndex: idx.Head, weight: 0.38 }] },
        { center: V(0, 0.575, 0.022), rx: 0.112, ry: 0.104, weights: [{ boneIndex: idx.Neck, weight: 0.32 }, { boneIndex: idx.Head, weight: 0.68 }] },
      ],
      { radialSegments: 28, capStart: true, capEnd: true },
    ),
  );

  // Flush segmented chartreuse belly plastron contoured smoothly to front torso
  bellyParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.268, 0.126), rx: 0.066, ry: 0.024, weights: bodySpineWeights(V(0, 0.268, 0.126)) },
        { center: V(0, 0.312, 0.133), rx: 0.082, ry: 0.026, weights: bodySpineWeights(V(0, 0.312, 0.133)) },
        { center: V(0, 0.358, 0.132), rx: 0.078, ry: 0.025, weights: bodySpineWeights(V(0, 0.358, 0.132)) },
        { center: V(0, 0.400, 0.122), rx: 0.056, ry: 0.023, weights: bodySpineWeights(V(0, 0.400, 0.122)) },
      ],
      { radialSegments: 18, capStart: true, capEnd: true },
    ),
  );

  // Crisp cyan science shirt collar & upper chest bib
  shirtParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.402, 0.022), rx: 0.134, ry: 0.126, weights: [{ boneIndex: idx.Spine_02, weight: 0.72 }, { boneIndex: idx.Neck, weight: 0.28 }] },
        { center: V(0, 0.465, 0.018), rx: 0.124, ry: 0.114, weights: [{ boneIndex: idx.Spine_02, weight: 0.42 }, { boneIndex: idx.Neck, weight: 0.58 }] },
        { center: V(0, 0.506, 0.020), rx: 0.114, ry: 0.106, weights: [{ boneIndex: idx.Neck, weight: 0.72 }, { boneIndex: idx.Head, weight: 0.28 }] },
      ],
      { radialSegments: 24, capStart: true, capEnd: true },
    ),
    // Rolled cyan crew neckline rim
    buildSkinnedTorusRing(0.110 * s, 0.012 * s, V(0, 0.504, 0.020), Math.PI * 0.5 - 0.10, 0, [{ boneIndex: idx.Neck, weight: 0.72 }, { boneIndex: idx.Head, weight: 0.28 }], 0.94),
  );

  // Compact gold & cyan science atom lapel badge on right chest
  goldParts.push(
    buildCenteredEllipsoid(V(0.066, 0.432, 0.142), [0.016 * s, 0.016 * s, 0.008 * s], 10, 12, [
      { boneIndex: idx.Spine_02, weight: 0.85 },
      { boneIndex: idx.Neck, weight: 0.15 },
    ]),
  );

  // 2. Head Dome, Muzzle, Lower Jaw, Casque Crest & Organic Cheek Fins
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

  // Broad smooth chameleon muzzle + twin nostril bumps
  skinParts.push(
    buildLoftedMesh(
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

  // Clean tucked chartreuse chin & warm happy smile crease (zero cheek-corner artifacts!)
  const jawWeights: BoneWeightSample[] = [
    { boneIndex: idx.Jaw, weight: 0.78 },
    { boneIndex: idx.Head, weight: 0.22 },
  ];
  bellyParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.524, 0.090), rx: 0.114, ry: 0.024, weights: jawWeights },
        { center: V(0, 0.528, 0.142), rx: 0.082, ry: 0.018, weights: jawWeights },
        { center: V(0, 0.534, 0.178), rx: 0.048, ry: 0.012, weights: jawWeights },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );
  mouthParts.push(
    buildLoftedMesh(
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
  // Streamlined Dorsal Chameleon Casque Crest (smooth curved organic dorsal ridge)
  const crestAnchorWeights: BoneWeightSample[] = [
    { boneIndex: idx.Head, weight: 0.94 },
    { boneIndex: idx.Neck, weight: 0.06 },
  ];
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.785, 0.045), rx: 0.076, ry: 0.058, weights: crestAnchorWeights },
        { center: V(0, 0.842, -0.025), rx: 0.054, ry: 0.062, weights: crestAnchorWeights },
        { center: V(0, 0.884, -0.098), rx: 0.034, ry: 0.050, weights: crestAnchorWeights },
        { center: V(0, 0.892, -0.156), rx: 0.018, ry: 0.030, weights: crestAnchorWeights },
        { center: V(0, 0.876, -0.186), rx: 0.008, ry: 0.012, weights: crestAnchorWeights },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );
  // 3 stepped sculpted cyan dorsal fin spines blended along crest spine
  for (const sp of [
    { base: [0, 0.832, 0.005], tip: [0, 0.928, -0.018], r: 0.028 },
    { base: [0, 0.870, -0.068], tip: [0, 0.955, -0.102], r: 0.026 },
    { base: [0, 0.876, -0.135], tip: [0, 0.928, -0.182], r: 0.020 },
  ]) {
    crestParts.push(
      buildLoftedMesh(
        [
          { center: V(sp.base[0], sp.base[1], sp.base[2]), rx: sp.r * 0.65, ry: sp.r, weights: crestAnchorWeights },
          { center: V((sp.base[0] + sp.tip[0]) * 0.5, (sp.base[1] + sp.tip[1]) * 0.5, (sp.base[2] + sp.tip[2]) * 0.5), rx: sp.r * 0.42, ry: sp.r * 0.58, weights: crestAnchorWeights },
          { center: V(sp.tip[0], sp.tip[1], sp.tip[2]), rx: sp.r * 0.12, ry: sp.r * 0.14, weights: crestAnchorWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }

  // Organic Cheek & Temple Fins smoothly blended into head temples
  for (const side of [-1, 1] as const) {
    skinParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.175, 0.632, 0.018), rx: 0.056, ry: 0.054, weights: crestAnchorWeights },
          { center: V(side * 0.244, 0.650, -0.032), rx: 0.036, ry: 0.034, weights: crestAnchorWeights },
          { center: V(side * 0.288, 0.675, -0.082), rx: 0.012, ry: 0.012, weights: crestAnchorWeights },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
    );
    crestParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.172, 0.692, -0.012), rx: 0.038, ry: 0.036, weights: crestAnchorWeights },
          { center: V(side * 0.236, 0.732, -0.062), rx: 0.022, ry: 0.022, weights: crestAnchorWeights },
          { center: V(side * 0.272, 0.764, -0.106), rx: 0.007, ry: 0.008, weights: crestAnchorWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }

  // 3. Unified Chameleon Conical Eye Turrets & Tightly Fitted Blink Morph Eyelids
  const headOnlyWeights: BoneWeightSample[] = [{ boneIndex: idx.Head, weight: 1.0 }];
  for (const side of [-1, 1] as const) {
    const ec = V(side * 0.132, 0.674, 0.156);
    const eyeYaw = side * 0.16;
    const eyeDir = new THREE.Vector3(Math.sin(eyeYaw), 0.02, Math.cos(eyeYaw)).normalize();
    const ecBase = ec.clone().addScaledVector(eyeDir, -0.096 * s);
    // Deep flared conical eye turret emerging smoothly from scaled skull socket
    turretParts.push(
      buildLoftedMesh(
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
      const rNorm = Math.hypot(lx / rxE, ly / ryE);
      const backPush = lz < 0 ? 1 + (-lz / rzE) * 1.15 : 1;
      const scale = rNorm > 1e-4 ? Math.min(1.4, rNorm * backPush) / rNorm : 1;
      const u = 0.5 + (lx / rxE) * 0.42 * scale;
      const v = 0.5 - (ly / ryE) * 0.42 * scale;
      eUv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    }
    eUv.needsUpdate = true;
    eyeParts.push(skinStaticGeometry(eyeGeo, headOnlyWeights));
  }

  const makeEyelidMesh = () => {
    const baseParts: THREE.BufferGeometry[] = [];
    const blinkParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1] as const) {
      const cy = 0.674 * s;
      const cz = 0.156 * s;
      const cx = side * 0.132 * s;
      const rEye = 0.080 * s;

      const mkArc = (yMul: number, thick: number) => {
        const pts: Array<{ center: THREE.Vector3; rx: number; ry: number; weights: BoneWeightSample[] }> = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12;
          const phi = THREE.MathUtils.lerp(-0.92, 0.92, u);
          const lx = Math.sin(phi) * rEye * 0.95;
          const ly = yMul * Math.cos(phi) * rEye * 0.95;
          const lz = Math.sqrt(Math.max(0.0001, rEye * rEye * 0.92 - lx * lx - ly * ly)) * 0.87 + 0.002 * s;
          const taper = Math.sin(u * Math.PI);
          const rTube = (0.002 + taper * thick) * s;
          pts.push({
            center: new THREE.Vector3(cx + lx, cy + ly, cz + lz),
            rx: rTube,
            ry: rTube,
            weights: headOnlyWeights,
          });
        }
        return buildLoftedMesh(pts, { radialSegments: 10, capStart: true, capEnd: true });
      };

      baseParts.push(mkArc(0.94, 0.008), mkArc(-0.94, 0.004));
      blinkParts.push(mkArc(0.09, 0.013), mkArc(-0.09, 0.013));
    }

    const baseGeo = mergeSkinnedGeometries(baseParts);
    const closedGeo = mergeSkinnedGeometries(blinkParts);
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

  // 4. Anatomically Seated Explorer Science Goggles (Contoured Gasket + Machined Barrels + Woven Flat Strap!)
  const browNormals: Record<string, { surf: THREE.Vector3; nVec: THREE.Vector3; rightVec: THREE.Vector3 }> = {};
  for (const side of [-1, 1] as const) {
    // Ray along forehead dome above each eye turret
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

    // A. Dark soft-rubber brow cushion gasket embedded cleanly into skull surface (zero air gap!)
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

    // B. Machined chrome stepped goggle barrel sleeve + outer beveled bezel rim
    chromeParts.push(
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

    // C. Recessed curved sapphire lens seated smoothly inside chrome bezel
    const lensCenter = surf.clone().addScaledVector(nVec, 0.022 * s);
    const lensGeo = new THREE.SphereGeometry(0.052 * s, 22, 16);
    lensGeo.scale(1.0, 0.94, 0.34);
    const lQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
    lensGeo.applyQuaternion(lQuat);
    lensGeo.translate(lensCenter.x, lensCenter.y, lensCenter.z);
    lensParts.push(skinStaticGeometry(lensGeo, headOnlyWeights));

    // D. Side chrome strap-lug bracket & brass pivot screw embedded tightly into goggle barrel
    const lugPos = surf.clone().addScaledVector(nVec, 0.006 * s).addScaledVector(rightVec, side * 0.059 * s);
    chromeParts.push(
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

  // Curved chrome + dark-rubber nose bridge joining both goggle cups snugly above brow
  const leftCup = browNormals['-1'];
  const rightCup = browNormals['1'];
  const leftBridge = leftCup.surf.clone().addScaledVector(leftCup.nVec, 0.018 * s).addScaledVector(leftCup.rightVec, -0.056 * s);
  const rightBridge = rightCup.surf.clone().addScaledVector(rightCup.nVec, 0.018 * s).addScaledVector(rightCup.rightVec, 0.056 * s);
  const midBridge = leftBridge.clone().lerp(rightBridge, 0.5).add(V(0, 0.006, 0.014));
  chromeParts.push(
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

  // Smooth 48-point flat woven elastic headband strap hugging exact head dome (+0.003m flush)
  const strapCtrlPts: THREE.Vector3[] = [];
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
  const lLug = leftCup.surf.clone().addScaledVector(leftCup.nVec, 0.006 * s).addScaledVector(leftCup.rightVec, -0.059 * s);
  const rLug = rightCup.surf.clone().addScaledVector(rightCup.nVec, 0.006 * s).addScaledVector(rightCup.rightVec, 0.059 * s);
  const lAng = Math.atan2(lLug.x - headCenter.x, lLug.z - headCenter.z); // negative
  const rAng = Math.atan2(rLug.x - headCenter.x, rLug.z - headCenter.z); // positive
  const strapSteps = 44;
  for (let i = 0; i <= strapSteps; i++) {
    const u = i / strapSteps;
    if (i === 0) { strapCtrlPts.push(lLug.clone()); continue; }
    if (i === strapSteps) { strapCtrlPts.push(rLug.clone()); continue; }
    const ang = THREE.MathUtils.lerp(lAng, rAng - Math.PI * 2, u);
    // Smooth height keeping strap cleanly above eye turrets (~0.775 at temple -> ~0.738 at rear buckle)
    const sideFade = Math.sin(u * Math.PI);
    const targetY = THREE.MathUtils.lerp(lLug.y, headCenter.y + 0.084 * s, sideFade);
    const relY = targetY - headCenter.y;
    const dirX = Math.sin(ang);
    const dirZ = Math.cos(ang);
    const horizR = Math.max(1e-4, Math.hypot(dirX / headRadii[0], dirZ / headRadii[2]));
    const yFrac = Math.min(0.88, Math.abs(relY) / headRadii[1]);
    const horizScale = Math.sqrt(Math.max(0.05, 1 - yFrac * yFrac)) / horizR * 1.022;
    const pt = new THREE.Vector3(
      headCenter.x + dirX * horizScale,
      targetY,
      headCenter.z + dirZ * horizScale,
    );
    strapCtrlPts.push(pt);
  }
  const strapCurve = new THREE.CatmullRomCurve3(strapCtrlPts);
  const strapRings = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const pt = strapCurve.getPoint(t);
    strapRings.push({
      center: pt,
      rx: 0.007 * s,
      ry: 0.017 * s,
      up: new THREE.Vector3(0, 1, 0),
      weights: headOnlyWeights,
    });
  }
  gogglePadParts.push(buildLoftedMesh(strapRings, { radialSegments: 12, capStart: true, capEnd: true }));

  // Sculpted chrome rear strap adjuster buckle cleanly centered on back of head
  const backStrapPt = strapCurve.getPoint(0.5);
  chromeParts.push(
    buildRoundedBox(0.044 * s, 0.036 * s, 0.016 * s, 0.005 * s, backStrapPt.clone().add(V(0, 0, -0.004)), headOnlyWeights),
  );

  // 5. White Lab Coat Body Shell + Integrated Curved Collar Lapels + Flush Pockets + Hollow Sleeves
  coatParts.push(
    buildContinuousLabCoatShell(
      [
        { y: 0.494 * s, zMid: 0.010 * s, rx: 0.138 * s, rz: 0.128 * s, thick: 0.018 * s },
        { y: 0.425 * s, zMid: 0.005 * s, rx: 0.172 * s, rz: 0.152 * s, thick: 0.018 * s },
        { y: 0.345 * s, zMid: 0.002 * s, rx: 0.182 * s, rz: 0.160 * s, thick: 0.018 * s },
        { y: 0.275 * s, zMid: -0.002 * s, rx: 0.185 * s, rz: 0.164 * s, thick: 0.018 * s },
        { y: 0.222 * s, zMid: -0.004 * s, rx: 0.190 * s, rz: 0.168 * s, thick: 0.018 * s },
      ],
      34,
      36,
      0.006 * s,
      bodySpineWeights,
    ),
  );

  for (const side of [-1, 1] as const) {
    // Smooth contoured chest lapel + neck collar fold (hugging torso curve seamlessly)
    coatParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.088, 0.496, 0.095), rx: 0.026, ry: 0.012, up: V(side * 0.4, 0.3, 0.85), weights: [{ boneIndex: idx.Spine_02, weight: 0.60 }, { boneIndex: idx.Neck, weight: 0.40 }] },
          { center: V(side * 0.106, 0.450, 0.122), rx: 0.028, ry: 0.011, up: V(side * 0.45, 0.15, 0.88), weights: [{ boneIndex: idx.Spine_02, weight: 0.72 }, { boneIndex: idx.Spine_01, weight: 0.28 }] },
          { center: V(side * 0.114, 0.388, 0.136), rx: 0.026, ry: 0.010, up: V(side * 0.45, 0.1, 0.88), weights: [{ boneIndex: idx.Spine_01, weight: 0.68 }, { boneIndex: idx.Spine_02, weight: 0.32 }] },
          { center: V(side * 0.112, 0.335, 0.140), rx: 0.016, ry: 0.008, up: V(side * 0.45, 0.1, 0.88), weights: [{ boneIndex: idx.Spine_01, weight: 0.80 }, { boneIndex: idx.Pelvis, weight: 0.20 }] },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
      // Smooth back-to-side coat collar fold
      buildLoftedMesh(
        [
          { center: V(0, 0.506, -0.098), rx: 0.024, ry: 0.014, up: V(0, 0.6, -0.8), weights: [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Spine_02, weight: 0.45 }] },
          { center: V(side * 0.088, 0.504, -0.052), rx: 0.026, ry: 0.014, up: V(side * 0.6, 0.5, -0.6), weights: [{ boneIndex: idx.Neck, weight: 0.55 }, { boneIndex: idx.Spine_02, weight: 0.45 }] },
          { center: V(side * 0.104, 0.498, 0.042), rx: 0.028, ry: 0.014, up: V(side * 0.85, 0.4, 0.2), weights: [{ boneIndex: idx.Neck, weight: 0.45 }, { boneIndex: idx.Spine_02, weight: 0.55 }] },
          { center: V(side * 0.088, 0.496, 0.095), rx: 0.024, ry: 0.012, up: V(side * 0.4, 0.3, 0.85), weights: [{ boneIndex: idx.Neck, weight: 0.40 }, { boneIndex: idx.Spine_02, weight: 0.60 }] },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
      // Rounded flush hip lab-coat pocket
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
    shirtParts.push(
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

    // Tailored Double-Walled Short Sleeves (zero hollow gaps from low angles!)
    const armBone = side < 0 ? idx.Front_Leg_L : idx.Front_Leg_R;
    const sleeveDir = new THREE.Vector3(side * 0.72, -0.64, 0.24).normalize();
    const sShoulder = V(side * 0.140, 0.436, 0.010);
    const sCuff = V(side * 0.224, 0.368, 0.038);
    coatParts.push(
      buildLoftedMesh(
        [
          { center: sShoulder, rx: 0.068, ry: 0.064, forward: sleeveDir, weights: [{ boneIndex: idx.Spine_02, weight: 0.62 }, { boneIndex: armBone, weight: 0.38 }] },
          { center: sShoulder.clone().lerp(sCuff, 0.55), rx: 0.063, ry: 0.059, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.78 }, { boneIndex: idx.Spine_02, weight: 0.22 }] },
          { center: sCuff, rx: 0.058, ry: 0.054, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.90 }, { boneIndex: idx.Spine_02, weight: 0.10 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    // Solid closed cyan cuff collar wrapping the sleeve opening cleanly
    shirtParts.push(
      buildLoftedMesh(
        [
          { center: sCuff.clone().addScaledVector(sleeveDir, -0.008 * s), rx: 0.060, ry: 0.056, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.90 }, { boneIndex: idx.Spine_02, weight: 0.10 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.004 * s), rx: 0.061, ry: 0.057, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.007 * s), rx: 0.050, ry: 0.047, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    // Full-depth inner sleeve shadow lining all the way back to torso shoulder
    coatInnerParts.push(
      buildLoftedMesh(
        [
          { center: sShoulder.clone().addScaledVector(sleeveDir, 0.004 * s), rx: 0.054, ry: 0.050, forward: sleeveDir, weights: [{ boneIndex: idx.Spine_02, weight: 0.60 }, { boneIndex: armBone, weight: 0.40 }] },
          { center: sCuff.clone().addScaledVector(sleeveDir, 0.002 * s), rx: 0.052, ry: 0.048, forward: sleeveDir, weights: [{ boneIndex: armBone, weight: 0.92 }, { boneIndex: idx.Spine_02, weight: 0.08 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
  }

  // 6. Clean Anatomical Arms, Wrists & Sculpted 3-Fingered + Thumb Chameleon Hands (Zero bulbous ball wrists!)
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
    const elbowPos = side < 0 ? V(-0.246, 0.336, 0.062) : V(0.250, 0.342, 0.072);
    const forearmMid = side < 0 ? V(-0.264, 0.310, 0.086) : V(0.268, 0.318, 0.098);
    const wristPos = side < 0 ? V(-0.278, 0.288, 0.106) : V(0.282, 0.298, 0.118);
    const palmEnd = side < 0 ? V(-0.284, 0.264, 0.126) : V(0.288, 0.274, 0.138);

    // Continuous sculpted arm from inside hollow sleeve -> elbow -> wrist -> anatomical tapered palm
    skinParts.push(
      buildLoftedMesh(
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

    // 3 articulated curved fingers (knuckle + mid + fingertip) + opposable thumb cleanly fanned
    for (const [fx, fy, fz] of [
      [-0.020, -0.024, 0.022],
      [0.000, -0.028, 0.028],
      [0.020, -0.023, 0.020],
    ]) {
      const fBase = palmEnd.clone().add(V(fx * 0.48, -0.004, 0.008));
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
    const thKnuckle = palmEnd.clone().add(V(-side * 0.026, -0.004, 0.018));
    const thTip = palmEnd.clone().add(V(-side * 0.030, -0.010, 0.028));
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

  // 7. Hemmed Navy Explorer Shorts, Tailored Rear Tail Collar, Waist Belt & Seamless Foot Transition
  pantsParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.278, 0.005), rx: 0.166, ry: 0.144, weights: [{ boneIndex: idx.Pelvis, weight: 0.58 }, { boneIndex: idx.Spine_01, weight: 0.42 }] },
        { center: V(0, 0.222, 0.002), rx: 0.164, ry: 0.140, weights: [{ boneIndex: idx.Pelvis, weight: 0.88 }, { boneIndex: idx.Spine_01, weight: 0.12 }] },
        { center: V(0, 0.204, 0.002), rx: 0.146, ry: 0.124, weights: [{ boneIndex: idx.Pelvis, weight: 0.92 }, { boneIndex: idx.Spine_01, weight: 0.08 }] },
      ],
      { radialSegments: 28, capStart: true, capEnd: true },
    ),
    // Tailored shorts tail-opening collar hugging the emerging tail root (-Z)
    buildLoftedMesh(
      [
        { center: V(0, 0.256, -0.105), rx: 0.082, ry: 0.082, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.82 }, { boneIndex: idx.Tail_01, weight: 0.18 }] },
        { center: V(0, 0.249, -0.146), rx: 0.072, ry: 0.074, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.70 }, { boneIndex: idx.Tail_01, weight: 0.30 }] },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );

  // Fitted cyan waist belt & gold lab buckle tucked cleanly inside coat opening
  shirtParts.push(
    buildSkinnedTorusRing(0.140 * s, 0.014 * s, V(0, 0.262, 0.005), Math.PI * 0.5, 0, [{ boneIndex: idx.Pelvis, weight: 0.65 }, { boneIndex: idx.Spine_01, weight: 0.35 }], 0.86),
  );
  goldParts.push(
    buildRoundedBox(0.042 * s, 0.028 * s, 0.015 * s, 0.005 * s, V(0, 0.262, 0.130), [
      { boneIndex: idx.Pelvis, weight: 0.65 },
      { boneIndex: idx.Spine_01, weight: 0.35 },
    ]),
  );

  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? idx.Hind_Leg_L : idx.Hind_Leg_R;
    const legWeights: BoneWeightSample[] = [
      { boneIndex: legBone, weight: 0.86 },
      { boneIndex: idx.Pelvis, weight: 0.14 },
    ];
    const footWeights: BoneWeightSample[] = [{ boneIndex: legBone, weight: 1.0 }];

    // Trouser cuff with hem lip & inner shadow recess around thigh
    pantsParts.push(
      buildLoftedMesh(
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

    // Continuous anatomical leg -> knee -> shin -> ankle -> arched instep -> rounded heel! (Zero shelf/gap!)
    skinParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.104, 0.180, 0.012), rx: 0.048, ry: 0.046, weights: legWeights },
          { center: V(side * 0.106, 0.125, 0.016), rx: 0.046, ry: 0.045, weights: legWeights },
          { center: V(side * 0.108, 0.075, 0.018), rx: 0.042, ry: 0.042, weights: footWeights },
          { center: V(side * 0.108, 0.044, 0.020), rx: 0.043, ry: 0.044, weights: footWeights },
          { center: V(side * 0.108, 0.022, 0.024), rx: 0.048, ry: 0.046, weights: footWeights },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
      // Smooth rounded heel & arched forefoot pad seamlessly enclosing the ankle base (minY ≈ 0.0018)
      buildCenteredEllipsoid(
        V(side * 0.108, 0.025, 0.028),
        [0.058 * s, 0.0235 * s, 0.074 * s],
        18,
        22,
        footWeights,
        (pt) => {
          // Flatten underside gently so whole foot plants cleanly on floor (minY ≈ 0.0018)
          if (pt.y < 0.012 * s) {
            pt.y = THREE.MathUtils.lerp(pt.y, 0.002 * s, 0.65);
          }
          return pt;
        },
      ),
    );

    // 3 arched 3-segment chameleon toes + golden claw tips seated flush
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
        buildLoftedMesh(
          [
            { center: V(side * 0.108 + dx, 0.014, dz + 0.004), rx: 0.010, ry: 0.009, weights: footWeights },
            { center: V(side * 0.108 + dx * 1.06, 0.009, dz + 0.025), rx: 0.003, ry: 0.003, weights: footWeights },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
    }
  }

  // 8. Explorer Field Backpack, Contoured Shoulder Straps & Holstered Glowing Test Tube
  const packWeights: BoneWeightSample[] = [
    { boneIndex: idx.Spine_02, weight: 0.68 },
    { boneIndex: idx.Spine_01, weight: 0.32 },
  ];
  packParts.push(
    buildRoundedBox(0.21 * s, 0.19 * s, 0.095 * s, 0.034 * s, V(0, 0.388, -0.204), packWeights, 0.06, 0, 0),
    buildRoundedBox(0.22 * s, 0.066 * s, 0.104 * s, 0.024 * s, V(0, 0.458, -0.200), packWeights, 0.14, 0, 0),
  );
  for (const side of [-1, 1] as const) {
    chromeParts.push(
      buildRoundedBox(0.022 * s, 0.032 * s, 0.014 * s, 0.004 * s, V(side * 0.056, 0.415, -0.252), packWeights),
    );
    // Smooth wide padded straps looping cleanly over coat shoulders & tucking neatly under armpits
    packParts.push(
      buildLoftedMesh(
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

  // Glowing cyan science test tube secured cleanly inside 2 sculpted holster clamp rings on right side of backpack
  const tubeBot = V(0.118, 0.352, -0.210);
  const tubeTop = V(0.128, 0.492, -0.215);
  potionParts.push(
    buildLoftedMesh(
      [
        { center: tubeBot, rx: 0.012, ry: 0.012, weights: packWeights },
        { center: tubeBot.clone().add(V(0.001, 0.014, 0)), rx: 0.021, ry: 0.021, weights: packWeights },
        { center: tubeTop, rx: 0.021, ry: 0.021, weights: packWeights },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  chromeParts.push(
    buildLoftedMesh(
      [
        { center: tubeTop, rx: 0.024, ry: 0.024, weights: packWeights },
        { center: tubeTop.clone().add(V(0.002, 0.020, 0)), rx: 0.024, ry: 0.024, weights: packWeights },
      ],
      { radialSegments: 16, capStart: true, capEnd: true },
    ),
  );
  // Two holster straps holding the test tube onto the backpack side!
  for (const hFrac of [0.28, 0.72]) {
    const hCenter = tubeBot.clone().lerp(tubeTop, hFrac);
    gogglePadParts.push(buildSkinnedTorusRing(0.024 * s, 0.006 * s, hCenter, Math.PI * 0.5, 0, packWeights, 0.96));
  }

  // 9. Deeply Anchored Pelvis-to-Tail Integration + Coiled Rear Spiral Tail (-Z centered, ZERO gap!)
  // Sculpted emerald muscular pelvic tail-root bridge flowing seamlessly out of hips & shorts collar
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0.000, 0.264, -0.025), rx: 0.094, ry: 0.088, forward: V(0, -0.12, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.90 }, { boneIndex: idx.Tail_01, weight: 0.10 }] },
        { center: V(0.000, 0.255, -0.095), rx: 0.082, ry: 0.079, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.75 }, { boneIndex: idx.Tail_01, weight: 0.25 }] },
        { center: V(0.000, 0.246, -0.155), rx: 0.068, ry: 0.068, forward: V(0, -0.14, -1), weights: [{ boneIndex: idx.Pelvis, weight: 0.55 }, { boneIndex: idx.Tail_01, weight: 0.45 }] },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );

  const tailControlPts = [
    V(0.000, 0.264, -0.015), // anchored deep inside pelvis/lower spine (NEVER floating!)
    V(0.000, 0.254, -0.092), // passes cleanly through shorts tail collar
    V(0.000, 0.242, -0.165), // clears arched white lab coat back vent
    V(0.000, 0.232, -0.252), // strong horizontal/gentle rear arch
    V(0.000, 0.248, -0.342), // sweeps smoothly up behind backpack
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
    // Thick muscular base tapering smoothly along coil; ribbed rings fade in cleanly past root!
    const rootBonus = Math.pow(Math.max(0, 1 - t / 0.22), 1.4) * 0.022 * s;
    const baseR = THREE.MathUtils.lerp(0.064, 0.015, Math.pow(t, 0.85)) * s + rootBonus;
    const ribFade = THREE.MathUtils.smoothstep(t, 0.14, 0.28);
    const ribPulse = 1 + Math.sin(t * Math.PI * 32) * 0.038 * ribFade;
    const r = baseR * ribPulse;
    let w: BoneWeightSample[];
    if (t < 0.24) {
      const b = t / 0.24;
      w = [
        { boneIndex: idx.Pelvis, weight: (1 - b) * 0.72 + 0.10 },
        { boneIndex: idx.Tail_01, weight: 0.18 + b * 0.72 },
      ];
    } else if (t < 0.54) {
      const b = (t - 0.24) / 0.30;
      w = [
        { boneIndex: idx.Tail_01, weight: 1 - b },
        { boneIndex: idx.Tail_02, weight: b },
      ];
    } else if (t < 0.82) {
      const b = (t - 0.54) / 0.28;
      w = [
        { boneIndex: idx.Tail_02, weight: 1 - b },
        { boneIndex: idx.Tail_03, weight: b },
      ];
    } else {
      const b = (t - 0.82) / 0.18;
      w = [
        { boneIndex: idx.Tail_03, weight: 1 - b },
        { boneIndex: idx.Tail_Tip, weight: b },
      ];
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

  // 18 Sculpted 3D dorsal crest ridge beads starting past coat vent along outer spiral curve
  const beadCount = 18;
  for (let bIdx = 1; bIdx <= beadCount; bIdx++) {
    const t = THREE.MathUtils.lerp(0.22, 0.88, (bIdx - 1) / (beadCount - 1));
    const pt = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t).normalize();
    let outerDir: THREE.Vector3;
    if (t < 0.32) {
      outerDir = new THREE.Vector3(0, 1, -0.30).normalize();
    } else {
      const coilCore = V(0.000, 0.338, -0.342);
      outerDir = pt.clone().sub(coilCore).normalize();
    }
    const baseR = THREE.MathUtils.lerp(0.064, 0.015, Math.pow(t, 0.85)) * s;
    const beadCenter = pt.clone().addScaledVector(outerDir, baseR * 0.94);
    const beadRadius = baseR * 0.25;
    const w = tailRings[Math.min(tailSlices, Math.round(t * tailSlices))].weights;
    const beadGeo = new THREE.SphereGeometry(beadRadius, 8, 8);
    beadGeo.scale(0.75, 1.32, 1.05);
    const bQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outerDir);
    beadGeo.applyQuaternion(bQuat);
    beadGeo.translate(beadCenter.x, beadCenter.y, beadCenter.z);
    void tangent;
    crestParts.push(skinStaticGeometry(beadGeo, w));
  }

  const rootGroup = new THREE.Group();
  rootGroup.name = `${cfg.displayName}_${cfg.stageName}`;
  rootGroup.add(rootBone);

  const attachMesh = (name: string, parts: THREE.BufferGeometry[], mat: THREE.Material) => {
    if (parts.length === 0) return;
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
  attachMesh('Chameleon_Goggle_Strap_Gasket_Mesh', gogglePadParts, matGogglePad);
  attachMesh('Chameleon_Backpack_Mesh', packParts, matBackpack);
  attachMesh('Chameleon_Chrome_Hardware_Mesh', chromeParts, matChrome);
  attachMesh('Chameleon_Goggle_Lenses_Mesh', lensParts, matGoggleLens);
  attachMesh('Chameleon_Test_Tube_Mesh', potionParts, matPotion);
  attachMesh('Chameleon_Gold_Details_Mesh', goldParts, matGold);

  // Build All 10 Shared Animation Clips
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
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, -0.32], [0, 0, 0.06], [0, 0, -0.26], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.14, 0, 0.30], [0, 0, -0.05], [-0.12, 0, 0.24], [0, 0, 0]]),
      qTrack('Head', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.07, 0, 0], [0, 0, 0], [-0.05, 0, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.4, [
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
        pipelineVersion: 'v3.4.1-chameleon-scientist',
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

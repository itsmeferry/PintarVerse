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
    revisionId: 'bunglon-sains-starter-lv1-r1',
    glbFilename: 'bunglon-sains-starter-lv1.glb',
    shotPrefix: 'bunglon-sains-starter',
    displayName: 'Bunglon Sains',
    bodyScale: 1.0,
    shotDistanceMul: 2.52,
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

  setLocal('Tail_01', 'Pelvis', -0.03, 0.005, -0.13);
  setLocal('Tail_02', 'Tail_01', -0.12, -0.01, -0.02);
  setLocal('Tail_03', 'Tail_02', -0.11, 0.02, 0.01);
  setLocal('Tail_Tip', 'Tail_03', -0.06, 0.04, 0.02);

  // Arms anchored cleanly at shoulder cuffs
  setLocal('Front_Leg_L', 'Spine_02', -0.17, -0.03, 0.015);
  setLocal('Front_Leg_R', 'Spine_02', 0.17, -0.03, 0.015);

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

  // Sweep angle from left front lapel (+openFrontHalfDeg) around back (+180°) to right front lapel (360°-openFrontHalfDeg)
  const startDeg = openFrontHalfDeg;
  const endDeg = 360 - openFrontHalfDeg;

  const evalPt = (rIdx: number, cIdx: number, sideSign: 1 | -1) => {
    const row = rows[rIdx];
    const u = cIdx / cols;
    const v = rIdx / rowCount;
    const deg = THREE.MathUtils.lerp(startDeg, endDeg, u);
    const rad = THREE.MathUtils.degToRad(deg);
    const pleat = Math.sin(u * Math.PI * 8) * pleatAmp * (0.25 + v * 0.75);
    // Angle 0° = front (+Z), 90° = left (-X) or right (+X)
    const dirX = Math.sin(rad);
    const dirZ = Math.cos(rad);
    const px = dirX * (row.rx + pleat * 0.45);
    const pz = row.zMid + dirZ * (row.rz + pleat * 0.45);
    const outNorm = new THREE.Vector3(dirX, 0.04, dirZ).normalize();
    const halfT = row.thick * 0.5;
    const pt = new THREE.Vector3(px, row.y, pz).addScaledVector(outNorm, sideSign * halfT);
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

  // Seal perimeter edges cleanly (top, bottom, left front lapel, right front lapel)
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
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: skinTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.04,
  });
  const matBelly = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Chartreuse_Belly',
    map: bellyTex.map,
    normalMap: bellyTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: bellyTex.roughnessMap,
    roughness: 0.68,
    metalness: 0.02,
  });
  const matCrestCyan = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Teal_Crest',
    color: '#06B6D4',
    roughness: 0.42,
    metalness: 0.08,
    emissive: '#0891B2',
    emissiveIntensity: 0.14,
  });
  const matTail = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Striped_Tail',
    map: tailTex.map,
    normalMap: tailTex.normalMap,
    normalScale: new THREE.Vector2(0.48, 0.48),
    roughnessMap: tailTex.roughnessMap,
    roughness: 0.58,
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
    color: '#0F766E',
    roughness: 0.46,
    metalness: 0.06,
  });
  const matMouth = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Smile_Interior',
    color: '#FB7185',
    roughness: 0.42,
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
  const matShirtCyan = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Science_Shirt_Cyan',
    color: '#0EA5E9',
    roughness: 0.55,
    metalness: 0.04,
  });
  const matPantsNavy = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Explorer_Pants',
    color: '#0F172A',
    roughness: 0.62,
    metalness: 0.06,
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
    roughness: 0.22,
    metalness: 0.88,
  });
  const matGoggleLens = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Goggle_Lens',
    color: '#38BDF8',
    roughness: 0.08,
    metalness: 0.12,
    emissive: '#0284C7',
    emissiveIntensity: 0.45,
  });
  const matGold = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Gold_Trim',
    map: goldTex.map,
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.26,
    metalness: 0.86,
  });
  const matPotionGlow = new THREE.MeshStandardMaterial({
    name: 'Chameleon_Potion_Vial',
    color: '#22D3EE',
    roughness: 0.12,
    metalness: 0.1,
    emissive: '#06B6D4',
    emissiveIntensity: 0.55,
  });

  const skinParts: THREE.BufferGeometry[] = [];
  const bellyParts: THREE.BufferGeometry[] = [];
  const crestParts: THREE.BufferGeometry[] = [];
  const tailParts: THREE.BufferGeometry[] = [];
  const eyeParts: THREE.BufferGeometry[] = [];
  const turretParts: THREE.BufferGeometry[] = [];
  const mouthParts: THREE.BufferGeometry[] = [];
  const coatParts: THREE.BufferGeometry[] = [];
  const shirtParts: THREE.BufferGeometry[] = [];
  const pantsParts: THREE.BufferGeometry[] = [];
  const packParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const lensParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const potionParts: THREE.BufferGeometry[] = [];

  // Smooth multi-bone torso weight resolver
  const bodySpineWeights = (p: THREE.Vector3): BoneWeightSample[] => {
    const y = p.y / s;
    const tPelvis = THREE.MathUtils.clamp(1 - (y - 0.18) / 0.16, 0, 1);
    const tS1 = THREE.MathUtils.clamp(1 - Math.abs(y - 0.34) / 0.16, 0, 1);
    const tS2 = THREE.MathUtils.clamp(1 - Math.abs(y - 0.45) / 0.14, 0, 1);
    const tNeck = THREE.MathUtils.clamp((y - 0.48) / 0.14, 0, 1);
    const raw: BoneWeightSample[] = [
      { boneIndex: idx.Pelvis, weight: tPelvis * 0.8 + 0.08 },
      { boneIndex: idx.Spine_01, weight: tS1 + 0.15 },
      { boneIndex: idx.Spine_02, weight: tS2 + 0.12 },
      { boneIndex: idx.Neck, weight: tNeck },
    ];
    return raw;
  };

  // Smooth head + neck blend
  const headBlendWeights = (p: THREE.Vector3): BoneWeightSample[] => {
    const y = p.y / s;
    const tNeck = THREE.MathUtils.clamp(1 - (y - 0.50) / 0.14, 0.08, 0.45);
    return [
      { boneIndex: idx.Head, weight: 1 - tNeck },
      { boneIndex: idx.Neck, weight: tNeck },
    ];
  };

  // 1. Torso & Belly
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.215, 0.000), rx: 0.148, ry: 0.128, weights: [{ boneIndex: idx.Pelvis, weight: 0.85 }, { boneIndex: idx.Spine_01, weight: 0.15 }] },
        { center: V(0, 0.290, 0.005), rx: 0.168, ry: 0.145, weights: [{ boneIndex: idx.Pelvis, weight: 0.42 }, { boneIndex: idx.Spine_01, weight: 0.58 }] },
        { center: V(0, 0.370, 0.010), rx: 0.162, ry: 0.142, weights: [{ boneIndex: idx.Spine_01, weight: 0.52 }, { boneIndex: idx.Spine_02, weight: 0.48 }] },
        { center: V(0, 0.445, 0.012), rx: 0.142, ry: 0.125, weights: [{ boneIndex: idx.Spine_02, weight: 0.66 }, { boneIndex: idx.Neck, weight: 0.34 }] },
        { center: V(0, 0.515, 0.018), rx: 0.106, ry: 0.098, weights: [{ boneIndex: idx.Neck, weight: 0.62 }, { boneIndex: idx.Head, weight: 0.38 }] },
      ],
      { radialSegments: 26, capStart: true, capEnd: true },
    ),
  );

  // Soft golden-chartreuse belly & chest panel visible through open coat
  bellyParts.push(
    buildCenteredEllipsoid(V(0, 0.320, 0.072), [0.108 * s, 0.125 * s, 0.088 * s], 18, 22, bodySpineWeights),
  );

  // Cyan inner lab shirt upper chest & cozy collar
  shirtParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.415, 0.025), rx: 0.122, ry: 0.120, weights: [{ boneIndex: idx.Spine_02, weight: 0.72 }, { boneIndex: idx.Neck, weight: 0.28 }] },
        { center: V(0, 0.475, 0.024), rx: 0.114, ry: 0.108, weights: [{ boneIndex: idx.Spine_02, weight: 0.38 }, { boneIndex: idx.Neck, weight: 0.62 }] },
        { center: V(0, 0.515, 0.022), rx: 0.108, ry: 0.102, weights: [{ boneIndex: idx.Neck, weight: 0.70 }, { boneIndex: idx.Head, weight: 0.30 }] },
      ],
      { radialSegments: 22, capStart: true, capEnd: true },
    ),
  );
  // Compact gold lapel science pin cleanly resting on right chest
  goldParts.push(
    buildCenteredEllipsoid(V(0.062, 0.432, 0.140), [0.015 * s, 0.018 * s, 0.010 * s], 10, 12, [
      { boneIndex: idx.Spine_02, weight: 0.85 },
      { boneIndex: idx.Neck, weight: 0.15 },
    ]),
  );

  // 2. Head, Chubby Cheeks, Smiled Snout, Tongue, Crest & Cheek Fins
  const headCenter = V(0, 0.655, 0.018);
  skinParts.push(
    buildCenteredEllipsoid(
      headCenter,
      [0.228 * s, 0.192 * s, 0.214 * s],
      28,
      36,
      headBlendWeights,
      (pos) => {
        const local = pos.clone().sub(headCenter);
        // Slightly broader cheerful cheeks, slightly rounded brow dome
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

  // Broad smooth chameleon muzzle + gentle arched smile bridge + twin tiny nostril domes
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.618, 0.135), rx: 0.155, ry: 0.058, weights: [{ boneIndex: idx.Head, weight: 0.88 }, { boneIndex: idx.Neck, weight: 0.12 }] },
        { center: V(0, 0.612, 0.192), rx: 0.125, ry: 0.046, weights: [{ boneIndex: idx.Head, weight: 0.96 }, { boneIndex: idx.Jaw, weight: 0.04 }] },
        { center: V(0, 0.608, 0.228), rx: 0.088, ry: 0.034, weights: [{ boneIndex: idx.Head, weight: 1.0 }] },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );
  for (const side of [-1, 1] as const) {
    skinParts.push(
      buildCenteredEllipsoid(V(side * 0.032, 0.625, 0.238), [0.012 * s, 0.010 * s, 0.010 * s], 8, 10, [{ boneIndex: idx.Head, weight: 1.0 }]),
    );
  }
  // Smooth rounded smiling chartreuse lower jaw & chin
  const jawWeights: BoneWeightSample[] = [
    { boneIndex: idx.Jaw, weight: 0.78 },
    { boneIndex: idx.Head, weight: 0.22 },
  ];
  bellyParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.548, 0.105), rx: 0.152, ry: 0.042, weights: jawWeights },
        { center: V(0, 0.556, 0.175), rx: 0.122, ry: 0.034, weights: jawWeights },
        { center: V(0, 0.566, 0.218), rx: 0.082, ry: 0.024, weights: jawWeights },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );
  // Subtle curved coral smile tucked smoothly inside upper/lower lips
  mouthParts.push(
    buildLoftedMesh(
      [
        { center: V(-0.085, 0.590, 0.188), rx: 0.012, ry: 0.010, weights: jawWeights },
        { center: V(-0.042, 0.580, 0.216), rx: 0.014, ry: 0.011, weights: jawWeights },
        { center: V(0.000, 0.576, 0.225), rx: 0.016, ry: 0.012, weights: jawWeights },
        { center: V(0.042, 0.580, 0.216), rx: 0.014, ry: 0.011, weights: jawWeights },
        { center: V(0.085, 0.590, 0.188), rx: 0.012, ry: 0.010, weights: jawWeights },
      ],
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );

  // Dorsal chameleon casque crest (green base + glowing cyan ridge)
  const crestAnchorWeights: BoneWeightSample[] = [
    { boneIndex: idx.Head, weight: 0.92 },
    { boneIndex: idx.Neck, weight: 0.08 },
  ];
  skinParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.805, 0.035), rx: 0.062, ry: 0.052, weights: crestAnchorWeights },
        { center: V(0, 0.855, -0.045), rx: 0.046, ry: 0.068, weights: crestAnchorWeights },
        { center: V(0, 0.892, -0.125), rx: 0.026, ry: 0.048, weights: crestAnchorWeights },
        { center: V(0, 0.875, -0.185), rx: 0.012, ry: 0.020, weights: crestAnchorWeights },
      ],
      { radialSegments: 14, capStart: true, capEnd: true },
    ),
  );
  // 3 stepped teal dorsal crest spikes rising nicely above the crown
  for (const sp of [
    { base: [0, 0.845, 0.000], tip: [0, 0.935, -0.020], r: 0.032 },
    { base: [0, 0.870, -0.070], tip: [0, 0.955, -0.100], r: 0.030 },
    { base: [0, 0.865, -0.140], tip: [0, 0.925, -0.185], r: 0.024 },
  ]) {
    crestParts.push(
      buildLoftedMesh(
        [
          { center: V(sp.base[0], sp.base[1], sp.base[2]), rx: sp.r * 0.72, ry: sp.r, weights: crestAnchorWeights },
          { center: V((sp.base[0] + sp.tip[0]) * 0.5, (sp.base[1] + sp.tip[1]) * 0.5, (sp.base[2] + sp.tip[2]) * 0.5), rx: sp.r * 0.48, ry: sp.r * 0.65, weights: crestAnchorWeights },
          { center: V(sp.tip[0], sp.tip[1], sp.tip[2]), rx: sp.r * 0.14, ry: sp.r * 0.16, weights: crestAnchorWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
  }

  // Symmetrical swept cheek fins (emerald + cyan tips)
  for (const side of [-1, 1] as const) {
    skinParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.185, 0.635, 0.015), rx: 0.048, ry: 0.048, weights: crestAnchorWeights },
          { center: V(side * 0.252, 0.652, -0.038), rx: 0.034, ry: 0.034, weights: crestAnchorWeights },
          { center: V(side * 0.296, 0.678, -0.088), rx: 0.014, ry: 0.014, weights: crestAnchorWeights },
        ],
        { radialSegments: 12, capStart: true, capEnd: true },
      ),
    );
    crestParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.175, 0.695, -0.015), rx: 0.036, ry: 0.036, weights: crestAnchorWeights },
          { center: V(side * 0.242, 0.735, -0.068), rx: 0.022, ry: 0.024, weights: crestAnchorWeights },
          { center: V(side * 0.278, 0.768, -0.115), rx: 0.008, ry: 0.010, weights: crestAnchorWeights },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
  }

  // 3. Large Chameleon Turreted Eyes + Sleek Hugging Blink Morph Eyelids
  const headOnlyWeights: BoneWeightSample[] = [{ boneIndex: idx.Head, weight: 1.0 }];
  for (const side of [-1, 1] as const) {
    const ec = V(side * 0.132, 0.674, 0.156);
    // Smooth round outer orbital turret socket hugging behind the eyeball
    turretParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.122, 0.674, 0.095), rx: 0.096, ry: 0.094, weights: headOnlyWeights },
          { center: V(side * 0.128, 0.674, 0.132), rx: 0.092, ry: 0.090, weights: headOnlyWeights },
          { center: V(side * 0.132, 0.674, 0.158), rx: 0.082, ry: 0.080, weights: headOnlyWeights },
        ],
        { radialSegments: 24, capStart: true, capEnd: true },
      ),
      buildSkinnedTorusRing(0.075 * s, 0.012 * s, V(side * 0.132, 0.674, 0.165), 0.0, side * 0.14, headOnlyWeights, 0.80),
    );

    // Expressive glossy eyeball with planar front-hemisphere UV projection
    const rxE = 0.078 * s;
    const ryE = 0.078 * s;
    const rzE = 0.068 * s;
    const eyeYaw = side * 0.14;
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

  // Sleek circular upper eyelid rim hugging the eye turret with smooth Blink morph target
  const makeEyelidMesh = () => {
    const baseParts: THREE.BufferGeometry[] = [];
    const blinkParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1] as const) {
      const cy = 0.674 * s;
      const cz = 0.156 * s;
      const cx = side * 0.132 * s;
      const rEye = 0.078 * s;

      // Upper & lower curved arcs hugging sphere contour cleanly
      const mkArc = (yMul: number, thick: number) => {
        const pts: Array<{ center: THREE.Vector3; rx: number; ry: number; weights: BoneWeightSample[] }> = [];
        for (let k = 0; k <= 10; k++) {
          const u = k / 10;
          const phi = THREE.MathUtils.lerp(-0.95, 0.95, u);
          const lx = Math.sin(phi) * rEye * 0.94;
          const ly = yMul * Math.cos(phi) * rEye * 0.94;
          const lz = Math.sqrt(Math.max(0.0001, rEye * rEye * 0.92 - lx * lx - ly * ly)) * 0.88 + 0.005 * s;
          const taper = Math.sin(u * Math.PI);
          const rTube = (0.002 + taper * thick) * s;
          pts.push({
            center: new THREE.Vector3(cx + lx, cy + ly, cz + lz),
            rx: rTube,
            ry: rTube,
            weights: headOnlyWeights,
          });
        }
        return buildLoftedMesh(pts, { radialSegments: 8, capStart: true, capEnd: true });
      };

      baseParts.push(mkArc(0.95, 0.009), mkArc(-0.95, 0.005));
      blinkParts.push(mkArc(0.10, 0.014), mkArc(-0.10, 0.014));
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

  // 4. Forehead Explorer Science Goggles (Signature Accessory!)
  for (const side of [-1, 1] as const) {
    const gc = V(side * 0.088, 0.785, 0.148);
    // Silver metallic bezel torus facing forward-up along brow
    chromeParts.push(
      buildSkinnedTorusRing(0.064 * s, 0.015 * s, gc, -0.34, side * 0.24, headOnlyWeights, 0.92),
    );
    // Curved sapphire-blue glass lens inside bezel
    const lensGeo = new THREE.SphereGeometry(0.056 * s, 20, 16);
    lensGeo.scale(1.0, 1.0, 0.36);
    lensGeo.rotateX(-0.34);
    lensGeo.rotateY(side * 0.24);
    lensGeo.translate(gc.x + side * 0.002 * s, gc.y, gc.z + 0.008 * s);
    lensParts.push(skinStaticGeometry(lensGeo, headOnlyWeights));

    // Tiny brass side hinge bolts
    goldParts.push(
      buildCenteredEllipsoid(V(side * 0.156, 0.785, 0.125), [0.014 * s, 0.018 * s, 0.018 * s], 8, 10, headOnlyWeights),
    );
  }
  // Chrome nose bridge + dark strap wrapping around temples
  chromeParts.push(
    buildLoftedMesh(
      [
        { center: V(-0.028, 0.785, 0.158), rx: 0.010, ry: 0.012, weights: headOnlyWeights },
        { center: V(0, 0.790, 0.168), rx: 0.011, ry: 0.013, weights: headOnlyWeights },
        { center: V(0.028, 0.785, 0.158), rx: 0.010, ry: 0.012, weights: headOnlyWeights },
      ],
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );
  pantsParts.push(
    buildLoftedMesh(
      [
        { center: V(-0.152, 0.782, 0.116), rx: 0.011, ry: 0.016, weights: headOnlyWeights },
        { center: V(-0.202, 0.765, 0.010), rx: 0.012, ry: 0.018, weights: headOnlyWeights },
        { center: V(-0.152, 0.750, -0.128), rx: 0.012, ry: 0.018, weights: headOnlyWeights },
        { center: V(0, 0.742, -0.178), rx: 0.012, ry: 0.018, weights: headOnlyWeights },
        { center: V(0.152, 0.750, -0.128), rx: 0.012, ry: 0.018, weights: headOnlyWeights },
        { center: V(0.202, 0.765, 0.010), rx: 0.012, ry: 0.018, weights: headOnlyWeights },
        { center: V(0.152, 0.782, 0.116), rx: 0.011, ry: 0.016, weights: headOnlyWeights },
      ],
      { radialSegments: 10, capStart: true, capEnd: true },
    ),
  );

  // 5. White Lab Coat Body Shell + Folded Lapels + Pocket Flaps + Sleeves
  coatParts.push(
    buildContinuousLabCoatShell(
      [
        { y: 0.490 * s, zMid: 0.008 * s, rx: 0.140 * s, rz: 0.130 * s, thick: 0.020 * s },
        { y: 0.420 * s, zMid: 0.004 * s, rx: 0.174 * s, rz: 0.154 * s, thick: 0.020 * s },
        { y: 0.340 * s, zMid: 0.002 * s, rx: 0.184 * s, rz: 0.162 * s, thick: 0.020 * s },
        { y: 0.270 * s, zMid: -0.002 * s, rx: 0.186 * s, rz: 0.166 * s, thick: 0.020 * s },
        { y: 0.205 * s, zMid: -0.006 * s, rx: 0.192 * s, rz: 0.172 * s, thick: 0.020 * s },
      ],
      32,
      36,
      0.008 * s,
      bodySpineWeights,
    ),
  );
  // Crisp folded collar lapels & rolled sleeves + hip pockets
  for (const side of [-1, 1] as const) {
    // Folded coat lapel along front opening
    coatParts.push(
      buildRoundedBox(
        0.044 * s,
        0.165 * s,
        0.024 * s,
        0.008 * s,
        V(side * 0.105, 0.405, 0.130),
        [{ boneIndex: idx.Spine_02, weight: 0.65 }, { boneIndex: idx.Spine_01, weight: 0.35 }],
        -0.12,
        side * 0.42,
        side * 0.14,
      ),
      // Upper collar fold
      buildRoundedBox(
        0.068 * s,
        0.044 * s,
        0.028 * s,
        0.008 * s,
        V(side * 0.105, 0.488, 0.072),
        [{ boneIndex: idx.Spine_02, weight: 0.55 }, { boneIndex: idx.Neck, weight: 0.45 }],
        0.22,
        side * 0.55,
        side * 0.18,
      ),
      // Pocket flap
      buildRoundedBox(
        0.056 * s,
        0.048 * s,
        0.018 * s,
        0.006 * s,
        V(side * 0.145, 0.275, 0.105),
        [{ boneIndex: idx.Spine_01, weight: 0.72 }, { boneIndex: idx.Pelvis, weight: 0.28 }],
        0,
        side * 0.65,
        0,
      ),
    );
    // Cyan piping accent on chest pocket
    shirtParts.push(
      buildRoundedBox(
        0.048 * s,
        0.010 * s,
        0.016 * s,
        0.003 * s,
        V(side * 0.145, 0.298, 0.108),
        [{ boneIndex: idx.Spine_01, weight: 0.72 }, { boneIndex: idx.Pelvis, weight: 0.28 }],
        0,
        side * 0.65,
        0,
      ),
    );

    // Coat short sleeves wrapping shoulder cleanly
    const armBone = side < 0 ? idx.Front_Leg_L : idx.Front_Leg_R;
    coatParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.148, 0.430, 0.012), rx: 0.068, ry: 0.064, weights: [{ boneIndex: idx.Spine_02, weight: 0.58 }, { boneIndex: armBone, weight: 0.42 }] },
          { center: V(side * 0.198, 0.398, 0.025), rx: 0.064, ry: 0.062, weights: [{ boneIndex: armBone, weight: 0.76 }, { boneIndex: idx.Spine_02, weight: 0.24 }] },
          { center: V(side * 0.232, 0.365, 0.042), rx: 0.062, ry: 0.058, weights: [{ boneIndex: armBone, weight: 0.90 }, { boneIndex: idx.Spine_02, weight: 0.10 }] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
  }

  // 6. Both Chameleon Arms & 3-Fingered Hands Clearly Sculpted (Emerging cleanly from cuffs!)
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
    const handEnd = side < 0
      ? V(-0.278, 0.285, 0.102)
      : V(0.282, 0.305, 0.118);
    const elbowPos = side < 0
      ? V(-0.248, 0.338, 0.062)
      : V(0.252, 0.345, 0.072);

    skinParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.195, 0.396, 0.026), rx: 0.042, ry: 0.040, weights: armWeights },
          { center: V(side * 0.228, 0.366, 0.044), rx: 0.040, ry: 0.038, weights: armWeights },
          { center: elbowPos, rx: 0.038, ry: 0.036, weights: handWeights },
          { center: handEnd, rx: 0.036, ry: 0.032, weights: handWeights },
        ],
        { radialSegments: 14, capStart: true, capEnd: true },
      ),
      // Plump palm cushion
      buildCenteredEllipsoid(handEnd, [0.042 * s, 0.034 * s, 0.044 * s], 12, 14, handWeights),
    );

    // 3 sculpted fingers + 1 opposable thumb cleanly splayed
    for (const fOff of [
      [-0.018, -0.028, 0.032],
      [0.000, -0.034, 0.038],
      [0.018, -0.028, 0.030],
    ]) {
      const fTip = handEnd.clone().add(V(side * 0.014 + fOff[0], fOff[1], fOff[2]));
      skinParts.push(
        buildLoftedMesh(
          [
            { center: handEnd.clone().add(V(fOff[0] * 0.4, -0.010, 0.012)), rx: 0.013, ry: 0.013, weights: handWeights },
            { center: fTip, rx: 0.008, ry: 0.008, weights: handWeights },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
    }
    // Opposable thumb
    const thumbTip = handEnd.clone().add(V(-side * 0.024, 0.008, 0.032));
    skinParts.push(
      buildLoftedMesh(
        [
          { center: handEnd.clone().add(V(-side * 0.014, 0.002, 0.014)), rx: 0.013, ry: 0.013, weights: handWeights },
          { center: thumbTip, rx: 0.008, ry: 0.008, weights: handWeights },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
  }

  // 7. Navy Explorer Pants, Waist Belt & Grounded 3-Toed Chameleon Feet
  pantsParts.push(
    buildLoftedMesh(
      [
        { center: V(0, 0.275, 0.005), rx: 0.168, ry: 0.145, weights: [{ boneIndex: idx.Pelvis, weight: 0.58 }, { boneIndex: idx.Spine_01, weight: 0.42 }] },
        { center: V(0, 0.215, 0.002), rx: 0.164, ry: 0.140, weights: [{ boneIndex: idx.Pelvis, weight: 0.88 }, { boneIndex: idx.Spine_01, weight: 0.12 }] },
      ],
      { radialSegments: 24, capStart: true, capEnd: true },
    ),
  );
  // Fitted teal waist belt & gold lab buckle tucked neatly inside coat opening
  shirtParts.push(buildSkinnedTorusRing(0.142 * s, 0.015 * s, V(0, 0.262, 0.005), Math.PI * 0.5, 0, [{ boneIndex: idx.Pelvis, weight: 0.65 }, { boneIndex: idx.Spine_01, weight: 0.35 }], 0.86));
  goldParts.push(
    buildRoundedBox(0.044 * s, 0.030 * s, 0.016 * s, 0.005 * s, V(0, 0.262, 0.132), [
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

    // Trouser cuff around upper thigh
    pantsParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.102, 0.225, 0.008), rx: 0.072, ry: 0.068, weights: [{ boneIndex: idx.Pelvis, weight: 0.65 }, { boneIndex: legBone, weight: 0.35 }] },
          { center: V(side * 0.104, 0.148, 0.014), rx: 0.064, ry: 0.062, weights: legWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // Green lower leg & ankle cleanly joined inside trouser cuff
    skinParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.104, 0.170, 0.014), rx: 0.048, ry: 0.048, weights: legWeights },
          { center: V(side * 0.108, 0.095, 0.020), rx: 0.044, ry: 0.044, weights: footWeights },
          { center: V(side * 0.108, 0.042, 0.022), rx: 0.046, ry: 0.046, weights: footWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
      // Wide padded chameleon foot platform strictly grounded (minY ≈ 0.0015)
      buildLoftedMesh(
        [
          { center: V(side * 0.108, 0.032, -0.022), rx: 0.046, ry: 0.030, weights: footWeights },
          { center: V(side * 0.108, 0.030, 0.032), rx: 0.062, ry: 0.028, weights: footWeights },
          { center: V(side * 0.108, 0.025, 0.092), rx: 0.056, ry: 0.023, weights: footWeights },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    // 3 splayed front toes + tiny ivory claw tips flush at minY ~ 0.0015m
    for (const [dx, dz] of [
      [-0.036, 0.125],
      [0.000, 0.145],
      [0.036, 0.125],
    ]) {
      skinParts.push(
        buildLoftedMesh(
          [
            { center: V(side * 0.108 + dx * 0.5, 0.022, 0.072), rx: 0.020, ry: 0.018, weights: footWeights },
            { center: V(side * 0.108 + dx, 0.016, dz), rx: 0.016, ry: 0.014, weights: footWeights },
          ],
          { radialSegments: 10, capStart: true, capEnd: true },
        ),
      );
      goldParts.push(
        buildLoftedMesh(
          [
            { center: V(side * 0.108 + dx, 0.015, dz + 0.006), rx: 0.011, ry: 0.010, weights: footWeights },
            { center: V(side * 0.108 + dx * 1.08, 0.008, dz + 0.028), rx: 0.003, ry: 0.003, weights: footWeights },
          ],
          { radialSegments: 8, capStart: true, capEnd: true },
        ),
      );
    }
  }

  // 8. Explorer Field Backpack & Glowing Cyan Potion Vial
  const packWeights: BoneWeightSample[] = [
    { boneIndex: idx.Spine_02, weight: 0.68 },
    { boneIndex: idx.Spine_01, weight: 0.32 },
  ];
  packParts.push(
    buildRoundedBox(0.22 * s, 0.20 * s, 0.11 * s, 0.036 * s, V(0, 0.385, -0.215), packWeights, 0.06, 0, 0),
    buildRoundedBox(0.23 * s, 0.068 * s, 0.118 * s, 0.026 * s, V(0, 0.458, -0.210), packWeights, 0.14, 0, 0),
  );
  for (const side of [-1, 1] as const) {
    // Silver backpack clasps
    chromeParts.push(
      buildRoundedBox(0.024 * s, 0.034 * s, 0.014 * s, 0.004 * s, V(side * 0.056, 0.415, -0.272), packWeights),
    );
    // Blue padded shoulder straps looping cleanly over coat shoulders & tucking under armhole
    packParts.push(
      buildLoftedMesh(
        [
          { center: V(side * 0.078, 0.466, -0.162), rx: 0.015, ry: 0.008, weights: packWeights },
          { center: V(side * 0.105, 0.496, -0.045), rx: 0.015, ry: 0.008, weights: packWeights },
          { center: V(side * 0.108, 0.478, 0.068), rx: 0.014, ry: 0.008, weights: packWeights },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
  }
  // Miniature glowing cyan science test tube mounted in right backpack holster
  potionParts.push(
    buildLoftedMesh(
      [
        { center: V(0.118, 0.365, -0.215), rx: 0.022, ry: 0.022, weights: packWeights },
        { center: V(0.128, 0.495, -0.220), rx: 0.022, ry: 0.022, weights: packWeights },
      ],
      { radialSegments: 14, capStart: true, capEnd: true },
    ),
  );
  chromeParts.push(
    buildLoftedMesh(
      [
        { center: V(0.128, 0.495, -0.220), rx: 0.025, ry: 0.025, weights: packWeights },
        { center: V(0.130, 0.515, -0.220), rx: 0.025, ry: 0.025, weights: packWeights },
      ],
      { radialSegments: 14, capStart: true, capEnd: true },
    ),
  );

  // 9. Signature Curled Spiral Chameleon Tail (clearly visible from Front, 3/4, Side & Back!)
  const tailControlPts = [
    V(-0.020, 0.232, -0.115),
    V(-0.115, 0.218, -0.165),
    V(-0.235, 0.208, -0.130),
    V(-0.345, 0.232, -0.065),
    V(-0.405, 0.295, -0.045),
    V(-0.405, 0.378, -0.055),
    V(-0.345, 0.422, -0.072),
    V(-0.282, 0.395, -0.078),
    V(-0.265, 0.335, -0.075),
    V(-0.298, 0.298, -0.068),
    V(-0.340, 0.322, -0.062),
  ];
  const tailCurve = new THREE.CatmullRomCurve3(tailControlPts);
  const tailSlices = 42;
  const tailRings = [];
  for (let i = 0; i <= tailSlices; i++) {
    const t = i / tailSlices;
    const pt = tailCurve.getPoint(t);
    const radius = THREE.MathUtils.lerp(0.056, 0.015, Math.pow(t, 0.85)) * s;
    let w: BoneWeightSample[];
    if (t < 0.25) {
      const b = t / 0.25;
      w = [
        { boneIndex: idx.Pelvis, weight: (1 - b) * 0.45 },
        { boneIndex: idx.Tail_01, weight: 0.55 + b * 0.45 },
      ];
    } else if (t < 0.55) {
      const b = (t - 0.25) / 0.30;
      w = [
        { boneIndex: idx.Tail_01, weight: 1 - b },
        { boneIndex: idx.Tail_02, weight: b },
      ];
    } else if (t < 0.82) {
      const b = (t - 0.55) / 0.27;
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
    tailRings.push({ center: pt, rx: radius, ry: radius, weights: w });
  }
  tailParts.push(buildLoftedMesh(tailRings, { radialSegments: 16, capStart: true, capEnd: true }));

  // Build SkinnedMeshes & bind to shared 21-bone skeleton
  const rootGroup = new THREE.Group();
  rootGroup.name = `${cfg.shotPrefix}_Root`;
  rootGroup.add(rootBone);

  const addSkinned = (name: string, parts: THREE.BufferGeometry[], mat: THREE.Material) => {
    if (parts.length === 0) return;
    const geo = mergeSkinnedGeometries(parts);
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.bind(skeleton);
    rootGroup.add(mesh);
  };

  addSkinned('Chameleon_Emerald_Body_Mesh', skinParts, matSkin);
  addSkinned('Chameleon_Belly_Chin_Mesh', bellyParts, matBelly);
  addSkinned('Chameleon_Crest_Teal_Mesh', crestParts, matCrestCyan);
  addSkinned('Chameleon_Striped_Tail_Mesh', tailParts, matTail);
  addSkinned('Chameleon_Eye_Turrets_Mesh', turretParts, matTurret);
  addSkinned('Chameleon_Eyes_Mesh', eyeParts, matEye);
  addSkinned('Chameleon_Mouth_Tongue_Mesh', mouthParts, matMouth);
  addSkinned('Chameleon_LabCoat_Mesh', coatParts, matCoat);
  addSkinned('Chameleon_Shirt_Belt_Mesh', shirtParts, matShirtCyan);
  addSkinned('Chameleon_Pants_Strap_Mesh', pantsParts, matPantsNavy);
  addSkinned('Chameleon_Backpack_Mesh', packParts, matBackpack);
  addSkinned('Chameleon_Goggle_Chrome_Mesh', chromeParts, matChrome);
  addSkinned('Chameleon_Goggle_Lens_Mesh', lensParts, matGoggleLens);
  addSkinned('Chameleon_Gold_Buckle_Claws_Mesh', goldParts, matGold);
  addSkinned('Chameleon_Potion_Vial_Mesh', potionParts, matPotionGlow);

  const eyelidMesh = makeEyelidMesh();
  eyelidMesh.castShadow = false;
  eyelidMesh.receiveShadow = true;
  eyelidMesh.bind(skeleton);
  rootGroup.add(eyelidMesh);

  // Animations (All 10 shared PintarVerse contract clips)
  const qTrack = (boneName: ChameleonBoneName, times: number[], eulers: [number, number, number][], localRot = true) => {
    const vals: number[] = [];
    for (const [rx, ry, rz] of eulers) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
      vals.push(q.x, q.y, q.z, q.w);
    }
    if (!localRot) {
      return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
    }
    return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals);
  };

  const pelvisBase = worldPos.Pelvis.toArray();
  const posTrack = (boneName: ChameleonBoneName, times: number[], offsets: [number, number, number][], base: number[]) => {
    const vals: number[] = [];
    for (const [dx, dy, dz] of offsets) {
      vals.push(base[0] + dx * s, base[1] + dy * s, base[2] + dz * s);
    }
    return new THREE.VectorKeyframeTrack(`${boneName}.position`, times, vals);
  };

  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      posTrack('Pelvis', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.012, 0], [0, 0, 0]], pelvisBase),
      qTrack('Spine_02', [0, 1.2, 2.4], [[0, 0, 0], [-0.035, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.8, 1.6, 2.4], [[0, 0, 0], [0.03, 0.07, 0.04], [0.02, -0.06, -0.03], [0, 0, 0]]),
      qTrack('Tail_01', [0, 1.2, 2.4], [[0, 0, 0], [0.04, 0.08, 0.04], [0, 0, 0]]),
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
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.08, 0.18, 0.08], [0, 0, 0], [-0.06, -0.16, -0.06], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.06, 0.12, 0.08], [0, 0, 0], [-0.05, -0.12, -0.06], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.2, [
      posTrack('Pelvis', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.034, 0], [0, 0, 0], [0, 0.026, 0], [0, 0, 0]], pelvisBase),
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0, -0.34], [0, 0, 0.06], [0, 0, -0.28], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.14, 0, 0.32], [0, 0, -0.05], [-0.12, 0, 0.26], [0, 0, 0]]),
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
      qTrack('Front_Leg_L', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0, -0.32], [0, 0, 0.05], [0, 0, -0.26], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.16, 0, 0.32], [0, 0, -0.05], [-0.12, 0, 0.25], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0.10, 0.16, 0.06], [0, -0.14, 0], [0.08, 0.12, 0], [0, 0, 0]]),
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
      qTrack('Front_Leg_L', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [0, 0, -0.34], [0, 0, -0.18], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.6, 1.2, 1.8], [[0, 0, 0], [-0.16, 0, 0.34], [-0.08, 0, 0.18], [0, 0, 0]]),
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
        pipelineVersion: 'v3.4.0-chameleon-scientist',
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

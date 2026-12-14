import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
} from './organicMeshKit';
import {
  bakeDovePlumageTextures,
  bakeDoveWingFeatherTextures,
  bakeGoldArmorTextures,
  bakeOrangeBeakFootTextures,
  bakeSapphireEyeTextures,
  bakeCrystalTextures,
} from './pbrTextureBakery';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

const AVIAN_BONE_NAMES = [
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

type AvianBoneName = (typeof AVIAN_BONE_NAMES)[number];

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

/**
 * Builds a volumetric, sculpted 3D avian feather blade with explicit surface normal orientation (`up: faceNormal`)
 * and feather-length UVs (U = 0 root -> 1 rounded tip, V = across feather width) so gradient & rachis align cleanly!
 */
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
  // Remap UV so U runs 0..1 from quill root -> rounded tip (matching bakeDoveWingFeatherTextures!)
  // and V peaks cleanly around 0.5 at the central rachis on both top and bottom faces.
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

/**
 * Builds a smooth closed metallic torus bezel ring bound directly to skeleton weights.
 */
function buildSkinnedTorusRing(
  majorRadius: number,
  tubeRadius: number,
  center: THREE.Vector3,
  tiltX: number,
  weights: BoneWeightSample[],
): THREE.BufferGeometry {
  const geo = new THREE.TorusGeometry(majorRadius, tubeRadius, 18, 36);
  geo.scale(1, 1, 0.72);
  geo.rotateX(tiltX);
  geo.translate(center.x, center.y, center.z);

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

function buildAvianSkeleton(): {
  rootBone: THREE.Bone;
  bones: THREE.Bone[];
  byName: Record<AvianBoneName, number>;
  pelvisPos: [number, number, number];
} {
  const boneMap = new Map<AvianBoneName, THREE.Bone>();
  for (const name of AVIAN_BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    boneMap.set(name, b);
  }
  const get = (n: AvianBoneName) => boneMap.get(n)!;
  const pelvisPos: [number, number, number] = [0, 0.24, -0.02];

  get('Root').position.set(0, 0, 0);
  get('Pelvis').position.set(...pelvisPos);
  get('Spine_01').position.set(0, 0.12, 0.03);
  get('Spine_02').position.set(0, 0.14, 0.03);
  get('Neck').position.set(0, 0.11, 0.02);
  get('Head').position.set(0, 0.105, 0.015);
  get('Jaw').position.set(0, -0.042, 0.21);

  get('Tail_01').position.set(0, 0.02, -0.15);
  get('Tail_02').position.set(0, 0.04, -0.07);
  get('Tail_03').position.set(0, 0.05, -0.07);
  get('Tail_Tip').position.set(0, 0.05, -0.05);

  get('Hind_Leg_L').position.set(-0.112, -0.07, 0.030);
  get('Hind_Leg_R').position.set(0.112, -0.07, 0.030);

  get('Wing_Root_L').position.set(-0.178, -0.055, -0.020);
  get('Wing_Mid_L').position.set(-0.085, 0.020, -0.045);
  get('Wing_Tip_L').position.set(-0.080, 0.045, -0.055);

  get('Wing_Root_R').position.set(0.178, -0.055, -0.020);
  get('Wing_Mid_R').position.set(0.085, 0.020, -0.045);
  get('Wing_Tip_R').position.set(0.080, 0.045, -0.055);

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

function buildMerpatiStarter() {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'pet_dove_indo_starter';
  const { rootBone, bones, byName, pelvisPos } = buildAvianSkeleton();
  rootGroup.add(rootBone);
  const skeleton = new THREE.Skeleton(bones);

  // =========================================================================
  // 1. VELVETY AVIAN PBR TEXTURES & MATERIALS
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
    roughness: 0.78,
    metalness: 0.01,
    color: '#FFFFFF',
  });

  const cobaltFeatherTex = bakeDoveWingFeatherTextures(512, ['#1E3A8A', '#2563EB', '#93C5FD']);
  const cobaltFeatherMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Feathers_Cobalt',
    map: cobaltFeatherTex.map,
    normalMap: cobaltFeatherTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: cobaltFeatherTex.roughnessMap,
    emissiveMap: cobaltFeatherTex.emissiveMap,
    emissive: new THREE.Color('#3B82F6'),
    emissiveIntensity: 0.18,
    roughness: 0.54,
    metalness: 0.04,
  });

  const whiteWingTex = bakeDoveWingFeatherTextures(512, ['#E2E8F0', '#F8FAFC', '#FFFFFF']);
  const whiteWingMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Wing_Coverts_White',
    map: whiteWingTex.map,
    normalMap: whiteWingTex.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: whiteWingTex.roughnessMap,
    roughness: 0.68,
    metalness: 0.02,
  });

  const collarTex = bakeDoveWingFeatherTextures(256, ['#1E40AF', '#2563EB', '#60A5FA']);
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
    name: 'Merpati_Medallion_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.30, 0.30),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.88,
    emissive: '#B45309',
    emissiveIntensity: 0.12,
  });

  const gemTex = bakeCrystalTextures(256, { primary: '#38BDF8', highlight: '#E0F2FE', deep: '#0284C7' });
  const gemMat = new THREE.MeshStandardMaterial({
    name: 'Merpati_Medallion_Sapphire',
    map: gemTex.map,
    emissiveMap: gemTex.emissiveMap,
    emissive: '#38BDF8',
    emissiveIntensity: 0.58,
    roughness: 0.14,
    metalness: 0.22,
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
  // 2. ULTRA-SMOOTH PLUMP PEAR TORSO, CHUBBY CHEEKS HEAD & CROWN PLUMES
  // =========================================================================
  const headCenter = new THREE.Vector3(0, 0.700, 0.056);
  const [hx, hy, hz] = [0.252, 0.228, 0.236];

  // Smooth 20-slice Catmull-Rom spline body loft (zero polygonal kinks in side/back silhouette)
  const rawCtrl = [
    { pos: new THREE.Vector3(0, 0.288, -0.212), rx: 0.052, ry: 0.048 },
    { pos: new THREE.Vector3(0, 0.248, -0.138), rx: 0.148, ry: 0.136 },
    { pos: new THREE.Vector3(0, 0.236, -0.045), rx: 0.212, ry: 0.190 },
    { pos: new THREE.Vector3(0, 0.295, 0.025), rx: 0.230, ry: 0.208 },
    { pos: new THREE.Vector3(0, 0.388, 0.046), rx: 0.216, ry: 0.198 },
    { pos: new THREE.Vector3(0, 0.482, 0.048), rx: 0.180, ry: 0.168 },
    { pos: new THREE.Vector3(0, 0.566, 0.050), rx: 0.144, ry: 0.136 },
    { pos: new THREE.Vector3(0, 0.642, 0.056), rx: 0.132, ry: 0.126 },
  ];
  const centerCurve = new THREE.CatmullRomCurve3(rawCtrl.map((c) => c.pos));
  const radCurve = new THREE.CatmullRomCurve3(rawCtrl.map((c, idx) => new THREE.Vector3(idx / (rawCtrl.length - 1), c.rx, c.ry)));

  const bodyStations = [];
  const sliceCount = 24;
  for (let i = 0; i <= sliceCount; i++) {
    const t = i / sliceCount;
    const center = centerCurve.getPoint(t);
    const radPt = radCurve.getPoint(t);
    const rx = Math.max(0.03, radPt.y);
    const ry = Math.max(0.03, radPt.z);
    let weights: BoneWeightSample[];
    if (t < 0.16) {
      const k = t / 0.16;
      weights = [{ boneIndex: byName.Tail_01, weight: 0.68 * (1 - k) }, { boneIndex: byName.Pelvis, weight: 0.32 + 0.68 * k }];
    } else if (t < 0.42) {
      const k = (t - 0.16) / 0.26;
      weights = [{ boneIndex: byName.Pelvis, weight: 1 - k * 0.65 }, { boneIndex: byName.Spine_01, weight: k * 0.65 }];
    } else if (t < 0.68) {
      const k = (t - 0.42) / 0.26;
      weights = [{ boneIndex: byName.Spine_01, weight: 0.35 * (1 - k) }, { boneIndex: byName.Spine_02, weight: 0.65 + 0.35 * k }];
    } else if (t < 0.88) {
      const k = (t - 0.68) / 0.20;
      weights = [{ boneIndex: byName.Spine_02, weight: 0.55 * (1 - k) }, { boneIndex: byName.Neck, weight: 0.45 + 0.55 * k }];
    } else {
      const k = (t - 0.88) / 0.12;
      weights = [{ boneIndex: byName.Neck, weight: 0.65 * (1 - k) }, { boneIndex: byName.Head, weight: 0.35 + 0.65 * k }];
    }
    bodyStations.push({ center, rx, ry, weights });
  }

  const bodyLoft = buildLoftedMesh(bodyStations, { radialSegments: 44, uvRepeatU: 1, uvRepeatV: 1 });

  // Cute chubby chibi dove head with smooth lower cheeks
  const sculptHead = (p: THREE.Vector3, _nx: number, ny: number, nz: number) => {
    if (ny < 0.04 && ny > -0.52) {
      p.x *= 1 + 0.08 * Math.exp(-Math.pow((ny + 0.18) / 0.28, 2));
    }
    if (nz > 0.25 && ny > -0.35 && ny < 0.22) {
      p.z += 0.014 * Math.exp(-Math.pow((ny + 0.06) / 0.24, 2));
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
    48,
    36,
    sculptHead,
    (p) => {
      const neckBlend = p.y < headCenter.y - 0.12 ? Math.min(0.45, (headCenter.y - 0.12 - p.y) * 2.4) : 0;
      return [
        { boneIndex: byName.Head, weight: 1 - neckBlend },
        { boneIndex: byName.Neck, weight: neckBlend },
      ];
    },
  );

  // 3 Soft plush rounded crown plumes curving playfully backward-right (concept art match!)
  const tuftBase = headCenter.clone().add(new THREE.Vector3(0.005, hy * 0.88, 0.008));
  const crownTufts: THREE.BufferGeometry[] = [
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(0, -0.025, 0.015)),
      tuftBase.clone().add(new THREE.Vector3(0.026, 0.105, -0.095)),
      0.064,
      0.034,
      0.16,
      new THREE.Vector3(0.1, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(-0.024, -0.028, 0.008)),
      tuftBase.clone().add(new THREE.Vector3(-0.032, 0.078, -0.068)),
      0.052,
      0.028,
      0.14,
      new THREE.Vector3(-0.2, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
    buildAvianFeatherBlade(
      tuftBase.clone().add(new THREE.Vector3(0.026, -0.028, 0.008)),
      tuftBase.clone().add(new THREE.Vector3(0.058, 0.072, -0.065)),
      0.050,
      0.026,
      0.14,
      new THREE.Vector3(0.25, 0.65, 0.75),
      [{ boneIndex: byName.Head, weight: 1 }],
      [{ boneIndex: byName.Head, weight: 1 }],
    ),
  ];

  // Plump feathered white thigh puffs tucking cleanly into lower belly
  const thighPuffs: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const xFoot = side * 0.112;
    thighPuffs.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(xFoot * 0.64, 0.255, 0.020), rx: 0.092, ry: 0.094, weights: [{ boneIndex: byName.Pelvis, weight: 0.80 }, { boneIndex: legBone, weight: 0.20 }] },
          { center: new THREE.Vector3(xFoot * 0.88, 0.195, 0.026), rx: 0.072, ry: 0.076, weights: [{ boneIndex: byName.Pelvis, weight: 0.40 }, { boneIndex: legBone, weight: 0.60 }] },
          { center: new THREE.Vector3(xFoot, 0.135, 0.026), rx: 0.048, ry: 0.050, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.105, 0.026), rx: 0.028, ry: 0.028, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
  }

  const bodyPlumageGeo = mergeSkinnedGeometries([bodyLoft, headGeo, ...crownTufts, ...thighPuffs]);

  // =========================================================================
  // 3. EXPRESSIVE SAPPHIRE EYES, LASHES, BLINK, FLUSH BLUSH & CUTE BEAK
  // =========================================================================
  const eyeGeos: THREE.BufferGeometry[] = [];
  const lashGeos: THREE.BufferGeometry[] = [];
  const blushGeos: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const eyeSocketPt = evalHeadSurface(side * 0.43, 0.08, 0.88);
    const eyeCenter = eyeSocketPt.clone().add(new THREE.Vector3(side * -0.003, 0.004, -0.015));
    const eyeYaw = side * 0.18;
    const eyeRoll = side * -0.04;
    const rotateEyeLocal = (p: THREE.Vector3) => {
      const xr = p.x * Math.cos(eyeRoll) - p.y * Math.sin(eyeRoll);
      const yr = p.x * Math.sin(eyeRoll) + p.y * Math.cos(eyeRoll);
      const xy = xr * Math.cos(eyeYaw) + p.z * Math.sin(eyeYaw);
      const zy = -xr * Math.sin(eyeYaw) + p.z * Math.cos(eyeYaw);
      return new THREE.Vector3(xy, yr, zy);
    };

    const rxE = 0.074;
    const ryE = 0.084;
    const rzE = 0.050;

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
      const scale = rNorm > 1e-4 ? Math.min(1.4, rNorm * backPush) / rNorm : 1;
      const u = 0.5 + (lx / rxE) * 0.41 * scale;
      const v = 0.5 - (ly / ryE) * 0.41 * scale;
      eUv.setXY(i, THREE.MathUtils.clamp(u, 0.02, 0.98), THREE.MathUtils.clamp(v, 0.02, 0.98));
    }
    eUv.needsUpdate = true;
    eyeGeos.push(eyeGeo);

    // Smooth curved dark upper lash line
    const lashPts: Array<[number, number]> = [];
    for (let k = 0; k <= 14; k++) {
      const ang = THREE.MathUtils.lerp(Math.PI * 0.14, Math.PI * 0.86, k / 14);
      lashPts.push([-Math.cos(ang) * (rxE * 0.97), Math.sin(ang) * (ryE * 0.99)]);
    }
    const lashGeo = buildLoftedMesh(
      lashPts.map(([lx, ly], idx) => {
        const u2 = Math.min(0.94, (lx * lx) / ((rxE * 1.01) ** 2) + (ly * ly) / ((ryE * 1.01) ** 2));
        const lz = rzE * 1.02 * Math.sqrt(Math.max(0.04, 1 - u2)) + 0.0025;
        const p = rotateEyeLocal(new THREE.Vector3(lx, ly, lz));
        const edgeFade = Math.sin((idx / (lashPts.length - 1)) * Math.PI);
        const taper = 0.002 + edgeFade * 0.0036;
        return {
          center: p.add(eyeCenter),
          rx: taper,
          ry: taper,
          weights: [{ boneIndex: byName.Head, weight: 1 }],
        };
      }),
      { radialSegments: 10 },
    );

    // Blink eyelid shell with valid morphTarget displacement
    const eyelidGeo = buildSculptedEllipsoid(
      rxE * 1.06,
      ryE * 1.05,
      rzE * 1.08,
      24,
      18,
      (p, _nx, ny, nz) => {
        if (ny < -0.05 || nz < -0.1) {
          p.set(0, 0.02, -0.088);
        } else {
          p.multiplyScalar(0.56);
          p.z -= 0.088;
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
      if (dy > -0.01) {
        blinkLid[i * 3] = eyeCenter.x + dx * 1.45;
        blinkLid[i * 3 + 1] = eyeCenter.y - dy * 1.25;
        blinkLid[i * 3 + 2] = eyeCenter.z + dz + 0.095;
      } else {
        blinkLid[i * 3] = vx;
        blinkLid[i * 3 + 1] = vy;
        blinkLid[i * 3 + 2] = vz;
      }
    }
    const lidBlinkAttr = new THREE.BufferAttribute(blinkLid, 3);
    lidBlinkAttr.name = 'Blink';
    eyelidGeo.morphAttributes.position = [lidBlinkAttr];

    // Flush rosy cheek blush tangent to front-lower cheek surface (no edge bumps!)
    const cheekPt = evalHeadSurface(side * 0.56, -0.22, 0.78);
    const cheekYaw = side * 0.50;
    blushGeos.push(
      buildSculptedEllipsoid(
        0.036,
        0.019,
        0.008,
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

  // Cute short softly-pointed baby dove beak (no blunt bump at tip!)
  const beakRoot = evalHeadSurface(0, -0.08, 0.99);
  const upperBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(new THREE.Vector3(0, 0.006, -0.025)), rx: 0.054, ry: 0.034, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, 0.004, 0.016)), rx: 0.046, ry: 0.028, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.002, 0.050)), rx: 0.032, ry: 0.020, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.010, 0.076)), rx: 0.014, ry: 0.010, weights: [{ boneIndex: byName.Head, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.014, 0.088)), rx: 0.004, ry: 0.004, weights: [{ boneIndex: byName.Head, weight: 1 }] },
    ],
    { radialSegments: 24, capStart: true, capEnd: true },
  );

  const lowerBeakGeo = buildLoftedMesh(
    [
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.018, -0.022)), rx: 0.042, ry: 0.018, weights: [{ boneIndex: byName.Head, weight: 0.45 }, { boneIndex: byName.Jaw, weight: 0.55 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.020, 0.014)), rx: 0.034, ry: 0.015, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.018, 0.046)), rx: 0.020, ry: 0.010, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
      { center: beakRoot.clone().add(new THREE.Vector3(0, -0.016, 0.068)), rx: 0.005, ry: 0.004, weights: [{ boneIndex: byName.Jaw, weight: 1 }] },
    ],
    { radialSegments: 20, capStart: true, capEnd: true },
  );

  // =========================================================================
  // 4. SLEEK ROYAL-BLUE NECK COLLAR + GOLD BEZEL RING & SAPPHIRE MEDALLION
  // =========================================================================
  const collarRingPts: Array<[number, number, number, number, number]> = [
    [-0.160, 0.518, 0.032, 0.028, 0.024],
    [-0.126, 0.510, 0.132, 0.030, 0.024],
    [-0.062, 0.494, 0.190, 0.032, 0.024],
    [0.0, 0.482, 0.210, 0.036, 0.026],
    [0.062, 0.494, 0.190, 0.032, 0.024],
    [0.126, 0.510, 0.132, 0.030, 0.024],
    [0.160, 0.518, 0.032, 0.028, 0.024],
    [0.114, 0.522, -0.082, 0.030, 0.026],
    [0.0, 0.525, -0.112, 0.032, 0.026],
    [-0.114, 0.522, -0.082, 0.030, 0.026],
    [-0.160, 0.518, 0.032, 0.028, 0.024],
  ];
  const collarMergedGeo = buildLoftedMesh(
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
  );

  // Crisp gold torus bezel ring + recessed centered sapphire cabochon forward of chest
  const medCenter = new THREE.Vector3(0, 0.440, 0.236);
  const medWeights: BoneWeightSample[] = [
    { boneIndex: byName.Spine_02, weight: 0.72 },
    { boneIndex: byName.Spine_01, weight: 0.28 },
  ];
  const medBezelRing = buildSkinnedTorusRing(0.044, 0.011, medCenter, -0.18, medWeights);
  const medBailLoop = buildSkinnedTorusRing(
    0.012,
    0.005,
    medCenter.clone().add(new THREE.Vector3(0, 0.046, -0.010)),
    0.22,
    medWeights,
  );
  const medBackPlate = buildSculptedEllipsoid(
    0.040,
    0.040,
    0.007,
    24,
    14,
    (p) => {
      p.applyEuler(new THREE.Euler(-0.18, 0, 0));
      p.add(medCenter.clone().add(new THREE.Vector3(0, 0, -0.005)));
    },
    () => medWeights,
  );
  const medGem = buildSculptedEllipsoid(
    0.032,
    0.032,
    0.012,
    24,
    16,
    (p) => {
      p.applyEuler(new THREE.Euler(-0.18, 0, 0));
      p.add(medCenter.clone().add(new THREE.Vector3(0, 0, 0.003)));
    },
    () => medWeights,
  );

  // =========================================================================
  // 5. COHESIVE PLUMP LAYERED AVIAN WINGS (Semi-Folded Chibi Dove Wings)
  // =========================================================================
  const whiteWingParts: THREE.BufferGeometry[] = [];
  const blueWingParts: THREE.BufferGeometry[] = [];

  for (const side of [-1, 1] as const) {
    const bRoot = side < 0 ? byName.Wing_Root_L : byName.Wing_Root_R;
    const bMid = side < 0 ? byName.Wing_Mid_L : byName.Wing_Mid_R;
    const bTip = side < 0 ? byName.Wing_Tip_L : byName.Wing_Tip_R;

    // Natural semi-tucked chibi dove wing arc curving cleanly beside the plump body
    const shoulder = new THREE.Vector3(side * 0.168, 0.422, 0.008);
    const elbow = new THREE.Vector3(side * 0.232, 0.392, -0.048);
    const wrist = new THREE.Vector3(side * 0.295, 0.432, -0.105);

    // Compact tapered shoulder bolster tucked neatly under covert feathers
    whiteWingParts.push(
      buildLoftedMesh(
        [
          { center: shoulder.clone().add(new THREE.Vector3(side * -0.018, 0.002, 0.006)), rx: 0.056, ry: 0.052, weights: wingSpanWeights(0.0, bRoot, bMid, bTip) },
          { center: elbow, rx: 0.044, ry: 0.036, weights: wingSpanWeights(0.45, bRoot, bMid, bTip) },
          { center: wrist, rx: 0.028, ry: 0.022, weights: wingSpanWeights(0.80, bRoot, bMid, bTip) },
        ],
        { radialSegments: 18, capStart: true, capEnd: true },
      ),
    );

    const wingFaceNormal = new THREE.Vector3(side * 0.56, 0.18, 0.81).normalize();

    // 6 broad plush snow-white covert feathers blanketing BOTH front shoulder and upper wing arc
    const covertSpecs: Array<{ r: THREE.Vector3; t: THREE.Vector3; w: number; u0: number; u1: number }> = [
      { r: shoulder.clone().add(new THREE.Vector3(side * -0.008, 0.022, 0.024)), t: new THREE.Vector3(side * 0.242, 0.352, -0.072), w: 0.098, u0: 0.05, u1: 0.36 },
      { r: shoulder.clone().lerp(elbow, 0.35).add(new THREE.Vector3(0, 0.018, 0.022)), t: new THREE.Vector3(side * 0.285, 0.342, -0.112), w: 0.096, u0: 0.16, u1: 0.52 },
      { r: shoulder.clone().lerp(elbow, 0.72).add(new THREE.Vector3(0, 0.016, 0.018)), t: new THREE.Vector3(side * 0.328, 0.365, -0.145), w: 0.098, u0: 0.30, u1: 0.68 },
      { r: elbow.clone().lerp(wrist, 0.25).add(new THREE.Vector3(0, 0.016, 0.014)), t: new THREE.Vector3(side * 0.368, 0.415, -0.162), w: 0.098, u0: 0.44, u1: 0.80 },
      { r: elbow.clone().lerp(wrist, 0.65).add(new THREE.Vector3(0, 0.016, 0.010)), t: new THREE.Vector3(side * 0.405, 0.478, -0.162), w: 0.094, u0: 0.58, u1: 0.90 },
      { r: elbow.clone().lerp(wrist, 0.92).add(new THREE.Vector3(0, 0.014, 0.008)), t: new THREE.Vector3(side * 0.432, 0.542, -0.148), w: 0.086, u0: 0.70, u1: 0.96 },
    ];
    for (const c of covertSpecs) {
      whiteWingParts.push(
        buildAvianFeatherBlade(
          c.r.clone().add(new THREE.Vector3(0, 0.004, 0.012)),
          c.t.clone().add(new THREE.Vector3(0, 0.004, 0.016)),
          c.w,
          0.024,
          0.040,
          wingFaceNormal,
          wingSpanWeights(c.u0, bRoot, bMid, bTip),
          wingSpanWeights(c.u1, bRoot, bMid, bTip),
        ),
      );
    }

    // 6 tightly-overlapping rounded cobalt-to-ice-blue primary feathers sweeping neatly behind coverts
    const primarySpecs: Array<{ r: THREE.Vector3; t: THREE.Vector3; w: number; u0: number; u1: number }> = [
      { r: wrist.clone().add(new THREE.Vector3(side * -0.01, -0.002, -0.012)), t: new THREE.Vector3(side * 0.465, 0.618, -0.155), w: 0.096, u0: 0.70, u1: 1.0 },
      { r: wrist.clone().add(new THREE.Vector3(side * -0.018, -0.008, -0.016)), t: new THREE.Vector3(side * 0.468, 0.525, -0.185), w: 0.100, u0: 0.62, u1: 0.96 },
      { r: elbow.clone().lerp(wrist, 0.65).add(new THREE.Vector3(0, -0.010, -0.016)), t: new THREE.Vector3(side * 0.432, 0.440, -0.200), w: 0.100, u0: 0.50, u1: 0.88 },
      { r: elbow.clone().lerp(wrist, 0.25).add(new THREE.Vector3(0, -0.012, -0.014)), t: new THREE.Vector3(side * 0.378, 0.365, -0.198), w: 0.098, u0: 0.36, u1: 0.72 },
      { r: shoulder.clone().lerp(elbow, 0.60).add(new THREE.Vector3(0, -0.014, -0.012)), t: new THREE.Vector3(side * 0.315, 0.310, -0.178), w: 0.092, u0: 0.22, u1: 0.54 },
      { r: shoulder.clone().lerp(elbow, 0.25).add(new THREE.Vector3(0, -0.014, -0.010)), t: new THREE.Vector3(side * 0.255, 0.278, -0.152), w: 0.084, u0: 0.12, u1: 0.38 },
    ];
    for (const pr of primarySpecs) {
      blueWingParts.push(
        buildAvianFeatherBlade(
          pr.r.clone().add(new THREE.Vector3(0, -0.004, -0.014)),
          pr.t.clone().add(new THREE.Vector3(0, -0.004, -0.018)),
          pr.w,
          0.020,
          0.036,
          wingFaceNormal,
          wingSpanWeights(pr.u0, bRoot, bMid, bTip),
          wingSpanWeights(pr.u1, bRoot, bMid, bTip),
        ),
      );
    }
  }

  // =========================================================================
  // 6. CLEAN LAYERED TAIL FAN (Cobalt Bottom Fan + Strictly Above White Coverts)
  // =========================================================================
  const whiteTailParts: THREE.BufferGeometry[] = [];
  const blueTailParts: THREE.BufferGeometry[] = [];
  const tailRoot = new THREE.Vector3(0, 0.275, -0.190);
  const tailWeightsBase: BoneWeightSample[] = [
    { boneIndex: byName.Tail_01, weight: 0.65 },
    { boneIndex: byName.Tail_02, weight: 0.35 },
  ];
  const tailWeightsTip: BoneWeightSample[] = [
    { boneIndex: byName.Tail_03, weight: 0.45 },
    { boneIndex: byName.Tail_Tip, weight: 0.55 },
  ];

  // 5 broad cobalt-blue tail feathers fanned cleanly
  for (const [tx, ty, tz, w] of [
    [-0.112, 0.435, -0.365, 0.086],
    [-0.056, 0.472, -0.392, 0.090],
    [0.0, 0.488, -0.402, 0.092],
    [0.056, 0.472, -0.392, 0.090],
    [0.112, 0.435, -0.365, 0.086],
  ] as const) {
    blueTailParts.push(
      buildAvianFeatherBlade(
        tailRoot.clone().add(new THREE.Vector3(tx * 0.24, 0.0, 0.0)),
        new THREE.Vector3(tx, ty, tz),
        w,
        0.020,
        0.04,
        new THREE.Vector3(0, 0.85, 0.52),
        tailWeightsBase,
        tailWeightsTip,
      ),
    );
  }
  // 3 plump snow-white upper tail coverts layered strictly ABOVE (+0.032) so zero z-fighting
  for (const [tx, ty, tz, w] of [
    [-0.048, 0.375, -0.285, 0.078],
    [0.0, 0.395, -0.300, 0.084],
    [0.048, 0.375, -0.285, 0.078],
  ] as const) {
    whiteTailParts.push(
      buildAvianFeatherBlade(
        tailRoot.clone().add(new THREE.Vector3(tx * 0.25, 0.032, 0.015)),
        new THREE.Vector3(tx, ty, tz),
        w,
        0.022,
        0.03,
        new THREE.Vector3(0, 0.85, 0.52),
        tailWeightsBase,
        [{ boneIndex: byName.Tail_02, weight: 0.5 }, { boneIndex: byName.Tail_03, weight: 0.5 }],
      ),
    );
  }

  // =========================================================================
  // 7. ORANGE AVIAN SHANKS, 3 SPLAYED FORWARD TOES + HALLUX & IVORY CLAWS
  // =========================================================================
  const footParts: THREE.BufferGeometry[] = [];
  const clawParts: THREE.BufferGeometry[] = [];
  const toeAngles = [-0.36, 0, 0.36] as const;

  for (const side of [-1, 1] as const) {
    const legBone = side < 0 ? byName.Hind_Leg_L : byName.Hind_Leg_R;
    const xFoot = side * 0.112;
    const zFoot = 0.028;

    footParts.push(
      buildLoftedMesh(
        [
          { center: new THREE.Vector3(xFoot, 0.135, zFoot - 0.004), rx: 0.026, ry: 0.026, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.075, zFoot - 0.004), rx: 0.021, ry: 0.021, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.026, zFoot + 0.004), rx: 0.028, ry: 0.026, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: new THREE.Vector3(xFoot, 0.008, zFoot + 0.006), rx: 0.024, ry: 0.022, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );

    for (const ang of toeAngles) {
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const reach = ang === 0 ? 0.068 : 0.056;
      const basePos = new THREE.Vector3(xFoot + dx * 0.012, 0.018, zFoot + 0.010 + dz * 0.012);
      const midPos = basePos.clone().add(new THREE.Vector3(dx * reach * 0.55, -0.003, dz * reach * 0.55));
      const tipPos = basePos.clone().add(new THREE.Vector3(dx * reach, -0.007, dz * reach));
      footParts.push(
        buildLoftedMesh(
          [
            { center: basePos, rx: 0.016, ry: 0.013, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: midPos, rx: 0.014, ry: 0.011, weights: [{ boneIndex: legBone, weight: 1 }] },
            { center: tipPos, rx: 0.010, ry: 0.009, weights: [{ boneIndex: legBone, weight: 1 }] },
          ],
          { radialSegments: 12, capStart: true, capEnd: true },
        ),
      );
      clawParts.push(
        buildConeOrTuft(
          [
            { center: tipPos.clone(), rx: 0.008, ry: 0.008 },
            { center: tipPos.clone().add(new THREE.Vector3(dx * 0.014, -0.004, dz * 0.014)), rx: 0.002, ry: 0.002 },
          ],
          [{ boneIndex: legBone, weight: 1 }],
          10,
        ),
      );
    }

    const backBase = new THREE.Vector3(xFoot, 0.020, zFoot - 0.006);
    const backTip = new THREE.Vector3(xFoot, 0.012, zFoot - 0.044);
    footParts.push(
      buildLoftedMesh(
        [
          { center: backBase, rx: 0.014, ry: 0.012, weights: [{ boneIndex: legBone, weight: 1 }] },
          { center: backTip, rx: 0.009, ry: 0.008, weights: [{ boneIndex: legBone, weight: 1 }] },
        ],
        { radialSegments: 10, capStart: true, capEnd: true },
      ),
    );
    clawParts.push(
      buildConeOrTuft(
        [
          { center: backTip, rx: 0.007, ry: 0.007 },
          { center: backTip.clone().add(new THREE.Vector3(0, -0.003, -0.011)), rx: 0.002, ry: 0.002 },
        ],
        [{ boneIndex: legBone, weight: 1 }],
        8,
      ),
    );
  }

  // =========================================================================
  // 8. ATTACH SKINNED MESHES & BIND 19-BONE AVIAN SKELETON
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
  attachSkinned('Merpati_Wings_Tail_Cobalt', mergeSkinnedGeometries([...blueWingParts, ...blueTailParts]), cobaltFeatherMat);
  attachSkinned('Merpati_Collar', collarMergedGeo, collarMat);
  attachSkinned('Merpati_Medallion_Gold', mergeSkinnedGeometries([medBezelRing, medBailLoop, medBackPlate]), goldMat);
  attachSkinned('Merpati_Medallion_Gem', medGem, gemMat);
  attachSkinned('Merpati_Beak_Feet', mergeSkinnedGeometries([upperBeakGeo, lowerBeakGeo, ...footParts]), beakFootMat);
  attachSkinned('Merpati_Claws', mergeSkinnedGeometries(clawParts), clawMat);
  attachSkinned('Merpati_Eyes', mergeSkinnedGeometries(eyeGeos), eyeMat);
  attachSkinned('Merpati_Eyelashes_Lids', mergeSkinnedGeometries(lashGeos), lashMat);
  attachSkinned('Merpati_Blush', mergeSkinnedGeometries(blushGeos), blushMat);

  // =========================================================================
  // 9. SHARED 10 ANIMATION CLIPS (100% Runtime Contract Compatible!)
  // =========================================================================
  const clips: THREE.AnimationClip[] = [
    new THREE.AnimationClip('Idle_Grounded', 2.4, [
      posTrack('Pelvis', [0, 1.2, 2.4], [[0, 0, 0], [0, 0.015, 0], [0, 0, 0]], pelvisPos),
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
      posTrack('Pelvis', [0, 0.32, 0.7, 1.05, 1.4], [[0, 0, 0], [0, 0.08, 0], [0, 0, 0], [0, 0.06, 0], [0, 0, 0]], pelvisPos),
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

(window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
  const { rootGroup, clips } = buildMerpatiStarter();
  const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
  const res = await renderGlbShots(
    glbBuffer,
    [
      { filename: 'merpati-pustaka-starter-front.png', azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: 2.26 },
      { filename: 'merpati-pustaka-starter-three-quarter.png', azimuthDeg: 34, elevationDeg: 14, background: 'neutral', distanceMul: 2.26 },
      { filename: 'merpati-pustaka-starter-side.png', azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: 2.26 },
      { filename: 'merpati-pustaka-starter-back.png', azimuthDeg: 148, elevationDeg: 16, background: 'neutral', distanceMul: 2.26 },
      { filename: 'merpati-pustaka-starter-podium.png', azimuthDeg: 32, elevationDeg: 15, background: 'podium', distanceMul: 2.26 },
    ],
    {
      width: 960,
      height: 960,
      poseSheetShots: [
        { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: 2.0 },
        { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.30, distanceMul: 2.26 },
        { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.85, distanceMul: 2.18 },
        { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.32, distanceMul: 2.26 },
      ],
    },
  );

  return {
    assets: [
      {
        glbFilename: 'merpati-pustaka-starter-lv1.glb',
        posesSheetFilename: 'merpati-pustaka-starter-poses-sheet.png',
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
      stageKey: 'starter',
      stageLevel: 1,
      levelRange: [1, 2],
      stageName: 'Level 1-2 (Starter · Merpati Pustaka Petualang Kecil)',
      revision: 'merpati-pustaka-starter-lv1-r1',
      displayName: 'Merpati Pustaka (Starter Lv. 1-2)',
      upAxis: '+Y',
      forwardAxis: '+Z',
      unitScale: 1.0,
      groundOffset: 0.0,
      renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
      pipelineVersion: 'v3.3.1-avian',
      model: 'merpati-pustaka-starter-lv1.glb',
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

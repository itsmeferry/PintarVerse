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
    revisionId: 'citah-lari-starter-lv1-r2',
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
 * Thin paper-flush round cheetah spot seated tangent on the head ellipsoid (zero bulge).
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
  const thick = 0.0012;
  const center = new THREE.Vector3(origin.x + px, origin.y + py, origin.z + pz).addScaledVector(
    normal,
    -thick * 0.25,
  );

  const geo = new THREE.SphereGeometry(1, 14, 8);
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
      rx: Math.max(0.0015, widthFn(t)),
      ry: Math.max(0.0015, thickFn(t)),
      forward: tangent,
      weights: weightsFn(t),
    });
  }
  return buildLoftedMesh(rings, { radialSegments, capStart: true, capEnd: true });
}

/**
 * Custom parametric SOFT DRAPED CLOTH BANDANA WRAP (replaces stiff pool-float torus!).
 * Builds a single continuous thin folded fabric sheet wrapping snugly around the neck,
 * sloping smoothly downward in the front (+Z) into a softly curved V-shaped triangular bandana bib
 * with subtle cloth ripples, natural pleats, and gently rounded volume thickness (zero stiff rings!).
 */
function buildDrapedBandanaWrap(S: number): THREE.BufferGeometry {
  const uSeg = 64; // around neck circumference
  const vSeg = 18; // from upper neck edge -> bottom draped hem
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const skinIdx: number[] = [];
  const skinWt: number[] = [];

  const neckCX = 0;
  const neckCZ = 0.214 * S;

  // Build both outer and inner faces so the cloth reads genuinely soft & thin with real edge volume
  const sampleCloth = (u: number, v: number, offsetOut: number) => {
    // theta = 0 at front (+Z), PI at back (-Z)
    const theta = (u - 0.5) * Math.PI * 2;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const frontAmt = Math.max(0, cosT); // 1 at dead front, 0 on sides/back
    const bibPeak = Math.pow(frontAmt, 2.35); // smooth pointed bandana triangle centered at front!

    // Upper rim tilts slightly higher at the back (-Z) and dips softly under the chin (+Z)
    const topY = (0.486 - frontAmt * 0.022 + 0.004 * Math.sin(theta * 5)) * S;
    // Lower hem flows down gracefully into a triangular bandana drape over the cream chest!
    const collarDrop = (0.058 + bibPeak * 0.140 + 0.008 * Math.sin(theta * 6)) * S;
    const y = topY - v * collarDrop;

    // Snug elliptical neck radius expanding softly outward toward the chest curve as cloth drapes down
    const baseRx = (0.148 + v * 0.022 + (1 - v) * 0.004) * S;
    const baseRz = (0.138 + v * 0.036 + bibPeak * v * 0.058) * S;

    // Natural soft fabric pleats / gathers radiating gently around the neck cloth
    const pleat =
      (Math.sin(theta * 9 + v * 1.4) * 0.0042 + Math.cos(theta * 5 - v * 2.2) * 0.0032) *
      (0.35 + 0.65 * Math.sin(v * Math.PI)) *
      S;
    // Gentle outward curl at the bandana tip so it floats 2–3 mm over the cream chest without clipping!
    const hemCurl = (bibPeak * Math.pow(v, 2.2) * 0.016 + Math.pow(1 - v, 2) * 0.003) * S;
    // Slight inward gather in the middle height for realistic wrapped fabric tension
    const wrapHug = -Math.sin(v * Math.PI) * (0.007 * (1 - bibPeak * 0.6)) * S;

    const rx = baseRx + pleat + wrapHug + hemCurl + offsetOut;
    const rz = baseRz + pleat + wrapHug + hemCurl + offsetOut;

    const x = neckCX + sinT * rx;
    const z = neckCZ + cosT * rz;
    return { x, y, z, bibPeak };
  };

  const pushWeight = (v: number, y: number) => {
    // Upper wrap follows Neck, lower bib drape smoothly follows Spine_02
    const neckW = Math.max(0, Math.min(1, 0.88 - v * 0.65 + (y > 0.44 * S ? 0.1 : -0.1)));
    const spW = 1 - neckW;
    skinIdx.push(BONE_INDEX.Neck, BONE_INDEX.Spine_02, 0, 0);
    skinWt.push(neckW, spW, 0, 0);
  };

  // Outer surface (layer 0) and Inner surface (layer 1)
  const thick = 0.0105 * S;
  const ringStride = uSeg + 1;
  const layerVertCount = (vSeg + 1) * ringStride;

  for (let layer = 0; layer < 2; layer++) {
    const out = layer === 0 ? thick * 0.5 : -thick * 0.5;
    for (let iv = 0; iv <= vSeg; iv++) {
      const v = iv / vSeg;
      // Taper edge thickness cleanly so top & bottom edges look like soft sewn cloth hems
      const edgeTaper = Math.sin(v * Math.PI) * 0.6 + 0.4;
      for (let iu = 0; iu <= uSeg; iu++) {
        const u = iu / uSeg;
        const p = sampleCloth(u, v, out * edgeTaper);
        positions.push(p.x, p.y, p.z);
        uvs.push(u, v);
        pushWeight(v, p.y);
      }
    }
  }

  // Triangulate outer surface
  for (let iv = 0; iv < vSeg; iv++) {
    for (let iu = 0; iu < uSeg; iu++) {
      const a = iv * ringStride + iu;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  // Triangulate inner surface (flipped winding)
  for (let iv = 0; iv < vSeg; iv++) {
    for (let iu = 0; iu < uSeg; iu++) {
      const a = layerVertCount + iv * ringStride + iu;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  // Stitch top & bottom cloth hems closed so there are zero paper-thin open gaps
  for (let iu = 0; iu < uSeg; iu++) {
    const tOutA = iu;
    const tOutB = iu + 1;
    const tInA = layerVertCount + iu;
    const tInB = layerVertCount + iu + 1;
    indices.push(tOutA, tOutB, tInA, tOutB, tInB, tInA);

    const bOutA = vSeg * ringStride + iu;
    const bOutB = bOutA + 1;
    const bInA = layerVertCount + vSeg * ringStride + iu;
    const bInB = bInA + 1;
    indices.push(bOutA, bInA, bOutB, bOutB, bInA, bInB);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a graceful, thin, gently rippled fluttering cloth scarf tail along a 3D CatmullRomCurve3!
 * Unlike fat rounded tubes, this has a genuine flat wavy silk-ribbon cross section with soft folds.
 */
function buildFlowingClothTail(
  pts: THREE.Vector3[],
  widthFn: (t: number) => number,
  twistFn: (t: number) => number,
  waveAmp: number,
  S: number,
  weightsFn: (t: number) => BoneWeightSample[],
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts);
  const steps = 22;
  const wSeg = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const skinIdx: number[] = [];
  const skinWt: number[] = [];

  const thick = 0.0055 * S;
  const upRef = new THREE.Vector3(0, 1, 0);
  const ringStride = wSeg + 1;
  const layerVerts = (steps + 1) * ringStride;

  for (let layer = 0; layer < 2; layer++) {
    const sideSign = layer === 0 ? 1 : -1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const center = curve.getPoint(t);
      const tangent = curve.getTangent(t).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, upRef).normalize();
      const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();

      // Gentle silk ribbon twist so the cloth catches studio highlights gracefully
      const twist = twistFn(t);
      const ct = Math.cos(twist);
      const st = Math.sin(twist);
      const binorm = side.clone().multiplyScalar(ct).addScaledVector(normal, st).normalize();
      const surfNorm = normal.clone().multiplyScalar(ct).addScaledVector(side, -st).normalize();

      const w = widthFn(t);
      const weights = weightsFn(t);
      const sum = weights.reduce((s, x) => s + x.weight, 0) || 1;
      const wArr = [0, 0, 0, 0];
      const iArr = [0, 0, 0, 0];
      for (let k = 0; k < Math.min(4, weights.length); k++) {
        iArr[k] = weights[k].boneIndex;
        wArr[k] = weights[k].weight / sum;
      }

      for (let j = 0; j <= wSeg; j++) {
        const s = j / wSeg; // 0..1 across ribbon width
        const centered = (s - 0.5) * 2; // -1..1
        // Soft ripple curl along cloth width & length
        const ripple = Math.sin(t * Math.PI * 3.0 + centered * 1.4) * waveAmp * t * S;
        const p = center
          .clone()
          .addScaledVector(binorm, centered * w * 0.5)
          .addScaledVector(surfNorm, ripple + sideSign * thick * 0.5);
        positions.push(p.x, p.y, p.z);
        uvs.push(s, t);
        skinIdx.push(iArr[0], iArr[1], iArr[2], iArr[3]);
        skinWt.push(wArr[0], wArr[1], wArr[2], wArr[3]);
      }
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < wSeg; j++) {
      const a = i * ringStride + j;
      const b = a + 1;
      const c = a + ringStride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);

      const ia = layerVerts + a;
      const ib = layerVerts + b;
      const ic = layerVerts + c;
      const id = layerVerts + d;
      indices.push(ia, ib, ic, ib, id, ic);
    }
  }
  // Stitch both side edges closed
  for (let i = 0; i < steps; i++) {
    const lOutA = i * ringStride;
    const lOutB = (i + 1) * ringStride;
    const lInA = layerVerts + lOutA;
    const lInB = layerVerts + lOutB;
    indices.push(lOutA, lInA, lOutB, lOutB, lInA, lInB);

    const rOutA = i * ringStride + wSeg;
    const rOutB = (i + 1) * ringStride + wSeg;
    const rInA = layerVerts + rOutA;
    const rInB = layerVerts + rOutB;
    indices.push(rOutA, rOutB, rInA, rOutB, rInB, rInA);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWt, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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
  const Ear_L = mk('Ear_L', 0.150, 0.148, -0.015, Head);
  const Ear_R = mk('Ear_R', -0.150, 0.148, -0.015, Head);
  const Tail_01 = mk('Tail_01', 0, 0.025, -0.125, Pelvis);
  const Tail_02 = mk('Tail_02', 0, 0.088, -0.175, Tail_01);
  const Tail_03 = mk('Tail_03', 0, 0.180, -0.120, Tail_02);
  const Tail_Tip = mk('Tail_Tip', 0, 0.165, -0.030, Tail_03);
  const Front_Leg_L = mk('Front_Leg_L', 0.108, -0.100, 0.065, Spine_02);
  const Front_Leg_R = mk('Front_Leg_R', -0.108, -0.100, 0.065, Spine_02);
  const Front_Paw_L = mk('Front_Paw_L', 0, -0.215, 0.022, Front_Leg_L);
  const Front_Paw_R = mk('Front_Paw_R', 0, -0.215, 0.022, Front_Leg_R);
  const Hind_Leg_L = mk('Hind_Leg_L', 0.116, -0.038, -0.015, Pelvis);
  const Hind_Leg_R = mk('Hind_Leg_R', -0.116, -0.038, -0.015, Pelvis);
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
  // 1. PBR TEXTURES & MATERIALS (r2 Sunny Golden-Orange & Silky Cloth)
  // =========================================================
  const goldenTex = bakeCheetahFurTextures(512, 'golden');
  const headTex = bakeCheetahFurTextures(512, 'head');
  const pawTex = bakeCheetahFurTextures(256, 'paw');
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
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: goldenTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const headFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Head',
    map: headTex.map,
    normalMap: headTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: headTex.roughnessMap,
    roughness: 0.76,
    metalness: 0.0,
  });

  const pawFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_PawGradient',
    map: pawTex.map,
    normalMap: pawTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: pawTex.roughnessMap,
    roughness: 0.80,
    metalness: 0.0,
  });

  const creamFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Cream',
    map: creamTex.map,
    normalMap: creamTex.normalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughnessMap: creamTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.0,
  });

  const tailFurMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahFur_Tail',
    map: tailTex.map,
    normalMap: tailTex.normalMap,
    normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: tailTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const earOuterMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahEar_Outer',
    map: earOuterTex.map,
    normalMap: earOuterTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: earOuterTex.roughnessMap,
    roughness: 0.78,
    metalness: 0.0,
  });

  const earInnerMat = new THREE.MeshStandardMaterial({
    name: 'Mat_CheetahEar_Inner',
    map: earInnerTex.map,
    normalMap: earInnerTex.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: earInnerTex.roughnessMap,
    roughness: 0.84,
    metalness: 0.0,
  });

  const eyelidMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Eyelid',
    color: 0xf7a828,
    roughness: 0.76,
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
    color: 0x26130c,
    roughness: 0.20,
    metalness: 0.06,
  });

  const mouthInnerMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Mouth',
    color: 0x6b1d24,
    roughness: 0.62,
    metalness: 0.0,
  });

  const tongueMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Tongue',
    color: 0xf47285,
    roughness: 0.42,
    metalness: 0.0,
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Cheetah_Eye',
    map: eyeTex.map,
    roughnessMap: eyeTex.roughnessMap,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  const scarfMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Cheetah_ScarfSilk',
    map: scarfTex.map,
    normalMap: scarfTex.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: scarfTex.roughnessMap,
    roughness: 0.68,
    metalness: 0.02,
    sheen: 0.32,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(0xc81e2d),
    side: THREE.DoubleSide,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Mat_Cheetah_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.20,
    metalness: 0.92,
  });

  const rubyGemMat = new THREE.MeshPhysicalMaterial({
    name: 'Mat_Cheetah_RubyGem',
    color: 0xb91c1c,
    emissive: 0x450a0a,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  // =========================================================
  // 2. PLUMP, COMPACT, ROUNDED CUB TORSO, RUMP, CHEST & HEAD (Mockup-faithful!)
  // =========================================================
  const goldenBodyParts: THREE.BufferGeometry[] = [];
  const headParts: THREE.BufferGeometry[] = [];
  const pawParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];

  // Smooth rounded rump dome
  goldenBodyParts.push(
    buildEllipsoid([0.156 * S, 0.142 * S, 0.152 * S], v(0, 0.264, -0.165), 24, 18, () => [
      bw('Pelvis', 0.92),
      bw('Spine_01', 0.08),
    ]),
  );

  // Compact plump cheetah cub torso sweeping smoothly to slender neck
  goldenBodyParts.push(
    loftS(
      [
        { center: v(0, 0.264, -0.208), rx: 0.126, ry: 0.118, forward: new THREE.Vector3(0, 0.10, 0.99), weights: [bw('Pelvis', 0.96), bw('Spine_01', 0.04)] },
        { center: v(0, 0.266, -0.112), rx: 0.162, ry: 0.148, forward: new THREE.Vector3(0, 0.06, 0.99), weights: [bw('Pelvis', 0.65), bw('Spine_01', 0.35)] },
        { center: v(0, 0.274, 0.008), rx: 0.172, ry: 0.154, forward: new THREE.Vector3(0, 0.12, 0.99), weights: [bw('Spine_01', 0.72), bw('Spine_02', 0.28)] },
        { center: v(0, 0.302, 0.118), rx: 0.174, ry: 0.158, forward: new THREE.Vector3(0, 0.28, 0.96), weights: [bw('Spine_01', 0.22), bw('Spine_02', 0.78)] },
        { center: v(0, 0.365, 0.194), rx: 0.156, ry: 0.142, forward: new THREE.Vector3(0, 0.62, 0.78), weights: [bw('Spine_02', 0.66), bw('Neck', 0.34)] },
        { center: v(0, 0.452, 0.212), rx: 0.128, ry: 0.120, forward: new THREE.Vector3(0, 0.94, 0.34), weights: [bw('Neck', 0.78), bw('Spine_02', 0.22)] },
        { center: v(0, 0.532, 0.212), rx: 0.118, ry: 0.112, forward: new THREE.Vector3(0, 0.98, 0.16), weights: [bw('Neck', 0.40), bw('Head', 0.60)] },
      ],
      { radialSegments: 26, capStart: true, capEnd: true },
    ),
  );

  // Soft warm ivory-cream belly & chest
  creamParts.push(
    buildEllipsoid([0.142 * S, 0.100 * S, 0.206 * S], v(0, 0.216, 0.036), 24, 16, () => [
      bw('Spine_01', 0.55),
      bw('Spine_02', 0.35),
      bw('Pelvis', 0.10),
    ]),
    buildEllipsoid([0.152 * S, 0.140 * S, 0.132 * S], v(0, 0.312, 0.202), 24, 18, () => [
      bw('Spine_02', 0.74),
      bw('Neck', 0.26),
    ]),
    buildEllipsoid([0.118 * S, 0.090 * S, 0.100 * S], v(0, 0.416, 0.224), 20, 14, () => [
      bw('Neck', 0.75),
      bw('Spine_02', 0.25),
    ]),
  );

  // Sweet rounded cub head — clean smooth sunny crown, NO chunky forehead fin, NO chipmunk balloon cheeks!
  const headCenter = v(0, 0.642, 0.214);
  const headRadii: [number, number, number] = [0.236 * S, 0.206 * S, 0.212 * S];
  headParts.push(
    buildEllipsoid(headRadii, headCenter, 34, 24, () => [bw('Head', 0.96), bw('Neck', 0.04)]),
  );

  // Subtle smooth cream lower jaw/cheek sweep blended gently inside the rounded head profile
  for (const sgn of [-1, 1]) {
    creamParts.push(
      buildEllipsoid(
        [0.102 * S, 0.072 * S, 0.102 * S],
        v(sgn * 0.098, 0.548, 0.292),
        18,
        14,
        () => [bw('Head', 1.0)],
      ),
    );
  }

  // Soft small cute cream muzzle + smooth blended chin (zero snout ridge or cheek bulge!)
  creamParts.push(
    buildEllipsoid([0.096 * S, 0.064 * S, 0.090 * S], v(0, 0.562, 0.366), 20, 14, () => [
      bw('Head', 0.95),
      bw('Jaw', 0.05),
    ]),
    buildEllipsoid([0.052 * S, 0.044 * S, 0.048 * S], v(0.042, 0.556, 0.388), 16, 12, () => [
      bw('Head', 1.0),
    ]),
    buildEllipsoid([0.052 * S, 0.044 * S, 0.048 * S], v(-0.042, 0.556, 0.388), 16, 12, () => [
      bw('Head', 1.0),
    ]),
    buildEllipsoid([0.066 * S, 0.042 * S, 0.068 * S], v(0, 0.514, 0.358), 16, 12, () => [
      bw('Jaw', 0.85),
      bw('Head', 0.15),
    ]),
  );

  // Clean small polka-dot cheetah spots ONLY on upper/side crown & back of head
  // (forehead bridge right between the eyes stays bright, clean & adorable like the mockup!)
  const headSpots: Array<{ dir: [number, number, number]; ru: number; rv: number; roll: number }> = [
    // Subtle tiny crown/brow-side spots (well above eye arches, none muddy between eyes!)
    { dir: [-0.36, 0.80, 0.48], ru: 0.013, rv: 0.011, roll: 0.2 },
    { dir: [0.36, 0.80, 0.48], ru: 0.013, rv: 0.011, roll: -0.2 },
    { dir: [-0.14, 0.93, 0.33], ru: 0.014, rv: 0.012, roll: 0.1 },
    { dir: [0.16, 0.91, 0.38], ru: 0.012, rv: 0.010, roll: -0.1 },
    { dir: [0.02, 0.96, 0.22], ru: 0.015, rv: 0.012, roll: 0.0 },
    // Outer temple dots
    { dir: [-0.78, 0.42, 0.46], ru: 0.014, rv: 0.011, roll: 0.25 },
    { dir: [0.78, 0.42, 0.46], ru: 0.014, rv: 0.011, roll: -0.25 },
    { dir: [-0.88, 0.16, 0.44], ru: 0.013, rv: 0.011, roll: 0.15 },
    { dir: [0.88, 0.16, 0.44], ru: 0.013, rv: 0.011, roll: -0.15 },
    { dir: [-0.86, -0.05, 0.50], ru: 0.011, rv: 0.009, roll: 0.1 },
    { dir: [0.86, -0.05, 0.50], ru: 0.011, rv: 0.009, roll: -0.1 },
    // Gentle organic back-of-head spots
    { dir: [-0.24, 0.64, -0.73], ru: 0.015, rv: 0.012, roll: 0.2 },
    { dir: [0.34, 0.48, -0.81], ru: 0.014, rv: 0.011, roll: -0.3 },
    { dir: [-0.46, 0.28, -0.84], ru: 0.013, rv: 0.011, roll: 0.35 },
    { dir: [0.16, 0.20, -0.97], ru: 0.014, rv: 0.011, roll: 0.15 },
    { dir: [-0.04, 0.44, -0.89], ru: 0.012, rv: 0.010, roll: -0.15 },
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

  // =========================================================
  // 3. CUTE BROAD ROUNDED CHEETAH EARS (Espresso Rim + Soft Peach Inner!)
  // =========================================================
  const earOuterParts: THREE.BufferGeometry[] = [];
  const earInnerParts: THREE.BufferGeometry[] = [];

  for (const sgn of [-1, 1]) {
    const earBone: CheetahBoneName = sgn > 0 ? 'Ear_L' : 'Ear_R';
    const outerGeo = new THREE.SphereGeometry(1, 22, 16);
    outerGeo.scale(0.094 * ES * S, 0.106 * ES * S, 0.048 * ES * S);
    const eMat = new THREE.Matrix4().compose(
      v(sgn * 0.172, 0.806, 0.184),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, sgn * 0.30, -sgn * 0.42)),
      new THREE.Vector3(1, 1, 1),
    );
    outerGeo.applyMatrix4(eMat);
    earOuterParts.push(skinStaticGeometry(outerGeo, [bw(earBone, 0.88), bw('Head', 0.12)]));

    const innerGeo = new THREE.SphereGeometry(1, 18, 12);
    innerGeo.scale(0.064 * ES * S, 0.072 * ES * S, 0.028 * ES * S);
    const iMat = new THREE.Matrix4().compose(
      v(sgn * 0.168, 0.800, 0.210),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, sgn * 0.30, -sgn * 0.42)),
      new THREE.Vector3(1, 1, 1),
    );
    innerGeo.applyMatrix4(iMat);
    earInnerParts.push(skinStaticGeometry(innerGeo, [bw(earBone, 0.88), bw('Head', 0.12)]));
  }

  // =========================================================
  // 4. BIG SPARKLING EYES, SINGLE CLEAN LASH ARCH, BLINK MORPH, CUTE NOSE & SMILE
  //    (REMOVED: tear-stripe strips next to nose! REMOVED: extra upper eyebrow!)
  // =========================================================
  const makeCheetahEye = (sgn: number) => {
    const g = new THREE.SphereGeometry(0.082 * S, 26, 20);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i) / (0.082 * S);
      const py = pos.getY(i) / (0.082 * S);
      uv.setXY(i, 0.5 + px * 0.44, 0.5 - py * 0.44);
    }
    uv.needsUpdate = true;
    g.scale(1.0, 1.08, 0.62);
    g.rotateY(sgn * 0.24);
    g.rotateX(-0.04);
    g.translate(sgn * 0.098 * S, 0.654 * S, 0.382 * S);
    return skinStaticGeometry(g, [bw('Head', 1.0)]);
  };
  const eyesGeo = mergeSkinnedGeometries([makeCheetahEye(1), makeCheetahEye(-1)]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Eyes', eyesGeo, eyeMat, skeleton));

  // Clean recessed Blink eyelids (completely tucked behind head when open so zero forehead ledge!)
  const buildEyelidPair = (closed: boolean): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    for (const sgn of [-1, 1]) {
      const phiLen = closed ? Math.PI : Math.PI * 0.10;
      const lid = new THREE.SphereGeometry(0.084 * S, 18, 12, 0, Math.PI * 2, 0.02, phiLen);
      lid.scale(1.01, 1.06, 0.64);
      lid.rotateX(closed ? 0.06 : -0.60);
      lid.rotateY(sgn * 0.24);
      lid.translate(sgn * 0.098 * S, (closed ? 0.654 : 0.660) * S, (closed ? 0.385 : 0.340) * S);
      parts.push(skinStaticGeometry(lid, [bw('Head', 1.0)]));
    }
    return mergeSkinnedGeometries(parts);
  };
  const lidOpen = buildEyelidPair(false);
  const lidClosed = buildEyelidPair(true);
  lidOpen.morphAttributes.position = [
    new THREE.Float32BufferAttribute(lidClosed.getAttribute('position').array.slice(), 3),
  ];
  const eyelidMesh = makeSkinnedMesh('Cheetah_Eyelids', lidOpen, eyelidMat, skeleton);
  eyelidMesh.morphTargetDictionary = { Blink: 0 };
  eyelidMesh.morphTargetInfluences = [0];
  rootGroup.add(eyelidMesh);

  // ONLY ONE sleek curved dark upper eyelash arch hugging the top rim of each eye (NO second eyebrow above!)
  for (const sgn of [-1, 1]) {
    darkParts.push(
      buildLoftedRibbon(
        [
          v(sgn * 0.038, 0.706, 0.406),
          v(sgn * 0.092, 0.744, 0.420),
          v(sgn * 0.152, 0.726, 0.395),
          v(sgn * 0.180, 0.696, 0.356),
        ],
        (t) => (0.0085 + 0.004 * Math.sin(t * Math.PI)) * S,
        (t) => (0.0065 + 0.002 * Math.sin(t * Math.PI)) * S,
        () => [bw('Head', 1.0)],
        14,
        8,
      ),
    );
  }

  // Cute tiny dark-chocolate rounded triangular nose
  const noseGeo = buildEllipsoid([0.029 * S, 0.020 * S, 0.022 * S], v(0, 0.580, 0.448), 16, 12, () => [bw('Head', 1.0)]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Nose', noseGeo, noseMat, skeleton));

  // Sweet happy cat W-smile + soft open rosy mouth peek (clean muzzle — NO tear stripes!)
  darkParts.push(
    buildLoftedRibbon(
      [v(0, 0.566, 0.448), v(0, 0.546, 0.446)],
      () => 0.0048 * S,
      () => 0.0038 * S,
      () => [bw('Head', 1.0)],
      6,
      6,
    ),
    buildLoftedRibbon(
      [
        v(-0.044, 0.540, 0.432),
        v(-0.020, 0.533, 0.443),
        v(0, 0.544, 0.447),
        v(0.020, 0.533, 0.443),
        v(0.044, 0.540, 0.432),
      ],
      () => 0.0048 * S,
      () => 0.0042 * S,
      () => [bw('Head', 1.0)],
      14,
      6,
    ),
  );

  const mouthCavityGeo = buildEllipsoid([0.027 * S, 0.017 * S, 0.015 * S], v(0, 0.523, 0.426), 12, 8, () => [
    bw('Jaw', 0.72),
    bw('Head', 0.28),
  ]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Mouth', mouthCavityGeo, mouthInnerMat, skeleton));
  const tongueGeo = buildEllipsoid([0.018 * S, 0.010 * S, 0.013 * S], v(0, 0.515, 0.433), 10, 8, () => [
    bw('Jaw', 0.85),
    bw('Head', 0.15),
  ]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Tongue', tongueGeo, tongueMat, skeleton));

  // =========================================================
  // 5. FOUR SMOOTH PLUSH CHEETAH LEGS & GRADIENT PAWS (minY ~ 0.002!)
  // =========================================================
  for (const sgn of [-1, 1]) {
    const fLeg: CheetahBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    const fPaw: CheetahBoneName = sgn > 0 ? 'Front_Paw_L' : 'Front_Paw_R';
    const hLeg: CheetahBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const hPaw: CheetahBoneName = sgn > 0 ? 'Hind_Paw_L' : 'Hind_Paw_R';

    // Seamless rounded shoulder dome tucked deep inside torso flank
    goldenBodyParts.push(
      buildEllipsoid([0.088 * S, 0.098 * S, 0.102 * S], v(sgn * 0.094, 0.290, 0.130), 18, 14, () => [
        bw('Spine_02', 0.55),
        bw(fLeg, 0.45),
      ]),
    );
    // Single continuous silky leg shaft -> golden-to-cream paw gradient (zero UV dash seam!)
    pawParts.push(
      loftS(
        [
          { center: v(sgn * 0.096, 0.296, 0.132), rx: 0.062, ry: 0.070, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw('Spine_02', 0.45), bw(fLeg, 0.55)] },
          { center: v(sgn * 0.106, 0.242, 0.142), rx: 0.056, ry: 0.060, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(fLeg, 0.80), bw('Spine_02', 0.20)] },
          { center: v(sgn * 0.108, 0.180, 0.150), rx: 0.053, ry: 0.055, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw(fLeg, 0.88), bw(fPaw, 0.12)] },
          { center: v(sgn * 0.108, 0.122, 0.158), rx: 0.048, ry: 0.050, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(fLeg, 0.45), bw(fPaw, 0.55)] },
          { center: v(sgn * 0.108, 0.068, 0.168), rx: 0.047, ry: 0.046, forward: new THREE.Vector3(0, -1, 0.14), weights: [bw(fPaw, 1.0)] },
          { center: v(sgn * 0.108, 0.034, 0.186), rx: 0.048, ry: 0.032, forward: new THREE.Vector3(0, -0.78, 0.62), weights: [bw(fPaw, 1.0)] },
          { center: v(sgn * 0.108, 0.024, 0.208), rx: 0.049, ry: 0.022, forward: new THREE.Vector3(0, -0.25, 0.96), weights: [bw(fPaw, 1.0)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.108 + toeIdx * 0.024;
      const tz = 0.232 + (toeIdx === 0 ? 0.010 : 0);
      creamParts.push(
        buildEllipsoid([0.019 * S, 0.021 * S, 0.028 * S], v(tx, 0.023, tz), 12, 10, () => [bw(fPaw, 1.0)]),
      );
      if (toeIdx !== 1) {
        // Subtle tiny toe-separation crease line between toes (no weird black nail dots!)
        darkParts.push(
          buildEllipsoid([0.0028 * S, 0.008 * S, 0.011 * S], v(tx + 0.012 * S, 0.016, tz + 0.012), 6, 5, () => [bw(fPaw, 1.0)]),
        );
      }
    }

    // Seamless rounded haunch dome tucked deep inside rump flank
    goldenBodyParts.push(
      buildEllipsoid([0.098 * S, 0.108 * S, 0.120 * S], v(sgn * 0.096, 0.270, -0.145), 20, 16, () => [
        bw('Pelvis', 0.56),
        bw(hLeg, 0.44),
      ]),
    );
    // Single continuous silky hind leg shaft -> golden-to-cream paw gradient (zero UV dash seam!)
    pawParts.push(
      loftS(
        [
          { center: v(sgn * 0.098, 0.272, -0.145), rx: 0.066, ry: 0.074, forward: new THREE.Vector3(0, -0.96, -0.18), weights: [bw('Pelvis', 0.48), bw(hLeg, 0.52)] },
          { center: v(sgn * 0.112, 0.212, -0.156), rx: 0.058, ry: 0.062, forward: new THREE.Vector3(0, -0.98, 0.08), weights: [bw(hLeg, 0.85), bw(hPaw, 0.15)] },
          { center: v(sgn * 0.116, 0.168, -0.140), rx: 0.055, ry: 0.058, forward: new THREE.Vector3(0, -0.96, 0.28), weights: [bw(hLeg, 0.72), bw(hPaw, 0.28)] },
          { center: v(sgn * 0.116, 0.118, -0.116), rx: 0.049, ry: 0.050, forward: new THREE.Vector3(0, -1, 0.12), weights: [bw(hLeg, 0.48), bw(hPaw, 0.52)] },
          { center: v(sgn * 0.116, 0.068, -0.104), rx: 0.048, ry: 0.047, forward: new THREE.Vector3(0, -1, 0.16), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.116, 0.034, -0.086), rx: 0.049, ry: 0.032, forward: new THREE.Vector3(0, -0.78, 0.62), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.116, 0.024, -0.064), rx: 0.050, ry: 0.022, forward: new THREE.Vector3(0, -0.25, 0.96), weights: [bw(hPaw, 1.0)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.116 + toeIdx * 0.025;
      const tz = -0.038 + (toeIdx === 0 ? 0.010 : 0);
      creamParts.push(
        buildEllipsoid([0.019 * S, 0.021 * S, 0.028 * S], v(tx, 0.023, tz), 12, 10, () => [bw(hPaw, 1.0)]),
      );
      if (toeIdx !== 1) {
        darkParts.push(
          buildEllipsoid([0.0028 * S, 0.008 * S, 0.011 * S], v(tx + 0.012 * S, 0.016, tz + 0.012), 6, 5, () => [bw(hPaw, 1.0)]),
        );
      }
    }
  }

  // =========================================================
  // 6. ICONIC RINGED S-CURVE CHEETAH TAIL (Plump plush cream tip!)
  // =========================================================
  const tailCurve = new THREE.CatmullRomCurve3([
    v(0, 0.264, -0.140),
    v(0, 0.254, -0.302 * TS),
    v(0, 0.304 * (0.94 + 0.06 * TS), -0.474 * TS),
    v(0, 0.438 * (0.92 + 0.08 * TS), -0.576 * TS),
    v(0, 0.610 * (0.90 + 0.10 * TS), -0.546 * TS),
    v(0, 0.720 * (0.90 + 0.10 * TS), -0.466 * TS),
    v(0, 0.742 * (0.90 + 0.10 * TS), -0.408 * TS),
  ]);
  const tailRings: LoftRing[] = [];
  const tSteps = 30;
  for (let i = 0; i <= tSteps; i++) {
    const t = i / tSteps;
    const pt = tailCurve.getPoint(t);
    const tangent = tailCurve.getTangent(t).normalize();
    const shaftR =
      t < 0.76 ? 0.072 - t * 0.016 : 0.060 + 0.010 * Math.sin(((t - 0.76) / 0.24) * Math.PI);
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
  // 7. SOFT DRAPED CLOTH BANDANA & FLOWING SILK SCARF TAILS (ZERO stiff torus!)
  // =========================================================
  const drapedBandanaGeo = buildDrapedBandanaWrap(S);

  // Soft small gathered fabric knot tucked neatly at the back-left side of the neck wrap
  const knotGeo = buildEllipsoid([0.036 * S, 0.028 * S, 0.032 * S], v(-0.042, 0.458, 0.072), 14, 12, () => [
    bw('Neck', 0.8),
    bw('Spine_02', 0.2),
  ]);

  // Two thin, wavy, gracefully fluttering silk cloth scarf tails!
  const scarfTailUpper = buildFlowingClothTail(
    [
      v(-0.048, 0.462, 0.068),
      v(-0.145, 0.495, -0.020),
      v(-0.268, 0.515, -0.145),
      v(-0.372, 0.562, -0.258),
      v(-0.442, 0.608, -0.340),
    ],
    (t) =>
      (0.036 + 0.078 * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.88)) *
      (t > 0.88 ? Math.max(0.18, 1 - (t - 0.88) * 6.2) : 1) *
      S,
    (t) => -0.35 + t * 0.65,
    0.014,
    S,
    (t) => (t < 0.35 ? [bw('Neck', 0.65), bw('Spine_02', 0.35)] : [bw('Spine_02', 0.82), bw('Spine_01', 0.18)]),
  );

  const scarfTailLower = buildFlowingClothTail(
    [
      v(-0.036, 0.442, 0.066),
      v(-0.128, 0.418, -0.042),
      v(-0.242, 0.388, -0.175),
      v(-0.336, 0.362, -0.292),
    ],
    (t) =>
      (0.028 + 0.056 * Math.sin(Math.pow(t, 0.75) * Math.PI * 0.90)) *
      (t > 0.88 ? Math.max(0.18, 1 - (t - 0.88) * 6.2) : 1) *
      S,
    (t) => 0.25 - t * 0.52,
    0.011,
    S,
    (t) => (t < 0.35 ? [bw('Neck', 0.60), bw('Spine_02', 0.40)] : [bw('Spine_02', 0.78), bw('Spine_01', 0.22)]),
  );

  const scarfMerged = mergeSkinnedGeometries([drapedBandanaGeo, knotGeo, scarfTailUpper, scarfTailLower]);
  rootGroup.add(makeSkinnedMesh('Cheetah_Bandana_Cloth', scarfMerged, scarfMat, skeleton));

  // Sleek proportional gold diamond clasp nestled naturally on the front fold of the draped bandana
  const goldParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];
  const diamondOuter = new THREE.OctahedronGeometry(0.036 * S, 0);
  diamondOuter.scale(0.84, 1.06, 0.42);
  diamondOuter.rotateX(-0.24);
  diamondOuter.translate(0, 0.412 * S, 0.394 * S);
  goldParts.push(skinStaticGeometry(diamondOuter, [bw('Neck', 0.55), bw('Spine_02', 0.45)]));

  const diamondGem = new THREE.OctahedronGeometry(0.021 * S, 0);
  diamondGem.scale(0.80, 1.02, 0.44);
  diamondGem.rotateX(-0.24);
  diamondGem.translate(0, 0.412 * S, 0.405 * S);
  gemParts.push(skinStaticGeometry(diamondGem, [bw('Neck', 0.55), bw('Spine_02', 0.45)]));

  // =========================================================
  // 8. ASSEMBLE SKINNED MESHES
  // =========================================================
  rootGroup.add(makeSkinnedMesh('Cheetah_Body_Golden', mergeSkinnedGeometries(goldenBodyParts), goldenFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Head_Golden', mergeSkinnedGeometries(headParts), headFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Paws_Gradient', mergeSkinnedGeometries(pawParts), pawFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Fur_Cream', mergeSkinnedGeometries(creamParts), creamFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Ears_Outer', mergeSkinnedGeometries(earOuterParts), earOuterMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Ears_Inner', mergeSkinnedGeometries(earInnerParts), earInnerMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Spots_Details', mergeSkinnedGeometries(darkParts), darkSpotMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Scarf_GoldClasp', mergeSkinnedGeometries(goldParts), goldMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Cheetah_Scarf_RubyGem', mergeSkinnedGeometries(gemParts), rubyGemMat, skeleton));

  // Ensure grounded cleanly flush with podium (minY = 0.002 * S)
  rootGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rootGroup);
  if (box.min.y < 0.002 * S) {
    rootBone.position.y += 0.002 * S - box.min.y;
  }

  // =========================================================
  // 9. STANDARD 10 ANIMATION CLIPS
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
        pipelineVersion: 'v3.8.1-citah-lari-r2',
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

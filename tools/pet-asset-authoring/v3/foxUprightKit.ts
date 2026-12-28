import * as THREE from 'three';
import {
  buildLoftedMesh,
  buildSculptedEllipsoid,
  mergeSkinnedGeometries,
  type BoneWeightSample,
  type LoftRing,
} from './organicMeshKit';
import {
  bakeFoxArcaneFloorTexture,
  bakeFoxEyeTextures,
  bakeFoxFurTextures,
  bakeFoxScarfTextures,
  bakeFoxScholarCapeTextures,
  bakeGarudaGoldRibbonTexture,
  bakeGarudaSolarHaloTexture,
  bakeGoldArmorTextures,
  bakeMagicBookTextures,
} from './pbrTextureBakery';
import { FOX_BONE_NAMES, type FoxBoneName } from './foxEvolutionKit';
import { exportSceneToGlbBuffer, renderGlbShots } from './renderHarness';

export type UprightFoxStageKey = 'ascendant' | 'mythic' | 'ultimate';

export interface UprightFoxStageConfig {
  key: UprightFoxStageKey;
  stageNum: 8 | 11 | 15;
  levelRange: [number, number];
  stageName: string;
  revisionId: string;
  glbFilename: string;
  shotPrefix: string;
  displayName: string;
  bodyScale: number;
  tailScale: number;
  earScale: number;
  tailCount: 3 | 5 | 7;
  armorTier: 3 | 4 | 5;
  shotDistanceMul: number;
}

export const UPRIGHT_FOX_STAGE_CONFIGS: Record<UprightFoxStageKey, UprightFoxStageConfig> = {
  ascendant: {
    key: 'ascendant',
    stageNum: 8,
    levelRange: [8, 10],
    stageName: 'Ascendant',
    revisionId: 'rubah-cendekia-ascendant-lv8-r2',
    glbFilename: 'rubah-cendekia-ascendant-lv8.glb',
    shotPrefix: 'rubah-cendekia-ascendant',
    displayName: 'Rubah Cendekia · Ascendant (Lv. 8–10)',
    bodyScale: 1.50,
    tailScale: 1.18,
    earScale: 1.05,
    tailCount: 3,
    armorTier: 3,
    shotDistanceMul: 2.52,
  },
  mythic: {
    key: 'mythic',
    stageNum: 11,
    levelRange: [11, 14],
    stageName: 'Mythic',
    revisionId: 'rubah-cendekia-mythic-lv11-r2',
    glbFilename: 'rubah-cendekia-mythic-lv11.glb',
    shotPrefix: 'rubah-cendekia-mythic',
    displayName: 'Rubah Cendekia · Mythic (Lv. 11–14)',
    bodyScale: 1.80,
    tailScale: 1.24,
    earScale: 1.08,
    tailCount: 5,
    armorTier: 4,
    shotDistanceMul: 2.66,
  },
  ultimate: {
    key: 'ultimate',
    stageNum: 15,
    levelRange: [15, 15],
    stageName: 'Ultimate',
    revisionId: 'rubah-cendekia-ultimate-lv15-r2',
    glbFilename: 'rubah-cendekia-ultimate-lv15.glb',
    shotPrefix: 'rubah-cendekia-ultimate',
    displayName: 'Rubah Cendekia · Ultimate (Lv. 15)',
    bodyScale: 2.38,
    tailScale: 1.32,
    earScale: 1.11,
    tailCount: 7,
    armorTier: 5,
    shotDistanceMul: 2.68,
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

// Shift the exact beloved Starter head/face cleanly onto the upright torso/neck.
const HEAD_DY = 0.165;
const HEAD_DZ = -0.175;

function skinStaticGeometry(geo: THREE.BufferGeometry, weights: BoneWeightSample[]): THREE.BufferGeometry {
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
    const widthProfile =
      Math.pow(Math.sin(t * Math.PI * 0.92 + 0.08), 0.62) * (1 - t * (1 - tipSharpness)) + (1 - t) * 0.18;
    const rx = Math.max(0.004, width * 0.5 * widthProfile);
    const ry = Math.max(0.003, thickness * 0.5 * (1 - t * 0.72));
    rings.push({
      center: baseP,
      rx,
      ry,
      forward: fwd,
      weights: t < 0.5 ? weightsRoot : weightsTip,
    });
  }
  return buildLoftedMesh(rings, { radialSegments, capStart: true, capEnd: true });
}

function addCylPart(
  arr: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  pos: THREE.Vector3,
  rot: [number, number, number],
  weights: BoneWeightSample[],
  segs = 18,
) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ')));
  g.translate(pos.x, pos.y, pos.z);
  arr.push(skinStaticGeometry(g, weights));
}

function buildCurvedPanel(
  gridRows: THREE.Vector3[][],
  thickness: number,
  weightsResolver: (rowFrac: number, colFrac: number) => BoneWeightSample[],
): THREE.BufferGeometry {
  const rows = gridRows.length;
  const cols = gridRows[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const skinIdx: number[] = [];
  const skinWt: number[] = [];

  const normals: THREE.Vector3[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => new THREE.Vector3(0, 0, 1)),
  );
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const pL = gridRows[r][Math.max(0, c - 1)];
      const pR = gridRows[r][Math.min(cols - 1, c + 1)];
      const pU = gridRows[Math.max(0, r - 1)][c];
      const pD = gridRows[Math.min(rows - 1, r + 1)][c];
      const dC = pR.clone().sub(pL);
      const dR = pD.clone().sub(pU);
      const n = dC.cross(dR);
      if (n.lengthSq() < 1e-10) n.set(0, 0, 1);
      n.normalize();
      normals[r][c] = n;
    }
  }

  const pushVertex = (p: THREE.Vector3, u: number, vv: number, weights: BoneWeightSample[]) => {
    positions.push(p.x, p.y, p.z);
    uvs.push(u, vv);
    const sum = weights.reduce((s, w) => s + w.weight, 0) || 1;
    for (let k = 0; k < 4; k++) {
      skinIdx.push(k < weights.length ? weights[k].boneIndex : 0);
      skinWt.push(k < weights.length ? weights[k].weight / sum : 0);
    }
  };

  const stride = rows * cols;
  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 0.5 : -0.5;
    for (let r = 0; r < rows; r++) {
      const rf = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const cf = c / (cols - 1);
        const p = gridRows[r][c].clone().addScaledVector(normals[r][c], sign * thickness);
        pushVertex(p, cf, rf, weightsResolver(rf, cf));
      }
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
      indices.push(stride + a, stride + b, stride + d, stride + b, stride + e, stride + d);
    }
  }

  const stitch = (i0: number, i1: number) => {
    indices.push(i0, i1, stride + i0, i1, stride + i1, stride + i0);
  };
  for (let c = 0; c < cols - 1; c++) {
    stitch(c, c + 1);
    stitch((rows - 1) * cols + c + 1, (rows - 1) * cols + c);
  }
  for (let r = 0; r < rows - 1; r++) {
    stitch((r + 1) * cols, r * cols);
    stitch(r * cols + cols - 1, (r + 1) * cols + cols - 1);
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

function buildMagicBook(
  coverParts: THREE.BufferGeometry[],
  pageParts: THREE.BufferGeometry[],
  goldParts: THREE.BufferGeometry[],
  center: THREE.Vector3,
  scale: number,
  rot: [number, number, number],
  isOpen: boolean,
  weights: BoneWeightSample[],
) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ'));
  const place = (g: THREE.BufferGeometry) => {
    g.applyMatrix4(m);
    g.translate(center.x, center.y, center.z);
    return skinStaticGeometry(g, weights);
  };

  if (isOpen) {
    for (const sgn of [-1, 1] as const) {
      const cov = new THREE.BoxGeometry(0.145 * scale, 0.016 * scale, 0.195 * scale);
      cov.rotateZ(sgn * -0.26);
      cov.translate(sgn * 0.072 * scale, 0.018 * scale, 0);
      coverParts.push(place(cov));

      const pg = new THREE.BoxGeometry(0.132 * scale, 0.020 * scale, 0.178 * scale);
      pg.rotateZ(sgn * -0.26);
      pg.translate(sgn * 0.068 * scale, 0.032 * scale, 0);
      pageParts.push(place(pg));

      const trim = new THREE.BoxGeometry(0.016 * scale, 0.022 * scale, 0.200 * scale);
      trim.rotateZ(sgn * -0.26);
      trim.translate(sgn * 0.142 * scale, 0.038 * scale, 0);
      goldParts.push(place(trim));
    }
    const spine = new THREE.CylinderGeometry(0.018 * scale, 0.018 * scale, 0.200 * scale, 12);
    spine.rotateX(Math.PI / 2);
    spine.translate(0, -0.002 * scale, 0);
    goldParts.push(place(spine));
  } else {
    const cov = new THREE.BoxGeometry(0.125 * scale, 0.032 * scale, 0.165 * scale);
    coverParts.push(place(cov));
    const pg = new THREE.BoxGeometry(0.112 * scale, 0.022 * scale, 0.154 * scale);
    pg.translate(0.008 * scale, 0, 0);
    pageParts.push(place(pg));
    const spine = new THREE.BoxGeometry(0.018 * scale, 0.036 * scale, 0.169 * scale);
    spine.translate(-0.058 * scale, 0, 0);
    goldParts.push(place(spine));
    const clasp = new THREE.BoxGeometry(0.022 * scale, 0.038 * scale, 0.032 * scale);
    clasp.translate(0.056 * scale, 0, 0);
    goldParts.push(place(clasp));
  }
}

function buildUprightFoxSkeleton(S: number): {
  skeleton: THREE.Skeleton;
  rootBone: THREE.Bone;
  bones: Record<FoxBoneName, THREE.Bone>;
} {
  const mk = (name: FoxBoneName, x: number, y: number, z: number, parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x * S, y * S, z * S);
    if (parent) parent.add(b);
    return b;
  };
  const Root = mk('Root', 0, 0, 0);
  const Pelvis = mk('Pelvis', 0, 0.295, -0.025, Root);
  const Spine_01 = mk('Spine_01', 0, 0.125, 0.015, Pelvis);
  const Spine_02 = mk('Spine_02', 0, 0.135, 0.022, Spine_01);
  const Neck = mk('Neck', 0, 0.118, 0.015, Spine_02);
  const Head = mk('Head', 0, 0.145, 0.010, Neck);
  const Jaw = mk('Jaw', 0, -0.065, 0.135, Head);
  const Ear_L = mk('Ear_L', 0.135, 0.155, -0.015, Head);
  const Ear_R = mk('Ear_R', -0.135, 0.155, -0.015, Head);
  const Tail_01 = mk('Tail_01', 0, 0.010, -0.120, Pelvis);
  const Tail_02 = mk('Tail_02', 0, 0.115, -0.195, Tail_01);
  const Tail_03 = mk('Tail_03', 0, 0.195, -0.130, Tail_02);
  const Tail_Tip = mk('Tail_Tip', 0, 0.175, -0.020, Tail_03);
  const Front_Leg_L = mk('Front_Leg_L', 0.148, 0.005, 0.032, Spine_02);
  const Front_Leg_R = mk('Front_Leg_R', -0.148, 0.005, 0.032, Spine_02);
  const Front_Paw_L = mk('Front_Paw_L', 0.095, -0.115, 0.105, Front_Leg_L);
  const Front_Paw_R = mk('Front_Paw_R', -0.095, -0.115, 0.105, Front_Leg_R);
  const Hind_Leg_L = mk('Hind_Leg_L', 0.108, -0.020, 0.0, Pelvis);
  const Hind_Leg_R = mk('Hind_Leg_R', -0.108, -0.020, 0.0, Pelvis);
  const Hind_Paw_L = mk('Hind_Paw_L', 0, -0.235, 0.035, Hind_Leg_L);
  const Hind_Paw_R = mk('Hind_Paw_R', 0, -0.235, 0.035, Hind_Leg_R);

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

interface TailFanSpec {
  yawDeg: number;
  heightMul: number;
  reachMul: number;
  thickMul: number;
  pitchLift: number;
  curlZ: number;
  rootX: number;
  rootY: number;
}

function getTailFanSpecs(tailCount: 3 | 5 | 7): TailFanSpec[] {
  if (tailCount === 3) {
    return [
      { yawDeg: -46, heightMul: 0.92, reachMul: 1.02, thickMul: 0.92, pitchLift: 0.02, curlZ: -0.04, rootX: -0.054, rootY: 0.285 },
      { yawDeg: 0, heightMul: 1.08, reachMul: 1.10, thickMul: 0.98, pitchLift: 0.07, curlZ: 0.02, rootX: 0.0, rootY: 0.302 },
      { yawDeg: 46, heightMul: 0.92, reachMul: 1.02, thickMul: 0.92, pitchLift: 0.02, curlZ: -0.04, rootX: 0.054, rootY: 0.285 },
    ];
  }
  if (tailCount === 5) {
    return [
      { yawDeg: -72, heightMul: 0.72, reachMul: 0.94, thickMul: 0.78, pitchLift: -0.05, curlZ: -0.08, rootX: -0.068, rootY: 0.272 },
      { yawDeg: -37, heightMul: 0.98, reachMul: 1.04, thickMul: 0.84, pitchLift: 0.04, curlZ: -0.02, rootX: -0.036, rootY: 0.295 },
      { yawDeg: 0, heightMul: 1.16, reachMul: 1.12, thickMul: 0.92, pitchLift: 0.12, curlZ: 0.03, rootX: 0.0, rootY: 0.315 },
      { yawDeg: 37, heightMul: 0.98, reachMul: 1.04, thickMul: 0.84, pitchLift: 0.04, curlZ: -0.02, rootX: 0.036, rootY: 0.295 },
      { yawDeg: 72, heightMul: 0.72, reachMul: 0.94, thickMul: 0.78, pitchLift: -0.05, curlZ: -0.08, rootX: 0.068, rootY: 0.272 },
    ];
  }
  // 7 tails — grand iconic Kitsune peacock fan for Ultimate (Lv. 15)
  return [
    { yawDeg: -86, heightMul: 0.62, reachMul: 0.92, thickMul: 0.68, pitchLift: -0.08, curlZ: -0.10, rootX: -0.082, rootY: 0.264 },
    { yawDeg: -58, heightMul: 0.84, reachMul: 1.00, thickMul: 0.72, pitchLift: 0.00, curlZ: -0.05, rootX: -0.058, rootY: 0.282 },
    { yawDeg: -29, heightMul: 1.04, reachMul: 1.08, thickMul: 0.76, pitchLift: 0.07, curlZ: 0.00, rootX: -0.030, rootY: 0.302 },
    { yawDeg: 0, heightMul: 1.22, reachMul: 1.15, thickMul: 0.84, pitchLift: 0.14, curlZ: 0.04, rootX: 0.0, rootY: 0.320 },
    { yawDeg: 29, heightMul: 1.04, reachMul: 1.08, thickMul: 0.76, pitchLift: 0.07, curlZ: 0.00, rootX: 0.030, rootY: 0.302 },
    { yawDeg: 58, heightMul: 0.84, reachMul: 1.00, thickMul: 0.72, pitchLift: 0.00, curlZ: -0.05, rootX: 0.058, rootY: 0.282 },
    { yawDeg: 86, heightMul: 0.62, reachMul: 0.92, thickMul: 0.68, pitchLift: -0.08, curlZ: -0.10, rootX: 0.082, rootY: 0.264 },
  ];
}

function buildUprightFoxStage(cfg: UprightFoxStageConfig): { rootGroup: THREE.Group; clips: THREE.AnimationClip[] } {
  const S = cfg.bodyScale;
  const TS = cfg.tailScale;
  const ES = cfg.earScale;
  const tier = cfg.armorTier;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x * S, y * S, z * S);
  const vh = (x: number, y: number, z: number) => new THREE.Vector3(x * S, (y + HEAD_DY) * S, (z + HEAD_DZ) * S);
  const loftS = (rings: LoftRing[], opts: Parameters<typeof buildLoftedMesh>[1] = {}) =>
    buildLoftedMesh(
      rings.map((r) => ({ ...r, rx: r.rx * S, ry: r.ry * S })),
      opts,
    );

  const rootGroup = new THREE.Group();
  rootGroup.name = `RubahCendekia_${cfg.stageName}`;
  const { skeleton, rootBone } = buildUprightFoxSkeleton(S);
  rootGroup.add(rootBone);

  const furOrangeTex = bakeFoxFurTextures(512, 'orange');
  const furCreamTex = bakeFoxFurTextures(512, 'cream');
  const furTailTex = bakeFoxFurTextures(512, 'tail');
  const earOuterTex = bakeFoxFurTextures(512, 'ear_outer');
  const earInnerTex = bakeFoxFurTextures(512, 'ear_inner');
  const eyeTex = bakeFoxEyeTextures(512);
  const scarfTex = bakeFoxScarfTextures(256);
  const goldTex = bakeGoldArmorTextures(256);
  const capeTex = bakeFoxScholarCapeTextures(512, tier >= 4);
  const bookPageTex = bakeMagicBookTextures(256, 'arcane_violet');
  const haloTex = bakeGarudaSolarHaloTexture(512);
  const floorTex = bakeFoxArcaneFloorTexture(512);
  const ribbonTex = bakeGarudaGoldRibbonTexture(256);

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
    name: 'Fox_Scholar_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: goldTex.roughnessMap,
    roughness: 0.24,
    metalness: 0.88,
  });
  const capeMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Scholar_Cape_Blue',
    map: capeTex.map,
    normalMap: capeTex.normalMap,
    roughnessMap: capeTex.roughnessMap,
    roughness: 0.62,
    metalness: 0.14,
  });
  const velvetPurpleMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Crown_Velvet',
    color: new THREE.Color('#4C1D95'),
    roughness: 0.65,
    metalness: 0.16,
  });
  const whiteRobeMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Scholar_Coat_White',
    color: new THREE.Color('#F8FAFC'),
    roughness: 0.74,
    metalness: 0.04,
  });
  const cyanGemMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Arcane_Gem_Cyan',
    color: new THREE.Color('#38BDF8'),
    emissive: new THREE.Color('#0EA5E9'),
    emissiveIntensity: tier >= 5 ? 1.55 : 0.95,
    roughness: 0.12,
    metalness: 0.22,
  });
  const bookCoverMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Grimoire_Cover',
    color: new THREE.Color('#1E3A8A'),
    roughness: 0.48,
    metalness: 0.24,
  });
  const bookPageMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Grimoire_Pages',
    map: bookPageTex.map,
    emissive: new THREE.Color('#FDE047'),
    emissiveIntensity: tier >= 5 ? 0.65 : 0.35,
    roughness: 0.52,
    metalness: 0.05,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Arcane_Glow_Gold',
    color: new THREE.Color('#FEF08A'),
    emissive: new THREE.Color('#F59E0B'),
    emissiveIntensity: tier >= 5 ? 1.75 : 1.05,
    roughness: 0.18,
    metalness: 0.35,
  });

  const orangeParts: THREE.BufferGeometry[] = [];
  const creamParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const blushParts: THREE.BufferGeometry[] = [];
  const scarfParts: THREE.BufferGeometry[] = [];
  const goldParts: THREE.BufferGeometry[] = [];
  const capeParts: THREE.BufferGeometry[] = [];
  const velvetParts: THREE.BufferGeometry[] = [];
  const whiteCoatParts: THREE.BufferGeometry[] = [];
  const gemParts: THREE.BufferGeometry[] = [];
  const bookCoverParts: THREE.BufferGeometry[] = [];
  const bookPageParts: THREE.BufferGeometry[] = [];
  const glowParts: THREE.BufferGeometry[] = [];

  const headW = [bw('Head', 1.0)];
  const neckW = [bw('Neck', 0.72), bw('Spine_02', 0.28)];
  const bodyW = [bw('Spine_02', 0.78), bw('Spine_01', 0.22)];
  const rootW = [bw('Root', 1.0)];

  // UPRIGHT BIPEDAL TORSO
  orangeParts.push(
    loftS(
      [
        { center: v(0, 0.228, -0.024), rx: 0.132, ry: 0.122, forward: new THREE.Vector3(0, 1, 0.04), weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.268, -0.026), rx: 0.158, ry: 0.136, forward: new THREE.Vector3(0, 1, 0.06), weights: [bw('Pelvis', 1.0)] },
        { center: v(0, 0.335, -0.012), rx: 0.168, ry: 0.144, forward: new THREE.Vector3(0, 1, 0.08), weights: [bw('Pelvis', 0.72), bw('Spine_01', 0.28)] },
        { center: v(0, 0.440, 0.004), rx: 0.162, ry: 0.138, forward: new THREE.Vector3(0, 1, 0.06), weights: [bw('Spine_01', 0.72), bw('Spine_02', 0.28)] },
        { center: v(0, 0.545, 0.018), rx: 0.156, ry: 0.132, forward: new THREE.Vector3(0, 1, 0.06), weights: [bw('Spine_02', 0.85), bw('Neck', 0.15)] },
        { center: v(0, 0.625, 0.024), rx: 0.132, ry: 0.118, forward: new THREE.Vector3(0, 1, 0.06), weights: [bw('Neck', 0.75), bw('Spine_02', 0.25)] },
        { center: v(0, 0.705, 0.030), rx: 0.112, ry: 0.104, forward: new THREE.Vector3(0, 1, 0.06), weights: [bw('Neck', 0.45), bw('Head', 0.55)] },
      ],
      { radialSegments: 24, capStart: true, capEnd: true },
    ),
  );

  // Soft warm cream belly & plush chest ruff
  creamParts.push(
    loftS(
      [
        { center: v(0, 0.242, 0.054), rx: 0.088, ry: 0.056, forward: new THREE.Vector3(0, 1, 0.16), weights: [bw('Pelvis', 0.85), bw('Spine_01', 0.15)] },
        { center: v(0, 0.295, 0.074), rx: 0.118, ry: 0.064, forward: new THREE.Vector3(0, 1, 0.14), weights: [bw('Pelvis', 0.70), bw('Spine_01', 0.30)] },
        { center: v(0, 0.375, 0.095), rx: 0.132, ry: 0.072, forward: new THREE.Vector3(0, 1, 0.12), weights: [bw('Spine_01', 0.65), bw('Spine_02', 0.35)] },
        { center: v(0, 0.495, 0.106), rx: 0.138, ry: 0.078, forward: new THREE.Vector3(0, 1, 0.08), weights: [bw('Spine_02', 0.78), bw('Neck', 0.22)] },
        { center: v(0, 0.590, 0.104), rx: 0.122, ry: 0.068, forward: new THREE.Vector3(0, 1, 0.02), weights: [bw('Neck', 0.68), bw('Spine_02', 0.32)] },
      ],
      { radialSegments: 20, capStart: true, capEnd: true },
    ),
  );
  const chestTufts = [
    { x: 0, y0: 0.618, z0: 0.142, x1: 0, y1: 0.470, z1: 0.168, w: 0.118 },
    { x: 0.078, y0: 0.610, z0: 0.126, x1: 0.090, y1: 0.488, z1: 0.142, w: 0.092 },
    { x: -0.078, y0: 0.610, z0: 0.126, x1: -0.090, y1: 0.488, z1: 0.142, w: 0.092 },
  ];
  for (const tf of chestTufts) {
    creamParts.push(
      buildFurTuft(v(tf.x, tf.y0, tf.z0), v(tf.x1, tf.y1, tf.z1), tf.w * S, 0.060 * S, 0.12, new THREE.Vector3(tf.x * 1.4, 0.2, 1), neckW, [bw('Spine_02', 0.85), bw('Neck', 0.15)], 12, 0.42),
    );
  }

  // Exact beloved Starter head/face shifted cleanly by (0, HEAD_DY, HEAD_DZ)
  orangeParts.push(buildEllipsoid([0.248 * S, 0.212 * S, 0.222 * S], vh(0, 0.638, 0.215), 28, 20, () => [bw('Head', 0.96), bw('Neck', 0.04)]));
  orangeParts.push(
    buildFurTuft(vh(0, 0.822, 0.245), vh(0, 0.895, 0.282), 0.082 * S, 0.052 * S, 0.16, new THREE.Vector3(0, 0.2, 1), headW, headW),
    buildFurTuft(vh(0.032, 0.818, 0.232), vh(0.062, 0.878, 0.258), 0.056 * S, 0.040 * S, 0.12, new THREE.Vector3(0.25, 0.2, 1), headW, headW),
    buildFurTuft(vh(-0.032, 0.818, 0.232), vh(-0.062, 0.878, 0.258), 0.056 * S, 0.040 * S, 0.12, new THREE.Vector3(-0.25, 0.2, 1), headW, headW),
  );
  creamParts.push(
    buildEllipsoid([0.205 * S, 0.118 * S, 0.155 * S], vh(0, 0.562, 0.308), 24, 16, () => headW),
    buildEllipsoid([0.098 * S, 0.068 * S, 0.096 * S], vh(0, 0.568, 0.392), 20, 14, () => headW),
  );
  for (const sgn of [-1, 1] as const) {
    orangeParts.push(buildFurTuft(vh(sgn * 0.118, 0.618, 0.252), vh(sgn * 0.288, 0.598, 0.175), 0.132 * S, 0.096 * S, 0.08, new THREE.Vector3(0, 0.15, 1), headW, headW, 16, 0.26));
    const tufts = [
      { y0: 0.578, z0: 0.278, x1: 0.286, y1: 0.562, z1: 0.192, w: 0.122, th: 0.086 },
      { y0: 0.544, z0: 0.268, x1: 0.252, y1: 0.518, z1: 0.202, w: 0.098, th: 0.072 },
    ];
    for (const tf of tufts) {
      creamParts.push(buildFurTuft(vh(sgn * 0.108, tf.y0, tf.z0), vh(sgn * tf.x1, tf.y1, tf.z1), tf.w * S, tf.th * S, 0.08, new THREE.Vector3(0, 0.15, 1), headW, headW, 16, 0.30));
    }
  }
  darkParts.push(buildEllipsoid([0.036 * S, 0.025 * S, 0.028 * S], vh(0, 0.598, 0.476), 16, 12, () => headW));
  darkParts.push(buildEllipsoid([0.048 * S, 0.030 * S, 0.032 * S], vh(0, 0.535, 0.448), 14, 10, () => [bw('Jaw', 0.85), bw('Head', 0.15)]));
  const tongueGeo = buildEllipsoid([0.036 * S, 0.015 * S, 0.034 * S], vh(0, 0.522, 0.456), 14, 10, () => [bw('Jaw', 1.0)]);
  for (const sgn of [-1, 1] as const) {
    darkParts.push(buildFurTuft(vh(sgn * 0.008, 0.552, 0.468), vh(sgn * 0.056, 0.558, 0.450), 0.014 * S, 0.010 * S, -0.18, new THREE.Vector3(0, 0.2, 1), headW, [bw('Jaw', 0.4), bw('Head', 0.6)], 8, 0.55));
  }

  // EYES, LASHES & BLINK MORPH
  const eyeParts: THREE.BufferGeometry[] = [];
  const eyeR = 0.080;
  const eyeX = 0.104;
  const eyeY = 0.640;
  const eyeZ = 0.376;
  for (const sgn of [-1, 1] as const) {
    const eGeo = new THREE.SphereGeometry(eyeR * S, 28, 22);
    eGeo.rotateY(-Math.PI / 2);
    const eUv = eGeo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < eUv.count; i++) eUv.setY(i, 1.0 - eUv.getY(i));
    eUv.needsUpdate = true;
    eGeo.scale(0.98, 1.06, 0.56);
    eGeo.rotateY(sgn * 0.22);
    eGeo.rotateX(-0.02);
    eGeo.translate(sgn * eyeX * S, (eyeY + HEAD_DY) * S, (eyeZ + HEAD_DZ) * S);
    skinStaticGeometry(eGeo, headW);
    eyeParts.push(eGeo);

    const lashCurve = new THREE.CatmullRomCurve3([
      vh(sgn * (eyeX - 0.068), eyeY + 0.028, eyeZ + 0.036),
      vh(sgn * (eyeX - 0.022), eyeY + 0.072, eyeZ + 0.030),
      vh(sgn * (eyeX + 0.032), eyeY + 0.072, eyeZ + 0.016),
      vh(sgn * (eyeX + 0.074), eyeY + 0.036, eyeZ - 0.006),
      vh(sgn * (eyeX + 0.104), eyeY + 0.056, eyeZ - 0.026),
    ]);
    const lashRings: LoftRing[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const thick = t < 0.78 ? 0.009 + Math.sin(t * Math.PI) * 0.007 : Math.max(0.003, 0.013 * (1 - (t - 0.78) / 0.22));
      lashRings.push({ center: lashCurve.getPoint(t), rx: thick * S, ry: thick * 0.85 * S, forward: lashCurve.getTangent(t).normalize(), weights: headW });
    }
    darkParts.push(buildLoftedMesh(lashRings, { radialSegments: 10, capStart: true, capEnd: true }));
    darkParts.push(buildFurTuft(vh(sgn * 0.066, eyeY + 0.112, eyeZ + 0.014), vh(sgn * 0.146, eyeY + 0.118, eyeZ - 0.018), 0.020 * S, 0.011 * S, 0.14, new THREE.Vector3(0, 0.25, 1), headW, headW, 8, 0.28));
    const blush = buildEllipsoid([0.032 * S, 0.018 * S, 0.009 * S], v(0, 0, 0), 14, 10, () => headW);
    blush.rotateY(sgn * 0.36);
    blush.translate(sgn * 0.142 * S, (0.568 + HEAD_DY) * S, (0.362 + HEAD_DZ) * S);
    blushParts.push(blush);
  }
  rootGroup.add(makeSkinnedMesh('Fox_Eyes_Amber', mergeSkinnedGeometries(eyeParts), eyeMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Blush', mergeSkinnedGeometries(blushParts), blushMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Mouth_Tongue', tongueGeo, tongueMat, skeleton, false));

  const lidBaseParts: THREE.BufferGeometry[] = [];
  const lidBlinkParts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1] as const) {
    const openGeo = new THREE.SphereGeometry((eyeR + 0.008) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.06);
    openGeo.scale(0.99, 1.07, 0.59);
    openGeo.rotateY(sgn * 0.22);
    openGeo.translate(sgn * eyeX * S, (eyeY + 0.018 + HEAD_DY) * S, (eyeZ - 0.012 + HEAD_DZ) * S);
    skinStaticGeometry(openGeo, headW);

    const closedGeo = new THREE.SphereGeometry((eyeR + 0.011) * S, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62);
    closedGeo.scale(0.99, 1.07, 0.59);
    closedGeo.rotateY(sgn * 0.22);
    closedGeo.rotateX(0.32);
    closedGeo.translate(sgn * eyeX * S, (eyeY + HEAD_DY) * S, (eyeZ + HEAD_DZ) * S);
    skinStaticGeometry(closedGeo, headW);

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

  // EARS
  const earOuterParts: THREE.BufferGeometry[] = [];
  const earInnerParts: THREE.BufferGeometry[] = [];
  for (const sgn of [-1, 1] as const) {
    const earBone: FoxBoneName = sgn > 0 ? 'Ear_L' : 'Ear_R';
    earOuterParts.push(
      loftS(
        [
          { center: vh(sgn * 0.118, 0.735, 0.192), rx: 0.106 * ES, ry: 0.072 * ES, forward: new THREE.Vector3(sgn * 0.32, 0.94, 0.04), weights: [bw('Head', 0.7), bw(earBone, 0.3)] },
          { center: vh(sgn * 0.168, 0.828, 0.184), rx: 0.112 * ES, ry: 0.066 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.02), weights: [bw(earBone, 0.82), bw('Head', 0.18)] },
          { center: vh(sgn * 0.208, 0.918, 0.176), rx: 0.088 * ES, ry: 0.050 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.0), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.238, 0.992, 0.170), rx: 0.052 * ES, ry: 0.032 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, -0.02), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.258, 1.045 * (0.98 + 0.02 * ES), 0.166), rx: 0.024 * ES, ry: 0.016 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, -0.02), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.268, 1.074 * (0.98 + 0.02 * ES), 0.164), rx: 0.008 * ES, ry: 0.006 * ES, forward: new THREE.Vector3(sgn * 0.34, 0.94, -0.02), weights: [bw(earBone, 1.0)] },
        ],
        { radialSegments: 22, capStart: true, capEnd: true },
      ),
    );
    earInnerParts.push(
      loftS(
        [
          { center: vh(sgn * 0.130, 0.768, 0.236), rx: 0.068 * ES, ry: 0.028 * ES, forward: new THREE.Vector3(sgn * 0.32, 0.94, 0.05), weights: [bw('Head', 0.4), bw(earBone, 0.6)] },
          { center: vh(sgn * 0.172, 0.848, 0.228), rx: 0.072 * ES, ry: 0.026 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.03), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.208, 0.928, 0.214), rx: 0.048 * ES, ry: 0.020 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.02), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.234, 0.992, 0.202), rx: 0.024 * ES, ry: 0.012 * ES, forward: new THREE.Vector3(sgn * 0.38, 0.92, 0.0), weights: [bw(earBone, 1.0)] },
          { center: vh(sgn * 0.250, 1.032, 0.194), rx: 0.008 * ES, ry: 0.006 * ES, forward: new THREE.Vector3(sgn * 0.36, 0.93, 0.0), weights: [bw(earBone, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    creamParts.push(
      buildFurTuft(vh(sgn * 0.118, 0.775, 0.245), vh(sgn * 0.168, 0.848, 0.268), 0.058 * S, 0.032 * S, 0.10, new THREE.Vector3(0, 0.1, 1), [bw('Head', 0.45), bw(earBone, 0.55)], [bw(earBone, 1.0)]),
      buildFurTuft(vh(sgn * 0.135, 0.752, 0.242), vh(sgn * 0.188, 0.798, 0.262), 0.046 * S, 0.028 * S, 0.08, new THREE.Vector3(0, 0.1, 1), [bw('Head', 0.45), bw(earBone, 0.55)], [bw(earBone, 1.0)]),
    );
  }
  rootGroup.add(makeSkinnedMesh('Fox_Ears_Outer', mergeSkinnedGeometries(earOuterParts), earOuterMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Ears_Inner', mergeSkinnedGeometries(earInnerParts), earInnerMat, skeleton));

  // UPRIGHT HIND LEGS + EXPRESSIVE FRONT ARMS
  for (const sgn of [-1, 1] as const) {
    const hLeg: FoxBoneName = sgn > 0 ? 'Hind_Leg_L' : 'Hind_Leg_R';
    const hPaw: FoxBoneName = sgn > 0 ? 'Hind_Paw_L' : 'Hind_Paw_R';
    orangeParts.push(
      loftS(
        [
          { center: v(sgn * 0.092, 0.305, -0.015), rx: 0.086, ry: 0.094, forward: new THREE.Vector3(0, -1, 0.06), weights: [bw('Pelvis', 0.72), bw(hLeg, 0.28)] },
          { center: v(sgn * 0.106, 0.228, -0.005), rx: 0.082, ry: 0.086, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hLeg, 0.85), bw('Pelvis', 0.15)] },
          { center: v(sgn * 0.112, 0.156, 0.004), rx: 0.068, ry: 0.068, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hLeg, 0.90), bw(hPaw, 0.10)] },
          { center: v(sgn * 0.112, 0.100, 0.012), rx: 0.056, ry: 0.056, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hLeg, 0.55), bw(hPaw, 0.45)] },
        ],
        { radialSegments: 20, capStart: true, capEnd: true },
      ),
    );
    creamParts.push(
      loftS(
        [
          { center: v(sgn * 0.112, 0.118, 0.012), rx: 0.055, ry: 0.054, forward: new THREE.Vector3(0, -1, 0.08), weights: [bw(hLeg, 0.55), bw(hPaw, 0.45)] },
          { center: v(sgn * 0.114, 0.052, 0.026), rx: 0.056, ry: 0.052, forward: new THREE.Vector3(0, -0.88, 0.46), weights: [bw(hPaw, 1.0)] },
          { center: v(sgn * 0.118, 0.026, 0.068), rx: 0.060, ry: 0.024, forward: new THREE.Vector3(0, -0.26, 0.96), weights: [bw(hPaw, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    for (const toeIdx of [-1, 0, 1]) {
      const tx = sgn * 0.118 + toeIdx * 0.030;
      const tz = 0.102 + (toeIdx === 0 ? 0.014 : 0);
      creamParts.push(buildEllipsoid([0.022 * S, 0.024 * S, 0.034 * S], v(tx, 0.026, tz), 12, 10, () => [bw(hPaw, 1.0)]));
      darkParts.push(buildEllipsoid([0.008 * S, 0.008 * S, 0.014 * S], v(tx, 0.012, tz + 0.026), 8, 6, () => [bw(hPaw, 1.0)]));
    }

    const fLeg: FoxBoneName = sgn > 0 ? 'Front_Leg_L' : 'Front_Leg_R';
    const fPaw: FoxBoneName = sgn > 0 ? 'Front_Paw_L' : 'Front_Paw_R';
    const isLeftArm = sgn > 0;
    const armCurve = isLeftArm
      ? [
          { c: v(0.118, 0.562, 0.032), rx: 0.066, ry: 0.066, f: new THREE.Vector3(0.82, -0.42, 0.36), w: [bw('Spine_02', 0.72), bw(fLeg, 0.28)] },
          { c: v(0.194, 0.512, 0.082), rx: 0.060, ry: 0.060, f: new THREE.Vector3(0.70, -0.32, 0.64), w: [bw(fLeg, 0.90), bw('Spine_02', 0.10)] },
          { c: v(0.244, 0.478, 0.155), rx: 0.052, ry: 0.052, f: new THREE.Vector3(0.45, -0.15, 0.88), w: [bw(fLeg, 0.65), bw(fPaw, 0.35)] },
          { c: v(0.258, 0.470, 0.228), rx: 0.048, ry: 0.046, f: new THREE.Vector3(0.20, 0.05, 0.98), w: [bw(fPaw, 1.0)] },
        ]
      : [
          { c: v(-0.118, 0.562, 0.032), rx: 0.066, ry: 0.066, f: new THREE.Vector3(-0.78, -0.36, 0.48), w: [bw('Spine_02', 0.72), bw(fLeg, 0.28)] },
          { c: v(-0.196, 0.520, 0.102), rx: 0.060, ry: 0.060, f: new THREE.Vector3(-0.55, -0.12, 0.82), w: [bw(fLeg, 0.90), bw('Spine_02', 0.10)] },
          { c: v(-0.236, 0.506, 0.190), rx: 0.052, ry: 0.052, f: new THREE.Vector3(-0.28, 0.16, 0.95), w: [bw(fLeg, 0.62), bw(fPaw, 0.38)] },
          { c: v(-0.232, 0.522, 0.268), rx: 0.048, ry: 0.046, f: new THREE.Vector3(0.05, 0.22, 0.97), w: [bw(fPaw, 1.0)] },
        ];
    orangeParts.push(loftS(armCurve.slice(0, 3).map((p) => ({ center: p.c, rx: p.rx, ry: p.ry, forward: p.f, weights: p.w })), { radialSegments: 18, capStart: true, capEnd: true }));
    const handStart = armCurve[2];
    const handEnd = armCurve[3];
    creamParts.push(
      loftS(
        [
          { center: handStart.c, rx: handStart.rx * 1.02, ry: handStart.ry * 1.02, forward: handStart.f, weights: [bw(fLeg, 0.45), bw(fPaw, 0.55)] },
          { center: handEnd.c, rx: 0.052, ry: 0.046, forward: handEnd.f, weights: [bw(fPaw, 1.0)] },
        ],
        { radialSegments: 16, capStart: true, capEnd: true },
      ),
    );
    const palmCenter = handEnd.c.clone();
    for (const fi of [-1, 0, 1]) {
      creamParts.push(buildEllipsoid([0.017 * S, 0.017 * S, 0.024 * S], palmCenter.clone().add(new THREE.Vector3(fi * 0.022 * S, (fi === 0 ? 0.008 : -0.004) * S, 0.036 * S)), 10, 8, () => [bw(fPaw, 1.0)]));
    }
    if (tier >= 3) {
      const cGeo = new THREE.TorusGeometry(0.053 * S, 0.009 * S, 14, 28);
      const qAlign = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), handStart.f.clone().normalize());
      cGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(qAlign));
      cGeo.translate(handStart.c.x, handStart.c.y, handStart.c.z);
      goldParts.push(skinStaticGeometry(cGeo, [bw(fLeg, 0.65), bw(fPaw, 0.35)]));
    }
  }

  // MULTI-TAIL KITSUNE FAN (3 / 5 / 7 tails)
  const tailFanSpecs = getTailFanSpecs(cfg.tailCount);
  const allTailGeos: THREE.BufferGeometry[] = [];
  let maxTailRearZ = 0.72;
  for (const spec of tailFanSpecs) {
    const yaw = (spec.yawDeg * Math.PI) / 180;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const rM = spec.reachMul * TS;
    const hM = spec.heightMul * (0.94 + 0.06 * TS);
    const rotXZ = (backDist: number, sideOffset = 0) => ({
      x: spec.rootX + sinY * backDist + cosY * sideOffset,
      z: -0.10 - cosY * backDist + sinY * sideOffset,
    });
    const p0 = rotXZ(0.02);
    const p1 = rotXZ(0.24 * rM);
    const p2 = rotXZ(0.46 * rM);
    const p3 = rotXZ(0.56 * rM);
    const p4 = rotXZ(0.50 * rM);
    const p5 = rotXZ(0.39 * rM);
    const p6 = rotXZ(0.33 * rM + spec.curlZ * 0.3);
    const curve = new THREE.CatmullRomCurve3([
      v(p0.x, spec.rootY, p0.z),
      v(p1.x, spec.rootY + 0.05 * hM, p1.z),
      v(p2.x, spec.rootY + (0.24 + spec.pitchLift * 0.5) * hM, p2.z),
      v(p3.x, spec.rootY + (0.48 + spec.pitchLift * 0.8) * hM, p3.z),
      v(p4.x, spec.rootY + (0.68 + spec.pitchLift) * hM, p4.z),
      v(p5.x, spec.rootY + (0.81 + spec.pitchLift) * hM, p5.z),
      v(p6.x, spec.rootY + (0.86 + spec.pitchLift) * hM, p6.z),
    ]);
    maxTailRearZ = Math.max(maxTailRearZ, Math.abs(p3.z), Math.abs(p2.z));
    const tailRings: LoftRing[] = [];
    const baseR = 0.068 * spec.thickMul;
    const midPeak = 0.168 * spec.thickMul * (0.94 + 0.06 * TS);
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const profile =
        t < 0.54
          ? baseR + Math.pow(Math.sin((t / 0.54) * Math.PI * 0.5), 0.76) * (midPeak - baseR)
          : Math.max(0.010, midPeak * Math.pow(1 - (t - 0.54) / 0.46, 0.90));
      const weights: BoneWeightSample[] =
        t < 0.22
          ? [bw('Pelvis', 0.70 - t * 2.0), bw('Tail_01', 0.30 + t * 2.0)]
          : t < 0.50
            ? [bw('Tail_01', 0.55), bw('Tail_02', 0.45)]
            : t < 0.78
              ? [bw('Tail_02', 0.40), bw('Tail_03', 0.60)]
              : [bw('Tail_03', 0.36), bw('Tail_Tip', 0.64)];
      tailRings.push({ center: curve.getPoint(t), rx: profile * 0.92 * S, ry: profile * 1.06 * S, forward: curve.getTangent(t).normalize(), weights });
    }
    allTailGeos.push(buildLoftedMesh(tailRings, { radialSegments: 22, capStart: true, capEnd: true }));
  }
  rootGroup.add(makeSkinnedMesh(`Fox_Tail_Fan_${cfg.tailCount}`, mergeSkinnedGeometries(allTailGeos), tailFurMat, skeleton));

  // CRIMSON SCARF & GOLD MEDALLION
  scarfParts.push(buildScaledTorus(0.146 * S, 0.044 * S, v(0, 0.625, 0.032), [Math.PI / 2 - 0.14, 0, 0], neckW, [1.06, 1.04, 0.96]));
  scarfParts.push(buildFurTuft(v(0, 0.618, 0.160), v(0, 0.478, 0.188), 0.215 * S, 0.052 * S, 0.14, new THREE.Vector3(0, 0.15, 1), [bw('Neck', 0.65), bw('Spine_02', 0.35)], [bw('Spine_02', 0.85), bw('Neck', 0.15)], 16, 0.18));
  const medBase = new THREE.CylinderGeometry(0.046 * S, 0.046 * S, 0.018 * S, 24);
  medBase.rotateX(Math.PI / 2 - 0.10);
  medBase.translate(0, 0.562 * S, 0.216 * S);
  goldParts.push(skinStaticGeometry(medBase, [bw('Neck', 0.5), bw('Spine_02', 0.5)]));
  goldParts.push(buildScaledTorus(0.042 * S, 0.009 * S, v(0, 0.562, 0.222), [-0.10, 0, 0], [bw('Neck', 0.5), bw('Spine_02', 0.5)], [1, 1, 1]));
  const medCenter = new THREE.SphereGeometry(0.016 * S, 12, 10);
  medCenter.scale(1, 1, 0.45);
  medCenter.rotateX(-0.10);
  medCenter.translate(0, 0.562 * S, 0.228 * S);
  scarfParts.push(skinStaticGeometry(medCenter, [bw('Neck', 0.5), bw('Spine_02', 0.5)]));

  // CROWN (3/5/7 peaks)
  const crownMul = tier === 3 ? 0.96 : tier === 4 ? 1.14 : 1.38;
  const cBaseY = 0.848 + HEAD_DY;
  const cBaseZ = 0.205 + HEAD_DZ;
  addCylPart(goldParts, 0.095 * S * crownMul, 0.088 * S * crownMul, 0.042 * S * crownMul, v(0, cBaseY, cBaseZ), [-0.12, 0, 0], headW, 20);
  addCylPart(tier >= 5 ? velvetParts : capeParts, 0.098 * S * crownMul, 0.082 * S * crownMul, 0.072 * S * crownMul, v(0, cBaseY + 0.036 * crownMul, cBaseZ - 0.008), [-0.12, 0, 0], headW, 16);
  const peaks = tier === 3 ? 3 : tier === 4 ? 5 : 7;
  for (let i = 0; i < peaks; i++) {
    const ang = (i / peaks) * Math.PI * 2 - Math.PI / 2;
    const isCenter = i === 0;
    const pR = 0.086 * crownMul;
    const px = Math.cos(ang + Math.PI) * pR;
    const pz = cBaseZ + Math.sin(ang + Math.PI) * pR * 0.85;
    const pH = (isCenter ? 0.118 : i % 2 === 0 ? 0.086 : 0.068) * crownMul;
    addCylPart(goldParts, 0.004 * S, 0.024 * S * crownMul, pH * S, v(px, cBaseY + 0.020 * crownMul + pH * 0.5, pz), [-0.10, 0, -px * 1.4], headW, 8);
    if (isCenter || tier >= 5) {
      const gem = new THREE.OctahedronGeometry((isCenter ? 0.022 : 0.013) * S * crownMul, 0);
      gem.translate(px * S, (cBaseY + 0.026 * crownMul + pH) * S, pz * S);
      gemParts.push(skinStaticGeometry(gem, headW));
    }
  }
  const frontGem = new THREE.OctahedronGeometry(0.026 * S * crownMul, 0);
  frontGem.scale(0.85, 1.15, 0.55);
  frontGem.translate(0, (cBaseY + 0.018 * crownMul) * S, (cBaseZ + 0.095 * crownMul) * S);
  gemParts.push(skinStaticGeometry(frontGem, headW));

  // ROUND GOLD GLASSES (tucked temple arms)
  const gRad = tier >= 5 ? 0.080 : 0.076;
  const gTube = tier >= 5 ? 0.0085 : 0.0072;
  const gEyeY = 0.656 + HEAD_DY;
  const gZ = 0.456 + HEAD_DZ;
  for (const sgn of [-1, 1] as const) {
    goldParts.push(buildScaledTorus(gRad * S, gTube * S, v(sgn * eyeX, gEyeY, gZ), [0, sgn * 0.18, 0], headW, [1.0, 1.0, 1.0]));
    const armCurve = new THREE.CatmullRomCurve3([
      v(sgn * (eyeX + gRad - 0.004), gEyeY + 0.006, gZ - 0.014),
      v(sgn * 0.205, gEyeY + 0.008, 0.356 + HEAD_DZ),
      v(sgn * 0.198, gEyeY + 0.010, 0.268 + HEAD_DZ),
    ]);
    const armRings: LoftRing[] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      armRings.push({ center: armCurve.getPoint(t), rx: 0.0055 * S, ry: 0.0055 * S, forward: armCurve.getTangent(t).normalize(), weights: headW });
    }
    goldParts.push(buildLoftedMesh(armRings, { radialSegments: 8, capStart: true, capEnd: true }));
  }
  const bridge = new THREE.CatmullRomCurve3([v(-0.022, gEyeY + 0.004, gZ + 0.016), v(0, gEyeY + 0.016, gZ + 0.022), v(0.022, gEyeY + 0.004, gZ + 0.016)]);
  const bRings: LoftRing[] = [];
  for (let i = 0; i <= 4; i++) {
    bRings.push({ center: bridge.getPoint(i / 4), rx: 0.0062 * S, ry: 0.0062 * S, forward: bridge.getTangent(i / 4).normalize(), weights: headW });
  }
  goldParts.push(buildLoftedMesh(bRings, { radialSegments: 8, capStart: true, capEnd: true }));

  // ROYAL-BLUE SCHOLAR CLOAK (draped behind arms, clear above tail roots)
  const capeDrop = tier === 3 ? 0.255 : tier === 4 ? 0.290 : 0.335;
  const capeFlare = tier === 3 ? 0.195 : tier === 4 ? 0.245 : 0.305;
  const panelThick = (tier >= 5 ? 0.022 : 0.018) * S;
  for (const sgn of [-1, 1] as const) {
    const rows: THREE.Vector3[][] = [];
    for (let r = 0; r <= 6; r++) {
      const rf = r / 6;
      const rowPts: THREE.Vector3[] = [];
      const frontAng = Math.PI * (0.44 + rf * 0.08);
      const backAng = Math.PI * (0.98 - rf * 0.04);
      for (let c = 0; c <= 6; c++) {
        const cf = c / 6;
        const ang = frontAng + cf * (backAng - frontAng);
        const sA = Math.sin(ang);
        const cA = Math.cos(ang);
        const rearMask = Math.max(0, -cA);
        const fold = Math.sin(cf * Math.PI * 2.5) * 0.016 * rf;
        const xMag = sA * (0.165 + rf * capeFlare) + fold * (0.45 + 0.55 * sA);
        const zBase = 0.018 + cA * (0.132 + rf * (0.040 + rearMask * 0.045)) - rf * 0.052;
        const y = 0.612 - rf * capeDrop * (0.98 - rearMask * 0.24);
        rowPts.push(v(sgn * xMag, Math.max(0.26, y), zBase));
      }
      rows.push(rowPts);
    }
    capeParts.push(buildCurvedPanel(rows, panelThick, (rf) => (rf < 0.35 ? neckW : [bw('Spine_02', 0.58), bw('Spine_01', 0.42)])));
    const trimThick = (tier >= 5 ? 0.013 : 0.010) * S;
    const hemCurve = new THREE.CatmullRomCurve3(rows[rows.length - 1]);
    const hRings: LoftRing[] = [];
    for (let i = 0; i <= 10; i++) {
      hRings.push({ center: hemCurve.getPoint(i / 10), rx: trimThick * 1.15, ry: trimThick * 0.95, forward: hemCurve.getTangent(i / 10).normalize(), weights: [bw('Spine_01', 0.55), bw('Spine_02', 0.45)] });
    }
    goldParts.push(buildLoftedMesh(hRings, { radialSegments: 10, capStart: true, capEnd: true }));
    const leadCurve = new THREE.CatmullRomCurve3(rows.map((row) => row[0]));
    const lRings: LoftRing[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      lRings.push({ center: leadCurve.getPoint(t), rx: trimThick * 0.95, ry: trimThick * 0.95, forward: leadCurve.getTangent(t).normalize(), weights: t < 0.4 ? neckW : bodyW });
    }
    goldParts.push(buildLoftedMesh(lRings, { radialSegments: 8, capStart: true, capEnd: true }));
  }

  // STANDING COLLAR + PAULDRONS
  const colRows: THREE.Vector3[][] = [];
  for (let r = 0; r <= 3; r++) {
    const rf = r / 3;
    const rowPts: THREE.Vector3[] = [];
    for (let c = 0; c <= 10; c++) {
      const ang = -Math.PI * 0.66 + (c / 10) * Math.PI * 1.32;
      const radX = (0.160 + rf * 0.048) * (tier >= 5 ? 1.10 : 1.0);
      const radZ = 0.130 + rf * 0.030;
      const y = 0.625 + rf * (tier >= 5 ? 0.118 : 0.088);
      rowPts.push(v(Math.sin(ang) * radX, y, 0.015 - Math.cos(ang) * radZ));
    }
    colRows.push(rowPts);
  }
  capeParts.push(buildCurvedPanel(colRows, 0.016 * S, () => neckW));
  const cTopCurve = new THREE.CatmullRomCurve3(colRows[colRows.length - 1]);
  const cTRings: LoftRing[] = [];
  for (let i = 0; i <= 12; i++) {
    cTRings.push({ center: cTopCurve.getPoint(i / 12), rx: 0.010 * S, ry: 0.010 * S, forward: cTopCurve.getTangent(i / 12).normalize(), weights: neckW });
  }
  goldParts.push(buildLoftedMesh(cTRings, { radialSegments: 8, capStart: true, capEnd: true }));

  for (const sgn of [-1, 1] as const) {
    const pScale = tier === 3 ? 0.90 : tier === 4 ? 1.04 : 1.24;
    const pGeo = new THREE.SphereGeometry(0.088 * S * pScale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    pGeo.scale(1.05, 0.72, 1.12);
    pGeo.rotateZ(sgn * -0.52);
    pGeo.translate(sgn * 0.168 * S, 0.592 * S, 0.035 * S);
    goldParts.push(skinStaticGeometry(pGeo, neckW));
    const sGem = new THREE.OctahedronGeometry(0.020 * S * pScale, 0);
    sGem.translate(sgn * 0.214 * S, 0.600 * S, 0.068 * S);
    gemParts.push(skinStaticGeometry(sGem, neckW));
  }

  // ULTIMATE WHITE & GOLD ROYAL WAISTCOAT WITH GOLD BOTTOM HEM
  if (tier >= 5) {
    for (const sgn of [-1, 1] as const) {
      const wRows: THREE.Vector3[][] = [];
      for (let r = 0; r <= 5; r++) {
        const rf = r / 5;
        const rowPts: THREE.Vector3[] = [];
        for (let c = 0; c <= 4; c++) {
          const cf = c / 4;
          const x = sgn * (0.045 + cf * (0.148 + rf * 0.040));
          const z = 0.148 - cf * 0.105 + Math.sin(rf * Math.PI) * 0.020;
          const y = 0.585 - rf * 0.340;
          rowPts.push(v(x, y, z));
        }
        wRows.push(rowPts);
      }
      whiteCoatParts.push(buildCurvedPanel(wRows, 0.018 * S, (rf) => (rf < 0.45 ? bodyW : [bw('Pelvis', 0.65), bw('Spine_01', 0.35)])));
      const frontEdge = new THREE.CatmullRomCurve3(wRows.map((row) => row[0]));
      const fRings: LoftRing[] = [];
      for (let i = 0; i <= 8; i++) {
        fRings.push({ center: frontEdge.getPoint(i / 8), rx: 0.010 * S, ry: 0.010 * S, forward: frontEdge.getTangent(i / 8).normalize(), weights: bodyW });
      }
      goldParts.push(buildLoftedMesh(fRings, { radialSegments: 8, capStart: true, capEnd: true }));
      const coatHem = new THREE.CatmullRomCurve3(wRows[wRows.length - 1]);
      const chRings: LoftRing[] = [];
      for (let i = 0; i <= 8; i++) {
        chRings.push({ center: coatHem.getPoint(i / 8), rx: 0.011 * S, ry: 0.010 * S, forward: coatHem.getTangent(i / 8).normalize(), weights: [bw('Pelvis', 0.65), bw('Spine_01', 0.35)] });
      }
      goldParts.push(buildLoftedMesh(chRings, { radialSegments: 8, capStart: true, capEnd: true }));
    }
    goldParts.push(buildScaledTorus(0.160 * S, 0.020 * S, v(0, 0.375, 0.010), [Math.PI / 2, 0, 0], [bw('Pelvis', 0.5), bw('Spine_01', 0.5)], [1.06, 0.96, 1.0]));
    const buckle = new THREE.OctahedronGeometry(0.032 * S, 0);
    buckle.scale(0.85, 1.15, 0.55);
    buckle.translate(0, 0.375 * S, 0.176 * S);
    gemParts.push(skinStaticGeometry(buckle, [bw('Pelvis', 0.5), bw('Spine_01', 0.5)]));
  }

  // FLOATING BOOKS & HERO ATOM GRIMOIRE
  if (tier === 3) {
    buildMagicBook(bookCoverParts, bookPageParts, goldParts, v(0.415, 0.618, 0.238), S * 0.94, [0.42, -0.52, -0.22], false, rootW);
  } else {
    const heroScale = tier >= 5 ? S * 1.18 : S * 0.96;
    const heroPos = tier >= 5 ? v(-0.345, 0.575, 0.345) : v(-0.320, 0.565, 0.295);
    buildMagicBook(bookCoverParts, bookPageParts, goldParts, heroPos, heroScale, [0.58, 0.34, 0.14], true, rootW);
    if (tier >= 5) {
      const atomCenter = heroPos.clone().add(v(0, 0.165, 0.010));
      const core = new THREE.SphereGeometry(0.024 * S, 12, 10);
      core.translate(atomCenter.x, atomCenter.y, atomCenter.z);
      gemParts.push(skinStaticGeometry(core, rootW));
      for (const tilt of [0, Math.PI / 3, (2 * Math.PI) / 3]) {
        glowParts.push(buildScaledTorus(0.072 * S, 0.0058 * S, atomCenter, [Math.PI * 0.28, tilt, tilt * 0.5], rootW, [1.0, 0.58, 1.0]));
      }
    }
    const orbitSpots: { p: [number, number, number]; rot: [number, number, number]; sc: number }[] =
      tier >= 5
        ? [
            { p: [0.54, 0.86, 0.18], rot: [0.32, -0.48, 0.22], sc: 0.78 },
            { p: [-0.56, 0.96, 0.06], rot: [0.28, 0.58, -0.20], sc: 0.76 },
            { p: [0.50, 1.18, -0.14], rot: [-0.18, -0.35, 0.18], sc: 0.72 },
            { p: [-0.48, 1.24, -0.18], rot: [0.20, 0.42, -0.28], sc: 0.72 },
            { p: [0.56, 0.56, 0.22], rot: [0.38, -0.44, 0.20], sc: 0.76 },
          ]
        : [
            { p: [0.46, 0.78, 0.14], rot: [0.3, -0.5, 0.25], sc: 0.72 },
            { p: [-0.46, 0.88, -0.02], rot: [0.25, 0.6, -0.22], sc: 0.66 },
            { p: [0.40, 1.02, -0.14], rot: [-0.2, -0.4, 0.18], sc: 0.64 },
          ];
    for (const ob of orbitSpots) {
      buildMagicBook(bookCoverParts, bookPageParts, goldParts, v(ob.p[0], ob.p[1], ob.p[2]), S * ob.sc, ob.rot, false, rootW);
    }
  }

  rootGroup.add(makeSkinnedMesh('Fox_Body_Head_Orange', mergeSkinnedGeometries(orangeParts), orangeFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Ruff_Paws_Cream', mergeSkinnedGeometries(creamParts), creamFurMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Features_Dark', mergeSkinnedGeometries(darkParts), darkMat, skeleton, false));
  rootGroup.add(makeSkinnedMesh('Fox_Scarf_Crimson', mergeSkinnedGeometries(scarfParts), scarfMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Scholar_Gold', mergeSkinnedGeometries(goldParts), goldMat, skeleton));
  rootGroup.add(makeSkinnedMesh('Fox_Scholar_Cape_Blue', mergeSkinnedGeometries(capeParts), capeMat, skeleton));
  if (velvetParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Crown_Velvet', mergeSkinnedGeometries(velvetParts), velvetPurpleMat, skeleton));
  if (whiteCoatParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Scholar_Coat_White', mergeSkinnedGeometries(whiteCoatParts), whiteRobeMat, skeleton));
  if (gemParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Arcane_Gem_Cyan', mergeSkinnedGeometries(gemParts), cyanGemMat, skeleton, false));
  if (bookCoverParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Grimoire_Cover', mergeSkinnedGeometries(bookCoverParts), bookCoverMat, skeleton));
  if (bookPageParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Grimoire_Pages', mergeSkinnedGeometries(bookPageParts), bookPageMat, skeleton, false));
  if (glowParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Arcane_Glow_Gold', mergeSkinnedGeometries(glowParts), goldGlowMat, skeleton, false));

  // RADIANT ARCANE HALO (CircleGeometry keeps minY strictly >= 0!)
  if (tier >= 4) {
    const haloRad = (tier >= 5 ? 0.84 : 0.64) * S;
    const haloZ = -(maxTailRearZ + 0.16) * S;
    const haloY = (tier >= 5 ? 1.00 : 0.80) * S;
    const haloMat = new THREE.MeshBasicMaterial({
      name: 'Fox_Arcane_Halo',
      map: haloTex.map,
      transparent: true,
      opacity: tier >= 5 ? 0.88 : 0.60,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const haloGeo = new THREE.CircleGeometry(haloRad, 48);
    haloGeo.translate(0, haloY, haloZ);
    rootGroup.add(makeSkinnedMesh('Fox_Arcane_Halo', skinStaticGeometry(haloGeo, rootW), haloMat, skeleton, false));
    if (tier >= 5) {
      const outerHaloGeo = new THREE.CircleGeometry(haloRad * 1.12, 48);
      outerHaloGeo.rotateZ(0.28);
      outerHaloGeo.translate(0, haloY, haloZ - 0.04 * S);
      rootGroup.add(makeSkinnedMesh('Fox_Arcane_Halo_Outer', skinStaticGeometry(outerHaloGeo, rootW), haloMat.clone(), skeleton, false));
    }
  }

  // FACE-CLEAR GOLDEN SPIRAL RIBBONS
  if (tier >= 4) {
    const ribbonMat = new THREE.MeshBasicMaterial({
      name: 'Fox_Arcane_Ribbon_Gold',
      map: ribbonTex.map,
      transparent: true,
      opacity: tier >= 5 ? 0.82 : 0.64,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rCount = tier >= 5 ? 3 : 2;
    const rGeos: THREE.BufferGeometry[] = [];
    const baseRad = tier >= 5 ? 0.68 : 0.56;
    for (let r = 0; r < rCount; r++) {
      const phase = (r / rCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        const ang = phase + t * Math.PI * 1.45;
        const rad = baseRad + Math.sin(t * Math.PI) * (tier >= 5 ? 0.14 : 0.08);
        const y = 0.24 + t * (tier >= 5 ? 0.94 : 0.72);
        const zStretch = -0.10 + Math.sin(ang) * (rad * 0.92);
        pts.push(v(Math.cos(ang) * rad, y, zStretch));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ribbonW = (tier >= 5 ? 0.036 : 0.026) * S;
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const sIdx: number[] = [];
      const sWt: number[] = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const p = curve.getPoint(t);
        const wHere = ribbonW * Math.sin(t * Math.PI);
        positions.push(p.x, p.y - wHere, p.z, p.x, p.y + wHere, p.z);
        uvs.push(t, 0, t, 1);
        for (let k = 0; k < 2; k++) {
          sIdx.push(0, 0, 0, 0);
          sWt.push(1, 0, 0, 0);
        }
        if (i < 26) {
          const a = i * 2;
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      rg.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4));
      rg.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWt, 4));
      rg.setIndex(indices);
      rg.computeVertexNormals();
      rGeos.push(rg);
    }
    rootGroup.add(makeSkinnedMesh('Fox_Arcane_Ribbons', mergeSkinnedGeometries(rGeos), ribbonMat, skeleton, false));
  }

  // ARCANE FLOOR MANDALA
  if (tier >= 4) {
    const floorRad = (tier >= 5 ? 0.90 : 0.66) * S;
    const floorMat = new THREE.MeshBasicMaterial({
      name: 'Fox_Arcane_Floor_Mandala',
      map: floorTex.map,
      transparent: true,
      opacity: tier >= 5 ? 0.88 : 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const floorGeo = new THREE.PlaneGeometry(floorRad * 2, floorRad * 2);
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, 0.008 * S, -0.06 * S);
    rootGroup.add(makeSkinnedMesh('Fox_Arcane_Floor_Mandala', skinStaticGeometry(floorGeo, rootW), floorMat, skeleton, false));
  }

  // 10 STANDARD ANIMATION CLIPS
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
      qTrack('Front_Leg_L', [0, 1.2, 2.4], [[0, 0, 0], [-0.08, 0, 0.06], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 1.2, 2.4], [[0, 0, 0], [-0.06, 0, -0.05], [0, 0, 0]]),
      qTrack('Ear_L', [0, 1.2, 2.4], [[0, 0, 0], [0.04, 0, -0.04], [0, 0, 0]]),
      qTrack('Ear_R', [0, 1.2, 2.4], [[0, 0, 0], [0.04, 0, 0.04], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.03, 0.10, 0], [0, 0, 0], [0.03, -0.10, 0], [0, 0, 0]]),
      qTrack('Tail_02', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.04, 0.14, 0], [0, 0, 0], [0.04, -0.14, 0], [0, 0, 0]]),
      qTrack('Tail_03', [0, 0.6, 1.2, 1.8, 2.4], [[0, 0, 0], [0.03, 0.12, 0], [0, 0, 0], [0.03, -0.12, 0], [0, 0, 0]]),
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
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.16, 0], [0, 0, 0], [0, 0.16, 0], [0, 0, 0], [0, -0.16, 0]]),
      qTrack('Tail_02', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.20, 0], [0, 0, 0], [0, 0.20, 0], [0, 0, 0], [0, -0.20, 0]]),
      qTrack('Tail_03', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.18, 0], [0, 0, 0], [0, 0.18, 0], [0, 0, 0], [0, -0.18, 0]]),
      qTrack('Tail_Tip', [0, 0.5, 1.0, 1.5, 2.0], [[0, -0.12, 0], [0, 0, 0], [0, 0.12, 0], [0, 0, 0], [0, -0.12, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Flap_Grounded', 1.4, [
      qTrack('Spine_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.08, 0, 0], [0, 0, 0], [-0.08, 0, 0], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0, -0.22], [0, 0, 0.04], [0.12, 0, -0.22], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.12, 0, 0.22], [0, 0, -0.04], [0.12, 0, 0.22], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.34, 0, 0.14], [0, 0, 0], [-0.18, 0, 0.08], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [-0.18, 0, -0.08], [0, 0, 0], [-0.34, 0, -0.14], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.35, 0.7, 1.05, 1.4], [[0, 0, 0], [0.06, 0.18, 0], [0, 0, 0], [0.06, -0.18, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Wing_Fold', 1.8, [
      qTrack('Spine_01', [0, 0.9, 1.8], [[0, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.9, 1.8], [[0, 0, 0], [0.12, 0.14, -0.08], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.9, 1.8], [[0, 0, 0], [0.14, 0, -0.12], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.9, 1.8], [[0, 0, 0], [0.14, 0, 0.12], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.9, 1.8], [[0, 0, 0], [-0.16, 0, 0.18], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.9, 1.8], [[0, 0, 0], [-0.16, 0, -0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.9, 1.8], [[0, 0, 0], [0.12, 0.16, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Happy_Reaction', 1.5, [
      qTrack('Spine_01', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.10, 0, 0.06], [0, 0, 0], [-0.10, 0, -0.06], [0, 0, 0]]),
      qTrack('Head', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.10, 0.16, 0.12], [0, 0, 0], [-0.10, -0.16, -0.12], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [0.22, 0, 0], [0.06, 0, 0], [0.22, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.36, 0, 0.18], [0, 0, 0], [-0.28, 0, 0.14], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.38, 0.75, 1.12, 1.5], [[0, 0, 0], [-0.28, 0, -0.14], [0, 0, 0], [-0.36, 0, -0.18], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.25, 0.5, 0.75, 1.0, 1.25, 1.5], [[0, 0, 0], [0, 0.18, 0], [0, -0.18, 0], [0, 0.18, 0], [0, -0.18, 0], [0, 0.14, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Feeding_Reaction', 1.8, [
      qTrack('Neck', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.16, 0, 0], [0.08, 0, 0], [0.16, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0.12, 0, 0], [0.04, 0, 0], [0.12, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.3, 0.6, 0.9, 1.2, 1.5, 1.8], [[0, 0, 0], [0.24, 0, 0], [0.02, 0, 0], [0.24, 0, 0], [0.02, 0, 0], [0.18, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.45, 0.9, 1.35, 1.8], [[0, 0, 0], [0, 0.12, 0], [0, -0.12, 0], [0, 0.12, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Walk', 1.2, [
      qTrack('Spine_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.04, 0.05, 0], [0, 0, 0], [0.04, -0.05, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.22, 0, 0.06], [0, 0, 0], [0.18, 0, 0.04], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.18, 0, -0.04], [0, 0, 0], [-0.22, 0, -0.06], [0, 0, 0]]),
      qTrack('Hind_Leg_L', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0.24, 0, 0], [0, 0, 0], [-0.24, 0, 0], [0, 0, 0]]),
      qTrack('Hind_Leg_R', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [-0.24, 0, 0], [0, 0, 0], [0.24, 0, 0], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0, 0], [0, 0.14, 0], [0, 0, 0], [0, -0.14, 0], [0, 0, 0]]),
    ]),
    new THREE.AnimationClip('Evolution_Flourish', 2.0, [
      qTrack('Spine_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0], [-0.14, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
      qTrack('Head', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.10, 0, 0], [-0.18, 0, 0], [-0.06, 0, 0], [0, 0, 0]]),
      qTrack('Jaw', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.02, 0, 0], [0.26, 0, 0], [0.10, 0, 0], [0, 0, 0]]),
      qTrack('Front_Leg_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, 0.04], [-0.46, 0, 0.24], [-0.22, 0, 0.12], [0, 0, 0]]),
      qTrack('Front_Leg_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [0.08, 0, -0.04], [-0.46, 0, -0.24], [-0.22, 0, -0.12], [0, 0, 0]]),
      qTrack('Ear_L', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.12, 0, 0.14], [0.10, 0, -0.22], [0.04, 0, -0.10], [0, 0, 0]]),
      qTrack('Ear_R', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.12, 0, -0.14], [0.10, 0, 0.22], [0.04, 0, 0.10], [0, 0, 0]]),
      qTrack('Tail_01', [0, 0.5, 1.0, 1.5, 2.0], [[0, 0, 0], [-0.08, 0, 0], [0.16, 0.14, 0], [0.06, -0.08, 0], [0, 0, 0]]),
    ]),
  ];

  return { rootGroup, clips };
}

export function registerUprightFoxStageEntry(stageKey: UprightFoxStageKey) {
  const cfg = UPRIGHT_FOX_STAGE_CONFIGS[stageKey];
  (window as unknown as { __runPetAuthoring?: () => Promise<unknown> }).__runPetAuthoring = async () => {
    const { rootGroup, clips } = buildUprightFoxStage(cfg);
    const glbBuffer = await exportSceneToGlbBuffer(rootGroup, clips);
    const res = await renderGlbShots(
      glbBuffer,
      [
        { filename: `${cfg.shotPrefix}-front.png`, azimuthDeg: 0, elevationDeg: 10, background: 'neutral', distanceMul: cfg.shotDistanceMul },
        { filename: `${cfg.shotPrefix}-three-quarter.png`, azimuthDeg: 34, elevationDeg: 14, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.04 },
        { filename: `${cfg.shotPrefix}-side.png`, azimuthDeg: 90, elevationDeg: 8, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.02 },
        { filename: `${cfg.shotPrefix}-back.png`, azimuthDeg: 152, elevationDeg: 16, background: 'neutral', distanceMul: cfg.shotDistanceMul + 0.06 },
        { filename: `${cfg.shotPrefix}-podium.png`, azimuthDeg: 32, elevationDeg: 15, background: 'podium', distanceMul: cfg.shotDistanceMul + 0.06 },
      ],
      {
        width: 960,
        height: 960,
        poseSheetShots: [
          { filename: 'pose-idle', azimuthDeg: 28, elevationDeg: 14, background: 'podium', clipName: 'Idle_Grounded', clipTime: 0.6, distanceMul: cfg.shotDistanceMul + 0.16 },
          { filename: 'pose-flap', azimuthDeg: 30, elevationDeg: 14, background: 'podium', clipName: 'Wing_Flap_Grounded', clipTime: 0.35, distanceMul: cfg.shotDistanceMul + 0.18 },
          { filename: 'pose-fold', azimuthDeg: 38, elevationDeg: 14, background: 'podium', clipName: 'Wing_Fold', clipTime: 0.90, distanceMul: cfg.shotDistanceMul + 0.16 },
          { filename: 'pose-happy', azimuthDeg: 24, elevationDeg: 12, background: 'podium', clipName: 'Happy_Reaction', clipTime: 0.38, distanceMul: cfg.shotDistanceMul + 0.18 },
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
        stance: 'upright_bipedal',
        tailCount: cfg.tailCount,
        upAxis: '+Y',
        forwardAxis: '+Z',
        unitScale: 1.0,
        groundOffset: 0.0,
        renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping',
        pipelineVersion: 'v3.8.0-rubah-cendekia-upright-r2',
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

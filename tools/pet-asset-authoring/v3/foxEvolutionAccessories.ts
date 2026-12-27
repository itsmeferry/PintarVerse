import * as THREE from 'three';
import {
  buildLoftedMesh,
  mergeSkinnedGeometries,
  type BoneWeightSample,
  type LoftRing,
} from './organicMeshKit';
import {
  bakeFoxArcaneFloorTexture,
  bakeFoxScholarCapeTextures,
  bakeGarudaGoldRibbonTexture,
  bakeGarudaSolarHaloTexture,
  bakeGoldArmorTextures,
  bakeMagicBookTextures,
} from './pbrTextureBakery';

export interface FoxAccessoryContext {
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  S: number;
  TS: number;
  skeleton: THREE.Skeleton;
  rootGroup: THREE.Group;
  v: (x: number, y: number, z: number) => THREE.Vector3;
  bw: (bone: string, weight: number) => BoneWeightSample;
  skinStaticGeometry: (geo: THREE.BufferGeometry, weights: BoneWeightSample[]) => THREE.BufferGeometry;
  makeSkinnedMesh: (
    name: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    skeleton: THREE.Skeleton,
    castShadow?: boolean,
  ) => THREE.SkinnedMesh;
  buildScaledTorus: (
    radius: number,
    tube: number,
    center: THREE.Vector3,
    rot: [number, number, number],
    weights: BoneWeightSample[],
    scaleXYZ?: [number, number, number],
    arc?: number,
  ) => THREE.BufferGeometry;
}

function addBoxPart(
  arr: THREE.BufferGeometry[],
  w: number,
  h: number,
  d: number,
  pos: THREE.Vector3,
  rot: [number, number, number],
  weights: BoneWeightSample[],
  skinStaticGeometry: FoxAccessoryContext['skinStaticGeometry'],
) {
  const g = new THREE.BoxGeometry(w, h, d, 2, 1, 2);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'XYZ')));
  g.translate(pos.x, pos.y, pos.z);
  arr.push(skinStaticGeometry(g, weights));
}

function addCylPart(
  arr: THREE.BufferGeometry[],
  rTop: number,
  rBot: number,
  h: number,
  pos: THREE.Vector3,
  rot: [number, number, number],
  weights: BoneWeightSample[],
  skinStaticGeometry: FoxAccessoryContext['skinStaticGeometry'],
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
      const n = new THREE.Vector3().crossVectors(dC, dR);
      if (n.lengthSq() < 1e-8) n.set(0, 0, 1);
      else n.normalize();
      normals[r][c] = n;
    }
  }

  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 1 : -1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const pt = gridRows[r][c].clone().addScaledVector(normals[r][c], sign * thickness * 0.5);
        positions.push(pt.x, pt.y, pt.z);
        uvs.push(c / (cols - 1), 1 - r / (rows - 1));
        const ws = weightsResolver(r / (rows - 1), c / (cols - 1));
        const sum = ws.reduce((a, b) => a + b.weight, 0) || 1;
        for (let k = 0; k < 4; k++) {
          const w = ws[k];
          skinIdx.push(w ? w.boneIndex : 0);
          skinWt.push(w ? w.weight / sum : 0);
        }
      }
    }
  }

  const backOff = rows * cols;
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
      const ab = backOff + a;
      const bb = backOff + b;
      const db = backOff + d;
      const eb = backOff + e;
      indices.push(ab, bb, db, bb, eb, db);
    }
  }

  for (let c = 0; c < cols - 1; c++) {
    const t0 = c;
    const t1 = c + 1;
    indices.push(t0, t1, backOff + t0, t1, backOff + t1, backOff + t0);
    const b0 = (rows - 1) * cols + c;
    const b1 = b0 + 1;
    indices.push(b0, backOff + b0, b1, b1, backOff + b0, backOff + b1);
  }
  for (let r = 0; r < rows - 1; r++) {
    const l0 = r * cols;
    const l1 = (r + 1) * cols;
    indices.push(l0, backOff + l0, l1, l1, backOff + l0, backOff + l1);
    const r0 = r * cols + (cols - 1);
    const r1 = (r + 1) * cols + (cols - 1);
    indices.push(r0, r1, backOff + r0, r1, backOff + r1, backOff + r0);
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
  skinStaticGeometry: FoxAccessoryContext['skinStaticGeometry'],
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

export function attachFoxScholarEvolutionGear(ctx: FoxAccessoryContext) {
  const { tier, S, skeleton, rootGroup, v, bw, skinStaticGeometry, makeSkinnedMesh, buildScaledTorus } = ctx;
  if (tier === 0) return;

  const goldTex = bakeGoldArmorTextures(256);
  const capeTex = bakeFoxScholarCapeTextures(512, tier >= 4);
  const bookPageTex = bakeMagicBookTextures(256, 'arcane_violet');
  const haloTex = bakeGarudaSolarHaloTexture(512);
  const floorTex = bakeFoxArcaneFloorTexture(512);
  const ribbonTex = bakeGarudaGoldRibbonTexture(256);

  const navyHatMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Mortarboard_Navy',
    color: new THREE.Color('#1E293B'),
    roughness: 0.72,
    metalness: 0.08,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    name: 'Fox_Scholar_Gold',
    map: goldTex.map,
    normalMap: goldTex.normalMap,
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

  const hatParts: THREE.BufferGeometry[] = [];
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

  // A. YOUNGLING (tier 1) & AWAKENED (tier 2): MORTARBOARD CAP
  if (tier === 1 || tier === 2) {
    const capMul = tier === 1 ? 1.0 : 1.06;
    addCylPart(
      hatParts,
      0.088 * S * capMul,
      0.104 * S * capMul,
      0.072 * S * capMul,
      v(0, 0.858, 0.205),
      [-0.14, 0, 0],
      headW,
      skinStaticGeometry,
    );
    addBoxPart(
      hatParts,
      0.34 * S * capMul,
      0.022 * S * capMul,
      0.34 * S * capMul,
      v(0, 0.902, 0.195),
      [-0.14, Math.PI / 4, 0],
      headW,
      skinStaticGeometry,
    );
    if (tier === 2) {
      for (const sgn of [-1, 1] as const) {
        addBoxPart(
          goldParts,
          0.352 * S * capMul,
          0.012 * S * capMul,
          0.012 * S * capMul,
          v(0, 0.902, 0.195).add(new THREE.Vector3(sgn * 0.12 * S, 0, sgn * 0.12 * S)),
          [-0.14, Math.PI / 4, 0],
          headW,
          skinStaticGeometry,
        );
      }
    }
    addCylPart(goldParts, 0.022 * S, 0.026 * S, 0.016 * S, v(0, 0.920, 0.192), [-0.14, 0, 0], headW, skinStaticGeometry, 14);
    const tasselCurve = new THREE.CatmullRomCurve3([
      v(0, 0.916, 0.192),
      v(0.115 * capMul, 0.906, 0.210),
      v(0.205 * capMul, 0.865, 0.228),
      v(0.222 * capMul, 0.775, 0.236),
    ]);
    const tRings: LoftRing[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      tRings.push({
        center: tasselCurve.getPoint(t),
        rx: (i >= 7 ? 0.019 : 0.008) * S,
        ry: (i >= 7 ? 0.019 : 0.008) * S,
        forward: tasselCurve.getTangent(t).normalize(),
        weights: headW,
      });
    }
    goldParts.push(buildLoftedMesh(tRings, { radialSegments: 10, capStart: true, capEnd: true }));
  }

  // B. ASCENDANT (tier 3) -> ULTIMATE (tier 5): SCHOLAR CROWN
  if (tier >= 3) {
    const crownMul = tier === 3 ? 0.92 : tier === 4 ? 1.12 : 1.38;
    const baseY = 0.848;
    const baseZ = 0.205;
    addCylPart(
      goldParts,
      0.095 * S * crownMul,
      0.088 * S * crownMul,
      0.042 * S * crownMul,
      v(0, baseY, baseZ),
      [-0.12, 0, 0],
      headW,
      skinStaticGeometry,
      20,
    );
    addCylPart(
      tier >= 5 ? velvetParts : capeParts,
      0.098 * S * crownMul,
      0.082 * S * crownMul,
      0.072 * S * crownMul,
      v(0, baseY + 0.036 * crownMul, baseZ - 0.008),
      [-0.12, 0, 0],
      headW,
      skinStaticGeometry,
      16,
    );
    const peaks = tier === 3 ? 3 : tier === 4 ? 5 : 7;
    for (let i = 0; i < peaks; i++) {
      const ang = ((i / peaks) * Math.PI * 2) - Math.PI / 2;
      const isCenter = i === 0;
      const pR = 0.086 * crownMul;
      const px = Math.cos(ang + Math.PI) * pR;
      const pz = baseZ + Math.sin(ang + Math.PI) * pR * 0.85;
      const pH = (isCenter ? 0.118 : i % 2 === 0 ? 0.086 : 0.068) * crownMul;
      addCylPart(
        goldParts,
        0.004 * S,
        0.024 * S * crownMul,
        pH * S,
        v(px, baseY + 0.020 * crownMul + pH * 0.5, pz),
        [-0.10, 0, -px * 1.4],
        headW,
        skinStaticGeometry,
        8,
      );
      if (isCenter || tier >= 5) {
        const gem = new THREE.OctahedronGeometry((isCenter ? 0.022 : 0.013) * S * crownMul, 0);
        gem.translate(px * S, (baseY + 0.026 * crownMul + pH) * S, pz * S);
        gemParts.push(skinStaticGeometry(gem, headW));
      }
    }
    const frontGem = new THREE.OctahedronGeometry(0.026 * S * crownMul, 0);
    frontGem.scale(0.85, 1.15, 0.55);
    frontGem.translate(0, (baseY + 0.018 * crownMul) * S, (baseZ + 0.095 * crownMul) * S);
    gemParts.push(skinStaticGeometry(frontGem, headW));
  }

  // C. AWAKENED (tier 2) -> ULTIMATE (tier 5): ROUND GOLD GLASSES
  if (tier >= 2) {
    const gRad = tier >= 5 ? 0.080 : 0.076;
    const gTube = tier >= 5 ? 0.0085 : 0.0072;
    const eyeX = 0.104;
    const eyeY = 0.656;
    const gZ = 0.456;
    for (const sgn of [-1, 1] as const) {
      goldParts.push(
        buildScaledTorus(
          gRad * S,
          gTube * S,
          v(sgn * eyeX, eyeY, gZ),
          [0, sgn * 0.18, 0],
          headW,
          [1.0, 1.0, 1.0],
        ),
      );
      const armCurve = new THREE.CatmullRomCurve3([
        v(sgn * (eyeX + gRad - 0.004), eyeY + 0.006, gZ - 0.014),
        v(sgn * 0.216, eyeY + 0.008, 0.348),
        v(sgn * 0.228, eyeY + 0.012, 0.232),
      ]);
      const armRings: LoftRing[] = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        armRings.push({
          center: armCurve.getPoint(t),
          rx: 0.0055 * S,
          ry: 0.0055 * S,
          forward: armCurve.getTangent(t).normalize(),
          weights: headW,
        });
      }
      goldParts.push(buildLoftedMesh(armRings, { radialSegments: 8, capStart: true, capEnd: true }));
    }
    const bridge = new THREE.CatmullRomCurve3([
      v(-0.022, eyeY + 0.004, gZ + 0.016),
      v(0, eyeY + 0.016, gZ + 0.022),
      v(0.022, eyeY + 0.004, gZ + 0.016),
    ]);
    const bRings: LoftRing[] = [];
    for (let i = 0; i <= 4; i++) {
      bRings.push({
        center: bridge.getPoint(i / 4),
        rx: 0.0062 * S,
        ry: 0.0062 * S,
        forward: bridge.getTangent(i / 4).normalize(),
        weights: headW,
      });
    }
    goldParts.push(buildLoftedMesh(bRings, { radialSegments: 8, capStart: true, capEnd: true }));
  }

  // D. AWAKENED (tier 2) -> ULTIMATE (tier 5): ROYAL-BLUE DRAPED SCHOLAR CAPE & COLLAR
  if (tier >= 2) {
    const capeDrop = tier === 2 ? 0.215 : tier === 3 ? 0.245 : tier === 4 ? 0.278 : 0.312;
    const capeBillow = tier === 2 ? 0.075 : tier === 3 ? 0.105 : tier === 4 ? 0.135 : 0.185;
    const backSweep = tier === 2 ? 0.09 : tier === 3 ? 0.13 : tier === 4 ? 0.17 : 0.23;
    const panelThick = (tier >= 5 ? 0.022 : 0.017) * S;

    for (const sgn of [-1, 1] as const) {
      const rows: THREE.Vector3[][] = [];
      for (let r = 0; r <= 6; r++) {
        const rf = r / 6;
        const rowPts: THREE.Vector3[] = [];
        const frontAng = Math.PI * (0.28 + rf * 0.08);
        const backAng = Math.PI * (0.94 - rf * (tier >= 4 ? 0.12 : 0.16));
        for (let c = 0; c <= 6; c++) {
          const cf = c / 6;
          // Sweep from front shoulder opening (cf=0) around outer shoulder/flank to rear hip beside tail (cf=1)
          const ang = frontAng + cf * (backAng - frontAng);
          const sA = Math.sin(ang);
          const cA = Math.cos(ang);
          const rearMask = Math.max(0, -cA);
          const fold = Math.sin(cf * Math.PI * 2.0) * 0.010 * rf + Math.sin(rf * Math.PI) * 0.016;
          const xMag = sA * (0.178 + rf * (0.048 + capeBillow)) + fold * (0.45 + 0.55 * sA);
          const zBase = 0.165 + cA * (0.132 + rf * (0.055 + rearMask * (0.085 + backSweep))) - rf * 0.092 - rearMask * rf * 0.065;
          const yDrop = capeDrop * (0.86 + 0.18 * rearMask);
          const y = 0.448 - rf * yDrop + Math.max(0, cA) * 0.022 - rearMask * 0.015 * rf;
          rowPts.push(v(sgn * xMag, Math.max(0.11, y), zBase));
        }
        rows.push(rowPts);
      }
      capeParts.push(
        buildCurvedPanel(rows, panelThick, (rf) =>
          rf < 0.35 ? [bw('Neck', 0.55), bw('Spine_02', 0.45)] : [bw('Spine_02', 0.55), bw('Pelvis', 0.45)],
        ),
      );

      const trimThick = (tier >= 5 ? 0.013 : 0.0095) * S;
      const hemCurve = new THREE.CatmullRomCurve3(rows[rows.length - 1]);
      const hRings: LoftRing[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        hRings.push({
          center: hemCurve.getPoint(t),
          rx: trimThick * 1.15,
          ry: trimThick * 0.95,
          forward: hemCurve.getTangent(t).normalize(),
          weights: [bw('Spine_02', 0.5), bw('Pelvis', 0.5)],
        });
      }
      goldParts.push(buildLoftedMesh(hRings, { radialSegments: 10, capStart: true, capEnd: true }));

      const leadCurve = new THREE.CatmullRomCurve3(rows.map((row) => row[0]));
      const lRings: LoftRing[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        lRings.push({
          center: leadCurve.getPoint(t),
          rx: trimThick * 0.95,
          ry: trimThick * 0.95,
          forward: leadCurve.getTangent(t).normalize(),
          weights: t < 0.4 ? neckW : bodyW,
        });
      }
      goldParts.push(buildLoftedMesh(lRings, { radialSegments: 8, capStart: true, capEnd: true }));

      const backCurve = new THREE.CatmullRomCurve3(rows.map((row) => row[row.length - 1]));
      const bRings: LoftRing[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        bRings.push({
          center: backCurve.getPoint(t),
          rx: trimThick * 0.85,
          ry: trimThick * 0.85,
          forward: backCurve.getTangent(t).normalize(),
          weights: t < 0.4 ? neckW : bodyW,
        });
      }
      goldParts.push(buildLoftedMesh(bRings, { radialSegments: 8, capStart: true, capEnd: true }));
    }

    // Smooth upper-back shoulder mantle bridging L & R cape halves snugly below the scarf knot
    const bridgeRows: THREE.Vector3[][] = [];
    for (let r = 0; r <= 3; r++) {
      const rf = r / 3;
      const bp: THREE.Vector3[] = [];
      for (let c = 0; c <= 6; c++) {
        const cf = c / 6;
        const x = (cf - 0.5) * 0.24 * (1 + rf * 0.25);
        const y = 0.445 - rf * 0.115;
        const z = 0.032 - rf * 0.115 - Math.cos((cf - 0.5) * Math.PI) * 0.025;
        bp.push(v(x, y, z));
      }
      bridgeRows.push(bp);
    }
    capeParts.push(buildCurvedPanel(bridgeRows, panelThick, () => [bw('Neck', 0.45), bw('Spine_02', 0.55)]));

    if (tier >= 3) {
      const cH = tier === 3 ? 0.115 : tier === 4 ? 0.145 : 0.195;
      const cRows: THREE.Vector3[][] = [];
      for (let r = 0; r <= 3; r++) {
        const rf = r / 3;
        const rp: THREE.Vector3[] = [];
        for (let c = 0; c <= 8; c++) {
          const cf = c / 8;
          const ang = -Math.PI * 0.62 + cf * Math.PI * 1.24;
          const rad = 0.172 + rf * (tier >= 5 ? 0.082 : 0.048);
          const px = Math.sin(ang) * rad;
          const pz = 0.160 - Math.cos(ang) * rad * 0.90;
          const py = 0.448 + rf * cH * (0.72 + 0.28 * Math.cos(ang * 0.5));
          rp.push(v(px, py, pz));
        }
        cRows.push(rp);
      }
      capeParts.push(buildCurvedPanel(cRows, 0.018 * S, () => neckW));
      const topRim = new THREE.CatmullRomCurve3(cRows[cRows.length - 1]);
      const rimRings: LoftRing[] = [];
      for (let i = 0; i <= 12; i++) {
        rimRings.push({
          center: topRim.getPoint(i / 12),
          rx: (tier >= 5 ? 0.014 : 0.010) * S,
          ry: (tier >= 5 ? 0.014 : 0.010) * S,
          forward: topRim.getTangent(i / 12).normalize(),
          weights: neckW,
        });
      }
      goldParts.push(buildLoftedMesh(rimRings, { radialSegments: 10, capStart: true, capEnd: true }));
    }

    if (tier >= 3) {
      const pMul = tier === 3 ? 0.88 : tier === 4 ? 1.04 : 1.28;
      for (const sgn of [-1, 1] as const) {
        const pd = new THREE.SphereGeometry(0.068 * S * pMul, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62);
        pd.scale(1.18, 0.72, 1.08);
        pd.rotateZ(sgn * -0.42);
        pd.translate(sgn * 0.182 * S, 0.415 * S, 0.155 * S);
        goldParts.push(skinStaticGeometry(pd, neckW));

        if (tier >= 4) {
          const gm = new THREE.OctahedronGeometry(0.022 * S * pMul, 0);
          gm.translate(sgn * 0.212 * S, 0.428 * S, 0.175 * S);
          gemParts.push(skinStaticGeometry(gm, neckW));
        }
      }
    }

    if (tier >= 5) {
      for (const sgn of [-1, 1] as const) {
        addBoxPart(
          whiteCoatParts,
          0.078 * S,
          0.225 * S,
          0.032 * S,
          v(sgn * 0.118, 0.305, 0.328),
          [0.18, sgn * 0.32, sgn * 0.16],
          bodyW,
          skinStaticGeometry,
        );
        addBoxPart(
          goldParts,
          0.014 * S,
          0.228 * S,
          0.038 * S,
          v(sgn * 0.118, 0.305, 0.332),
          [0.18, sgn * 0.32, sgn * 0.16],
          bodyW,
          skinStaticGeometry,
        );
      }
    }
  }

  // E. ASCENDANT (tier 3) -> ULTIMATE (tier 5): MAGIC BOOKS & ATOM GRIMOIRE
  if (tier >= 3) {
    const heroBookScale = tier === 3 ? 0.78 : tier === 4 ? 1.18 : 1.72;
    const heroBookPos =
      tier === 3 ? v(0.41, 0.41, 0.30) : tier === 4 ? v(0.47, 0.40, 0.34) : v(0.56, 0.38, 0.39);
    buildMagicBook(
      bookCoverParts,
      bookPageParts,
      goldParts,
      heroBookPos,
      heroBookScale * S,
      [0.42, -0.45, 0.18],
      true,
      rootW,
      skinStaticGeometry,
    );

    if (tier >= 4) {
      const atomMul = tier === 4 ? 0.78 : 1.32;
      const atomCenter = heroBookPos.clone().add(v(0.0, 0.165 * atomMul, 0.04));
      const core = new THREE.SphereGeometry(0.024 * S * atomMul, 16, 12);
      core.translate(atomCenter.x, atomCenter.y, atomCenter.z);
      glowParts.push(skinStaticGeometry(core, rootW));
      for (const rot of [
        [0.4, 0.2, 0],
        [0.4, 0.2, Math.PI / 3],
        [0.4, 0.2, -Math.PI / 3],
      ] as [number, number, number][]) {
        const ring = buildScaledTorus(
          0.088 * S * atomMul,
          0.0075 * S * atomMul,
          atomCenter,
          rot,
          rootW,
          [1.0, 0.56, 1.0],
        );
        gemParts.push(ring);
      }
    }

    if (tier >= 4) {
      const orbBooks: Array<{ x: number; y: number; z: number; s: number; rot: [number, number, number]; open: boolean }> =
        tier === 4
          ? [
              { x: -0.48, y: 0.68, z: 0.08, s: 0.72, rot: [0.25, 0.55, -0.18], open: true },
              { x: -0.42, y: 0.96, z: -0.22, s: 0.62, rot: [0.42, 0.85, 0.22], open: false },
              { x: 0.44, y: 0.88, z: -0.18, s: 0.65, rot: [0.35, -0.65, -0.25], open: false },
            ]
          : [
              { x: -0.56, y: 0.66, z: 0.14, s: 0.88, rot: [0.26, 0.55, -0.16], open: true },
              { x: -0.62, y: 1.02, z: -0.18, s: 0.76, rot: [0.38, 0.72, 0.24], open: true },
              { x: 0.60, y: 0.96, z: -0.16, s: 0.78, rot: [0.34, -0.68, -0.22], open: true },
              { x: -0.34, y: 1.24, z: -0.38, s: 0.68, rot: [0.52, 0.32, -0.18], open: false },
              { x: 0.36, y: 1.22, z: -0.34, s: 0.68, rot: [0.48, -0.35, 0.18], open: false },
            ];
      for (const ob of orbBooks) {
        buildMagicBook(
          bookCoverParts,
          bookPageParts,
          goldParts,
          v(ob.x, ob.y, ob.z),
          ob.s * S,
          ob.rot,
          ob.open,
          rootW,
          skinStaticGeometry,
        );
      }
    }
  }

  // F. MYTHIC (tier 4) & ULTIMATE (tier 5): HALOS, RIBBONS, SHARDS & RUNE FLOOR
  if (tier >= 4) {
    const haloZ = tier === 4 ? -0.60 : -0.68;
    const haloY = tier === 4 ? 0.78 : 0.88;
    const haloR = tier === 4 ? 0.48 : 0.68;

    glowParts.push(
      buildScaledTorus(haloR * S, (tier >= 5 ? 0.020 : 0.014) * S, v(0, haloY, haloZ), [0, 0, 0], rootW),
    );
    const shardCount = tier === 4 ? 6 : 12;
    for (let i = 0; i < shardCount; i++) {
      const ang = (i / shardCount) * Math.PI * 2 + 0.15;
      const rad = (tier === 4 ? 0.58 : 0.82) + (i % 2 === 0 ? 0.04 : -0.04);
      const sx = Math.cos(ang) * rad;
      const sy = haloY + Math.sin(ang) * rad * 0.86;
      const sz = haloZ + Math.sin(i * 1.7) * 0.08;
      const sh = new THREE.OctahedronGeometry((tier >= 5 ? 0.036 : 0.026) * S, 0);
      sh.scale(0.62, 1.55, 0.62);
      sh.rotateZ(ang + Math.PI / 2);
      sh.translate(sx * S, sy * S, sz * S);
      if (i % 2 === 0) gemParts.push(skinStaticGeometry(sh, rootW));
      else glowParts.push(skinStaticGeometry(sh, rootW));
    }

    if (tier >= 5) {
      glowParts.push(
        buildScaledTorus((haloR + 0.12) * S, 0.011 * S, v(0, haloY, haloZ - 0.04), [0, 0, 0], rootW),
      );
      gemParts.push(
        buildScaledTorus((haloR - 0.10) * S, 0.009 * S, v(0, haloY, haloZ + 0.02), [0.10, 0, 0], rootW),
      );

      const discGeo = new THREE.PlaneGeometry(haloR * 2.5 * S, haloR * 2.5 * S);
      discGeo.translate(0, haloY * S, (haloZ - 0.08) * S);
      const discMat = new THREE.MeshBasicMaterial({
        name: 'Fox_Ultimate_Halo_Disc',
        map: haloTex.map,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      rootGroup.add(makeSkinnedMesh('Fox_Ultimate_Halo_Disc', skinStaticGeometry(discGeo, rootW), discMat, skeleton, false));

      const ribbonMat = new THREE.MeshBasicMaterial({
        name: 'Fox_Ultimate_Spiral_Ribbon',
        map: ribbonTex.map,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      // Wide arcane aura ribbons framing the shoulders, books, and halo while keeping the face completely unobstructed
      for (const offsetAng of [0, Math.PI]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          const a = offsetAng + t * Math.PI * 2.15;
          const rad = 0.78 + Math.sin(t * Math.PI) * 0.14;
          const zRaw = Math.sin(a) * rad * 0.88 - 0.22;
          const zSafe = Math.min(zRaw, 0.14);
          pts.push(v(Math.cos(a) * rad, 0.06 + t * 1.24, zSafe));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const rGeo = new THREE.TubeGeometry(curve, 40, 0.017 * S, 6, false);
        rootGroup.add(
          makeSkinnedMesh(
            `Fox_Ultimate_Ribbon_${offsetAng === 0 ? 'A' : 'B'}`,
            skinStaticGeometry(rGeo, rootW),
            ribbonMat,
            skeleton,
            false,
          ),
        );
      }

      const floorGeo = new THREE.PlaneGeometry(1.75 * S, 1.75 * S);
      floorGeo.rotateX(-Math.PI / 2);
      floorGeo.translate(0, 0.008, -0.05 * S);
      const floorMat = new THREE.MeshBasicMaterial({
        name: 'Fox_Ultimate_Arcane_Floor',
        map: floorTex.map,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      rootGroup.add(makeSkinnedMesh('Fox_Ultimate_Arcane_Floor', skinStaticGeometry(floorGeo, rootW), floorMat, skeleton, false));
    }
  }

  if (hatParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Scholar_Hat', mergeSkinnedGeometries(hatParts), navyHatMat, skeleton));
  if (goldParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Scholar_Gold', mergeSkinnedGeometries(goldParts), goldMat, skeleton));
  if (capeParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Scholar_Cape', mergeSkinnedGeometries(capeParts), capeMat, skeleton));
  if (velvetParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Crown_Velvet', mergeSkinnedGeometries(velvetParts), velvetPurpleMat, skeleton));
  if (whiteCoatParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Scholar_Coat', mergeSkinnedGeometries(whiteCoatParts), whiteRobeMat, skeleton));
  if (gemParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Arcane_Gems', mergeSkinnedGeometries(gemParts), cyanGemMat, skeleton, false));
  if (bookCoverParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Grimoire_Covers', mergeSkinnedGeometries(bookCoverParts), bookCoverMat, skeleton));
  if (bookPageParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Grimoire_Pages', mergeSkinnedGeometries(bookPageParts), bookPageMat, skeleton, false));
  if (glowParts.length > 0) rootGroup.add(makeSkinnedMesh('Fox_Arcane_Halo_Glow', mergeSkinnedGeometries(glowParts), goldGlowMat, skeleton, false));
}

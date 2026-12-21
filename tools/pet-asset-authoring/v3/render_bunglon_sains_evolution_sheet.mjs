#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { build } from 'esbuild';
import { validateGlbStructure, validatePngRender } from './validate_glb_v3.mjs';

async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch {
    return await import('/usr/local/share/bun-global/node_modules/playwright/index.mjs');
  }
}

const revDir = path.resolve(
  process.argv[2] ||
    '/tmp/PintarVerse/assets/pet-visual-registry/pet_chameleon_ipas/revisions/bunglon-sains-evolution-lv1-15-r1',
);

const CHAMELEON_BONE_NAMES = [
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
];

const STAGES = [
  { level: 1, key: 'starter', label: 'Lv. 1-2 · Starter', sub: 'Jas Lab, Goggles & Ransel', glb: 'bunglon-sains-starter-lv1.glb' },
  { level: 3, key: 'youngling', label: 'Lv. 3-4 · Youngling', sub: 'Labu Erlenmeyer & Dual Vial', glb: 'bunglon-sains-youngling-lv3.glb' },
  { level: 5, key: 'awakened', label: 'Lv. 5-7 · Awakened', sub: 'Analyzer Tablet & Epaulet', glb: 'bunglon-sains-awakened-lv5.glb' },
  { level: 8, key: 'ascendant', label: 'Lv. 8-10 · Ascendant', sub: 'Holo Tablet & Sayap Kristal', glb: 'bunglon-sains-ascendant-lv8.glb' },
  { level: 11, key: 'mythic', label: 'Lv. 11-14 · Mythic', sub: 'Sayap Lebar, Jubah & Halo', glb: 'bunglon-sains-mythic-lv11.glb' },
  { level: 15, key: 'ultimate', label: 'Lv. 15 · Ultimate', sub: 'Visor Cyber, Dual Halo & Atom', glb: 'bunglon-sains-ultimate-lv15.glb' },
];

const entryCode = `
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function createPedestal(radius = 0.88, isUltimate = false) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.06, 0.14, 64),
    new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.44, metalness: 0.25 }),
  );
  base.position.y = -0.072;
  base.receiveShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.99, 0.018, 16, 64),
    new THREE.MeshStandardMaterial({
      color: isUltimate ? '#F59E0B' : '#22D3EE',
      roughness: 0.26,
      metalness: 0.85,
      emissive: isUltimate ? '#F59E0B' : '#0891B2',
      emissiveIntensity: isUltimate ? 0.38 : 0.28,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.002;
  g.add(base, ring);
  return g;
}

window.__renderEvolutionSheet = async (items) => {
  const tileW = 500;
  const tileH = 720;
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(tileW, tileH, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0B132B');
  scene.environment = envTex;

  scene.add(new THREE.HemisphereLight(0xE0F2FE, 0x0F172A, 1.08));
  const key = new THREE.DirectionalLight(0xFFF9F0, 2.35);
  key.position.set(3.2, 5.2, 4.8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0004;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x67E8F9, 1.15);
  fill.position.set(-4.2, 2.8, 2.4);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xF59E0B, 1.45);
  rim.position.set(-1.0, 3.4, -4.2);
  scene.add(rim);

  const loader = new GLTFLoader();
  const camera = new THREE.PerspectiveCamera(34, tileW / tileH, 0.05, 60);
  const dist = 11.45;
  const lookY = 1.24;
  const az = THREE.MathUtils.degToRad(22);
  const el = THREE.MathUtils.degToRad(10);
  camera.position.set(
    Math.sin(az) * Math.cos(el) * dist,
    lookY + Math.sin(el) * dist,
    Math.cos(az) * Math.cos(el) * dist,
  );
  camera.lookAt(0, lookY, 0);
  camera.updateProjectionMatrix();

  const sheet = document.createElement('canvas');
  sheet.width = tileW * items.length;
  sheet.height = tileH;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#0B132B';
  ctx.fillRect(0, 0, sheet.width, sheet.height);

  const tileMetrics = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    console.log('SHEET_RENDER_STAGE_START:' + item.key);
    const bin = Uint8Array.from(atob(item.glbBase64), (c) => c.charCodeAt(0));
    const gltf = await new Promise((res, rej) => loader.parse(bin.buffer, '', res, rej));
    const model = gltf.scene;
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.envMapIntensity !== undefined) m.envMapIntensity = 0.95;
        }
      }
    });

    const isUltimate = i === items.length - 1;
    const ped = createPedestal(isUltimate ? 1.32 : 0.66 + i * 0.09, isUltimate);
    scene.add(ped);
    scene.add(model);
    model.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());

    const mixer = new THREE.AnimationMixer(model);
    const idle = gltf.animations.find((c) => c.name === 'Idle_Grounded');
    if (idle) {
      mixer.clipAction(idle).reset().play();
      mixer.setTime(0.25);
    }

    renderer.render(scene, camera);
    const tileUrl = renderer.domElement.toDataURL('image/png');
    const img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = tileUrl;
    });

    const x = i * tileW;
    ctx.drawImage(img, x, 0, tileW, tileH);

    if (i > 0) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.10)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 28);
      ctx.lineTo(x, tileH - 28);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(x + 22, 22, tileW - 44, 72);
    ctx.strokeStyle = isUltimate ? '#FBBF24' : 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 22, 22, tileW - 44, 72);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 24px sans-serif';
    ctx.fillText(item.label, x + 38, 52);
    ctx.fillStyle = isUltimate ? '#FCD34D' : '#67E8F9';
    ctx.font = '600 16px sans-serif';
    ctx.fillText(item.sub + ' · H ' + size.y.toFixed(2) + 'm · W ' + size.x.toFixed(2) + 'm', x + 38, 78);

    mixer.stopAllAction();
    scene.remove(model);
    scene.remove(ped);
    console.log('SHEET_RENDER_STAGE_DONE:' + item.key);

    tileMetrics.push({
      level: item.level,
      key: item.key,
      glb: item.glb,
      boundsSize: [Number(size.x.toFixed(4)), Number(size.y.toFixed(4)), Number(size.z.toFixed(4))],
      boundsMinY: Number(box.min.y.toFixed(4)),
      boundsMaxY: Number(box.max.y.toFixed(4)),
    });
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(0, tileH - 44, sheet.width, 44);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 16px sans-serif';
  ctx.fillText(
    'PintarVerse · Bunglon Sains (pet_chameleon_ipas) · 6-Stage Real-Scale 3D Evolution Lineup (Identical World Camera · Three.js r187 PBR)',
    32,
    tileH - 16,
  );

  envTex.dispose();
  renderer.dispose();
  return {
    dataUrl: sheet.toDataURL('image/png'),
    tileMetrics,
  };
};
`;

const tmpEntry = '/tmp/render_chameleon_evo_sheet_entry.ts';
await fs.writeFile(tmpEntry, entryCode, 'utf8');
const bundled = await build({
  entryPoints: [tmpEntry],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  nodePaths: [path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../../node_modules')],
});
await fs.unlink(tmpEntry);

const html = `<!doctype html><html><body style="margin:0;background:#0B132B"><script>${bundled.outputFiles[0].text}</script></body></html>`;
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
  res.end(html);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { port } = server.address();

const itemsPayload = [];
for (const s of STAGES) {
  const buf = await fs.readFile(path.join(revDir, s.glb));
  itemsPayload.push({ ...s, glbBase64: buf.toString('base64') });
}

const { chromium } = await loadPlaywright();
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--disable-dev-shm-usage'],
});

let exitCode = 0;
try {
  const page = await browser.newPage({ viewport: { width: 3000, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
    else if (m.text().startsWith('SHEET_RENDER_STAGE_')) console.error(m.text());
  });
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load', timeout: 60000 });
  const res = await page.evaluate((payload) => window.__renderEvolutionSheet(payload), itemsPayload);
  if (errors.length > 0) throw new Error(`Evolution sheet browser errors: ${errors.join(' | ')}`);

  const outPng = path.join(revDir, 'bunglon-sains-evolution-sheet.png');
  await fs.writeFile(outPng, Buffer.from(res.dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));

  const glbReports = [];
  const hashes = new Set();
  for (const s of STAGES) {
    const glbPath = path.join(revDir, s.glb);
    const r = validateGlbStructure(glbPath, {
      requiredBones: CHAMELEON_BONE_NAMES,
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
    });
    const sha = crypto.createHash('sha256').update(await fs.readFile(glbPath)).digest('hex');
    hashes.add(sha);
    glbReports.push({ level: s.level, key: s.key, ...r });
  }

  if (hashes.size !== STAGES.length) {
    throw new Error(`Expected ${STAGES.length} distinct GLB SHA-256 hashes, got ${hashes.size}`);
  }

  for (let i = 1; i < res.tileMetrics.length; i++) {
    const prev = res.tileMetrics[i - 1];
    const curr = res.tileMetrics[i];
    if (curr.boundsSize[0] <= prev.boundsSize[0] || curr.boundsSize[1] <= prev.boundsSize[1]) {
      throw new Error(
        `Non-monotonic growth between ${prev.key} (${prev.boundsSize.join('x')}) and ${curr.key} (${curr.boundsSize.join('x')})`,
      );
    }
  }

  const masterManifest = {
    schemaVersion: 1,
    petId: 'pet_chameleon_ipas',
    revision: 'bunglon-sains-evolution-lv1-15-r1',
    displayName: 'Bunglon Sains',
    forwardAxis: '+Z',
    unitScale: 1.0,
    groundOffset: 0.0,
    stages: {
      '1': { model: 'bunglon-sains-starter-lv1.glb' },
      '3': { model: 'bunglon-sains-youngling-lv3.glb' },
      '5': { model: 'bunglon-sains-awakened-lv5.glb' },
      '8': { model: 'bunglon-sains-ascendant-lv8.glb' },
      '11': { model: 'bunglon-sains-mythic-lv11.glb' },
      '15': { model: 'bunglon-sains-ultimate-lv15.glb' },
    },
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
  };
  await fs.writeFile(path.join(revDir, 'manifest.json'), JSON.stringify(masterManifest, null, 2) + '\n', 'utf8');

  const allFiles = await fs.readdir(revDir);
  const pngReports = [];
  for (const f of allFiles.filter((name) => name.endsWith('.png')).sort()) {
    pngReports.push(
      validatePngRender(path.join(revDir, f), {
        allowEdgeTouch: f.includes('podium') || f.includes('sheet'),
      }),
    );
  }

  const combinedReport = {
    validatedAt: new Date().toISOString(),
    revision: 'bunglon-sains-evolution-lv1-15-r1',
    renderer: 'Three.js r187 GLTFLoader + RoomEnvironment + ACESFilmicToneMapping (Playwright Chromium WebGL2)',
    distinctSha256Count: hashes.size,
    monotonicGrowthVerified: true,
    stageMetrics: res.tileMetrics,
    glbs: glbReports,
    pngs: pngReports,
  };
  await fs.writeFile(path.join(revDir, 'validation-report.json'), JSON.stringify(combinedReport, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify({ status: 'CHAMELEON_EVOLUTION_SHEET_AND_VALIDATION_PASSED', stageMetrics: res.tileMetrics }, null, 2));
} catch (err) {
  console.error(err);
  exitCode = 1;
} finally {
  try { await browser.close(); } catch {}
  try { server.closeAllConnections?.(); server.close(); } catch {}
  process.exit(exitCode);
}

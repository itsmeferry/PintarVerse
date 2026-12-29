import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.flipY = false; // glTF UV convention
  tex.needsUpdate = true;
  return tex;
}

function heightfieldToNormalCanvas(height: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const at = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Bakes smooth, non-noisy chibi dragon scale PBR maps (albedo, normal, roughness, AO).
 */
export interface ScaleBakeOptions {
  tileCount?: number;
  normalStrength?: number;
  baseRgb?: [number, number, number];
  highlightRgb?: [number, number, number];
  roughnessRange?: [number, number];
  aoRange?: [number, number];
}

export function bakeDragonScaleTextures(size = 512, opts: ScaleBakeOptions = {}): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const [aoC, aoCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const cols = opts.tileCount ?? 36;
  const rows = opts.tileCount ?? 36;
  const baseRgb = opts.baseRgb ?? [202, 34, 24];
  const hiRgb = opts.highlightRgb ?? [246, 98, 28];

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aoImg = aoCtx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;

      // Staggered hexagonal-rounded scale cell distance
      const sy = v * rows;
      const rowIdx = Math.floor(sy);
      const fy = sy - rowIdx;
      const sx = u * cols + (rowIdx % 2) * 0.5;
      const colIdx = Math.floor(sx);
      const fx = sx - colIdx;

      // Local coordinates relative to scale dome center
      const dx = (fx - 0.5) * 1.15;
      const dy = (fy - 0.42) * 1.25;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const dome = Math.max(0, 1 - dist * dist * 1.65);
      const seam = Math.min(1, Math.max(0, (0.62 - dist) * 3.8));
      const h = Math.pow(dome, 0.7) * 0.72 + seam * 0.12;
      height[py * size + px] = h;

      // Smooth warm crimson-to-tangerine palette with subtle scale-crown highlight
      const macroTone = 0.88 + 0.12 * Math.sin(v * Math.PI);
      const mixT = Math.min(1, h * 0.85);
      const rCol = Math.min(255, Math.round((baseRgb[0] + (hiRgb[0] - baseRgb[0]) * mixT) * macroTone));
      const gCol = Math.min(255, Math.round((baseRgb[1] + (hiRgb[1] - baseRgb[1]) * mixT) * macroTone));
      const bCol = Math.min(255, Math.round((baseRgb[2] + (hiRgb[2] - baseRgb[2]) * mixT) * macroTone));

      const [rMin, rMax] = opts.roughnessRange ?? [0.28, 0.46];
      const roughVal = Math.round((rMax - h * (rMax - rMin)) * 255);
      const [aoMin, aoMax] = opts.aoRange ?? [0.76, 1.0];
      const aoVal = Math.round((aoMin + h * (aoMax - aoMin)) * 255);

      const idx = (py * size + px) * 4;
      aImg.data[idx] = rCol;
      aImg.data[idx + 1] = gCol;
      aImg.data[idx + 2] = bCol;
      aImg.data[idx + 3] = 255;

      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      aoImg.data[idx] = aoVal;
      aoImg.data[idx + 1] = aoVal;
      aoImg.data[idx + 2] = aoVal;
      aoImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  aoCtx.putImageData(aoImg, 0, 0);

  const normalC = heightfieldToNormalCanvas(height, size, opts.normalStrength ?? 0.36);

  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
    aoMap: finalizeTexture(aoC, false),
  };
}

/**
 * Bakes warm cream-apricot belly scutes with clean horizontal rib grooves.
 */
export function bakeBellyScuteTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const scutes = 10;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    const sv = v * scutes;
    const f = sv - Math.floor(sv);
    // Smooth asymmetric pillow curve per scute plate
    const plate = Math.sin(Math.min(1, f / 0.88) * Math.PI);
    const groove = f > 0.88 ? 0 : 1;
    const h = plate * 0.78 * groove + 0.15;

    for (let px = 0; px < size; px++) {
      const u = px / size;
      const centerShade = 1 - Math.abs(u - 0.5) * 0.12;
      height[py * size + px] = h * centerShade;

      const idx = (py * size + px) * 4;
      aImg.data[idx] = Math.min(255, Math.round((244 + h * 11) * centerShade));
      aImg.data[idx + 1] = Math.min(255, Math.round((192 + h * 26) * centerShade));
      aImg.data[idx + 2] = Math.min(255, Math.round((128 + h * 28) * centerShade));
      aImg.data[idx + 3] = 255;

      const rv = Math.round((0.58 - h * 0.14) * 255);
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightfieldToNormalCanvas(height, size, 1.8);

  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes leathery dragon wing membrane with glowing amber-orange gradient and organic veins.
 */
export interface WingMembraneOptions {
  stops?: [string, string, string, string];
  veinColor?: string;
  emissiveColor?: string;
}

export function bakeWingMembraneTextures(size = 512, opts: WingMembraneOptions = {}): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  const stops = opts.stops ?? ['#B91C1C', '#EA580C', '#F59E0B', '#FBBF24'];
  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, stops[0]);
  grad.addColorStop(0.42, stops[1]);
  grad.addColorStop(0.85, stops[2]);
  grad.addColorStop(1.0, stops[3]);
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#6B6B6B'; // ~0.42 base roughness
  rCtx.fillRect(0, 0, size, size);

  // Draw branching membrane veins
  const veins: Array<[number, number, number, number, number, number]> = [
    [0.08, 0.12, 0.35, 0.36, 0.62, 0.78],
    [0.14, 0.18, 0.48, 0.25, 0.85, 0.56],
    [0.24, 0.28, 0.58, 0.44, 0.88, 0.84],
    [0.42, 0.35, 0.65, 0.18, 0.94, 0.35],
    [0.18, 0.45, 0.38, 0.66, 0.46, 0.94],
  ];

  for (const [x0, y0, cx, cy, x1, y1] of veins) {
    aCtx.strokeStyle = opts.veinColor ?? 'rgba(254, 215, 170, 0.42)';
    aCtx.lineWidth = size * 0.012;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(x0 * size, y0 * size);
    aCtx.quadraticCurveTo(cx * size, cy * size, x1 * size, y1 * size);
    aCtx.stroke();

    eCtx.strokeStyle = opts.emissiveColor ?? 'rgba(255, 150, 35, 0.55)';
    eCtx.lineWidth = size * 0.008;
    eCtx.lineCap = 'round';
    eCtx.beginPath();
    eCtx.moveTo(x0 * size, y0 * size);
    eCtx.quadraticCurveTo(cx * size, cy * size, x1 * size, y1 * size);
    eCtx.stroke();
  }

  // Heightfield from luminance of veins for crisp normal relief
  const aData = aCtx.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    height[i] = (aData[i * 4] * 0.4 + aData[i * 4 + 1] * 0.6) / 255;
  }
  const normalC = heightfieldToNormalCanvas(height, size, 1.1);

  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

/**
 * Bakes warm ivory-to-gold horn & claw texture with organic ridge rings.
 */
export function bakeHornClawTextures(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#F59E0B');
  grad.addColorStop(0.45, '#FCD34D');
  grad.addColorStop(1.0, '#FEF3C7');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  const aImg = aCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ridge = Math.sin(v * Math.PI * 16) * 0.5 + 0.5;
    const shade = 0.91 + ridge * 0.09;
    const rv = Math.round((0.26 + (1 - ridge) * 0.14) * 255);
    for (let x = 0; x < size; x++) {
      height[y * size + x] = ridge;
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.round(aImg.data[idx] * shade));
      aImg.data[idx + 1] = Math.min(255, Math.round(aImg.data[idx + 1] * shade));
      aImg.data[idx + 2] = Math.min(255, Math.round(aImg.data[idx + 2] * shade));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightfieldToNormalCanvas(height, size, 1.2);

  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes high-craft expressive Roblox/anime dragon eye iris+pupil+catchlight texture.
 */
export function bakeDragonEyeTextures(size = 512): PbrTextureSet {
  const [albedoC, ctx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  // Warm clean sclera surround
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(0, 0, size, size);

  // Subtle sclera upper shadow
  const scleraShade = ctx.createLinearGradient(0, 0, 0, size * 0.42);
  scleraShade.addColorStop(0, 'rgba(180, 140, 130, 0.35)');
  scleraShade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = scleraShade;
  ctx.fillRect(0, 0, size, size);

  // Outer iris ring
  const irisGrad = ctx.createRadialGradient(cx, cy + r * 0.08, r * 0.14, cx, cy, r * 0.72);
  irisGrad.addColorStop(0.0, '#5EEAD4');
  irisGrad.addColorStop(0.45, '#0D9488');
  irisGrad.addColorStop(0.85, '#115E59');
  irisGrad.addColorStop(1.0, '#042F2E');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(153, 246, 228, 0.25)' : 'rgba(6, 78, 59, 0.3)';
    ctx.lineWidth = size * 0.006;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r * 0.25, Math.sin(ang) * r * 0.25);
    ctx.lineTo(Math.cos(ang) * r * 0.67, Math.sin(ang) * r * 0.67);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp glossy rounded-dragon pupil
  ctx.fillStyle = '#07131E';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.02, r * 0.32, r * 0.40, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary & secondary catchlight highlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.24, cy - r * 0.24, r * 0.14, r * 0.17, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx + r * 0.2, cy + r * 0.22, r * 0.07, 0, Math.PI * 2);
  ctx.fill();

  // Subtle iris luminescence in emissive map so eyes stay alive in shadowed angles
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createRadialGradient(cx, cy + r * 0.15, r * 0.18, cx, cy, r * 0.68);
  eGrad.addColorStop(0.0, 'rgba(45, 212, 191, 0.35)');
  eGrad.addColorStop(0.65, 'rgba(13, 148, 136, 0.22)');
  eGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  eCtx.fillStyle = eGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
  eCtx.fill();

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

export function bakeStarterConceptEyeTextures(size = 512): PbrTextureSet {
  const [albedoC, ctx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  const cx = size * 0.50;
  const cy = size * 0.50;
  const r = size * 0.49;

  // Clean warm sclera
  ctx.fillStyle = '#FFFDF9';
  ctx.fillRect(0, 0, size, size);

  // Subtle curved dark upper-lid shadow rim hugging top arc of eye (y=0 is top when flipY=false)
  const topRim = ctx.createLinearGradient(0, 0, 0, size * 0.22);
  topRim.addColorStop(0, 'rgba(40, 8, 12, 0.34)');
  topRim.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = topRim;
  ctx.fillRect(0, 0, size, size);

  // Rich emerald-jade iris (matches Starter Level 1-2 concept eye tones)
  const irisR = r * 0.84;
  const irisGrad = ctx.createRadialGradient(cx, cy + irisR * 0.20, irisR * 0.14, cx, cy, irisR);
  irisGrad.addColorStop(0.0, '#10B981');
  irisGrad.addColorStop(0.45, '#059669');
  irisGrad.addColorStop(0.84, '#064E3B');
  irisGrad.addColorStop(1.0, '#022C22');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.94, irisR * 1.02, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright luminous lower-iris bounce light (bottom of eye)
  const bounce = ctx.createRadialGradient(cx, cy + irisR * 0.48, 0, cx, cy + irisR * 0.48, irisR * 0.54);
  bounce.addColorStop(0.0, 'rgba(110, 231, 183, 0.68)');
  bounce.addColorStop(1.0, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = bounce;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.88, irisR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  // Deep glossy obsidian pupil
  ctx.fillStyle = '#050B12';
  ctx.beginPath();
  ctx.ellipse(cx, cy - irisR * 0.02, irisR * 0.58, irisR * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp bright primary catchlight at TOP-LEFT + crisp secondary sparkle at LOWER-RIGHT
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.30, cy - irisR * 0.36, irisR * 0.21, irisR * 0.23, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy + irisR * 0.34, irisR * 0.09, 0, Math.PI * 2);
  ctx.fill();

  // Gentle iris luminescence (higher at bright lower iris bounce)
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createRadialGradient(cx, cy + irisR * 0.32, irisR * 0.1, cx, cy, irisR * 0.84);
  eGrad.addColorStop(0.0, 'rgba(52, 211, 153, 0.32)');
  eGrad.addColorStop(0.75, 'rgba(5, 150, 105, 0.14)');
  eGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  eCtx.fillStyle = eGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 0.84, 0, Math.PI * 2);
  eCtx.fill();

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}


/**
 * Bakes unified luminous fire gradient PBR textures (base -> swirling tips) with zero seams.
 */
export function bakeFlameTextures(
  size = 256,
  opts: { variant?: 'outer' | 'core' } = {},
): PbrTextureSet {
  const variant = opts.variant ?? 'outer';
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  const eGrad = eCtx.createLinearGradient(0, 0, 0, size);

  if (variant === 'core') {
    grad.addColorStop(0.0, '#FEF9C3');
    grad.addColorStop(0.38, '#FEF08A');
    grad.addColorStop(0.76, '#FDE047');
    grad.addColorStop(1.0, '#FBBF24');

    eGrad.addColorStop(0.0, '#FEF08A');
    eGrad.addColorStop(0.55, '#FACC15');
    eGrad.addColorStop(1.0, '#F59E0B');
  } else {
    // Base (v=0) smoothly bridges fiery scarlet-orange from tail tip, swells warm amber-tangerine, cools slightly to vivid red-orange at lick tips (v=1)
    grad.addColorStop(0.0, '#DC2626');
    grad.addColorStop(0.18, '#EA580C');
    grad.addColorStop(0.46, '#FB923C');
    grad.addColorStop(0.78, '#F97316');
    grad.addColorStop(1.0, '#DC2626');

    eGrad.addColorStop(0.0, '#B91C1C');
    eGrad.addColorStop(0.24, '#EA580C');
    eGrad.addColorStop(0.52, '#FBBF24');
    eGrad.addColorStop(0.84, '#F97316');
    eGrad.addColorStop(1.0, '#DC2626');
  }

  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  // Add subtle organic vertical flame wisps along U so 360 views feel alive
  const aImg = aCtx.getImageData(0, 0, size, size);
  const eImg = eCtx.getImageData(0, 0, size, size);
  for (let py = 0; py < size; py++) {
    const v = py / size;
    const envelope = Math.sin(v * Math.PI);
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const wave =
        Math.sin(u * Math.PI * 6 + v * 4.5) * 0.5 +
        Math.sin(u * Math.PI * 10 - v * 6.2) * 0.5;
      const boost = 1 + wave * 0.09 * envelope;
      const idx = (py * size + px) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, Math.round(aImg.data[idx] * boost)));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(aImg.data[idx + 1] * boost)));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(aImg.data[idx + 2] * boost)));
      eImg.data[idx] = Math.min(255, Math.max(0, Math.round(eImg.data[idx] * boost)));
      eImg.data[idx + 1] = Math.min(255, Math.max(0, Math.round(eImg.data[idx + 1] * boost)));
      eImg.data[idx + 2] = Math.min(255, Math.max(0, Math.round(eImg.data[idx + 2] * boost)));
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  eCtx.putImageData(eImg, 0, 0);

  const map = finalizeTexture(albedoC, true);
  map.wrapT = THREE.ClampToEdgeWrapping;
  const emissiveMap = finalizeTexture(emissiveC, true);
  emissiveMap.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap };
}


/**
 * Bakes brushed royal gold armor PBR textures with subtle bevel filigree relief.
 */
export function bakeGoldArmorTextures(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#D97706');
  grad.addColorStop(0.35, '#FBBF24');
  grad.addColorStop(0.65, '#FEF08A');
  grad.addColorStop(1.0, '#F59E0B');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  const aImg = aCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = Math.sin(u * Math.PI * 36 + v * 6) * 0.5 + 0.5;
      const band = Math.sin(v * Math.PI * 8) * 0.5 + 0.5;
      const h = brush * 0.35 + band * 0.65;
      height[y * size + x] = h;
      const shade = 0.90 + h * 0.12;
      const rv = Math.round((0.18 + (1 - h) * 0.14) * 255);
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.round(aImg.data[idx] * shade));
      aImg.data[idx + 1] = Math.min(255, Math.round(aImg.data[idx + 1] * shade));
      aImg.data[idx + 2] = Math.min(255, Math.round(aImg.data[idx + 2] * shade));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightfieldToNormalCanvas(height, size, 0.9);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes radiant faceted crystal gem textures for Ascendant/Mythic/Ultimate accents.
 */
export function bakeCrystalTextures(
  size = 128,
  opts: { primary?: string; highlight?: string; deep?: string } = {},
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, opts.highlight ?? '#E0F2FE');
  grad.addColorStop(0.45, opts.primary ?? '#38BDF8');
  grad.addColorStop(1.0, opts.deep ?? '#0284C7');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  const eGrad = eCtx.createRadialGradient(size * 0.5, size * 0.5, size * 0.05, size * 0.5, size * 0.5, size * 0.65);
  eGrad.addColorStop(0.0, opts.highlight ?? '#BAE6FD');
  eGrad.addColorStop(0.6, opts.primary ?? '#38BDF8');
  eGrad.addColorStop(1.0, '#000000');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}


/**
 * Bakes soft, snowy-white satin dove plumage with subtle scalloped feather overlaps and sky-blue AO crevices.
 */
export function bakeDovePlumageTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const [aoC, aoCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const bg = aCtx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, "#FFFFFF");
  bg.addColorStop(0.65, "#FAFCFF");
  bg.addColorStop(1.0, "#F1F6FE");
  aCtx.fillStyle = bg;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "#BDBDBD";
  rCtx.fillRect(0, 0, size, size);
  aoCtx.fillStyle = "#FAFAFC";
  aoCtx.fillRect(0, 0, size, size);

  let seed = 1402;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 320; i++) {
    const cx = nextRand() * size;
    const cy = nextRand() * size;
    const w = 18 + nextRand() * 26;
    const h = 30 + nextRand() * 34;
    const g = aCtx.createRadialGradient(cx, cy - h * 0.12, 2, cx, cy, h * 0.72);
    g.addColorStop(0.0, "rgba(255, 255, 255, 0.74)");
    g.addColorStop(0.75, "rgba(244, 248, 255, 0.24)");
    g.addColorStop(1.0, "rgba(226, 238, 252, 0.0)");
    aCtx.fillStyle = g;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, w * 0.5, h * 0.5, (nextRand() - 0.5) * 0.24, 0, Math.PI * 2);
    aCtx.fill();
  }

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      const wisp = Math.sin(nx * 12 + Math.cos(ny * 6)) * 0.04 + Math.cos(ny * 8) * 0.03;
      height[y * size + x] = wisp;
    }
  }

  const normalC = heightfieldToNormalCanvas(height, size, 0.24);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
    aoMap: finalizeTexture(aoC, false),
  };
}

/**
 * Bakes crisp royal-blue & luminous ice-blue sculpted avian wing/tail feather textures with central shaft & barbules.
 */
export function bakeDoveWingFeatherTextures(
  size = 512,
  stops: [string, string, string] = ['#1E3A8A', '#2563EB', '#93C5FD'],
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, stops[0]);
  grad.addColorStop(0.55, stops[1]);
  grad.addColorStop(0.88, stops[2]);
  grad.addColorStop(1.0, '#EFF6FF');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Feather vane barbules + glossy central rachis line
  for (let i = 0; i < 42; i++) {
    const u = (i / 42) * size;
    aCtx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    aCtx.lineWidth = 2;
    aCtx.beginPath();
    aCtx.moveTo(u, size * 0.5);
    aCtx.lineTo(Math.min(size, u + 36), 0);
    aCtx.moveTo(u, size * 0.5);
    aCtx.lineTo(Math.min(size, u + 36), size);
    aCtx.stroke();
  }
  aCtx.strokeStyle = 'rgba(239, 246, 255, 0.55)';
  aCtx.lineWidth = 5;
  aCtx.beginPath();
  aCtx.moveTo(0, size * 0.5);
  aCtx.lineTo(size, size * 0.5);
  aCtx.stroke();

  rCtx.fillStyle = '#8E8E8E';
  rCtx.fillRect(0, 0, size, size);

  const eGrad = eCtx.createLinearGradient(0, 0, size, 0);
  eGrad.addColorStop(0.0, 'rgba(30, 58, 138, 0.04)');
  eGrad.addColorStop(0.7, 'rgba(59, 130, 246, 0.18)');
  eGrad.addColorStop(1.0, 'rgba(147, 197, 253, 0.34)');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const dy = Math.abs(y / size - 0.5);
    for (let x = 0; x < size; x++) {
      const rachis = Math.exp(-Math.pow(dy / 0.04, 2)) * 0.6;
      const barb = Math.sin((x / size * 36 - dy * 18) * Math.PI) * 0.14;
      height[y * size + x] = rachis + barb;
    }
  }

  const normalC = heightfieldToNormalCanvas(height, size, 1.8);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

/**
 * Bakes expressive deep sapphire-blue chibi eyes with large crisp catchlights matching Merpati Pustaka concept art.
 */
export function bakeSapphireEyeTextures(size = 512): PbrTextureSet {
  const [albedoC, ctx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const irisR = size * 0.42;

  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.96, irisR * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();

  const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
  irisGrad.addColorStop(0.0, '#0F172A');
  irisGrad.addColorStop(0.42, '#1E3A8A');
  irisGrad.addColorStop(0.76, '#2563EB');
  irisGrad.addColorStop(1.0, '#38BDF8');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.88, irisR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  const bounce = ctx.createRadialGradient(cx, cy + irisR * 0.48, 0, cx, cy + irisR * 0.48, irisR * 0.54);
  bounce.addColorStop(0.0, 'rgba(125, 211, 252, 0.72)');
  bounce.addColorStop(1.0, 'rgba(37, 99, 235, 0)');
  ctx.fillStyle = bounce;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.88, irisR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#050914';
  ctx.beginPath();
  ctx.ellipse(cx, cy - irisR * 0.02, irisR * 0.56, irisR * 0.64, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.28, cy - irisR * 0.34, irisR * 0.22, irisR * 0.24, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + irisR * 0.28, cy + irisR * 0.34, irisR * 0.095, 0, Math.PI * 2);
  ctx.fill();

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createRadialGradient(cx, cy + irisR * 0.32, irisR * 0.1, cx, cy, irisR * 0.82);
  eGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.28)');
  eGrad.addColorStop(0.75, 'rgba(37, 99, 235, 0.12)');
  eGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  eCtx.fillStyle = eGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 0.82, 0, Math.PI * 2);
  eCtx.fill();

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

/**
 * Bakes smooth warm tangerine-orange avian beak & scaled shank textures.
 */
export function bakeOrangeBeakFootTextures(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#FDBA74');
  grad.addColorStop(0.45, '#FB923C');
  grad.addColorStop(1.0, '#EA580C');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#5E5E5E';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const band = Math.sin((y / size) * Math.PI * 12) * 0.12;
    for (let x = 0; x < size; x++) {
      height[y * size + x] = band;
    }
  }

  const normalC = heightfieldToNormalCanvas(height, size, 0.9);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes crisp open magic book page textures (warm illuminated parchment or glowing purple-violet arcane pages)
 * with subtle golden runes and central spine crease.
 */
export function bakeMagicBookTextures(
  size = 256,
  variant: 'parchment' | 'arcane_violet' = 'arcane_violet',
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  // Crisp left-to-right open book parchment spread with central binding crease
  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  if (variant === 'arcane_violet') {
    grad.addColorStop(0.0, '#FEF3C7');
    grad.addColorStop(0.08, '#FFFBEB');
    grad.addColorStop(0.45, '#FDF4FF');
    grad.addColorStop(0.5, '#92400E');
    grad.addColorStop(0.55, '#FDF4FF');
    grad.addColorStop(0.92, '#FFFBEB');
    grad.addColorStop(1.0, '#FEF3C7');
  } else {
    grad.addColorStop(0.0, '#FDE68A');
    grad.addColorStop(0.10, '#FFFBEB');
    grad.addColorStop(0.46, '#FFFDF7');
    grad.addColorStop(0.5, '#B45309');
    grad.addColorStop(0.54, '#FFFDF7');
    grad.addColorStop(0.90, '#FFFBEB');
    grad.addColorStop(1.0, '#FDE68A');
  }
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Inner parchment border & subtle warm arcane luminescence
  aCtx.strokeStyle = variant === 'arcane_violet' ? 'rgba(124, 58, 237, 0.38)' : 'rgba(217, 119, 6, 0.42)';
  aCtx.lineWidth = Math.max(2, size * 0.014);
  aCtx.strokeRect(size * 0.06, size * 0.08, size * 0.38, size * 0.84);
  aCtx.strokeRect(size * 0.56, size * 0.08, size * 0.38, size * 0.84);

  const eGrad = eCtx.createLinearGradient(0, 0, size, 0);
  if (variant === 'arcane_violet') {
    eGrad.addColorStop(0.0, 'rgba(251, 191, 36, 0.16)');
    eGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.05)');
    eGrad.addColorStop(1.0, 'rgba(251, 191, 36, 0.16)');
  } else {
    eGrad.addColorStop(0.0, 'rgba(253, 224, 71, 0.14)');
    eGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.04)');
    eGrad.addColorStop(1.0, 'rgba(253, 224, 71, 0.14)');
  }
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  // Crisp horizontal calligraphy lines + illuminated drop-cap square
  aCtx.fillStyle = variant === 'arcane_violet' ? '#7C3AED' : '#2563EB';
  aCtx.fillRect(size * 0.11, size * 0.17, size * 0.10, size * 0.12);

  aCtx.strokeStyle = variant === 'arcane_violet' ? 'rgba(91, 33, 182, 0.55)' : 'rgba(146, 64, 14, 0.48)';
  aCtx.lineWidth = Math.max(2, size * 0.011);
  for (let row = 0; row < 6; row++) {
    const y = size * (0.20 + row * 0.115);
    const leftStart = row < 2 ? size * 0.24 : size * 0.11;
    aCtx.beginPath();
    aCtx.moveTo(leftStart, y);
    aCtx.lineTo(size * 0.40, y);
    aCtx.moveTo(size * 0.60, y);
    aCtx.lineTo(size * 0.89, y);
    aCtx.stroke();
  }

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

/**
 * Bakes scalloped warm chestnut-brown plumage or flecked cream belly textures for Burung Hantu Kalkulator.
 */
export function bakeOwlPlumageTextures(
  size = 512,
  variant: 'chestnut_brown' | 'cream_belly' = 'chestnut_brown',
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  if (variant === 'chestnut_brown') {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#A14D24');
    grad.addColorStop(0.55, '#85401E');
    grad.addColorStop(1.0, '#5E2B14');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);

    // Soft overlapping scalloped owl chest/back feathers
    const rows = 14;
    const cols = 12;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = ((c + (r % 2) * 0.5) / cols) * size;
        const cy = (r / rows) * size;
        const rad = (size / cols) * 0.56;
        const g = aCtx.createRadialGradient(cx, cy - rad * 0.15, rad * 0.1, cx, cy, rad);
        g.addColorStop(0, 'rgba(217, 119, 6, 0.14)');
        g.addColorStop(0.7, 'rgba(124, 58, 29, 0.06)');
        g.addColorStop(1, 'rgba(69, 26, 3, 0.10)');
        aCtx.fillStyle = g;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
    rCtx.fillStyle = '#C8C8C8';
    rCtx.fillRect(0, 0, size, size);
  } else {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#FFFDF7');
    grad.addColorStop(0.65, '#FEF3C7');
    grad.addColorStop(1.0, '#FDE68A');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);

    // Delicate warm tan owl chest chevron flecks
    let owlSeed = 7381;
    const nextOwlRand = () => {
      owlSeed = (owlSeed * 1664525 + 1013904223) >>> 0;
      return owlSeed / 4294967296;
    };
    aCtx.fillStyle = 'rgba(180, 83, 9, 0.22)';
    for (let i = 0; i < 42; i++) {
      const fx = (0.14 + nextOwlRand() * 0.72) * size;
      const fy = (0.45 + nextOwlRand() * 0.46) * size;
      aCtx.beginPath();
      aCtx.ellipse(fx, fy, size * 0.014, size * 0.022, 0, 0, Math.PI * 2);
      aCtx.fill();
    }
    rCtx.fillStyle = '#D2D2D2';
    rCtx.fillRect(0, 0, size, size);
  }

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const wisp =
        Math.sin(nx * Math.PI * 12 + Math.cos(ny * Math.PI * 6)) * 0.05 +
        Math.cos(ny * Math.PI * 10 + Math.sin(nx * Math.PI * 8)) * 0.04 +
        Math.sin((nx + ny) * Math.PI * 18) * 0.025;
      height[y * size + x] = wisp;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.75);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes royal-purple academic velvet fabric textures (+ optional gold filigree for evolved owl tiers).
 */
export function bakeOwlCapeFabricTextures(size = 512, ornateGoldFiligree = false): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#6D28D9');
  grad.addColorStop(0.55, '#4C1D95');
  grad.addColorStop(1.0, '#312E81');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  if (ornateGoldFiligree) {
    aCtx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
    aCtx.lineWidth = 5;
    for (let x = 24; x < size; x += 64) {
      aCtx.beginPath();
      aCtx.moveTo(x, 0);
      aCtx.lineTo(x, size);
      aCtx.stroke();
    }
    aCtx.fillStyle = 'rgba(251, 191, 36, 0.24)';
    for (let y = 32; y < size; y += 64) {
      for (let x = 56; x < size; x += 64) {
        aCtx.beginPath();
        aCtx.moveTo(x, y - 10);
        aCtx.lineTo(x + 8, y);
        aCtx.lineTo(x, y + 10);
        aCtx.lineTo(x - 8, y);
        aCtx.closePath();
        aCtx.fill();
      }
    }
  }

  aCtx.strokeStyle = 'rgba(196, 181, 253, 0.08)';
  aCtx.lineWidth = 2;
  for (let y = 0; y < size; y += 16) {
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y);
    aCtx.stroke();
  }

  rCtx.fillStyle = '#AEAEAE';
  rCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      height[y * size + x] = Math.sin(x * 0.65) * Math.sin(y * 0.65) * 0.14;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.85);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes a crisp 512x512 Pocket Calculator face atlas (glowing cyan math LCD readout + tactile 4x4 keypad).
 */
export function bakePocketCalculatorTextures(
  size = 512,
  tier: 'starter' | 'awakened' | 'mythic' | 'ultimate' = 'starter',
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  const isArcane = tier === 'mythic' || tier === 'ultimate';
  const bg = aCtx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0.0, isArcane ? '#60A5FA' : '#3B82F6');
  bg.addColorStop(0.5, isArcane ? '#38BDF8' : '#2563EB');
  bg.addColorStop(1.0, isArcane ? '#0284C7' : '#1D4ED8');
  aCtx.fillStyle = bg;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const padX = size * 0.10;
  const lcdY = size * 0.08;
  const lcdW = size * 0.80;
  const lcdH = size * 0.25;
  aCtx.fillStyle = '#0F172A';
  aCtx.beginPath();
  aCtx.roundRect(padX - 8, lcdY - 8, lcdW + 16, lcdH + 16, 18);
  aCtx.fill();

  const lcdGrad = aCtx.createLinearGradient(padX, lcdY, padX, lcdY + lcdH);
  lcdGrad.addColorStop(0.0, '#E0F2FE');
  lcdGrad.addColorStop(1.0, '#7DD3FC');
  aCtx.fillStyle = lcdGrad;
  aCtx.beginPath();
  aCtx.roundRect(padX, lcdY, lcdW, lcdH, 12);
  aCtx.fill();

  eCtx.fillStyle = '#38BDF8';
  eCtx.beginPath();
  eCtx.roundRect(padX, lcdY, lcdW, lcdH, 12);
  eCtx.fill();

  const formulaText = tier === 'ultimate' ? 'Σπ=∞' : tier === 'mythic' ? '3×7=21' : '1+2=3';
  aCtx.fillStyle = '#0C4A6E';
  aCtx.font = `bold ${Math.round(size * 0.115)}px monospace`;
  aCtx.textAlign = 'right';
  aCtx.textBaseline = 'middle';
  aCtx.fillText(formulaText, padX + lcdW - size * 0.05, lcdY + lcdH * 0.56);

  const rows = 4;
  const cols = 4;
  const gridTop = size * 0.40;
  const gridH = size * 0.52;
  const cellW = lcdW / cols;
  const cellH = gridH / rows;
  const labels = [
    '7', '8', '9', '+',
    '4', '5', '6', '-',
    '1', '2', '3', '×',
    'C', '0', '=', '÷',
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const bx = padX + c * cellW + 6;
      const by = gridTop + r * cellH + 6;
      const bw = cellW - 12;
      const bh = cellH - 12;
      const isOp = c === 3 || (r === 3 && (c === 0 || c === 2));
      aCtx.fillStyle = r === 3 && c === 0 ? '#F59E0B' : isOp ? '#38BDF8' : '#F8FAFC';
      aCtx.beginPath();
      aCtx.roundRect(bx, by, bw, bh, 12);
      aCtx.fill();
      aCtx.strokeStyle = '#1E3A8A';
      aCtx.lineWidth = 3;
      aCtx.stroke();

      aCtx.fillStyle = '#0F172A';
      aCtx.font = `bold ${Math.round(size * 0.065)}px sans-serif`;
      aCtx.textAlign = 'center';
      aCtx.textBaseline = 'middle';
      aCtx.fillText(labels[r * cols + c], bx + bw / 2, by + bh / 2 + 2);

      if (isOp) {
        eCtx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        eCtx.beginPath();
        eCtx.roundRect(bx, by, bw, bh, 12);
        eCtx.fill();
      }
    }
  }
  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes ancient golden-parchment mathematics scroll textures (Σ, π, √, 1+2=3) for Ultimate Lv. 15.
 */
export function bakeOwlMathScrollTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  const paper = aCtx.createLinearGradient(0, 0, 0, size);
  paper.addColorStop(0.0, '#FEF3C7');
  paper.addColorStop(0.5, '#FDE68A');
  paper.addColorStop(1.0, '#FCD34D');
  aCtx.fillStyle = paper;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  aCtx.strokeStyle = '#92400E';
  aCtx.lineWidth = 10;
  aCtx.strokeRect(20, 20, size - 40, size - 40);
  aCtx.strokeStyle = '#F59E0B';
  aCtx.lineWidth = 4;
  aCtx.strokeRect(32, 32, size - 64, size - 64);

  const lines = [
    'Σ  1 + 2 = 3',
    'π ≈ 3.1415',
    '√(a² + b²)',
    '7 × 8 = 56',
  ];
  aCtx.fillStyle = '#451A03';
  eCtx.fillStyle = 'rgba(251, 191, 36, 0.22)';
  aCtx.font = `bold ${Math.round(size * 0.105)}px serif`;
  eCtx.font = aCtx.font;
  aCtx.textAlign = 'center';
  eCtx.textAlign = 'center';
  aCtx.textBaseline = 'middle';
  eCtx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    const y = size * (0.24 + idx * 0.175);
    aCtx.fillText(line, size * 0.5, y);
    eCtx.fillText(line, size * 0.5, y);
  });

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes smooth stylized chameleon micro-scale textures (vibrant emerald-lime skin or chartreuse belly).
 */
export function bakeChameleonScaleTextures(
  size = 512,
  variant: 'emerald_skin' | 'chartreuse_belly' = 'emerald_skin',
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);
  if (variant === 'emerald_skin') {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#22C55E');
    grad.addColorStop(0.45, '#16A34A');
    grad.addColorStop(0.85, '#15803D');
    grad.addColorStop(1.0, '#14532D');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);
    // Fine organic micro-beaded chameleon pebble scales (clean, non-blotchy)
    const rows = 32;
    const cols = 28;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = ((c + (r % 2) * 0.5) / cols) * size;
        const cy = ((r + 0.5) / rows) * size;
        const rad = (size / cols) * 0.42;
        const g = aCtx.createRadialGradient(cx - rad * 0.2, cy - rad * 0.2, rad * 0.06, cx, cy, rad);
        g.addColorStop(0, 'rgba(190, 242, 100, 0.14)');
        g.addColorStop(0.7, 'rgba(22, 163, 74, 0.04)');
        g.addColorStop(1, 'rgba(6, 78, 59, 0.10)');
        aCtx.fillStyle = g;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        aCtx.fill();
      }
    }
    // Subtle aqua-teal lateral bio-shimmer accents
    let seed = 4159;
    const nextR = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 20; i++) {
      const sx = (0.1 + nextR() * 0.8) * size;
      const sy = (0.1 + nextR() * 0.8) * size;
      const sr = size * (0.014 + nextR() * 0.018);
      const sg = aCtx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      sg.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
      sg.addColorStop(1, 'rgba(6, 182, 212, 0)');
      aCtx.fillStyle = sg;
      aCtx.beginPath();
      aCtx.arc(sx, sy, sr, 0, Math.PI * 2);
      aCtx.fill();
    }
    rCtx.fillStyle = '#B2B2B2';
    rCtx.fillRect(0, 0, size, size);
  } else {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0.0, '#FDE047');
    grad.addColorStop(0.50, '#BEF264');
    grad.addColorStop(1.0, '#84CC16');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);
    aCtx.strokeStyle = 'rgba(101, 163, 13, 0.16)';
    aCtx.lineWidth = Math.max(2, size * 0.005);
    for (let i = 1; i < 16; i++) {
      const y = (i / 16) * size;
      aCtx.beginPath();
      aCtx.moveTo(0, y);
      aCtx.quadraticCurveTo(size * 0.5, y + size * 0.012, size, y);
      aCtx.stroke();
    }
    rCtx.fillStyle = '#BCBCBC';
    rCtx.fillRect(0, 0, size, size);
  }
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const cell =
        Math.sin(nx * Math.PI * 32 + Math.cos(ny * Math.PI * 24) * 0.5) * 0.036 +
        Math.cos(ny * Math.PI * 30 + Math.sin(nx * Math.PI * 24) * 0.5) * 0.036;
      height[y * size + x] = cell;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.66);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes signature striped lime-green and golden-yellow spiral tail bands for Bunglon Sains,
 * blending organically from solid emerald skin at the tail root (v=0 / canvas bottom) into crisp bands.
 */
export function bakeChameleonTailCoilTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);
  aCtx.fillStyle = "#16A34A";
  aCtx.fillRect(0, 0, size, size);

  // Transverse chameleon tail bands wrapping cleanly around circumference (along V / Y)
  const bandCount = 15;
  for (let i = 0; i < bandCount; i++) {
    const y0 = (i / bandCount) * size;
    const bh = size / bandCount;
    const band = aCtx.createLinearGradient(0, y0, 0, y0 + bh);
    band.addColorStop(0.0, "#14532D");
    band.addColorStop(0.22, "#16A34A");
    band.addColorStop(0.46, "#84CC16");
    band.addColorStop(0.62, "#FACC15");
    band.addColorStop(0.80, "#22C55E");
    band.addColorStop(1.0, "#14532D");
    aCtx.fillStyle = band;
    aCtx.fillRect(0, y0, size, bh + 1);
  }

  // Subtle dorsal emerald spine darkening + ventral chartreuse highlight around U
  const sideGrad = aCtx.createLinearGradient(0, 0, size, 0);
  sideGrad.addColorStop(0.0, "rgba(250, 204, 21, 0.14)");
  sideGrad.addColorStop(0.25, "rgba(21, 128, 61, 0.24)");
  sideGrad.addColorStop(0.5, "rgba(250, 204, 21, 0.14)");
  sideGrad.addColorStop(0.75, "rgba(190, 242, 100, 0.24)");
  sideGrad.addColorStop(1.0, "rgba(250, 204, 21, 0.14)");
  aCtx.fillStyle = sideGrad;
  aCtx.fillRect(0, 0, size, size);

  // Seamless emerald-skin root fade at bottom of canvas (v = 0..0.24) so the tail base matches the pelvis skin!
  const rootBlendGrad = aCtx.createLinearGradient(0, size * 0.72, 0, size);
  rootBlendGrad.addColorStop(0.0, "rgba(22, 163, 74, 0.0)");
  rootBlendGrad.addColorStop(0.55, "rgba(22, 163, 74, 0.86)");
  rootBlendGrad.addColorStop(1.0, "rgba(21, 128, 61, 1.0)");
  aCtx.fillStyle = rootBlendGrad;
  aCtx.fillRect(0, size * 0.72, size, size * 0.28);

  // Matching fine micro-beaded pebble scales over entire tail & root
  const rows = 34;
  const cols = 22;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = ((c + (r % 2) * 0.5) / cols) * size;
      const cy = ((r + 0.5) / rows) * size;
      const rad = (size / cols) * 0.36;
      const g = aCtx.createRadialGradient(cx - rad * 0.2, cy - rad * 0.2, rad * 0.05, cx, cy, rad);
      g.addColorStop(0, "rgba(190, 242, 100, 0.13)");
      g.addColorStop(0.7, "rgba(22, 163, 74, 0.04)");
      g.addColorStop(1, "rgba(6, 78, 59, 0.12)");
      aCtx.fillStyle = g;
      aCtx.beginPath();
      aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  rCtx.fillStyle = "#AEAEAE";
  rCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const ny = y / size;
    const bandAmp = 1 - Math.max(0, Math.min(1, (ny - 0.74) / 0.20)) * 0.8;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      height[y * size + x] =
        Math.sin(ny * Math.PI * bandCount * 2) * 0.052 * bandAmp +
        Math.sin(nx * Math.PI * 34) * Math.cos(ny * Math.PI * 56) * 0.030;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.78);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

export function bakeLabCoatFabricTextures(size = 512, ornateGoldFiligree = false): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.7, '#F1F5F9');
  grad.addColorStop(1.0, '#E2E8F0');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Subtle woven cotton vertical pleat shading + cyan science piping seam
  aCtx.strokeStyle = 'rgba(14, 165, 233, 0.16)';
  aCtx.lineWidth = Math.max(1.5, size * 0.004);
  for (let i = 1; i < 8; i++) {
    const px = (i / 8) * size;
    aCtx.beginPath();
    aCtx.moveTo(px, 0);
    aCtx.lineTo(px, size);
    aCtx.stroke();
  }

  // Crisp cyan-and-gold bottom hem & front trim accent along bottom V-band
  aCtx.fillStyle = '#0EA5E9';
  aCtx.fillRect(0, size * 0.92, size, size * 0.045);
  if (ornateGoldFiligree) {
    aCtx.fillStyle = '#F59E0B';
    aCtx.fillRect(0, size * 0.895, size, size * 0.025);
  }

  rCtx.fillStyle = '#CECECE';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      height[y * size + x] =
        Math.sin(nx * Math.PI * 34) * 0.028 + Math.cos(ny * Math.PI * 34) * 0.028;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.55);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes royal-cobalt & sky-cyan field scientist backpack textures.
 */
export function bakeChameleonBackpackTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#2563EB');
  grad.addColorStop(0.55, '#1D4ED8');
  grad.addColorStop(1.0, '#1E3A8A');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Cyan utility stripes & stitched flap trim
  aCtx.fillStyle = '#38BDF8';
  aCtx.fillRect(0, size * 0.16, size, size * 0.06);
  aCtx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
  aCtx.lineWidth = Math.max(2, size * 0.008);
  aCtx.strokeRect(size * 0.08, size * 0.28, size * 0.84, size * 0.58);

  rCtx.fillStyle = '#C4C4C4';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      height[y * size + x] = Math.sin(nx * Math.PI * 28) * 0.03 + Math.sin(ny * Math.PI * 28) * 0.03;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.62);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes bright expressive emerald-aqua chameleon eyes with deep dark pupils and dual white catchlights.
 */
export function bakeChameleonEyeTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  aCtx.fillStyle = '#FFFFFF';
  aCtx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const irisR = size * 0.36;

  // Clean outer dark-teal rim + vibrant cyan-turquoise chameleon iris + white sclera border
  aCtx.fillStyle = '#0F172A';
  aCtx.beginPath();
  aCtx.arc(cx, cy, irisR, 0, Math.PI * 2);
  aCtx.fill();

  const irisGrad = aCtx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
  irisGrad.addColorStop(0.0, '#0F766E');
  irisGrad.addColorStop(0.45, '#0EA5E9');
  irisGrad.addColorStop(0.85, '#22D3EE');
  irisGrad.addColorStop(1.0, '#A7F3D0');
  aCtx.fillStyle = irisGrad;
  aCtx.beginPath();
  aCtx.arc(cx, cy, irisR * 0.92, 0, Math.PI * 2);
  aCtx.fill();

  // Large cute deep-black pupil
  aCtx.fillStyle = '#020617';
  aCtx.beginPath();
  aCtx.arc(cx, cy - irisR * 0.02, irisR * 0.62, 0, Math.PI * 2);
  aCtx.fill();

  // Crisp upper-left big white sparkle & lower-right secondary sparkle
  aCtx.fillStyle = '#FFFFFF';
  aCtx.beginPath();
  aCtx.ellipse(cx - irisR * 0.30, cy - irisR * 0.32, irisR * 0.22, irisR * 0.24, -0.3, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.beginPath();
  aCtx.arc(cx + irisR * 0.28, cy + irisR * 0.30, irisR * 0.10, 0, Math.PI * 2);
  aCtx.fill();

  rCtx.fillStyle = '#121212';
  rCtx.fillRect(0, 0, size, size);

  return {
    map: finalizeTexture(albedoC, true),
    roughnessMap: finalizeTexture(roughC, false),
  };
}


/**
 * Bakes crisp 512x512 Science Analyzer / Holographic Tablet textures for Bunglon Sains Lv. 5–14.
 */
export function bakeHologramScienceTabletTextures(
  size = 512,
  mode: 'analyzer' | 'hologram' | 'dimensional' = 'hologram',
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);

  const isHolo = mode !== 'analyzer';
  const bgGrad = aCtx.createLinearGradient(0, 0, size, size);
  if (mode === 'analyzer') {
    bgGrad.addColorStop(0, '#0F172A');
    bgGrad.addColorStop(1, '#1E293B');
  } else if (mode === 'hologram') {
    bgGrad.addColorStop(0, '#083344');
    bgGrad.addColorStop(0.5, '#0E7490');
    bgGrad.addColorStop(1, '#155E75');
  } else {
    bgGrad.addColorStop(0, '#0C1E4A');
    bgGrad.addColorStop(0.5, '#0284C7');
    bgGrad.addColorStop(1, '#0369A1');
  }
  aCtx.fillStyle = bgGrad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = isHolo ? '#062B3A' : '#000000';
  eCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = isHolo ? '#262626' : '#525252';
  rCtx.fillRect(0, 0, size, size);

  // Subtle science grid lines
  aCtx.strokeStyle = isHolo ? 'rgba(103, 232, 249, 0.24)' : 'rgba(56, 189, 248, 0.14)';
  aCtx.lineWidth = Math.max(1, size * 0.004);
  for (let i = 1; i < 10; i++) {
    const pos = (i / 10) * size;
    aCtx.beginPath(); aCtx.moveTo(pos, 0); aCtx.lineTo(pos, size); aCtx.stroke();
    aCtx.beginPath(); aCtx.moveTo(0, pos); aCtx.lineTo(size, pos); aCtx.stroke();
  }

  // Outer HUD border
  const borderCol = mode === 'dimensional' ? '#FBBF24' : '#22D3EE';
  aCtx.strokeStyle = borderCol;
  aCtx.lineWidth = size * 0.024;
  aCtx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);
  eCtx.strokeStyle = borderCol;
  eCtx.lineWidth = size * 0.018;
  eCtx.strokeRect(size * 0.04, size * 0.04, size * 0.92, size * 0.92);

  if (mode === 'analyzer') {
    // Upper glowing oscilloscope graph screen + lower 3x4 keypad
    const sx = size * 0.10, sy = size * 0.09, sw = size * 0.80, sh = size * 0.36;
    aCtx.fillStyle = '#064E3B';
    aCtx.beginPath(); aCtx.roundRect(sx, sy, sw, sh, 14); aCtx.fill();
    eCtx.fillStyle = '#0EA5E9';
    eCtx.beginPath(); eCtx.roundRect(sx + 6, sy + 6, sw - 12, sh - 12, 10); eCtx.fill();

    // Waveform curve
    for (const ctx of [aCtx, eCtx]) {
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = size * 0.015;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const px = sx + 14 + (i / 40) * (sw - 28);
        const py = sy + sh * 0.52 + Math.sin(i * 0.48) * sh * 0.24 * Math.cos(i * 0.14);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Tactile 3x4 scientific keypad buttons
    const gx = size * 0.11, gy = size * 0.50, gw = size * 0.78, gh = size * 0.41;
    const cols = 3, rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = gx + (c / cols) * gw + 6;
        const by = gy + (r / rows) * gh + 6;
        const bw = gw / cols - 12;
        const bh = gh / rows - 12;
        const isAccent = (r === 3 && c === 2) || (r === 0 && c === 2);
        aCtx.fillStyle = isAccent ? '#22D3EE' : '#334155';
        aCtx.beginPath(); aCtx.roundRect(bx, by, bw, bh, 10); aCtx.fill();
        eCtx.fillStyle = isAccent ? '#38BDF8' : '#0EA5E9';
        eCtx.globalAlpha = isAccent ? 0.65 : 0.22;
        eCtx.beginPath(); eCtx.roundRect(bx, by, bw, bh, 10); eCtx.fill();
        eCtx.globalAlpha = 1;
      }
    }
  } else {
    // Glowing Hologram Atom & Molecular Orbital Graphic
    const cx = size * 0.50, cy = size * 0.44, rad = size * 0.26;
    for (const ctx of [aCtx, eCtx]) {
      ctx.strokeStyle = mode === 'dimensional' ? '#BAE6FD' : '#67E8F9';
      ctx.lineWidth = size * 0.016;
      for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, rad, rad * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.055, 0, Math.PI * 2);
      ctx.fill();

      // Side scientific bar readout
      for (let b = 0; b < 4; b++) {
        const bx = size * (0.14 + b * 0.19);
        const bh = size * (0.07 + ((b * 7) % 3) * 0.04);
        ctx.fillStyle = b === 2 && mode === 'dimensional' ? '#FBBF24' : '#38BDF8';
        ctx.fillRect(bx, size * 0.87 - bh, size * 0.12, bh);
      }
    }
  }

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes royal Ultimate scholar trench-coat textures with ornate cobalt-gold borders,
 * geometric diamond filigree, and glowing cyan science-circuit runes.
 */
export function bakeUltimateRoyalCoatTextures(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.58, '#F8FAFC');
  grad.addColorStop(0.84, '#E0F2FE');
  grad.addColorStop(1.0, '#DBEAFE');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  for (let i = 1; i < 8; i++) {
    const px = (i / 8) * size;
    aCtx.strokeStyle = 'rgba(29, 78, 216, 0.14)';
    aCtx.lineWidth = Math.max(1.5, size * 0.004);
    aCtx.beginPath();
    aCtx.moveTo(px, 0);
    aCtx.lineTo(px, size);
    aCtx.stroke();
  }

  // Deep royal-cobalt lower band
  aCtx.fillStyle = '#1E3A8A';
  aCtx.fillRect(0, size * 0.84, size, size * 0.16);

  // Radiant cyan circuit band running inside cobalt hem
  aCtx.fillStyle = '#06B6D4';
  aCtx.fillRect(0, size * 0.895, size, size * 0.036);
  eCtx.fillStyle = '#22D3EE';
  eCtx.fillRect(0, size * 0.895, size, size * 0.036);

  // Gleaming metallic gold upper & lower hem trims
  const goldGrad = aCtx.createLinearGradient(0, size * 0.80, 0, size * 0.99);
  goldGrad.addColorStop(0.0, '#FEF08A');
  goldGrad.addColorStop(0.35, '#F59E0B');
  goldGrad.addColorStop(0.75, '#D97706');
  goldGrad.addColorStop(1.0, '#FDE047');
  aCtx.fillStyle = goldGrad;
  aCtx.fillRect(0, size * 0.808, size, size * 0.034);
  aCtx.fillRect(0, size * 0.962, size, size * 0.038);

  // Ornate gold & glowing cyan diamond filigree motifs along coat skirt
  const motifs = 8;
  for (let i = 0; i < motifs; i++) {
    const cx = ((i + 0.5) / motifs) * size;
    const cy = size * 0.72;
    const dw = size * 0.034;
    const dh = size * 0.056;

    aCtx.strokeStyle = '#F59E0B';
    aCtx.lineWidth = size * 0.009;
    aCtx.beginPath();
    aCtx.moveTo(cx, cy - dh);
    aCtx.lineTo(cx + dw, cy);
    aCtx.lineTo(cx, cy + dh);
    aCtx.lineTo(cx - dw, cy);
    aCtx.closePath();
    aCtx.stroke();

    aCtx.fillStyle = '#38BDF8';
    aCtx.beginPath();
    aCtx.moveTo(cx, cy - dh * 0.52);
    aCtx.lineTo(cx + dw * 0.52, cy);
    aCtx.lineTo(cx, cy + dh * 0.52);
    aCtx.lineTo(cx - dw * 0.52, cy);
    aCtx.closePath();
    aCtx.fill();

    eCtx.fillStyle = '#67E8F9';
    eCtx.beginPath();
    eCtx.moveTo(cx, cy - dh * 0.52);
    eCtx.lineTo(cx + dw * 0.52, cy);
    eCtx.lineTo(cx, cy + dh * 0.52);
    eCtx.lineTo(cx - dw * 0.52, cy);
    eCtx.closePath();
    eCtx.fill();

    aCtx.strokeStyle = 'rgba(14, 165, 233, 0.52)';
    aCtx.lineWidth = size * 0.005;
    aCtx.beginPath();
    aCtx.moveTo(cx, cy - dh - size * 0.01);
    aCtx.lineTo(cx, cy - dh - size * 0.13);
    aCtx.stroke();

    eCtx.strokeStyle = '#0EA5E9';
    eCtx.lineWidth = size * 0.004;
    eCtx.beginPath();
    eCtx.moveTo(cx, cy - dh - size * 0.01);
    eCtx.lineTo(cx, cy - dh - size * 0.11);
    eCtx.stroke();
  }

  // Vertical ornate royal-cobalt & gold front lapel borders
  const bW = size * 0.055;
  for (const bx of [0, size - bW]) {
    aCtx.fillStyle = '#1E3A8A';
    aCtx.fillRect(bx, 0, bW, size);
    const gx = bx === 0 ? bW - size * 0.018 : bx;
    aCtx.fillStyle = '#F59E0B';
    aCtx.fillRect(gx, 0, size * 0.018, size);
    const cx = bx === 0 ? size * 0.018 : size - size * 0.028;
    aCtx.fillStyle = '#38BDF8';
    aCtx.fillRect(cx, size * 0.06, size * 0.010, size * 0.82);
    eCtx.fillStyle = '#38BDF8';
    eCtx.fillRect(cx, size * 0.06, size * 0.010, size * 0.82);
  }

  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, size * 0.808, size, size * 0.034);
  rCtx.fillRect(0, size * 0.962, size, size * 0.038);

  for (let y = 0; y < size; y++) {
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      height[y * size + x] =
        Math.sin(nx * Math.PI * 38) * 0.026 +
        Math.cos(ny * Math.PI * 38) * 0.026 +
        (ny > 0.808 && ny < 0.842 ? 0.14 : 0) +
        (ny > 0.962 ? 0.14 : 0);
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.7);
  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes a transparent glowing cyan/gold arcane-science floor circle texture.
 */
export function bakeUltimateArcaneCircleTexture(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rMax = size * 0.47;

  aCtx.clearRect(0, 0, size, size);

  const glow = aCtx.createRadialGradient(cx, cy, rMax * 0.06, cx, cy, rMax * 0.96);
  glow.addColorStop(0.0, 'rgba(14, 165, 233, 0.08)');
  glow.addColorStop(0.55, 'rgba(6, 182, 212, 0.24)');
  glow.addColorStop(0.76, 'rgba(34, 211, 238, 0.52)');
  glow.addColorStop(0.85, 'rgba(251, 191, 36, 0.62)');
  glow.addColorStop(0.93, 'rgba(14, 165, 233, 0.22)');
  glow.addColorStop(1.0, 'rgba(14, 165, 233, 0.0)');
  aCtx.fillStyle = glow;
  aCtx.beginPath();
  aCtx.arc(cx, cy, rMax, 0, Math.PI * 2);
  aCtx.fill();

  const drawRing = (r: number, lw: number, color: string, dash: number[] = []) => {
    aCtx.save();
    aCtx.strokeStyle = color;
    aCtx.lineWidth = lw;
    aCtx.setLineDash(dash);
    aCtx.beginPath();
    aCtx.arc(cx, cy, r, 0, Math.PI * 2);
    aCtx.stroke();
    aCtx.restore();
  };

  drawRing(rMax * 0.94, size * 0.012, 'rgba(186, 230, 253, 0.95)');
  drawRing(rMax * 0.87, size * 0.014, 'rgba(252, 211, 77, 0.96)');
  drawRing(rMax * 0.78, size * 0.008, 'rgba(103, 232, 249, 0.85)', [size * 0.025, size * 0.014]);
  drawRing(rMax * 0.62, size * 0.009, 'rgba(56, 189, 248, 0.88)');
  drawRing(rMax * 0.38, size * 0.007, 'rgba(252, 211, 77, 0.75)', [size * 0.016, size * 0.012]);

  for (const rot of [0, Math.PI / 6]) {
    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(rot);
    aCtx.strokeStyle = rot === 0 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(253, 224, 71, 0.58)';
    aCtx.lineWidth = size * 0.006;
    aCtx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * rMax * 0.78;
      const py = Math.sin(a) * rMax * 0.78;
      if (i === 0) aCtx.moveTo(px, py);
      else aCtx.lineTo(px, py);
    }
    aCtx.closePath();
    aCtx.stroke();
    aCtx.restore();
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 2 === 0;
    const r0 = rMax * (major ? 0.81 : 0.89);
    const r1 = rMax * 0.94;
    aCtx.strokeStyle = major ? 'rgba(254, 240, 138, 0.95)' : 'rgba(125, 211, 252, 0.82)';
    aCtx.lineWidth = size * (major ? 0.007 : 0.004);
    aCtx.beginPath();
    aCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    aCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    aCtx.stroke();

    if (i % 4 === 0) {
      const nx = cx + Math.cos(a) * rMax * 0.87;
      const ny = cy + Math.sin(a) * rMax * 0.87;
      const sr = size * 0.018;
      aCtx.fillStyle = '#FFFFFF';
      aCtx.beginPath();
      aCtx.moveTo(nx, ny - sr);
      aCtx.lineTo(nx + sr * 0.65, ny);
      aCtx.lineTo(nx, ny + sr);
      aCtx.lineTo(nx - sr * 0.65, ny);
      aCtx.closePath();
      aCtx.fill();
    }
  }

  const map = finalizeTexture(albedoC, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}

/**
 * Bakes a soft luminous celestial cyan-gold aura disc texture for behind Ultimate's shoulders.
 */
export function bakeUltimateHaloDiscTexture(size = 512): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rMax = size * 0.48;

  aCtx.clearRect(0, 0, size, size);

  const radGrad = aCtx.createRadialGradient(cx, cy, rMax * 0.04, cx, cy, rMax);
  radGrad.addColorStop(0.0, 'rgba(224, 242, 254, 0.34)');
  radGrad.addColorStop(0.42, 'rgba(103, 232, 249, 0.22)');
  radGrad.addColorStop(0.72, 'rgba(14, 165, 233, 0.14)');
  radGrad.addColorStop(0.86, 'rgba(251, 191, 36, 0.24)');
  radGrad.addColorStop(0.95, 'rgba(56, 189, 248, 0.06)');
  radGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  aCtx.fillStyle = radGrad;
  aCtx.beginPath();
  aCtx.arc(cx, cy, rMax, 0, Math.PI * 2);
  aCtx.fill();

  aCtx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  aCtx.lineWidth = size * 0.008;
  aCtx.beginPath();
  aCtx.arc(cx, cy, rMax * 0.88, 0, Math.PI * 2);
  aCtx.stroke();

  aCtx.save();
  aCtx.strokeStyle = 'rgba(252, 211, 77, 0.82)';
  aCtx.lineWidth = size * 0.007;
  aCtx.setLineDash([size * 0.032, size * 0.016]);
  aCtx.beginPath();
  aCtx.arc(cx, cy, rMax * 0.78, 0, Math.PI * 2);
  aCtx.stroke();
  aCtx.restore();

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const major = i % 2 === 0;
    const r0 = rMax * (major ? 0.62 : 0.74);
    const r1 = rMax * (major ? 0.96 : 0.88);
    aCtx.strokeStyle = major ? 'rgba(254, 249, 195, 0.82)' : 'rgba(125, 211, 252, 0.58)';
    aCtx.lineWidth = size * (major ? 0.006 : 0.004);
    aCtx.beginPath();
    aCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    aCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    aCtx.stroke();
  }

  for (const rot of [0, Math.PI / 3, -Math.PI / 3]) {
    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.rotate(rot);
    aCtx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
    aCtx.lineWidth = size * 0.005;
    aCtx.beginPath();
    aCtx.ellipse(0, 0, rMax * 0.72, rMax * 0.28, 0, 0, Math.PI * 2);
    aCtx.stroke();
    aCtx.restore();
  }

  const map = finalizeTexture(albedoC, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}

/**
 * Bakes a glowing white-cyan-aqua plasma energy ribbon texture with smooth soft alpha falloff.
 */
export function bakePlasmaRibbonTexture(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  aCtx.clearRect(0, 0, size, size);

  const img = aCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    const across = Math.max(0, 1 - Math.abs(v * 2 - 1));
    const core = Math.pow(across, 3.2);
    const halo = Math.pow(across, 1.15);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const along = Math.pow(Math.sin(u * Math.PI), 0.72);
      const shimmer = 0.85 + 0.15 * Math.sin(u * Math.PI * 12 + v * 6);
      const alpha = Math.min(1, halo * along * shimmer * 0.96);

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, Math.round(6 + core * 185));
      img.data[idx + 1] = Math.min(255, Math.round(182 + core * 73));
      img.data[idx + 2] = Math.min(255, Math.round(245 + core * 10));
      img.data[idx + 3] = Math.round(alpha * 245);
    }
  }
  aCtx.putImageData(img, 0, 0);

  const map = finalizeTexture(albedoC, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}


/**
 * Bakes expressive warm amber-brown glossy anime eagle eyes for Garuda Cilik
 * with crisp espresso upper lash rim, radiant honey-gold lower iris crescent,
 * starburst striations, and double white specular sparkle catchlights.
 */
export function bakeGarudaAmberEyeTextures(size = 512): PbrTextureSet {
  const [albedoC, ctx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);

  // Soft warm sclera with gentle top lid shadow
  const scleraGrad = ctx.createLinearGradient(0, 0, 0, size);
  scleraGrad.addColorStop(0.0, '#E2E8F0');
  scleraGrad.addColorStop(0.28, '#FFFFFF');
  scleraGrad.addColorStop(1.0, '#FFFBEB');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.51;
  const irisR = size * 0.43;

  // Deep espresso outer iris rim
  ctx.fillStyle = '#1E0E08';
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.98, irisR * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rich espresso -> warm amber -> bright golden-honey vertical iris gradient
  const irisGrad = ctx.createLinearGradient(cx, cy - irisR, cx, cy + irisR);
  irisGrad.addColorStop(0.0, '#2B1105');
  irisGrad.addColorStop(0.24, '#78350F');
  irisGrad.addColorStop(0.50, '#D97706');
  irisGrad.addColorStop(0.76, '#F59E0B');
  irisGrad.addColorStop(1.0, '#FEF08A');
  ctx.fillStyle = irisGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.90, irisR * 0.97, 0, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris starburst fibers
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 40; i++) {
    const ang = (i / 40) * Math.PI * 2;
    const len = irisR * (0.64 + (i % 3) * 0.08);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.24)' : 'rgba(69, 26, 3, 0.26)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * irisR * 0.36, Math.sin(ang) * irisR * 0.38);
    ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len * 1.06);
    ctx.stroke();
  }
  ctx.restore();

  // Warm radiant lower-iris bounce crescent
  const bounce = ctx.createRadialGradient(
    cx,
    cy + irisR * 0.48,
    irisR * 0.05,
    cx,
    cy + irisR * 0.42,
    irisR * 0.56,
  );
  bounce.addColorStop(0.0, 'rgba(254, 249, 195, 0.96)');
  bounce.addColorStop(0.55, 'rgba(251, 191, 36, 0.72)');
  bounce.addColorStop(1.0, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = bounce;
  ctx.beginPath();
  ctx.ellipse(cx, cy, irisR * 0.89, irisR * 0.96, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sharp glossy dark pupil
  ctx.fillStyle = '#090504';
  ctx.beginPath();
  ctx.ellipse(cx, cy - irisR * 0.05, irisR * 0.44, irisR * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Double crisp white anime catchlights
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - irisR * 0.30, cy - irisR * 0.34, irisR * 0.23, irisR * 0.25, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + irisR * 0.27, cy + irisR * 0.30, irisR * 0.11, irisR * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - irisR * 0.08, cy + irisR * 0.44, irisR * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Subtle warm amber emissive bounce on lower crescent
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createRadialGradient(cx, cy + irisR * 0.40, irisR * 0.06, cx, cy + irisR * 0.28, irisR * 0.72);
  eGrad.addColorStop(0.0, 'rgba(251, 191, 36, 0.34)');
  eGrad.addColorStop(0.65, 'rgba(217, 119, 6, 0.12)');
  eGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  eCtx.fillStyle = eGrad;
  eCtx.beginPath();
  eCtx.arc(cx, cy, irisR * 0.88, 0, Math.PI * 2);
  eCtx.fill();

  return {
    map: finalizeTexture(albedoC, true),
    emissiveMap: finalizeTexture(emissiveC, true),
  };
}

/**
 * Bakes glossy scarlet-crimson lacquered Nusantara armor plate textures
 * with subtle brushed metallic grain and warm gold edge sheen.
 */
export function bakeGarudaCrimsonArmorTextures(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#7F1D1D');
  grad.addColorStop(0.32, '#B91C1C');
  grad.addColorStop(0.62, '#DC2626');
  grad.addColorStop(0.86, '#991B1B');
  grad.addColorStop(1.0, '#7F1D1D');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Subtle decorative woven Nusantara diamond micro-engraving
  aCtx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
  aCtx.lineWidth = 1.5;
  const step = 32;
  for (let y = 0; y <= size + step; y += step) {
    for (let x = 0; x <= size + step; x += step) {
      aCtx.beginPath();
      aCtx.moveTo(x, y - step * 0.5);
      aCtx.lineTo(x + step * 0.5, y);
      aCtx.lineTo(x, y + step * 0.5);
      aCtx.lineTo(x - step * 0.5, y);
      aCtx.closePath();
      aCtx.stroke();
    }
  }

  const aImg = aCtx.getImageData(0, 0, size, size);
  const rImg = rCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const brush = Math.sin(u * Math.PI * 28 + v * 5) * 0.5 + 0.5;
      const sheen = Math.sin(v * Math.PI * 6) * 0.5 + 0.5;
      const h = brush * 0.4 + sheen * 0.6;
      height[y * size + x] = h;
      const shade = 0.90 + h * 0.14;
      const rv = Math.round((0.20 + (1 - h) * 0.14) * 255);
      const idx = (y * size + x) * 4;
      aImg.data[idx] = Math.min(255, Math.round(aImg.data[idx] * shade));
      aImg.data[idx + 1] = Math.min(255, Math.round(aImg.data[idx + 1] * shade));
      aImg.data[idx + 2] = Math.min(255, Math.round(aImg.data[idx + 2] * shade));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightfieldToNormalCanvas(height, size, 0.85);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}

/**
 * Bakes fiery crimson-red & golden-cream Garuda wing/tail feather textures
 * with crisp central rachis shaft and directional barbule ridges.
 */
export function bakeGarudaFeatherTextures(
  size = 512,
  stops: [string, string, string, string] = ['#7F1D1D', '#B91C1C', '#EF4444', '#FEF3C7'],
): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const [emissiveC, eCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, stops[0]);
  grad.addColorStop(0.45, stops[1]);
  grad.addColorStop(0.80, stops[2]);
  grad.addColorStop(1.0, stops[3]);
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  // Diagonal feather barbules radiating from central rachis
  for (let i = 0; i < 48; i++) {
    const u = (i / 48) * size;
    aCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 247, 237, 0.16)' : 'rgba(69, 10, 10, 0.14)';
    aCtx.lineWidth = 2.2;
    aCtx.beginPath();
    aCtx.moveTo(u, size * 0.5);
    aCtx.lineTo(Math.min(size, u + 42), 0);
    aCtx.moveTo(u, size * 0.5);
    aCtx.lineTo(Math.min(size, u + 42), size);
    aCtx.stroke();
  }

  // Glossy golden-cream central rachis shaft
  aCtx.strokeStyle = 'rgba(254, 243, 199, 0.62)';
  aCtx.lineWidth = 5;
  aCtx.beginPath();
  aCtx.moveTo(0, size * 0.5);
  aCtx.lineTo(size, size * 0.5);
  aCtx.stroke();

  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const dv = Math.abs(y / size - 0.5) * 2;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const barb = Math.sin((u * 40 - dv * 14) * Math.PI) * 0.18;
      const rachis = Math.exp(-Math.pow(dv * 18, 2)) * 0.6;
      height[y * size + x] = barb + rachis;
    }
  }

  // Very subtle warm tip emissive sheen so feather tips read heroically against dark skies
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  const eGrad = eCtx.createLinearGradient(0, 0, size, 0);
  eGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  eGrad.addColorStop(0.75, 'rgba(127, 29, 29, 0.04)');
  eGrad.addColorStop(1.0, 'rgba(220, 38, 38, 0.10)');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  const normalC = heightfieldToNormalCanvas(height, size, 0.72);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
    emissiveMap: finalizeTexture(eCtx.canvas, true),
  };
}

/**
 * Bakes rich golden-yellow-orange eagle beak & scaled talon foot textures.
 */
export function bakeGarudaBeakTalonTextures(size = 256): PbrTextureSet {
  const [albedoC, aCtx] = makeCanvas(size);
  const [roughC, rCtx] = makeCanvas(size);
  const height = new Float32Array(size * size);

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#FEF08A');
  grad.addColorStop(0.38, '#FACC15');
  grad.addColorStop(0.75, '#F59E0B');
  grad.addColorStop(1.0, '#B45309');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const band = Math.sin((y / size) * Math.PI * 14) * 0.14;
    for (let x = 0; x < size; x++) {
      height[y * size + x] = band;
    }
  }
  const normalC = heightfieldToNormalCanvas(height, size, 0.85);
  return {
    map: finalizeTexture(albedoC, true),
    normalMap: finalizeTexture(normalC, false),
    roughnessMap: finalizeTexture(roughC, false),
  };
}


/**
 * Bakes a radiant golden-amber Nusantara solar halo sunburst disc texture
 * fading strictly to alpha=0 before the edge (safe for CircleGeometry on dark podiums).
 */
export function bakeGarudaSolarHaloTexture(size = 512): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  // Soft warm radial solar glow fading cleanly to 0 at r = 0.47 * size
  const rad = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.47);
  rad.addColorStop(0.0, 'rgba(254, 249, 195, 0.72)');
  rad.addColorStop(0.32, 'rgba(251, 191, 36, 0.42)');
  rad.addColorStop(0.62, 'rgba(245, 158, 11, 0.22)');
  rad.addColorStop(0.84, 'rgba(217, 119, 6, 0.08)');
  rad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.47, 0, Math.PI * 2);
  ctx.fill();

  // Crisp double concentric golden sacred rings
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)';
  ctx.lineWidth = size * 0.016;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.415, 0, Math.PI * 2);
  ctx.stroke();

  // 16 subtle golden sunburst rays between inner & outer ring
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 2 === 0 ? size * 0.445 : size * 0.395;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 249, 195, 0.78)' : 'rgba(251, 191, 36, 0.48)';
    ctx.lineWidth = i % 2 === 0 ? size * 0.009 : size * 0.005;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.25, Math.sin(a) * size * 0.25);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  const map = finalizeTexture(c, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}

/**
 * Bakes a sacred golden-crimson Nusantara mandala floor arcane circle texture
 * fading strictly to alpha=0 before the edge (safe for CircleGeometry).
 */
export function bakeGarudaArcaneFloorTexture(size = 512): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.48);
  glow.addColorStop(0.0, 'rgba(251, 191, 36, 0.14)');
  glow.addColorStop(0.60, 'rgba(245, 158, 11, 0.26)');
  glow.addColorStop(0.82, 'rgba(220, 38, 38, 0.14)');
  glow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Concentric geometric rings
  const rings = [
    { r: 0.43, w: 0.015, col: 'rgba(254, 240, 138, 0.92)' },
    { r: 0.37, w: 0.008, col: 'rgba(251, 191, 36, 0.80)' },
    { r: 0.29, w: 0.009, col: 'rgba(245, 158, 11, 0.72)' },
  ];
  for (const rg of rings) {
    ctx.strokeStyle = rg.col;
    ctx.lineWidth = size * rg.w;
    ctx.beginPath();
    ctx.arc(cx, cy, size * rg.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 8-point Nusantara star geometry (two rotated squares)
  ctx.save();
  ctx.translate(cx, cy);
  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.rotate(rot);
    const s = size * 0.265;
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.74)';
    ctx.lineWidth = size * 0.009;
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  // 16 tick glyphs between outer rings
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(239, 68, 68, 0.65)';
    ctx.lineWidth = size * (i % 2 === 0 ? 0.010 : 0.006);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * size * 0.375, Math.sin(a) * size * 0.375);
    ctx.lineTo(Math.cos(a) * size * 0.422, Math.sin(a) * size * 0.422);
    ctx.stroke();
  }
  ctx.restore();

  const map = finalizeTexture(c, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}

/**
 * Bakes a molten golden-amber energy ribbon texture for Ultimate spiraling flame trails.
 */
export function bakeGarudaGoldRibbonTexture(size = 256): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    const dist = Math.abs(v - 0.5) * 2;
    const core = Math.exp(-Math.pow(dist * 3.1, 2));
    const halo = Math.exp(-Math.pow(dist * 1.45, 2));
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const along = Math.pow(Math.sin(u * Math.PI), 0.72);
      const shimmer = 0.84 + 0.16 * Math.sin(u * Math.PI * 10 + v * 5);
      const alpha = Math.min(1, halo * along * shimmer * 0.94);
      const idx = (y * size + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = Math.min(255, Math.round(165 + core * 88));
      img.data[idx + 2] = Math.min(255, Math.round(28 + core * 192));
      img.data[idx + 3] = Math.round(alpha * 240);
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = finalizeTexture(c, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return { map, emissiveMap: map, normalMap: map, roughnessMap: map };
}

// =========================================================================
// RUBAH CENDEKIA (pet_fox_eng) PBR TEXTURE BAKERS
// =========================================================================

export type FoxFurVariant = 'orange' | 'cream' | 'tail' | 'ear_outer' | 'ear_inner';

/**
 * Bakes plush stylized fox fur PBR textures (albedo, normal, roughness) for Rubah Cendekia.
 * Tail variant blends fiery orange base -> scalloped zigzag cream tip along V (0=root, 1=tip).
 */
export function bakeFoxFurTextures(size = 512, variant: FoxFurVariant = 'orange'): PbrTextureSet {
  const [cCol, ctxCol] = makeCanvas(size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  const [cRgh, ctxRgh] = makeCanvas(size);
  const col = ctxCol.createImageData(size, size);
  const rgh = ctxRgh.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let y = 0; y < size; y++) {
    // v = 0 at top of canvas (glTF flipY=false -> UV v=0 root, v=1 tip)
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      // Directional silky fur tuft waves running along V
      // Very soft painterly velvety fur variation (avoids harsh ribbed stripes!)
      const softA = Math.sin(u * Math.PI * 16 + Math.sin(v * Math.PI * 4) * 0.9);
      const softB = Math.cos(u * Math.PI * 32 + v * 8 + hash(Math.floor(u * 12), Math.floor(v * 6)) * 2.5);
      const macro = Math.sin(v * Math.PI) * 0.35 + Math.cos(u * Math.PI * 2) * 0.15;
      const tuft = 0.52 + 0.14 * softA + 0.10 * softB + 0.16 * macro;
      const micro = hash(x, y) * 0.04;
      const f = Math.max(0, Math.min(1, tuft * 0.92 + micro));
      heights[y * size + x] = f;

      let r = 242;
      let g = 112;
      let b = 32;
      let roughVal = 0.78 + (1 - f) * 0.12;

      if (variant === 'orange') {
        // Warm vibrant fox amber-orange with cozy golden tuft sheen
        r = lerp(222, 252, f * 0.85 + 0.15 * Math.sin(v * Math.PI));
        g = lerp(84, 138, f * 0.78 + 0.10 * Math.sin(v * Math.PI));
        b = lerp(18, 48, f * 0.65);
      } else if (variant === 'cream') {
        // Soft fluffy ivory-cream fur
        r = lerp(236, 255, f);
        g = lerp(216, 245, f);
        b = lerp(192, 232, f);
        roughVal = 0.82 + (1 - f) * 0.10;
      } else if (variant === 'tail') {
        // Fiery orange root transitioning across a jagged fluffy zig-zag tuft edge to snowy cream tip
        const zigzag = 0.055 * Math.sin(u * Math.PI * 8) + 0.025 * Math.cos(u * Math.PI * 16);
        const creamBlend = smoothstep(0.56 + zigzag, 0.68 + zigzag, v);
        const orR = lerp(196, 250, f * 0.8 + v * 0.2);
        const orG = lerp(68, 128, f * 0.75 + v * 0.18);
        const orB = lerp(16, 44, f * 0.6);
        const crR = lerp(238, 255, f);
        const crG = lerp(224, 248, f);
        const crB = lerp(206, 238, f);
        r = lerp(orR, crR, creamBlend);
        g = lerp(orG, crG, creamBlend);
        b = lerp(orB, crB, creamBlend);
      } else if (variant === 'ear_outer') {
        // Warm fox orange base blending to rich dark espresso-russet tip
        const tipBlend = smoothstep(0.56, 0.90, v);
        const orR = lerp(216, 250, f);
        const orG = lerp(78, 134, f);
        const orB = lerp(20, 44, f);
        r = lerp(orR, lerp(58, 88, f), tipBlend);
        g = lerp(orG, lerp(28, 44, f), tipBlend);
        b = lerp(orB, lerp(22, 34, f), tipBlend);
      } else if (variant === 'ear_inner') {
        // Warm cream interior fading to soft peach-pink lower hollow
        const pinkBlend = smoothstep(0.10, 0.78, 1 - v);
        r = lerp(255, 245, pinkBlend) * (0.94 + f * 0.06);
        g = lerp(244, 198, pinkBlend) * (0.94 + f * 0.06);
        b = lerp(232, 186, pinkBlend) * (0.94 + f * 0.06);
        roughVal = 0.86;
      }

      const idx = (y * size + x) * 4;
      col.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      col.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      col.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      col.data[idx + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(roughVal * 255)));
      rgh.data[idx] = rv;
      rgh.data[idx + 1] = rv;
      rgh.data[idx + 2] = rv;
      rgh.data[idx + 3] = 255;
    }
  }
  ctxCol.putImageData(col, 0, 0);
  ctxRgh.putImageData(rgh, 0, 0);

  const nrm = ctxNrm.createImageData(size, size);
  const strength = variant === 'ear_inner' ? 0.5 : 0.85;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const yu = Math.max(0, y - 1);
      const yd = Math.min(size - 1, y + 1);
      const dx = (heights[y * size + xl] - heights[y * size + xr]) * strength;
      const dy = (heights[yu * size + x] - heights[yd * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      nrm.data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 3] = 255;
    }
  }
  ctxNrm.putImageData(nrm, 0, 0);

  const map = finalizeTexture(cCol, true);
  const normalMap = finalizeTexture(cNrm, false);
  const roughnessMap = finalizeTexture(cRgh, false);
  if (variant === 'tail' || variant === 'ear_outer' || variant === 'ear_inner') {
    map.wrapT = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.ClampToEdgeWrapping;
    roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  }
  return { map, normalMap, roughnessMap };
}

/**
 * Bakes big glossy expressive dark-chocolate & warm amber anime eyes for Rubah Cendekia.
 * Pair with UV v flip (1.0 - v) so flipY=false puts dark lash shadow on TOP and glowing amber crescent on BOTTOM.
 */
export function bakeFoxEyeTextures(size = 512): PbrTextureSet {
  const [cCol, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rSclera = size * 0.44;

  // Warm clean sclera backdrop
  const scleraGrad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, size * 0.52);
  scleraGrad.addColorStop(0, '#FFFFFF');
  scleraGrad.addColorStop(0.75, '#F9F5F0');
  scleraGrad.addColorStop(1, '#E2D8D0');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  // Outer iris ring (deep warm espresso chocolate)
  const rIris = size * 0.34;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.015, rIris * 0.96, rIris * 1.06, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#24120B';
  ctx.fill();
  ctx.clip();

  // Inner warm chestnut -> bright honey-amber glowing lower crescent
  const irisGrad = ctx.createLinearGradient(cx, cy - rIris, cx, cy + rIris);
  irisGrad.addColorStop(0.0, '#1B0B06');
  irisGrad.addColorStop(0.38, '#4E220D');
  irisGrad.addColorStop(0.68, '#B85418');
  irisGrad.addColorStop(0.88, '#F59E0B');
  irisGrad.addColorStop(1.0, '#FDE047');
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.03, rIris * 0.84, rIris * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Large dark expressive pupil
  ctx.beginPath();
  ctx.ellipse(cx, cy - size * 0.01, rIris * 0.54, rIris * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0D0705';
  ctx.fill();

  // Soft golden inner rim light along lower bottom iris
  ctx.beginPath();
  ctx.ellipse(cx, cy + rIris * 0.52, rIris * 0.58, rIris * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 226, 130, 0.55)';
  ctx.fill();

  // Top soft lash cast shadow
  const topShadow = ctx.createLinearGradient(cx, cy - rIris, cx, cy - rIris * 0.15);
  topShadow.addColorStop(0, 'rgba(18, 8, 4, 0.72)');
  topShadow.addColorStop(1, 'rgba(18, 8, 4, 0.0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(cx - rIris, cy - rIris * 1.15, rIris * 2, rIris * 1.05);

  // Crisp twin cartoon specular sparkles (upper-left big + lower-right dot)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - rIris * 0.34, cy - rIris * 0.32, rIris * 0.24, rIris * 0.20, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + rIris * 0.30, cy + rIris * 0.30, rIris * 0.095, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - rIris * 0.10, cy + rIris * 0.42, rIris * 0.048, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Subtle dark outer limbal ring for pop
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.015, rIris * 0.96, rIris * 1.06, 0, 0, Math.PI * 2);
  ctx.lineWidth = size * 0.018;
  ctx.strokeStyle = '#1E0E08';
  ctx.stroke();

  // Tiny soft upper sclera shadow border
  const rimGrad = ctx.createRadialGradient(cx, cy, rSclera * 0.85, cx, cy, rSclera * 1.2);
  rimGrad.addColorStop(0, 'rgba(255,255,255,0)');
  rimGrad.addColorStop(1, 'rgba(60,30,20,0.22)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, size, size);

  const [cRgh, ctxRgh] = makeCanvas(size);
  ctxRgh.fillStyle = '#181818';
  ctxRgh.fillRect(0, 0, size, size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  ctxNrm.fillStyle = '#8080FF';
  ctxNrm.fillRect(0, 0, size, size);

  const map = finalizeTexture(cCol, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return {
    map,
    normalMap: finalizeTexture(cNrm, false),
    roughnessMap: finalizeTexture(cRgh, false),
  };
}

/**
 * Bakes woven crimson-red cloth PBR texture with delicate golden thread sheen for the fox cub scarf.
 */
export function bakeFoxScarfTextures(size = 256): PbrTextureSet {
  const [cCol, ctxCol] = makeCanvas(size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  const [cRgh, ctxRgh] = makeCanvas(size);
  const col = ctxCol.createImageData(size, size);
  const nrm = ctxNrm.createImageData(size, size);
  const rgh = ctxRgh.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = 0.5 + 0.25 * Math.sin(x * 0.9) * Math.sin(y * 0.9) + 0.25 * Math.cos((x + y) * 0.45);
      const idx = (y * size + x) * 4;
      col.data[idx] = Math.round(178 + weave * 28);
      col.data[idx + 1] = Math.round(22 + weave * 18);
      col.data[idx + 2] = Math.round(26 + weave * 18);
      col.data[idx + 3] = 255;
      nrm.data[idx] = Math.round(128 + Math.cos(x * 0.9) * 18);
      nrm.data[idx + 1] = Math.round(128 + Math.cos(y * 0.9) * 18);
      nrm.data[idx + 2] = 248;
      nrm.data[idx + 3] = 255;
      const rv = Math.round(175 + (1 - weave) * 45);
      rgh.data[idx] = rv;
      rgh.data[idx + 1] = rv;
      rgh.data[idx + 2] = rv;
      rgh.data[idx + 3] = 255;
    }
  }
  ctxCol.putImageData(col, 0, 0);
  ctxNrm.putImageData(nrm, 0, 0);
  ctxRgh.putImageData(rgh, 0, 0);
  return {
    map: finalizeTexture(cCol, true),
    normalMap: finalizeTexture(cNrm, false),
    roughnessMap: finalizeTexture(cRgh, false),
  };
}

export function bakeFoxScholarCapeTextures(size = 512, ornate = false): PbrTextureSet {
  const [cCol, ctxCol] = makeCanvas(size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  const [cRgh, ctxRgh] = makeCanvas(size);

  const grad = ctxCol.createLinearGradient(0, 0, 0, size);
  if (ornate) {
    grad.addColorStop(0.0, '#1E40AF');
    grad.addColorStop(0.45, '#1D4ED8');
    grad.addColorStop(0.85, '#172554');
    grad.addColorStop(1.0, '#312E81');
  } else {
    grad.addColorStop(0.0, '#1D4ED8');
    grad.addColorStop(0.65, '#1E3A8A');
    grad.addColorStop(1.0, '#172554');
  }
  ctxCol.fillStyle = grad;
  ctxCol.fillRect(0, 0, size, size);

  ctxCol.strokeStyle = 'rgba(147, 197, 253, 0.08)';
  ctxCol.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctxCol.beginPath();
    ctxCol.moveTo(0, i);
    ctxCol.lineTo(size, i);
    ctxCol.stroke();
  }

  const borderW = ornate ? size * 0.095 : size * 0.065;
  ctxCol.strokeStyle = ornate ? '#FACC15' : '#EAB308';
  ctxCol.lineWidth = ornate ? 12 : 8;
  ctxCol.strokeRect(borderW * 0.4, borderW * 0.4, size - borderW * 0.8, size - borderW * 0.8);

  ctxCol.strokeStyle = ornate ? '#FDE047' : '#F59E0B';
  ctxCol.lineWidth = ornate ? 4 : 2.5;
  ctxCol.strokeRect(borderW * 0.95, borderW * 0.95, size - borderW * 1.9, size - borderW * 1.9);

  if (ornate) {
    ctxCol.fillStyle = 'rgba(254, 240, 138, 0.78)';
    const pts = [
      [0.24, 0.25], [0.76, 0.24], [0.36, 0.48], [0.64, 0.50],
      [0.22, 0.68], [0.50, 0.72], [0.78, 0.66], [0.50, 0.32],
    ];
    for (const [px, py] of pts) {
      const cx = px * size;
      const cy = py * size;
      ctxCol.beginPath();
      ctxCol.moveTo(cx, cy - 12);
      ctxCol.lineTo(cx + 3.5, cy - 3.5);
      ctxCol.lineTo(cx + 12, cy);
      ctxCol.lineTo(cx + 3.5, cy + 3.5);
      ctxCol.lineTo(cx, cy + 12);
      ctxCol.lineTo(cx - 3.5, cy + 3.5);
      ctxCol.lineTo(cx - 12, cy);
      ctxCol.lineTo(cx - 3.5, cy - 3.5);
      ctxCol.closePath();
      ctxCol.fill();
    }
    ctxCol.strokeStyle = 'rgba(56, 189, 248, 0.7)';
    ctxCol.lineWidth = 3;
    for (let x = size * 0.14; x < size * 0.86; x += size * 0.12) {
      const cy = size * 0.84;
      ctxCol.beginPath();
      ctxCol.moveTo(x, cy - 14);
      ctxCol.lineTo(x + 12, cy);
      ctxCol.lineTo(x, cy + 14);
      ctxCol.lineTo(x - 12, cy);
      ctxCol.closePath();
      ctxCol.stroke();
    }
  }

  const nrm = ctxNrm.createImageData(size, size);
  const rgh = ctxRgh.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const w = Math.sin(x * 0.8) * Math.sin(y * 0.8);
      const idx = (y * size + x) * 4;
      nrm.data[idx] = Math.round(128 + w * 14);
      nrm.data[idx + 1] = Math.round(128 + Math.cos(y * 0.8) * 14);
      nrm.data[idx + 2] = 248;
      nrm.data[idx + 3] = 255;
      const rv = Math.round(158 + (1 - w * 0.5) * 32);
      rgh.data[idx] = rv;
      rgh.data[idx + 1] = rv;
      rgh.data[idx + 2] = rv;
      rgh.data[idx + 3] = 255;
    }
  }
  ctxNrm.putImageData(nrm, 0, 0);
  ctxRgh.putImageData(rgh, 0, 0);

  return {
    map: finalizeTexture(cCol, true),
    normalMap: finalizeTexture(cNrm, false),
    roughnessMap: finalizeTexture(cRgh, false),
  };
}

export function bakeFoxArcaneFloorTexture(size = 512): PbrTextureSet {
  const [c, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  ctx.clearRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.48);
  glow.addColorStop(0.0, 'rgba(254, 240, 138, 0.28)');
  glow.addColorStop(0.45, 'rgba(250, 204, 21, 0.22)');
  glow.addColorStop(0.76, 'rgba(56, 189, 248, 0.24)');
  glow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const rings = [
    { r: 0.45, w: 6, col: 'rgba(253, 224, 71, 0.95)' },
    { r: 0.41, w: 2.5, col: 'rgba(125, 211, 252, 0.85)' },
    { r: 0.34, w: 5, col: 'rgba(250, 204, 21, 0.92)' },
    { r: 0.22, w: 3, col: 'rgba(56, 189, 248, 0.82)' },
  ];
  for (const rg of rings) {
    ctx.strokeStyle = rg.col;
    ctx.lineWidth = rg.w;
    ctx.beginPath();
    ctx.arc(cx, cy, size * rg.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(254, 249, 195, 0.88)';
  ctx.lineWidth = 3.5;
  for (let rot = 0; rot < 2; rot++) {
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + rot * (Math.PI / 4);
      const px = cx + Math.cos(a) * size * 0.41;
      const py = cy + Math.sin(a) * size * 0.41;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI * 2) / 16;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * size * 0.355, cy + Math.sin(a) * size * 0.355);
    ctx.lineTo(cx + Math.cos(a) * size * 0.395, cy + Math.sin(a) * size * 0.395);
    ctx.stroke();
  }

  return { map: finalizeTexture(c, true) };
}

function writeNormalFromHeights(
  ctxNrm: CanvasRenderingContext2D,
  heights: Float32Array,
  size: number,
  strength: number,
): void {
  const nrm = ctxNrm.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const yu = Math.max(0, y - 1);
      const yd = Math.min(size - 1, y + 1);
      const dx = (heights[y * size + xl] - heights[y * size + xr]) * strength;
      const dy = (heights[yu * size + x] - heights[yd * size + x]) * strength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const idx = (y * size + x) * 4;
      nrm.data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      nrm.data[idx + 3] = 255;
    }
  }
  ctxNrm.putImageData(nrm, 0, 0);
}

// =========================================================================
// CITAH LARI (pet_cheetah_pjok) PBR TEXTURE BAKERS — r2 Mockup-Faithful
// =========================================================================

export type CheetahFurVariant = 'golden' | 'cream' | 'tail' | 'ear_outer' | 'ear_inner' | 'head' | 'paw';

/**
 * Bakes sunny golden-orange plush cheetah fur PBR textures (r2):
 * - Cleaner, rounder polka-dot espresso spots (no muddy smudges or stretched smears).
 * - Head variant keeps center-front bridge clean & bright, placing delicate dots gently on upper/side crown.
 * - Paw variant blends sunny golden-orange smoothly down into warm ivory-cream toes (no harsh step line!).
 */
export function bakeCheetahFurTextures(size = 512, variant: CheetahFurVariant = 'golden'): PbrTextureSet {
  const [cCol, ctxCol] = makeCanvas(size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  const [cRgh, ctxRgh] = makeCanvas(size);

  const col = ctxCol.createImageData(size, size);
  const rgh = ctxRgh.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const hash = (a: number, b: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  // Evenly-spaced small crisp round cheetah dots via jittered grid (avoids overlapping blobs!)
  const spots: Array<{ u: number; v: number; ru: number; rv: number; rot: number; strength: number }> = [];
  if (variant === 'golden' || variant === 'tail') {
    const cols = variant === 'golden' ? 9 : 6;
    const rows = variant === 'golden' ? 8 : 4;
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const seed = gy * cols + gx + 1;
        const jx = (hash(seed * 1.9, 3.7) - 0.5) * 0.42;
        const jy = (hash(seed * 2.7, 7.1) - 0.5) * 0.42;
        const u = (gx + 0.5 + jx + cols) % cols / cols;
        const vMax = variant === 'tail' ? 0.40 : 0.94;
        const vMin = variant === 'tail' ? 0.04 : 0.06;
        const v = vMin + ((gy + 0.5 + jy) / rows) * (vMax - vMin);
        const r = variant === 'tail'
          ? 0.024 + hash(seed * 3.1, 1.3) * 0.010
          : 0.021 + hash(seed * 3.1, 1.3) * 0.013;
        const elong = 0.86 + hash(seed * 4.3, 5.9) * 0.28;
        const rot = (hash(seed * 5.7, 2.3) - 0.5) * 0.9;
        spots.push({ u, v, ru: r, rv: r * elong, rot, strength: 0.95 });
      }
    }
  } else if (variant === 'head') {
    // Keep head UV super clean — sparse soft round spots ONLY on upper crown/sides (no forehead smudge!)
    // On SphereGeometry, front face is around u=0.25/0.75 depending on rotation; actual head spots are placed cleanly in 3D on upper/side crown only!
    // Leave base head albedo silky pure sunny golden-orange so zero blurry stretched spots appear between eyes!
  }

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);

      const softA = Math.sin(u * Math.PI * 20 + Math.sin(v * Math.PI * 4) * 0.5);
      const softB = Math.cos(u * Math.PI * 34 + v * 8);
      const tuft = 0.54 + 0.08 * softA + 0.05 * softB;
      const micro = hash(x, y) * 0.025;
      const f = Math.max(0, Math.min(1, tuft * 0.94 + micro));
      heights[y * size + x] = f;

      // Sunny warm marigold-orange base matching concept mockup!
      let r = lerp(236, 255, f);
      let g = lerp(128, 168, f);
      let b = lerp(20, 44, f);
      let roughVal = 0.78 + (1 - f) * 0.08;

      if (variant === 'cream') {
        r = lerp(246, 255, f);
        g = lerp(228, 246, f);
        b = lerp(194, 222, f);
        roughVal = 0.82 + (1 - f) * 0.06;
      } else if (variant === 'ear_inner') {
        r = lerp(242, 255, f * 0.6 + v * 0.4);
        g = lerp(192, 222, f * 0.6 + v * 0.4);
        b = lerp(152, 184, f * 0.6 + v * 0.4);
        roughVal = 0.84 + (1 - f) * 0.06;
      } else if (variant === 'ear_outer') {
        const rimBlend = smoothstep(0.56, 0.86, v);
        r = lerp(r, lerp(52, 74, f), rimBlend);
        g = lerp(g, lerp(30, 46, f), rimBlend);
        b = lerp(b, lerp(18, 28, f), rimBlend);
      } else if (variant === 'paw') {
        // Smooth sunlit golden ankle fading gracefully into plush ivory-cream paw!
        const creamFade = smoothstep(0.42, 0.78, v);
        r = lerp(r, lerp(246, 255, f), creamFade);
        g = lerp(g, lerp(228, 246, f), creamFade);
        b = lerp(b, lerp(194, 222, f), creamFade);
      } else if (variant === 'head') {
        // Subtle sunlit warmth gradient across crown -> cheeks
        const warmth = Math.sin(v * Math.PI);
        r = lerp(236, 255, f * 0.7 + warmth * 0.3);
        g = lerp(128, 168, f * 0.68 + warmth * 0.32);
        b = lerp(20, 44, f * 0.65);
      } else if (variant === 'tail') {
        if (v > 0.42) {
          const bandWave = Math.sin(((v - 0.42) / 0.44) * Math.PI * 6.5);
          const band = smoothstep(0.08, 0.28, bandWave);
          const tipBlack = smoothstep(0.81, 0.87, v) * (1 - smoothstep(0.91, 0.96, v));
          const tipCream = smoothstep(0.90, 0.96, v);
          const dk = Math.max(band * (1 - tipCream), tipBlack);
          r = lerp(r, lerp(38, 56, f), dk * 0.95);
          g = lerp(g, lerp(22, 34, f), dk * 0.95);
          b = lerp(b, lerp(14, 24, f), dk * 0.95);
          r = lerp(r, lerp(246, 255, f), tipCream);
          g = lerp(g, lerp(232, 248, f), tipCream);
          b = lerp(b, lerp(206, 228, f), tipCream);
        }
      }

      if (spots.length > 0) {
        let spotMask = 0;
        for (let s = 0; s < spots.length; s++) {
          const sp = spots[s];
          let du = u - sp.u;
          if (du > 0.5) du -= 1;
          if (du < -0.5) du += 1;
          const dv = v - sp.v;
          if (Math.abs(du) > sp.ru * 1.4 || Math.abs(dv) > sp.rv * 1.4) continue;
          const cr = Math.cos(sp.rot);
          const sr = Math.sin(sp.rot);
          const rx = (du * cr - dv * sr) / sp.ru;
          const ry = (du * sr + dv * cr) / sp.rv;
          const dist = Math.sqrt(rx * rx + ry * ry);
          if (dist < 1.1) {
            const m = (1 - smoothstep(0.72, 1.02, dist)) * sp.strength;
            if (m > spotMask) spotMask = m;
          }
        }
        if (spotMask > 0.001) {
          r = lerp(r, lerp(40, 58, f), spotMask * 0.92);
          g = lerp(g, lerp(24, 36, f), spotMask * 0.92);
          b = lerp(b, lerp(16, 24, f), spotMask * 0.92);
          roughVal = lerp(roughVal, 0.84, spotMask * 0.35);
        }
      }

      const idx = (y * size + x) * 4;
      col.data[idx] = Math.round(Math.max(0, Math.min(255, r)));
      col.data[idx + 1] = Math.round(Math.max(0, Math.min(255, g)));
      col.data[idx + 2] = Math.round(Math.max(0, Math.min(255, b)));
      col.data[idx + 3] = 255;

      const rv = Math.round(Math.max(0, Math.min(255, roughVal * 255)));
      rgh.data[idx] = rv;
      rgh.data[idx + 1] = rv;
      rgh.data[idx + 2] = rv;
      rgh.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(col, 0, 0);
  ctxRgh.putImageData(rgh, 0, 0);
  writeNormalFromHeights(ctxNrm, heights, size, variant === 'ear_inner' ? 0.35 : 0.55);

  const map = finalizeTexture(cCol, true);
  const normalMap = finalizeTexture(cNrm, false);
  const roughnessMap = finalizeTexture(cRgh, false);
  if (variant === 'tail' || variant === 'ear_outer' || variant === 'ear_inner' || variant === 'paw') {
    map.wrapT = THREE.ClampToEdgeWrapping;
    normalMap.wrapT = THREE.ClampToEdgeWrapping;
    roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  }
  return { map, normalMap, roughnessMap };
}

/**
 * Bakes bright, wide, sparkling anime-cub cheetah eyes matching the mockup (r2).
 */
export function bakeCheetahEyeTextures(size = 512): PbrTextureSet {
  const [cCol, ctx] = makeCanvas(size);
  const cx = size * 0.5;
  const cy = size * 0.5;

  const scleraGrad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.52);
  scleraGrad.addColorStop(0, '#FFFFFF');
  scleraGrad.addColorStop(0.80, '#FDFBF7');
  scleraGrad.addColorStop(1, '#ECE3D5');
  ctx.fillStyle = scleraGrad;
  ctx.fillRect(0, 0, size, size);

  const rIris = size * 0.38;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.01, rIris * 0.96, rIris * 1.05, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#1A0D07';
  ctx.fill();
  ctx.clip();

  // Deep espresso upper iris -> rich fiery amber -> luminous warm honey-gold crescent
  const irisGrad = ctx.createLinearGradient(cx, cy - rIris, cx, cy + rIris);
  irisGrad.addColorStop(0.0, '#120804');
  irisGrad.addColorStop(0.32, '#2F1508');
  irisGrad.addColorStop(0.62, '#B45309');
  irisGrad.addColorStop(0.86, '#F59E0B');
  irisGrad.addColorStop(1.0, '#FDE68A');
  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.02, rIris * 0.88, rIris * 0.94, 0, 0, Math.PI * 2);
  ctx.fillStyle = irisGrad;
  ctx.fill();

  // Big glossy rounded pupil
  ctx.beginPath();
  ctx.ellipse(cx, cy - size * 0.01, rIris * 0.56, rIris * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#090402';
  ctx.fill();

  // Glowing lower golden-amber highlight arc
  ctx.beginPath();
  ctx.ellipse(cx, cy + rIris * 0.54, rIris * 0.62, rIris * 0.25, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
  ctx.fill();

  // Big crisp sparkling white catchlights (classic joyful cub look!)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - rIris * 0.34, cy - rIris * 0.30, rIris * 0.26, rIris * 0.23, -0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + rIris * 0.31, cy + rIris * 0.24, rIris * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - rIris * 0.12, cy + rIris * 0.44, rIris * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(cx, cy + size * 0.01, rIris * 0.96, rIris * 1.05, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#140905';
  ctx.lineWidth = size * 0.022;
  ctx.stroke();

  const [cRgh, ctxRgh] = makeCanvas(64);
  ctxRgh.fillStyle = '#161616';
  ctxRgh.fillRect(0, 0, 64, 64);

  return {
    map: finalizeTexture(cCol, true),
    roughnessMap: finalizeTexture(cRgh, false),
  };
}

/**
 * Bakes silky soft crimson bandana cloth fabric with gentle natural drape shading (zero corduroy stripes!).
 */
export function bakeCheetahScarfTextures(size = 256): PbrTextureSet {
  const [cCol, ctxCol] = makeCanvas(size);
  const [cNrm, ctxNrm] = makeCanvas(size);
  const [cRgh, ctxRgh] = makeCanvas(size);

  const col = ctxCol.createImageData(size, size);
  const rgh = ctxRgh.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      // Soft diagonal silk drape crease shading + ultra-subtle woven micro-grain
      const drape = 0.86 + 0.10 * Math.sin(u * Math.PI * 4 + v * Math.PI * 2.5) + 0.04 * Math.cos(u * Math.PI * 10 - v * Math.PI * 4);
      const grain = Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64) * 0.015;
      heights[y * size + x] = 0.5 + (drape - 0.86) * 1.4 + grain;

      // Subtle brighter red highlight along top fold, deeper crimson in crease
      const vShade = 0.90 + 0.12 * Math.sin((1 - v) * Math.PI * 0.75);
      const r = 178 * drape * vShade;
      const g = 14 * drape * vShade;
      const b = 22 * drape * vShade;

      const idx = (y * size + x) * 4;
      col.data[idx] = Math.round(Math.max(0, Math.min(255, r)));
      col.data[idx + 1] = Math.round(Math.max(0, Math.min(255, g)));
      col.data[idx + 2] = Math.round(Math.max(0, Math.min(255, b)));
      col.data[idx + 3] = 255;

      const rv = Math.round((0.68 + (1 - drape) * 0.16) * 255);
      rgh.data[idx] = rv;
      rgh.data[idx + 1] = rv;
      rgh.data[idx + 2] = rv;
      rgh.data[idx + 3] = 255;
    }
  }

  ctxCol.putImageData(col, 0, 0);
  ctxRgh.putImageData(rgh, 0, 0);
  writeNormalFromHeights(ctxNrm, heights, size, 0.28);

  return {
    map: finalizeTexture(cCol, true),
    normalMap: finalizeTexture(cNrm, false),
    roughnessMap: finalizeTexture(cRgh, false),
  };
}

/**
 * Procedural PBR-style textures (canvas-based).
 * Reliable offline / no CORS — NASA-inspired appearance.
 */

import * as THREE from 'three';

const cache = new Map();

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx, size };
}

function noise(ctx, size, alpha = 0.12) {
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // Bias slightly positive so textures stay bright (less muddy black)
    const n = (Math.random() - 0.35) * 255 * alpha;
    d[i] = clampByte(d[i] + n);
    d[i + 1] = clampByte(d[i + 1] + n);
    d[i + 2] = clampByte(d[i + 2] + n);
  }
  ctx.putImageData(img, 0, 0);
}

function clampByte(v) {
  return Math.max(0, Math.min(255, v | 0));
}

function hsl(h, s, l) {
  return `hsl(${h * 360}, ${s * 100}%, ${l * 100}%)`;
}

/** Cratered rocky body (Mercury, Moon) */
export function createRockyTexture(hue = { h: 0.1, s: 0.1, l: 0.5 }, size = 512) {
  const key = `rocky-${hue.h}-${hue.s}-${hue.l}-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size * 0.4, size * 0.35, 0, size * 0.5, size * 0.5, size * 0.7);
  g.addColorStop(0, hsl(hue.h, hue.s, hue.l + 0.1));
  g.addColorStop(1, hsl(hue.h, hue.s, hue.l - 0.15));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 80; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 18;
    const crater = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 0, x, y, r);
    crater.addColorStop(0, `rgba(255,255,255,${0.08 + Math.random() * 0.1})`);
    crater.addColorStop(0.5, `rgba(0,0,0,${0.15 + Math.random() * 0.15})`);
    crater.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crater;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  noise(ctx, size, 0.12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** Earth-like continents + oceans */
export function createEarthTexture(size = 1024) {
  const key = `earth-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);

  // Ocean base
  const ocean = ctx.createLinearGradient(0, 0, 0, size);
  ocean.addColorStop(0, '#0a2a5c');
  ocean.addColorStop(0.5, '#0d4a8c');
  ocean.addColorStop(1, '#0a2a5c');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, size, size);

  // Continents (blob clusters)
  const landColors = ['#2d6a3e', '#3d7a4a', '#5a8f4a', '#8b7355', '#6b8f3a'];
  for (let i = 0; i < 35; i++) {
    const x = Math.random() * size;
    const y = size * 0.15 + Math.random() * size * 0.7;
    const rx = 30 + Math.random() * 90;
    const ry = 20 + Math.random() * 60;
    ctx.fillStyle = landColors[i % landColors.length];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    // wrap seam
    if (x < rx) {
      ctx.beginPath();
      ctx.ellipse(x + size, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (x > size - rx) {
      ctx.beginPath();
      ctx.ellipse(x - size, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ice caps
  const north = ctx.createLinearGradient(0, 0, 0, size * 0.12);
  north.addColorStop(0, 'rgba(240,248,255,0.95)');
  north.addColorStop(1, 'rgba(240,248,255,0)');
  ctx.fillStyle = north;
  ctx.fillRect(0, 0, size, size * 0.12);

  const south = ctx.createLinearGradient(0, size, 0, size * 0.88);
  south.addColorStop(0, 'rgba(240,248,255,0.95)');
  south.addColorStop(1, 'rgba(240,248,255,0)');
  ctx.fillStyle = south;
  ctx.fillRect(0, size * 0.88, size, size * 0.12);

  noise(ctx, size, 0.08);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** Cloud layer */
export function createCloudTexture(size = 1024, density = 0.45) {
  const key = `clouds-${size}-${density}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 200 * density; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 50;
    const a = 0.05 + Math.random() * 0.2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set(key, tex);
  return tex;
}

/** Gas giant with horizontal bands */
export function createGasGiantTexture(hue = { h: 0.08, s: 0.55, l: 0.55 }, size = 1024, redSpot = false) {
  const key = `gas-${hue.h}-${hue.s}-${hue.l}-${size}-${redSpot}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  const bands = 18;
  for (let i = 0; i < bands; i++) {
    const y = (i / bands) * size;
    const h = size / bands + 2;
    const l = hue.l + (Math.sin(i * 1.7) * 0.12) + (Math.random() - 0.5) * 0.04;
    const s = hue.s + (Math.random() - 0.5) * 0.1;
    ctx.fillStyle = hsl(hue.h + (i % 3) * 0.01, s, l);
    ctx.fillRect(0, y, size, h);

    // turbulence streaks
    for (let j = 0; j < 8; j++) {
      const x = Math.random() * size;
      ctx.fillStyle = hsl(hue.h, s * 0.8, l + 0.08);
      ctx.fillRect(x, y + Math.random() * h, 40 + Math.random() * 80, 2 + Math.random() * 4);
    }
  }

  if (redSpot) {
    const sx = size * 0.65;
    const sy = size * 0.55;
    const spot = ctx.createRadialGradient(sx, sy, 0, sx, sy, size * 0.08);
    spot.addColorStop(0, 'rgba(200,80,40,0.85)');
    spot.addColorStop(0.6, 'rgba(180,60,30,0.5)');
    spot.addColorStop(1, 'rgba(180,60,30,0)');
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.ellipse(sx, sy, size * 0.1, size * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  noise(ctx, size, 0.1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** Venus yellowish cloud cover */
export function createVenusTexture(size = 512) {
  const key = `venus-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#e8d5a8');
  g.addColorStop(0.4, '#d4b878');
  g.addColorStop(0.7, '#c9a55a');
  g.addColorStop(1, '#b89540');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 40; i++) {
    const y = Math.random() * size;
    ctx.strokeStyle = `rgba(255,240,200,${0.05 + Math.random() * 0.1})`;
    ctx.lineWidth = 3 + Math.random() * 10;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x < size; x += 20) {
      ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 15);
    }
    ctx.stroke();
  }
  noise(ctx, size, 0.08);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Mars rusty surface */
export function createMarsTexture(size = 512) {
  const key = `mars-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  ctx.fillStyle = '#a33b1a';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 60; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 5 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${140 + Math.random() * 60},${40 + Math.random() * 40},${10},0.5)`);
    g.addColorStop(1, 'rgba(100,30,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Polar caps
  ctx.fillStyle = 'rgba(230,230,240,0.7)';
  ctx.fillRect(0, 0, size, size * 0.06);
  ctx.fillRect(0, size * 0.94, size, size * 0.06);
  noise(ctx, size, 0.12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Sun photosphere */
export function createSunTexture(size = 1024) {
  const key = `sun-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#fffef0');
  g.addColorStop(0.3, '#ffe566');
  g.addColorStop(0.6, '#ffaa22');
  g.addColorStop(1, '#ff6600');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Granulation
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 3 + Math.random() * 12;
    ctx.fillStyle = `rgba(255,${180 + Math.random() * 75},${20 + Math.random() * 40},${0.15 + Math.random() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  noise(ctx, size, 0.15);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

/** Saturn ring texture with gaps (Cassini Division etc.) */
export function createRingTexture(size = 1024) {
  const key = `rings-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy) / (size / 2);
      const i = (y * size + x) * 4;

      if (dist < 0.45 || dist > 0.98) {
        d[i + 3] = 0;
        continue;
      }

      // Gaps
      let alpha = 0.55;
      if (dist > 0.62 && dist < 0.68) alpha = 0.05; // Cassini-ish
      if (dist > 0.78 && dist < 0.8) alpha = 0.08;
      if (dist > 0.5 && dist < 0.53) alpha = 0.12;

      const band = Math.sin(dist * 80) * 0.15 + 0.85;
      const noiseV = Math.random() * 0.15;
      const brightness = (180 + band * 60) * (1 - noiseV);

      d[i] = brightness;
      d[i + 1] = brightness * 0.92;
      d[i + 2] = brightness * 0.75;
      d[i + 3] = alpha * 255 * band;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cache.set(key, tex);
  return tex;
}

/** Simple normal-ish bump from noise (encoded as grayscale normal approximation) */
export function createBumpTexture(size = 256) {
  const key = `bump-${size}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgb(${100 + Math.random() * 80},${100 + Math.random() * 80},255)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  cache.set(key, tex);
  return tex;
}

export function getTextureForBody(id, data) {
  switch (id) {
    case 'sun':
      return createSunTexture(1024);
    case 'earth':
      return createEarthTexture(1024);
    case 'venus':
      return createVenusTexture(512);
    case 'mars':
      return createMarsTexture(512);
    case 'jupiter':
      return createGasGiantTexture(data.textureHue, 1024, true);
    case 'saturn':
      return createGasGiantTexture(data.textureHue || { h: 0.12, s: 0.4, l: 0.65 }, 1024, false);
    case 'uranus':
    case 'neptune':
      return createGasGiantTexture(data.textureHue, 512, false);
    case 'moon':
    case 'mercury':
    default:
      return createRockyTexture(data.textureHue || { h: 0.1, s: 0.1, l: 0.5 }, 512);
  }
}

export function clearTextureCache() {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}

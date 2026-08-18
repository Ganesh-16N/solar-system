/**
 * Full-sky starfield + soft space gradient (no empty black voids).
 */

import * as THREE from 'three';
import { STARFIELD } from '../config/constants.js';
import { randomRange } from '../utils/MathUtils.js';

function starTexture() {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(200,220,255,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

function nebulaTexture(color) {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 14; i++) {
    const x = randomRange(s * 0.15, s * 0.85);
    const y = randomRange(s * 0.15, s * 0.85);
    const r = randomRange(s * 0.12, s * 0.42);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.35 + Math.random() * 0.35;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

/** Soft deep-space gradient so the sky is never pure black */
function createSpaceSkyTexture() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  // Base deep blue-violet
  const base = ctx.createRadialGradient(s * 0.5, s * 0.45, 0, s * 0.5, s * 0.5, s * 0.7);
  base.addColorStop(0, '#0c1430');
  base.addColorStop(0.4, '#080e22');
  base.addColorStop(0.75, '#050812');
  base.addColorStop(1, '#03050c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, s, s);

  // Milky-way soft band
  const band = ctx.createLinearGradient(0, s * 0.35, 0, s * 0.65);
  band.addColorStop(0, 'rgba(40,50,90,0)');
  band.addColorStop(0.5, 'rgba(70,80,140,0.35)');
  band.addColorStop(1, 'rgba(40,50,90,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, s * 0.3, s, s * 0.4);

  // Soft color blooms (distant galaxies)
  const blooms = [
    [0.2, 0.3, 'rgba(80,40,140,0.18)'],
    [0.75, 0.55, 'rgba(40,80,160,0.15)'],
    [0.5, 0.2, 'rgba(120,40,90,0.12)'],
    [0.35, 0.7, 'rgba(30,100,120,0.12)'],
  ];
  for (const [ux, uy, col] of blooms) {
    const g = ctx.createRadialGradient(ux * s, uy * s, 0, ux * s, uy * s, s * 0.25);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }

  // Tiny star dust on the sky map
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const a = 0.15 + Math.random() * 0.55;
    const r = Math.random() < 0.9 ? 0.6 : 1.2;
    ctx.fillStyle = `rgba(220,230,255,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}

export class Starfield {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'starfield';
    this.constellationGroup = new THREE.Group();
    this.constellationGroup.visible = false;
    this.group.add(this.constellationGroup);
    scene.add(this.group);

    this._buildSkyDome();
    this._buildStars();
    this._buildNebulas();
    this._buildMilkyWayBand();
    this._buildConstellations();
  }

  _buildSkyDome() {
    const tex = createSpaceSkyTexture();
    // Also set as scene background for seamless look (no black clear color gaps)
    this.scene.background = tex;

    const geo = new THREE.SphereGeometry(STARFIELD.radius * 1.4, 64, 64);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDome = new THREE.Mesh(geo, mat);
    this.skyDome.frustumCulled = false;
    this.group.add(this.skyDome);
  }

  _buildStars() {
    const count = STARFIELD.count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      // Uniform full sphere — no polar black voids
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      // Slight radius variation for depth (shell thickness)
      const r = STARFIELD.radius * (0.85 + Math.random() * 0.15);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const t = Math.random();
      if (t < 0.55) color.setHSL(0.58, 0.15, 0.9 + Math.random() * 0.1);
      else if (t < 0.8) color.setHSL(0.12, 0.35, 0.9);
      else if (t < 0.93) color.setHSL(0.0, 0.45, 0.88);
      else color.setHSL(0.65, 0.5, 0.95);

      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.2,
      map: starTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });

    this.stars = new THREE.Points(geo, mat);
    this.stars.frustumCulled = false;
    this.group.add(this.stars);

    // Bright foreground sparkles
    const count2 = 12000;
    const pos2 = new Float32Array(count2 * 3);
    for (let i = 0; i < count2; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = STARFIELD.radius * (0.7 + Math.random() * 0.3);
      pos2[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos2[i * 3 + 1] = r * Math.cos(phi);
      pos2[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    const mat2 = new THREE.PointsMaterial({
      size: 1.1,
      color: 0xddeeff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });
    this.stars2 = new THREE.Points(geo2, mat2);
    this.stars2.frustumCulled = false;
    this.group.add(this.stars2);
  }

  _buildNebulas() {
    this.nebulas = [];
    const palette = [
      'rgba(120,70,220,0.55)',
      'rgba(220,50,130,0.5)',
      'rgba(50,110,230,0.55)',
      'rgba(90,210,190,0.45)',
      'rgba(230,110,50,0.4)',
      'rgba(150,50,190,0.5)',
      'rgba(50,190,255,0.45)',
      'rgba(255,90,160,0.4)',
      'rgba(60,40,180,0.5)',
      'rgba(100,200,255,0.4)',
      'rgba(200,80,200,0.4)',
      'rgba(40,160,200,0.45)',
    ];

    for (let i = 0; i < STARFIELD.nebulaCount; i++) {
      const tex = nebulaTexture(palette[i % palette.length]);
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = STARFIELD.radius * 0.6;
      sprite.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) * 0.85,
        r * Math.sin(phi) * Math.sin(theta)
      );
      const sc = 500 + Math.random() * 900;
      sprite.scale.set(sc, sc * (0.55 + Math.random() * 0.5), 1);
      this.group.add(sprite);
      this.nebulas.push(sprite);
    }
  }

  _buildMilkyWayBand() {
    const count = 18000;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = STARFIELD.radius * (0.55 + Math.random() * 0.4);
      // Thin galactic plane with soft thickness
      const y = (Math.random() - 0.5) * 120 * (Math.random() ** 0.5);
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(angle) * r;
      const b = 0.55 + Math.random() * 0.45;
      col[i * 3] = 0.75 * b;
      col[i * 3 + 1] = 0.8 * b;
      col[i * 3 + 2] = 1.0 * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.milkyWay = new THREE.Points(geo, mat);
    this.milkyWay.frustumCulled = false;
    this.group.add(this.milkyWay);
  }

  _buildConstellations() {
    const patterns = [
      [[0.2, 0.3], [0.35, 0.35], [0.5, 0.32], [0.65, 0.38], [0.7, 0.5], [0.85, 0.55], [0.95, 0.45]],
      [[0.1, 0.7], [0.2, 0.5], [0.3, 0.55], [0.25, 0.4], [0.35, 0.35], [0.4, 0.5], [0.45, 0.7]],
      [[0.6, 0.75], [0.7, 0.85], [0.8, 0.75], [0.9, 0.88], [1.0, 0.78]],
      [[0.4, 0.1], [0.45, 0.2], [0.5, 0.1], [0.45, 0.0], [0.55, 0.15]],
    ];

    const mat = new THREE.LineBasicMaterial({
      color: 0x99bbff,
      transparent: true,
      opacity: 0.4,
      fog: false,
    });
    const pointMat = new THREE.PointsMaterial({
      color: 0xcce0ff,
      size: 5,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });

    patterns.forEach((pattern, pi) => {
      const pts = pattern.map(([u, v]) => {
        const theta = u * Math.PI * 2 + pi;
        const phi = 0.35 + v * 1.3;
        const r = STARFIELD.radius * 0.92;
        return new THREE.Vector3(
          r * Math.sin(phi) * Math.cos(theta),
          r * Math.cos(phi),
          r * Math.sin(phi) * Math.sin(theta)
        );
      });
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      this.constellationGroup.add(new THREE.Line(geo, mat));
      this.constellationGroup.add(new THREE.Points(geo, pointMat));
    });
  }

  setVisible(v) {
    this.group.visible = v;
    // Keep a soft background even if star points hidden
    if (this.scene.background && this.scene.background.isTexture) {
      // leave textured background
    } else {
      this.scene.background = v ? this.skyDome?.material?.map : new THREE.Color(0x050814);
    }
  }

  setConstellationsVisible(v) {
    this.constellationGroup.visible = v;
  }

  update(dt) {
    if (this.stars) this.stars.rotation.y += dt * 0.0015;
    if (this.stars2) this.stars2.rotation.y += dt * 0.001;
    if (this.milkyWay) this.milkyWay.rotation.y += dt * 0.0012;
    if (this.skyDome) this.skyDome.rotation.y += dt * 0.0004;
  }
}

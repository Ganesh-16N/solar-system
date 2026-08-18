/**
 * Asteroid belt (Mars–Jupiter) and Kuiper belt particle systems.
 */

import * as THREE from 'three';
import { AU, ASTEROID_BELT, KUIPER_BELT } from '../config/constants.js';
import { randomRange } from '../utils/MathUtils.js';

function rockTexture() {
  const s = 32;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#c8b8a0');
  g.addColorStop(0.5, '#8a7a68');
  g.addColorStop(1, 'rgba(40,30,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

export class ParticleBelt {
  /**
   * @param {object} opts
   * @param {number} opts.innerAU
   * @param {number} opts.outerAU
   * @param {number} opts.count
   * @param {number} [opts.color]
   * @param {number} [opts.size]
   * @param {number} [opts.ySpread]
   * @param {string} [opts.name]
   */
  constructor(opts) {
    this.inner = opts.innerAU * AU;
    this.outer = opts.outerAU * AU;
    this.count = opts.count;
    this.angles = new Float32Array(opts.count);
    this.radii = new Float32Array(opts.count);
    this.speeds = new Float32Array(opts.count);

    const positions = new Float32Array(opts.count * 3);
    const colors = new Float32Array(opts.count * 3);
    const baseColor = new THREE.Color(opts.color || 0xaaa090);
    const ySpread = opts.ySpread ?? 4;

    for (let i = 0; i < opts.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = randomRange(this.inner, this.outer);
      const y = (Math.random() - 0.5) * ySpread;
      this.angles[i] = a;
      this.radii[i] = r;
      // Kepler-ish: faster when closer
      this.speeds[i] = (0.15 + Math.random() * 0.1) / Math.sqrt(r / AU);

      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(a) * r;

      const shade = 0.6 + Math.random() * 0.4;
      colors[i * 3] = baseColor.r * shade;
      colors[i * 3 + 1] = baseColor.g * shade;
      colors[i * 3 + 2] = baseColor.b * shade;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.positions = geo.attributes.position;

    const mat = new THREE.PointsMaterial({
      size: opts.size || 0.6,
      map: rockTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.name = opts.name || 'belt';
    this.points.frustumCulled = true;
  }

  update(daysDelta) {
    const pos = this.positions.array;
    for (let i = 0; i < this.count; i++) {
      this.angles[i] += this.speeds[i] * daysDelta * 0.02;
      const a = this.angles[i];
      const r = this.radii[i];
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    this.positions.needsUpdate = true;
  }

  setVisible(v) {
    this.points.visible = v;
  }
}

export function createAsteroidBelt() {
  return new ParticleBelt({
    ...ASTEROID_BELT,
    color: 0xb0a090,
    size: 0.55,
    ySpread: 3,
    name: 'asteroid-belt',
  });
}

export function createKuiperBelt() {
  return new ParticleBelt({
    ...KUIPER_BELT,
    color: 0x8899bb,
    size: 0.9,
    ySpread: 30,
    name: 'kuiper-belt',
  });
}

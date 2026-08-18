/**
 * Procedural galaxy (multiple morphological types) via GPU point clouds.
 */

import * as THREE from 'three';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getStarSpriteTexture } from '../utils/StarTexture.js';

export class Galaxy {
  /**
   * @param {object} cfg
   */
  constructor(cfg) {
    this.cfg = cfg;
    this.group = new THREE.Group();
    this.group.name = cfg.id || cfg.name || 'galaxy';
    this.rng = new SeededRandom(cfg.seed || 1);
    this.rotationSpeed = cfg.rotation || 0.0005;
    this.opacity = 1;

    if (cfg.position) {
      this.group.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    }

    this.info = {
      id: cfg.id,
      name: cfg.name,
      type: `Galaxy · ${this._typeLabel(cfg.type)}`,
      distance: cfg.distanceLy || '—',
      age: cfg.age || '—',
      radius: cfg.size ? `${(cfg.size * 50).toFixed(0)} kly (scaled)` : '—',
      mass: '10¹⁰–10¹² M☉ (typical)',
      temperature: 'Stellar populations mixed',
      density: cfg.density || 'medium',
      facts: [
        `${cfg.name} is a ${this._typeLabel(cfg.type)} galaxy.`,
        cfg.age ? `Estimated age ${cfg.age}.` : 'Age varies by stellar population.',
        'Rendered with GPU instanced star particles and glowing core.',
      ],
    };

    this._build();
    this.group.userData = {
      isUniverseObject: true,
      objectType: 'galaxy',
      info: this.info,
    };
  }

  _typeLabel(t) {
    const map = {
      spiral: 'Spiral',
      barredSpiral: 'Barred Spiral',
      elliptical: 'Elliptical',
      lenticular: 'Lenticular',
      irregular: 'Irregular',
      ring: 'Ring',
    };
    return map[t] || t;
  }

  _build() {
    const type = this.cfg.type || 'spiral';
    const count = this.cfg.starCount || 40_000;
    const size = (this.cfg.size || 1) * 80_000;
    const col = this.cfg.color || [0.85, 0.88, 1];
    const rng = this.rng;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      let x, y, z;
      const t = i / count;

      if (type === 'spiral' || type === 'barredSpiral') {
        const arms = type === 'barredSpiral' ? 2 : 4;
        const arm = i % arms;
        const r = Math.pow(rng.next(), 0.65) * size;
        const spiral = (r / size) * Math.PI * 2.8 + (arm * Math.PI * 2) / arms;
        const spread = (rng.gaussian(0, 1) * 0.12 + 0.08) * size * (0.3 + r / size);
        const a = spiral + rng.gaussian(0, 0.15);
        x = Math.cos(a) * r + Math.cos(a + Math.PI / 2) * spread * rng.range(-1, 1);
        z = Math.sin(a) * r + Math.sin(a + Math.PI / 2) * spread * rng.range(-1, 1);
        y = rng.gaussian(0, 1) * size * 0.04 * Math.exp(-r / (size * 0.5));

        // Central bar for barred spiral
        if (type === 'barredSpiral' && r < size * 0.25 && rng.bool(0.4)) {
          x = rng.range(-size * 0.22, size * 0.22);
          z = rng.gaussian(0, 1) * size * 0.03;
          y = rng.gaussian(0, 1) * size * 0.02;
        }
      } else if (type === 'elliptical') {
        const u = rng.next();
        const v = rng.next();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const rr = Math.pow(rng.next(), 0.55) * size * 0.7;
        x = rr * Math.sin(phi) * Math.cos(theta);
        y = rr * Math.cos(phi) * 0.55;
        z = rr * Math.sin(phi) * Math.sin(theta) * 0.75;
      } else if (type === 'lenticular') {
        const r = Math.pow(rng.next(), 0.5) * size * 0.6;
        const a = rng.next() * Math.PI * 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        y = rng.gaussian(0, 1) * size * 0.03 * Math.exp(-r / (size * 0.3));
      } else if (type === 'ring') {
        const ringR = size * 0.45;
        const a = rng.next() * Math.PI * 2;
        const r = ringR + rng.gaussian(0, 1) * size * 0.08;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
        y = rng.gaussian(0, 1) * size * 0.02;
        if (rng.bool(0.15)) {
          // Core
          const cr = Math.pow(rng.next(), 0.7) * size * 0.12;
          const ca = rng.next() * Math.PI * 2;
          x = Math.cos(ca) * cr;
          z = Math.sin(ca) * cr;
          y = rng.gaussian(0, 1) * size * 0.02;
        }
      } else {
        // irregular
        const clump = rng.int(0, 4);
        const cx = Math.cos((clump / 5) * Math.PI * 2) * size * 0.25;
        const cz = Math.sin((clump / 5) * Math.PI * 2) * size * 0.25;
        x = cx + rng.gaussian(0, 1) * size * 0.2;
        y = rng.gaussian(0, 1) * size * 0.12;
        z = cz + rng.gaussian(0, 1) * size * 0.2;
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      // Population color mix
      const pop = rng.next();
      if (pop < 0.15) color.setRGB(0.6, 0.7, 1.0);
      else if (pop < 0.4) color.setRGB(col[0], col[1], col[2]);
      else if (pop < 0.7) color.setRGB(1.0, 0.9, 0.75);
      else color.setRGB(1.0, 0.65, 0.4);
      color.multiplyScalar(0.7 + rng.next() * 0.5);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.pointsMat = new THREE.PointsMaterial({
      size: size * 0.0022,
      map: getStarSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });

    this.points = new THREE.Points(geo, this.pointsMat);
    this.points.frustumCulled = true;
    this.group.add(this.points);

    // Glowing core
    const coreSize = size * (type === 'elliptical' ? 0.25 : 0.12);
    const core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getStarSpriteTexture(),
        color: new THREE.Color(col[0], col[1], col[2]),
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    core.scale.set(coreSize, coreSize, 1);
    this.group.add(core);
    this.core = core;

    // Dust lane (spirals)
    if (type === 'spiral' || type === 'barredSpiral') {
      const dustN = Math.floor(count * 0.08);
      const dPos = new Float32Array(dustN * 3);
      for (let i = 0; i < dustN; i++) {
        const r = Math.pow(rng.next(), 0.5) * size * 0.9;
        const a = (r / size) * Math.PI * 3 + rng.next() * 0.5;
        dPos[i * 3] = Math.cos(a) * r;
        dPos[i * 3 + 1] = rng.gaussian(0, 1) * size * 0.015;
        dPos[i * 3 + 2] = Math.sin(a) * r;
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      this.dust = new THREE.Points(
        dGeo,
        new THREE.PointsMaterial({
          size: size * 0.004,
          color: 0x332211,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
          sizeAttenuation: true,
          fog: false,
        })
      );
      this.group.add(this.dust);
    }
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
    if (this.pointsMat) this.pointsMat.opacity = 0.9 * o;
    if (this.core) this.core.material.opacity = 0.75 * o;
    if (this.dust) this.dust.material.opacity = 0.25 * o;
  }

  update(dt) {
    this.group.rotation.y += this.rotationSpeed * dt * 60;
    if (this.dust) this.dust.rotation.y -= this.rotationSpeed * 0.3 * dt * 60;
    if (this.core) {
      const p = 0.95 + 0.05 * Math.sin(performance.now() * 0.001);
      const s = this.core.scale.x;
      this.core.material.opacity = 0.75 * this.opacity * p;
    }
  }
}

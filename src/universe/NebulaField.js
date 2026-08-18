/**
 * Volumetric-style nebulae (sprite shells + particles + soft glow).
 */

import * as THREE from 'three';
import { NEBULA_TYPES } from '../config/universe.js';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getGlowSpriteTexture } from '../utils/StarTexture.js';

const TYPE_COLORS = {
  emission: [0xff3366, 0xff8844, 0xaa44ff],
  reflection: [0x4488ff, 0x66ccff, 0xaaddff],
  planetary: [0x44ffaa, 0x88ffcc, 0x22aaff],
  dark: [0x221811, 0x1a1520, 0x0a080c],
  supernovaRemnant: [0xff6622, 0xffaa44, 0x88aaff],
};

export class NebulaField {
  constructor(scene, count = 20) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'nebulaField';
    scene.add(this.group);

    this.nebulas = [];
    this.opacity = 1;
    this._build(count);
  }

  _build(count) {
    const r = new SeededRandom(0x4eeb01a);

    for (let i = 0; i < count; i++) {
      const type = NEBULA_TYPES[i % NEBULA_TYPES.length];
      const dist = r.range(15_000, 200_000);
      const theta = r.next() * Math.PI * 2;
      const phi = Math.acos(2 * r.next() - 1);
      const pos = new THREE.Vector3(
        dist * Math.sin(phi) * Math.cos(theta),
        dist * Math.cos(phi) * 0.5,
        dist * Math.sin(phi) * Math.sin(theta)
      );
      // Prefer near galactic plane for some
      if (r.bool(0.5)) {
        pos.y *= 0.3;
        pos.x += 95_000 * 0.3;
        pos.z += 35_000 * 0.3;
      }

      const neb = this._createNebula(r, type, pos, i);
      this.nebulas.push(neb);
      this.group.add(neb.group);
    }
  }

  _createNebula(rng, type, position, index) {
    const group = new THREE.Group();
    group.position.copy(position);
    const colors = TYPE_COLORS[type] || TYPE_COLORS.emission;
    const isDark = type === 'dark';
    const scale = rng.range(2000, 9000);

    // Layered soft sprites
    for (let i = 0; i < 5; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowSpriteTexture(),
          color: colors[i % colors.length],
          transparent: true,
          opacity: isDark ? 0.35 : 0.2,
          blending: isDark ? THREE.NormalBlending : THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      sprite.position.set(
        rng.range(-scale * 0.2, scale * 0.2),
        rng.range(-scale * 0.15, scale * 0.15),
        rng.range(-scale * 0.2, scale * 0.2)
      );
      const s = scale * rng.range(0.5, 1.2);
      sprite.scale.set(s, s * rng.range(0.5, 0.9), 1);
      group.add(sprite);
    }

    // Particle gas
    const n = 600;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color(colors[0]);
    for (let i = 0; i < n; i++) {
      const u = rng.next();
      const v = rng.next();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const rr = Math.pow(rng.next(), 0.6) * scale * 0.45;
      pos[i * 3] = rr * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = rr * Math.cos(phi) * 0.6;
      pos[i * 3 + 2] = rr * Math.sin(phi) * Math.sin(theta);
      col[i * 3] = c.r * rng.range(0.5, 1);
      col[i * 3 + 1] = c.g * rng.range(0.5, 1);
      col[i * 3 + 2] = c.b * rng.range(0.5, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const particles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: scale * 0.02,
        vertexColors: true,
        transparent: true,
        opacity: isDark ? 0.25 : 0.55,
        depthWrite: false,
        blending: isDark ? THREE.NormalBlending : THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      })
    );
    group.add(particles);

    const info = {
      id: `nebula-${index}`,
      name: this._name(type, index, rng),
      type: `${this._label(type)} Nebula`,
      distance: 'Interstellar (scaled)',
      facts: this._facts(type),
    };

    group.userData = { isUniverseObject: true, objectType: 'nebula', info };

    return {
      group,
      particles,
      type,
      info,
      phase: rng.next() * Math.PI * 2,
      scale,
    };
  }

  _name(type, i, rng) {
    const names = {
      emission: ['Orion Proxy', 'Lagoon-like', 'Rosette-like', 'Carina-like'],
      reflection: ['Witch Head-like', 'Pleiades Dust', 'Iris-like'],
      planetary: ['Ring-like', 'Helix-like', 'Cat\'s Eye-like'],
      dark: ['Horsehead-like', 'Coal Sack-like', 'Snake-like'],
      supernovaRemnant: ['Crab-like', 'Veil-like', 'Cygnus Loop-like'],
    };
    const list = names[type] || ['Nebula'];
    return `${list[i % list.length]} ${rng.int(1, 99)}`;
  }

  _label(type) {
    const map = {
      emission: 'Emission',
      reflection: 'Reflection',
      planetary: 'Planetary',
      dark: 'Dark',
      supernovaRemnant: 'Supernova Remnant',
    };
    return map[type] || type;
  }

  _facts(type) {
    const f = {
      emission: ['Ionized by hot young stars; glows in Hα and other lines.'],
      reflection: ['Dust reflects light from nearby stars; often blue.'],
      planetary: ['Shells ejected by dying low-mass stars.'],
      dark: ['Dense dust obscures background starlight.'],
      supernovaRemnant: ['Expanding debris and shock from a stellar explosion.'],
    };
    return f[type] || ['Interstellar cloud of gas and dust.'];
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
  }

  update(dt) {
    for (const n of this.nebulas) {
      n.phase += dt * 0.15;
      n.group.rotation.y += dt * 0.02;
      // Pulse particles
      if (n.particles?.material) {
        n.particles.material.opacity = (n.type === 'dark' ? 0.25 : 0.55)
          * this.opacity
          * (0.85 + 0.15 * Math.sin(n.phase));
      }
    }
  }

  getSearchEntries() {
    return this.nebulas.map((n) => ({
      id: n.info.id,
      name: n.info.name,
      category: 'Nebula',
      position: n.group.position.clone(),
      radius: n.scale * 0.5,
      info: n.info,
    }));
  }
}

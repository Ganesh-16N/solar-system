/**
 * Procedural star-system generator (planets, belts, moons, comets).
 * Pure data + lightweight Three.js visualization when loaded near a star.
 */

import * as THREE from 'three';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getTextureForBody } from '../utils/TextureFactory.js';

const PLANET_TYPES = [
  { type: 'rocky', color: 0xb08a6a, weight: 0.35, radius: [0.4, 1.4] },
  { type: 'gasGiant', color: 0xd4a574, weight: 0.2, radius: [2.5, 6], rings: 0.45 },
  { type: 'iceGiant', color: 0x6ab0c8, weight: 0.15, radius: [1.8, 3.2], rings: 0.2 },
  { type: 'ice', color: 0xc8dce8, weight: 0.15, radius: [0.3, 0.9] },
  { type: 'dwarf', color: 0x8a8a9a, weight: 0.1, radius: [0.15, 0.45] },
  { type: 'ocean', color: 0x2a6aaa, weight: 0.05, radius: [0.6, 1.3] },
];

export class StarSystemGenerator {
  /**
   * @param {number|string} seed
   * @param {object} starMeta - spectral data, name, etc.
   */
  static generate(seed, starMeta = {}) {
    const rng = new SeededRandom(typeof seed === 'number' ? seed : 1);
    const planetCount = rng.int(2, 9);
    const planets = [];
    let orbit = rng.range(3, 8);

    for (let i = 0; i < planetCount; i++) {
      const kind = rng.weighted(PLANET_TYPES);
      const radius = rng.range(kind.radius[0], kind.radius[1]);
      orbit += rng.range(2.5, 8) * (1 + radius * 0.15);

      const moons = [];
      const moonN = kind.type === 'gasGiant' || kind.type === 'iceGiant'
        ? rng.int(1, 5)
        : rng.bool(0.35) ? rng.int(1, 2) : 0;

      for (let m = 0; m < moonN; m++) {
        moons.push({
          id: `moon-${i}-${m}`,
          name: `${starMeta.name || 'Star'} ${i + 1}${String.fromCharCode(97 + m)}`,
          orbitRadius: radius * (2.2 + m * 1.1 + rng.range(0, 0.5)),
          radius: radius * rng.range(0.08, 0.22),
          color: 0xaaaaaa,
          period: rng.range(4, 40),
        });
      }

      planets.push({
        id: `planet-${i}`,
        name: `${starMeta.name || 'System'} ${i + 1}`,
        type: kind.type,
        color: kind.color,
        radius,
        orbit,
        eccentricity: rng.range(0, 0.12),
        period: Math.sqrt(orbit ** 3) * rng.range(0.8, 1.2), // rough Kepler
        inclination: rng.range(-0.08, 0.08),
        hasRings: kind.rings ? rng.bool(kind.rings) : false,
        moons,
        temperature: this._planetTemp(kind.type, orbit, starMeta.temp || 5500),
        mass: this._massLabel(kind.type, radius),
        facts: this._facts(kind.type, starMeta),
      });
    }

    const belts = [];
    if (rng.bool(0.7)) {
      belts.push({
        id: 'inner-belt',
        type: 'asteroid',
        inner: planets[0] ? planets[0].orbit * 0.6 : 4,
        outer: planets[0] ? planets[0].orbit * 0.9 : 7,
        count: rng.int(400, 1200),
      });
    }
    if (rng.bool(0.5) && planets.length > 2) {
      const last = planets[planets.length - 1];
      belts.push({
        id: 'outer-belt',
        type: 'kuiper',
        inner: last.orbit * 1.15,
        outer: last.orbit * 1.6,
        count: rng.int(600, 2000),
      });
    }

    const comets = rng.int(0, 3);

    return {
      seed: rng.seed,
      star: starMeta,
      planets,
      belts,
      comets,
      age: `${rng.range(0.5, 12).toFixed(1)} Gyr`,
    };
  }

  static _planetTemp(type, orbit, starTemp) {
    const base = (starTemp / 5500) * (280 / Math.sqrt(orbit / 5));
    if (type === 'gasGiant') return `${Math.round(base * 0.4)} K (cloud tops)`;
    if (type === 'ice' || type === 'iceGiant') return `${Math.round(base * 0.25)} K`;
    return `${Math.round(base)} K`;
  }

  static _massLabel(type, radius) {
    if (type === 'gasGiant') return `${(radius * 40).toFixed(0)} M⊕`;
    if (type === 'iceGiant') return `${(radius * 8).toFixed(1)} M⊕`;
    if (type === 'dwarf') return `${(radius * 0.02).toFixed(3)} M⊕`;
    return `${(radius ** 3 * 0.9).toFixed(2)} M⊕`;
  }

  static _facts(type, star) {
    const facts = {
      rocky: ['Silicate crust with possible tectonic activity.', 'May host liquid water in the habitable zone.'],
      gasGiant: ['Hydrogen-helium envelope with deep metallic hydrogen.', 'Strong magnetosphere likely.'],
      iceGiant: ['Methane-tinted atmosphere over icy mantle.', 'Extreme seasonal winds possible.'],
      ice: ['Volatile-rich surface ices.', 'Thin transient atmosphere when warmed.'],
      dwarf: ['Remnant planetesimal or scattered disk object.', 'Irregular shape likely.'],
      ocean: ['Global ocean under thick atmosphere or ice shell.', 'High interest for habitability studies.'],
    };
    const list = facts[type] || ['Unique exoplanet candidate.'];
    if (star?.name) list.push(`Orbits ${star.name} (${star.spectralClass || 'G'}).`);
    return list;
  }
}

/**
 * Lightweight 3D representation of a procedural system (shown near a star).
 */
export class ProceduralSystemView {
  constructor(systemData, parentGroup) {
    this.data = systemData;
    this.group = new THREE.Group();
    this.group.name = `system-${systemData.seed}`;
    this.bodies = [];
    this._orbitAngles = [];
    parentGroup.add(this.group);
    this._build();
  }

  _build() {
    const { planets, belts } = this.data;

    for (let i = 0; i < planets.length; i++) {
      const p = planets[i];
      const geo = new THREE.SphereGeometry(p.radius * 0.35, 24, 24);
      // Reuse earth-like procedural textures by type mapping
      const texId = p.type === 'gasGiant' ? 'jupiter'
        : p.type === 'iceGiant' ? 'neptune'
        : p.type === 'ice' ? 'uranus'
        : p.type === 'ocean' ? 'earth'
        : 'mars';
      const texData = {
        color: p.color,
        banded: p.type.includes('Giant'),
        textureHue: p.type === 'gasGiant'
          ? { h: 0.08, s: 0.45, l: 0.55 }
          : p.type === 'iceGiant' || p.type === 'ice'
            ? { h: 0.55, s: 0.4, l: 0.55 }
            : { h: 0.05, s: 0.35, l: 0.45 },
      };
      const mat = new THREE.MeshStandardMaterial({
        map: getTextureForBody(texId, texData),
        color: 0xffffff,
        roughness: 0.75,
        metalness: 0.05,
        emissive: new THREE.Color(p.color),
        emissiveIntensity: 0.04,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData = {
        isUniverseObject: true,
        objectType: 'planet',
        info: {
          id: p.id,
          name: p.name,
          type: p.type,
          temperature: p.temperature,
          mass: p.mass,
          radius: `${(p.radius * 6371).toFixed(0)} km (scaled Earth radii)`,
          age: this.data.age,
          facts: p.facts,
        },
      };

      const pivot = new THREE.Group();
      pivot.position.set(0, 0, 0);
      mesh.position.set(p.orbit * 0.8, 0, 0);
      pivot.add(mesh);

      if (p.hasRings) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(p.radius * 0.5, p.radius * 0.95, 48),
          new THREE.MeshBasicMaterial({
            color: 0xccbb99,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
          })
        );
        ring.rotation.x = Math.PI / 2.1;
        mesh.add(ring);
      }

      // Simple moons
      for (const m of p.moons) {
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(m.radius * 0.35, 12, 12),
          new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.9 })
        );
        moonMesh.position.set(m.orbitRadius * 0.35, 0, 0);
        moonMesh.userData = {
          isUniverseObject: true,
          objectType: 'moon',
          info: { id: m.id, name: m.name, type: 'Moon', facts: ['Natural satellite.'] },
        };
        mesh.add(moonMesh);
      }

      // Orbit line
      const curve = new THREE.EllipseCurve(0, 0, p.orbit * 0.8, p.orbit * 0.8, 0, Math.PI * 2, false, 0);
      const pts = curve.getPoints(96).map((v) => new THREE.Vector3(v.x, 0, v.y));
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const orbitLine = new THREE.Line(
        orbitGeo,
        new THREE.LineBasicMaterial({ color: 0x3a5a8c, transparent: true, opacity: 0.35 })
      );
      this.group.add(orbitLine);

      this.group.add(pivot);
      this.bodies.push({ pivot, mesh, data: p, angle: Math.random() * Math.PI * 2 });
    }

    for (const belt of belts || []) {
      this._addBelt(belt);
    }
  }

  _addBelt(belt) {
    const n = Math.min(belt.count, 800);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = belt.inner * 0.8 + Math.random() * (belt.outer - belt.inner) * 0.8;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 0.8;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.15,
        color: belt.type === 'kuiper' ? 0xaaccff : 0xbb9977,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(pts);
  }

  update(daysDelta) {
    for (const b of this.bodies) {
      const period = b.data.period || 100;
      b.angle += (Math.PI * 2 * daysDelta) / period;
      const r = b.data.orbit * 0.8;
      b.mesh.position.set(Math.cos(b.angle) * r, Math.sin(b.angle) * (b.data.inclination || 0) * r, Math.sin(b.angle) * r);
      b.mesh.rotation.y += daysDelta * 0.5;
    }
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
        else o.material.dispose();
      }
    });
    this.group.parent?.remove(this.group);
  }
}

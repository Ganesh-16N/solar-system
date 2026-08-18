/**
 * Supernovae, pulsars, quasars — animated cosmic phenomena.
 */

import * as THREE from 'three';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getGlowSpriteTexture, getStarSpriteTexture } from '../utils/StarTexture.js';

/** Expanding supernova event that can fade into a remnant nebula */
export class SupernovaEvent {
  constructor(position, opts = {}) {
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.age = 0;
    this.lifetime = opts.lifetime || 12;
    this.active = true;
    this.scale0 = opts.scale || 200;

    this.core = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowSpriteTexture(),
        color: 0xffeedd,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.core.scale.set(this.scale0, this.scale0, 1);
    this.group.add(this.core);

    // Shockwave shell
    this.shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0xff8844,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        wireframe: false,
      })
    );
    this.group.add(this.shell);

    // Particle debris
    const n = 500;
    const pos = new Float32Array(n * 3);
    this._vel = [];
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const speed = 50 + Math.random() * 200;
      this._vel.push(dir.multiplyScalar(speed));
      pos[i * 3] = 0;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = 0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.debris = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 8,
        color: 0xffaa66,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(this.debris);

    this.info = {
      id: opts.id || 'supernova',
      name: opts.name || 'Supernova',
      type: 'Supernova',
      facts: [
        'Catastrophic explosion of a massive star or white-dwarf detonation.',
        'Shockwave enriches the ISM with heavy elements.',
        'May leave a neutron star, black hole, or fade into a remnant nebula.',
      ],
    };
  }

  update(dt) {
    if (!this.active) return false;
    this.age += dt;
    const t = this.age / this.lifetime;
    if (t >= 1) {
      this.active = false;
      return false;
    }

    const expand = 1 + t * 40;
    this.shell.scale.setScalar(this.scale0 * 0.02 * expand);
    this.shell.material.opacity = 0.55 * (1 - t);
    this.core.material.opacity = Math.max(0, 1 - t * 1.2);
    this.core.scale.setScalar(this.scale0 * (1 + t * 8));

    const pos = this.debris.geometry.attributes.position;
    for (let i = 0; i < this._vel.length; i++) {
      pos.array[i * 3] += this._vel[i].x * dt;
      pos.array[i * 3 + 1] += this._vel[i].y * dt;
      pos.array[i * 3 + 2] += this._vel[i].z * dt;
    }
    pos.needsUpdate = true;
    this.debris.material.opacity = 1 - t;

    return true;
  }

  dispose() {
    this.group.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.group.parent?.remove(this.group);
  }
}

export class Pulsar {
  constructor(position, opts = {}) {
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.spin = opts.spin || 4;

    // Neutron star core
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(opts.radius || 8, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xaaccff })
    );
    this.group.add(core);

    // Beam cones
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x66aaff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(12, 120, 16, 1, true);
    this.beamA = new THREE.Mesh(beamGeo, beamMat);
    this.beamA.position.y = 60;
    this.beamB = new THREE.Mesh(beamGeo, beamMat.clone());
    this.beamB.position.y = -60;
    this.beamB.rotation.x = Math.PI;
    this.group.add(this.beamA, this.beamB);

    // Pulse particles
    const n = 200;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 200;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 3,
        color: 0x88ccff,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.group.add(this.particles);

    this.info = {
      id: opts.id || 'pulsar',
      name: opts.name || 'Pulsar',
      type: 'Neutron Star · Pulsar',
      facts: [
        'Rapidly rotating neutron star with misaligned magnetic beams.',
        'Emits periodic radio/X-ray pulses as beams sweep past Earth.',
      ],
    };
    this.group.userData = { isUniverseObject: true, objectType: 'pulsar', info: this.info };
  }

  update(dt) {
    this.group.rotation.z += this.spin * dt;
    const pulse = 0.25 + 0.2 * Math.abs(Math.sin(performance.now() * 0.01 * this.spin));
    this.beamA.material.opacity = pulse;
    this.beamB.material.opacity = pulse;
  }
}

export class Quasar {
  constructor(position, opts = {}) {
    this.group = new THREE.Group();
    this.group.position.copy(position);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowSpriteTexture(),
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const s = opts.scale || 80_000;
    glow.scale.set(s, s, 1);
    this.group.add(glow);
    this.glow = glow;

    // Host galaxy hint
    const host = new THREE.Points(
      (() => {
        const n = 3000;
        const p = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.pow(Math.random(), 0.5) * s * 0.4;
          p[i * 3] = Math.cos(a) * r;
          p[i * 3 + 1] = (Math.random() - 0.5) * s * 0.05;
          p[i * 3 + 2] = Math.sin(a) * r;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(p, 3));
        return g;
      })(),
      new THREE.PointsMaterial({
        size: s * 0.01,
        map: getStarSpriteTexture(),
        color: 0xaabbff,
        transparent: true,
        opacity: 0.7,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(host);

    // Jets
    const jetMat = new THREE.MeshBasicMaterial({
      color: 0x88ddff,
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const jetGeo = new THREE.CylinderGeometry(s * 0.01, s * 0.04, s * 1.5, 8, 1, true);
    this.jetA = new THREE.Mesh(jetGeo, jetMat);
    this.jetA.position.y = s * 0.8;
    this.jetB = new THREE.Mesh(jetGeo, jetMat.clone());
    this.jetB.position.y = -s * 0.8;
    this.jetB.rotation.x = Math.PI;
    this.group.add(this.jetA, this.jetB);

    this.info = {
      id: opts.id || 'quasar',
      name: opts.name || 'Quasar',
      type: 'Active Galactic Nucleus · Quasar',
      facts: [
        'Extremely luminous core powered by a supermassive black hole accretion disk.',
        'Can outshine its entire host galaxy; jets span hundreds of kly.',
      ],
    };
    this.group.userData = { isUniverseObject: true, objectType: 'quasar', info: this.info };
  }

  update(dt) {
    const p = 0.85 + 0.15 * Math.sin(performance.now() * 0.002);
    this.glow.material.opacity = p;
    this.group.rotation.y += dt * 0.05;
  }
}

/**
 * Manages random supernova events + fixed pulsars/quasars.
 */
export class PhenomenaManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'phenomena';
    scene.add(this.group);

    this.supernovae = [];
    this.pulsars = [];
    this.quasars = [];
    this._spawnTimer = 8;
    this.opacity = 1;

    this._seedFixed();
  }

  _seedFixed() {
    const rng = new SeededRandom(0x9be201);

    for (let i = 0; i < 6; i++) {
      const dist = rng.range(20_000, 150_000);
      const a = rng.next() * Math.PI * 2;
      const p = new Pulsar(
        new THREE.Vector3(Math.cos(a) * dist, rng.range(-5000, 5000), Math.sin(a) * dist),
        { id: `pulsar-${i}`, name: `Pulsar PSR-${rng.int(1000, 9999)}`, spin: rng.range(2, 8) }
      );
      this.group.add(p.group);
      this.pulsars.push(p);
    }

    for (let i = 0; i < 4; i++) {
      const dist = rng.range(2_000_000, 25_000_000);
      const theta = rng.next() * Math.PI * 2;
      const phi = Math.acos(2 * rng.next() - 1);
      const q = new Quasar(
        new THREE.Vector3(
          dist * Math.sin(phi) * Math.cos(theta),
          dist * Math.cos(phi) * 0.3,
          dist * Math.sin(phi) * Math.sin(theta)
        ),
        { id: `quasar-${i}`, name: `Quasar 3C-${rng.int(100, 999)}`, scale: rng.range(60_000, 150_000) }
      );
      this.group.add(q.group);
      this.quasars.push(q);
    }
  }

  triggerSupernova(position) {
    const sn = new SupernovaEvent(position, {
      id: `sn-${Date.now()}`,
      name: 'Supernova Event',
      scale: 150 + Math.random() * 300,
    });
    this.group.add(sn.group);
    this.supernovae.push(sn);
    return sn;
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
  }

  update(dt, cameraPos) {
    this._spawnTimer -= dt;
    if (this._spawnTimer <= 0) {
      this._spawnTimer = 15 + Math.random() * 25;
      // Spawn somewhere in stellar/galactic shell
      const a = Math.random() * Math.PI * 2;
      const r = 12_000 + Math.random() * 100_000;
      this.triggerSupernova(new THREE.Vector3(Math.cos(a) * r, (Math.random() - 0.5) * 8000, Math.sin(a) * r));
    }

    for (let i = this.supernovae.length - 1; i >= 0; i--) {
      const alive = this.supernovae[i].update(dt);
      if (!alive) {
        this.supernovae[i].dispose();
        this.supernovae.splice(i, 1);
      }
    }
    for (const p of this.pulsars) p.update(dt);
    for (const q of this.quasars) q.update(dt);
  }

  getSearchEntries() {
    const list = [];
    for (const p of this.pulsars) {
      list.push({
        id: p.info.id,
        name: p.info.name,
        category: 'Pulsar',
        position: p.group.position.clone(),
        radius: 50,
        info: p.info,
      });
    }
    for (const q of this.quasars) {
      list.push({
        id: q.info.id,
        name: q.info.name,
        category: 'Quasar',
        position: q.group.position.clone(),
        radius: 40_000,
        info: q.info,
      });
    }
    return list;
  }
}

/**
 * Full Milky Way galaxy with spiral arms, bulge, bar, dust, clusters,
 * Sagittarius A*, and GPU-instanced star field.
 * Solar System remains at origin (Orion Arm).
 */

import * as THREE from 'three';
import { MILKY_WAY } from '../config/universe.js';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getStarSpriteTexture, getGlowSpriteTexture } from '../utils/StarTexture.js';
import { BlackHole } from './BlackHole.js';

export class MilkyWay {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'milkyWay';
    scene.add(this.group);

    this.center = new THREE.Vector3(...MILKY_WAY.centerOffset);
    this.opacity = 1;
    this.clusters = [];
    this.nebulas = [];

    this.info = {
      id: 'milkyway',
      name: 'Milky Way',
      type: 'Galaxy · Barred Spiral (SBbc)',
      distance: 'You are inside it',
      radius: '~100,000 ly diameter',
      mass: '~1.5 × 10¹² M☉',
      age: '~13.6 Gyr',
      temperature: 'Mixed stellar populations',
      facts: [
        'Home galaxy of the Solar System, residing in the Orion–Cygnus Arm.',
        'Hosts a supermassive black hole, Sagittarius A*, at the centre.',
        'Contains hundreds of billions of stars, dust lanes, and star-forming regions.',
      ],
    };

    this._build();
  }

  _build() {
    const rng = new SeededRandom(MILKY_WAY.seed);
    const cx = this.center.x;
    const cy = this.center.y;
    const cz = this.center.z;
    const R = MILKY_WAY.radius;
    const count = MILKY_WAY.starCount;

    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const color = new THREE.Color();

    for (let i = 0; i < count; i++) {
      let x, y, z;
      const roll = rng.next();

      if (roll < 0.12) {
        // Galactic bulge
        const u = rng.next();
        const v = rng.next();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const rr = Math.pow(rng.next(), 0.55) * MILKY_WAY.bulgeRadius;
        x = cx + rr * Math.sin(phi) * Math.cos(theta);
        y = cy + rr * Math.cos(phi) * 0.6;
        z = cz + rr * Math.sin(phi) * Math.sin(theta);
        color.setRGB(1.0, 0.85, 0.55);
      } else if (roll < 0.18) {
        // Central bar
        x = cx + rng.range(-MILKY_WAY.barLength, MILKY_WAY.barLength);
        z = cz + rng.gaussian(0, 1) * 2500;
        y = cy + rng.gaussian(0, 1) * 1200;
        color.setRGB(1.0, 0.9, 0.7);
      } else if (roll < 0.88) {
        // Spiral arms
        const arm = i % MILKY_WAY.armCount;
        const r = Math.pow(rng.next(), 0.7) * R;
        const base = (r / R) * Math.PI * 3.2 + (arm * Math.PI * 2) / MILKY_WAY.armCount;
        const a = base + rng.gaussian(0, 0.12);
        const armWidth = (0.04 + 0.1 * (r / R)) * R;
        const offset = rng.gaussian(0, 1) * armWidth;
        x = cx + Math.cos(a) * r + Math.cos(a + Math.PI / 2) * offset;
        z = cz + Math.sin(a) * r + Math.sin(a + Math.PI / 2) * offset;
        y = cy + rng.gaussian(0, 1) * MILKY_WAY.thickness * Math.exp(-r / (R * 0.55));

        // Population II/I mix
        const pop = rng.next();
        if (pop < 0.2) color.setRGB(0.65, 0.75, 1.0);
        else if (pop < 0.55) color.setRGB(0.95, 0.95, 1.0);
        else if (pop < 0.8) color.setRGB(1.0, 0.92, 0.7);
        else color.setRGB(1.0, 0.55, 0.35);
      } else {
        // Halo / thick disk
        const r = rng.range(R * 0.2, R * 1.1);
        const a = rng.next() * Math.PI * 2;
        x = cx + Math.cos(a) * r;
        z = cz + Math.sin(a) * r;
        y = cy + rng.gaussian(0, 1) * MILKY_WAY.thickness * 2.5;
        color.setRGB(0.9, 0.85, 0.75);
      }

      // Soften density near Solar System so local starfield stays readable
      const solDist = Math.hypot(x, y, z);
      if (solDist < 8000 && rng.bool(0.7)) {
        // skip densifying solar neighborhood
        x += rng.range(-2000, 2000);
        z += rng.range(-2000, 2000);
      }

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const b = 0.55 + rng.next() * 0.55;
      colors[i * 3] = color.r * b;
      colors[i * 3 + 1] = color.g * b;
      colors[i * 3 + 2] = color.b * b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.starsMat = new THREE.PointsMaterial({
      size: 120,
      map: getStarSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      fog: false,
    });

    this.stars = new THREE.Points(geo, this.starsMat);
    this.stars.frustumCulled = false;
    this.group.add(this.stars);

    // Dust clouds along arms
    this._buildDust(rng);
    this._buildCoreGlow();
    this._buildClusters(rng);
    this._buildNebulaRegions(rng);
    this._buildSagA();
  }

  _buildDust(rng) {
    const n = 25_000;
    const pos = new Float32Array(n * 3);
    const cx = this.center.x;
    const cz = this.center.z;
    const R = MILKY_WAY.radius;
    for (let i = 0; i < n; i++) {
      const arm = i % MILKY_WAY.armCount;
      const r = Math.pow(rng.next(), 0.55) * R * 0.95;
      const a = (r / R) * Math.PI * 3.2 + (arm * Math.PI * 2) / MILKY_WAY.armCount + 0.15;
      pos[i * 3] = cx + Math.cos(a) * r + rng.gaussian(0, 1) * 2000;
      pos[i * 3 + 1] = rng.gaussian(0, 1) * 800;
      pos[i * 3 + 2] = cz + Math.sin(a) * r + rng.gaussian(0, 1) * 2000;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMat = new THREE.PointsMaterial({
      size: 280,
      color: 0x3a2818,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      sizeAttenuation: true,
      fog: false,
    });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.group.add(this.dust);
  }

  _buildCoreGlow() {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowSpriteTexture(),
        color: 0xffcc88,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    glow.position.copy(this.center);
    glow.scale.set(25_000, 18_000, 1);
    this.group.add(glow);
    this.coreGlow = glow;

    // Secondary galactic glow
    const glow2 = glow.clone();
    glow2.material = glow.material.clone();
    glow2.material.color.set(0xaa66ff);
    glow2.material.opacity = 0.2;
    glow2.scale.set(50_000, 30_000, 1);
    this.group.add(glow2);
    this.coreGlow2 = glow2;
  }

  _buildClusters(rng) {
    // Globular clusters in halo
    for (let i = 0; i < 24; i++) {
      const a = rng.next() * Math.PI * 2;
      const r = rng.range(MILKY_WAY.radius * 0.3, MILKY_WAY.radius * 1.2);
      const y = rng.gaussian(0, 1) * MILKY_WAY.radius * 0.35;
      const pos = new THREE.Vector3(
        this.center.x + Math.cos(a) * r,
        this.center.y + y,
        this.center.z + Math.sin(a) * r
      );
      const cluster = this._makeCluster(rng, pos, rng.int(400, 1200), 0xffeecc, 900);
      cluster.userData.info = {
        id: `globular-${i}`,
        name: `Globular Cluster NGC-${rng.int(100, 9999)}`,
        type: 'Globular Cluster',
        age: '10–13 Gyr',
        facts: ['Dense ancient star cluster orbiting the galactic halo.'],
      };
      this.clusters.push(cluster);
      this.group.add(cluster);
    }

    // Open clusters in disk
    for (let i = 0; i < 18; i++) {
      const arm = i % MILKY_WAY.armCount;
      const r = rng.range(MILKY_WAY.radius * 0.2, MILKY_WAY.radius * 0.85);
      const a = (r / MILKY_WAY.radius) * Math.PI * 3.2 + (arm * Math.PI * 2) / MILKY_WAY.armCount;
      const pos = new THREE.Vector3(
        this.center.x + Math.cos(a) * r,
        rng.gaussian(0, 1) * 600,
        this.center.z + Math.sin(a) * r
      );
      const cluster = this._makeCluster(rng, pos, rng.int(200, 600), 0xaaccff, 500);
      cluster.userData.info = {
        id: `open-${i}`,
        name: `Open Cluster OC-${rng.int(10, 999)}`,
        type: 'Open Cluster',
        age: `${rng.range(0.01, 2).toFixed(2)} Gyr`,
        facts: ['Young stellar association in the galactic disk.'],
      };
      this.clusters.push(cluster);
      this.group.add(cluster);
    }
  }

  _makeCluster(rng, position, count, tint, scale) {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rng.gaussian(0, 1) * scale;
      pos[i * 3 + 1] = rng.gaussian(0, 1) * scale;
      pos[i * 3 + 2] = rng.gaussian(0, 1) * scale;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 40,
        map: getStarSpriteTexture(),
        color: tint,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      })
    );
    pts.position.copy(position);
    pts.userData = { isUniverseObject: true, objectType: 'cluster' };
    return pts;
  }

  _buildNebulaRegions(rng) {
    const palette = [0xff4488, 0x6644ff, 0x44aaff, 0xff8844, 0x44ffaa];
    for (let i = 0; i < 14; i++) {
      const arm = i % MILKY_WAY.armCount;
      const r = rng.range(MILKY_WAY.radius * 0.25, MILKY_WAY.radius * 0.8);
      const a = (r / MILKY_WAY.radius) * Math.PI * 3.2 + (arm * Math.PI * 2) / MILKY_WAY.armCount;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowSpriteTexture(),
          color: palette[i % palette.length],
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      sprite.position.set(
        this.center.x + Math.cos(a) * r,
        rng.range(-800, 800),
        this.center.z + Math.sin(a) * r
      );
      const sc = rng.range(4000, 12000);
      sprite.scale.set(sc, sc * 0.6, 1);
      sprite.userData = {
        isUniverseObject: true,
        objectType: 'nebula',
        info: {
          id: `mw-nebula-${i}`,
          name: `H II Region ${rng.int(100, 999)}`,
          type: 'Emission Nebula',
          facts: ['Star-forming cloud in a spiral arm of the Milky Way.'],
        },
      };
      this.nebulas.push(sprite);
      this.group.add(sprite);
    }
  }

  _buildSagA() {
    this.sagA = new BlackHole({
      id: 'sgr-a',
      name: 'Sagittarius A*',
      position: this.center.clone(),
      scale: 180,
      mass: MILKY_WAY.sagAMassDisplay,
      age: 'Cosmic',
      distance: '~26,000 ly from Sol (scaled)',
      radiusLabel: 'Event horizon ~12 million km (not to scale)',
      facts: [
        'Supermassive black hole at the centre of the Milky Way.',
        'Mass approximately 4.3 million solar masses.',
        'Imaged by the Event Horizon Telescope collaboration.',
      ],
      jets: true,
    });
    this.group.add(this.sagA.group);
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
    if (this.starsMat) this.starsMat.opacity = 0.85 * o;
    if (this.dustMat) this.dustMat.opacity = 0.22 * o;
    if (this.coreGlow) this.coreGlow.material.opacity = 0.55 * o;
    if (this.coreGlow2) this.coreGlow2.material.opacity = 0.2 * o;
  }

  update(dt) {
    this.group.rotation.y += MILKY_WAY.rotationSpeed * dt;
    // Keep Sgr A fixed relative to galaxy group rotation is fine
    this.sagA?.update(dt);
    if (this.coreGlow) {
      const p = 0.92 + 0.08 * Math.sin(performance.now() * 0.0005);
      this.coreGlow.material.opacity = 0.55 * this.opacity * p;
    }
  }

  getSearchEntries() {
    const entries = [
      {
        id: 'milkyway',
        name: 'Milky Way',
        category: 'Galaxy',
        position: this.center.clone(),
        radius: 20_000,
        info: this.info,
      },
      {
        id: 'sgr-a',
        name: 'Sagittarius A*',
        category: 'Black Hole',
        position: this.center.clone(),
        radius: 400,
        info: this.sagA.info,
      },
    ];
    for (const c of this.clusters) {
      if (c.userData?.info) {
        entries.push({
          id: c.userData.info.id,
          name: c.userData.info.name,
          category: 'Star Cluster',
          position: c.position.clone(),
          radius: 500,
          info: c.userData.info,
        });
      }
    }
    return entries;
  }
}

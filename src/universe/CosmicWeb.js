/**
 * Cosmic web: filaments, superclusters, voids, dark-matter visualization.
 * Also seeds distant galaxy clusters of varied morphologies.
 */

import * as THREE from 'three';
import { COSMIC_WEB, GALAXY_TYPES } from '../config/universe.js';
import { SeededRandom } from '../utils/SeededRandom.js';
import { Galaxy } from './Galaxy.js';
import { getGlowSpriteTexture, getStarSpriteTexture } from '../utils/StarTexture.js';

export class CosmicWeb {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'cosmicWeb';
    scene.add(this.group);

    this.filaments = [];
    this.superclusters = [];
    this.voids = [];
    this.clusterGalaxies = [];
    this.opacity = 1;

    this._build();
  }

  _build() {
    const rng = new SeededRandom(COSMIC_WEB.seed);
    const extent = COSMIC_WEB.extent;

    // Supercluster nodes
    const nodes = [];
    for (let i = 0; i < COSMIC_WEB.superclusterCount; i++) {
      const pos = new THREE.Vector3(
        rng.range(-extent, extent) * 0.7,
        rng.range(-extent, extent) * 0.35,
        rng.range(-extent, extent) * 0.7
      );
      // Keep one node near Local Group
      if (i === 0) pos.set(500_000, 100_000, 200_000);
      nodes.push(pos);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowSpriteTexture(),
          color: new THREE.Color().setHSL(0.6 + rng.range(-0.1, 0.15), 0.5, 0.7),
          transparent: true,
          opacity: 0.35,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      glow.position.copy(pos);
      const sc = rng.range(400_000, 1_200_000);
      glow.scale.set(sc, sc, 1);
      glow.userData = {
        isUniverseObject: true,
        objectType: 'supercluster',
        info: {
          id: `supercluster-${i}`,
          name: i === 0 ? 'Laniakea (scaled proxy)' : `Supercluster SC-${rng.int(100, 999)}`,
          type: 'Galaxy Supercluster',
          mass: '~10¹⁷ M☉',
          age: 'Cosmic',
          facts: [
            'Vast assembly of galaxy clusters bound by gravity and dark matter.',
            'Connected by cosmic filaments across hundreds of millions of light-years.',
          ],
        },
      };
      this.superclusters.push(glow);
      this.group.add(glow);

      // Cluster galaxies around node
      const nGal = rng.int(3, 8);
      for (let g = 0; g < nGal; g++) {
        const offset = new THREE.Vector3(
          rng.gaussian(0, 1) * sc * 0.25,
          rng.gaussian(0, 1) * sc * 0.12,
          rng.gaussian(0, 1) * sc * 0.25
        );
        const galaxy = new Galaxy({
          id: `cluster-gal-${i}-${g}`,
          name: `Cluster Galaxy ${i}-${g}`,
          type: rng.pick(GALAXY_TYPES),
          position: pos.clone().add(offset).toArray(),
          size: rng.range(0.4, 1.4),
          color: [rng.range(0.75, 1), rng.range(0.75, 1), 1],
          starCount: rng.int(8_000, 22_000),
          rotation: rng.range(0.0001, 0.0006),
          age: `${rng.range(5, 13).toFixed(1)} Gyr`,
          distanceLy: 'Cosmological (scaled)',
          seed: rng.fork(`${i}-${g}`).seed,
        });
        this.group.add(galaxy.group);
        this.clusterGalaxies.push(galaxy);
      }
    }

    // Filaments between nodes + random extra filaments
    for (let i = 0; i < nodes.length; i++) {
      const j = (i + 1) % nodes.length;
      this._addFilament(nodes[i], nodes[j], rng, i);
    }
    for (let i = 0; i < COSMIC_WEB.filamentCount - nodes.length; i++) {
      const a = nodes[rng.int(0, nodes.length - 1)];
      const b = new THREE.Vector3(
        rng.range(-extent, extent),
        rng.range(-extent * 0.3, extent * 0.3),
        rng.range(-extent, extent)
      );
      this._addFilament(a, b, rng, 100 + i);
    }

    // Void markers (subtle dark spheres)
    for (let i = 0; i < COSMIC_WEB.voidCount; i++) {
      const pos = new THREE.Vector3(
        rng.range(-extent * 0.8, extent * 0.8),
        rng.range(-extent * 0.3, extent * 0.3),
        rng.range(-extent * 0.8, extent * 0.8)
      );
      const radius = rng.range(800_000, 2_500_000);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 24, 24),
        new THREE.MeshBasicMaterial({
          color: 0x060a14,
          transparent: true,
          opacity: 0.12,
          side: THREE.BackSide,
          depthWrite: false,
        })
      );
      mesh.position.copy(pos);
      mesh.userData = {
        isUniverseObject: true,
        objectType: 'void',
        info: {
          id: `void-${i}`,
          name: `Cosmic Void V-${rng.int(10, 99)}`,
          type: 'Void Region',
          facts: [
            'Underdense region of the cosmic web with few galaxies.',
            'Dominated by dark energy expansion on large scales.',
          ],
        },
      };
      this.voids.push(mesh);
      this.group.add(mesh);
    }

    // Dark matter field — faint large-scale particle haze
    this._buildDarkMatterField(rng, extent);
  }

  _addFilament(from, to, rng, id) {
    const n = COSMIC_WEB.particlePerFilament;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      // Slight curve
      const mid = from.clone().lerp(to, 0.5);
      mid.y += rng.range(-200_000, 200_000);
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      // Quadratic bezier-ish
      const b = from.clone().multiplyScalar((1 - t) * (1 - t))
        .add(mid.clone().multiplyScalar(2 * (1 - t) * t))
        .add(to.clone().multiplyScalar(t * t));
      p.copy(b);
      p.x += rng.gaussian(0, 1) * 80_000 * (0.3 + Math.sin(t * Math.PI));
      p.y += rng.gaussian(0, 1) * 40_000;
      p.z += rng.gaussian(0, 1) * 80_000 * (0.3 + Math.sin(t * Math.PI));
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      const bright = 0.3 + 0.7 * Math.sin(t * Math.PI);
      col[i * 3] = 0.4 * bright;
      col[i * 3 + 1] = 0.55 * bright;
      col[i * 3 + 2] = 1.0 * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 50_000,
        map: getStarSpriteTexture(),
        vertexColors: true,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      })
    );
    pts.userData = {
      isUniverseObject: true,
      objectType: 'filament',
      info: {
        id: `filament-${id}`,
        name: `Cosmic Filament F-${id}`,
        type: 'Dark Matter Filament',
        facts: [
          'Filament of the cosmic web channeling gas and galaxies between nodes.',
          'Primarily dark matter with baryonic gas and galaxy groups.',
        ],
      },
    };
    this.filaments.push(pts);
    this.group.add(pts);

    // Energy flow particles along filament
    const flowN = 80;
    const fPos = new Float32Array(flowN * 3);
    for (let i = 0; i < flowN; i++) {
      const t = i / flowN;
      fPos[i * 3] = THREE.MathUtils.lerp(from.x, to.x, t);
      fPos[i * 3 + 1] = THREE.MathUtils.lerp(from.y, to.y, t);
      fPos[i * 3 + 2] = THREE.MathUtils.lerp(from.z, to.z, t);
    }
    const flowGeo = new THREE.BufferGeometry();
    flowGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const flow = new THREE.Points(
      flowGeo,
      new THREE.PointsMaterial({
        size: 80_000,
        color: 0x66aaff,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
        fog: false,
      })
    );
    flow.userData.flowFrom = from.clone();
    flow.userData.flowTo = to.clone();
    flow.userData.flowPhase = rng.next();
    this.group.add(flow);
    this.filaments.push(flow);
  }

  _buildDarkMatterField(rng, extent) {
    const n = 40_000;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // Bias toward sheet-like distributions
      pos[i * 3] = rng.gaussian(0, 1) * extent * 0.5;
      pos[i * 3 + 1] = rng.gaussian(0, 1) * extent * 0.2;
      pos[i * 3 + 2] = rng.gaussian(0, 1) * extent * 0.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.darkMatter = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 120_000,
        color: 0x223355,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      })
    );
    this.group.add(this.darkMatter);
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
    this.group.traverse((obj) => {
      if (obj.isPoints && obj.material) {
        const base = obj === this.darkMatter ? 0.12 : 0.45;
        obj.material.opacity = base * o;
      }
      if (obj.isSprite && obj.material) {
        obj.material.opacity = 0.35 * o;
      }
      if (obj.isMesh && obj.userData?.objectType === 'void') {
        obj.material.opacity = 0.12 * o;
      }
    });
    for (const g of this.clusterGalaxies) g.setOpacity(o);
  }

  update(dt) {
    for (const g of this.clusterGalaxies) g.update(dt);

    // Animate energy flow along filaments
    for (const f of this.filaments) {
      if (!f.userData.flowFrom) continue;
      const pos = f.geometry.attributes.position;
      const n = pos.count;
      f.userData.flowPhase = (f.userData.flowPhase + dt * 0.05) % 1;
      for (let i = 0; i < n; i++) {
        const t = (i / n + f.userData.flowPhase) % 1;
        pos.setXYZ(
          i,
          THREE.MathUtils.lerp(f.userData.flowFrom.x, f.userData.flowTo.x, t),
          THREE.MathUtils.lerp(f.userData.flowFrom.y, f.userData.flowTo.y, t),
          THREE.MathUtils.lerp(f.userData.flowFrom.z, f.userData.flowTo.z, t)
        );
      }
      pos.needsUpdate = true;
    }
  }

  getSearchEntries() {
    const list = [];
    for (const s of this.superclusters) {
      list.push({
        id: s.userData.info.id,
        name: s.userData.info.name,
        category: 'Supercluster',
        position: s.position.clone(),
        radius: 200_000,
        info: s.userData.info,
      });
    }
    for (const g of this.clusterGalaxies) {
      list.push({
        id: g.info.id,
        name: g.info.name,
        category: 'Galaxy',
        position: g.group.position.clone(),
        radius: 20_000,
        info: g.info,
      });
    }
    return list;
  }
}

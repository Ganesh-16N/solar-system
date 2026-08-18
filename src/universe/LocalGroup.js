/**
 * Local Group: Andromeda, Triangulum, Magellanic Clouds, dwarf galaxies.
 * Milky Way is handled by the dedicated MilkyWay module.
 */

import * as THREE from 'three';
import { LOCAL_GROUP, GALAXY_TYPES } from '../config/universe.js';
import { SeededRandom } from '../utils/SeededRandom.js';
import { Galaxy } from './Galaxy.js';

export class LocalGroup {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'localGroup';
    scene.add(this.group);

    this.galaxies = [];
    this.opacity = 1;
    this._build();
  }

  _build() {
    const rng = new SeededRandom(LOCAL_GROUP.seed);

    for (const cfg of LOCAL_GROUP.galaxies) {
      if (cfg.isPrimary) continue; // Milky Way separate

      const galaxy = new Galaxy({
        ...cfg,
        seed: rng.fork(cfg.id).seed,
        density: rng.pick(['low', 'medium', 'high']),
      });
      this.group.add(galaxy.group);
      this.galaxies.push(galaxy);
    }

    // Extra background galaxies of mixed types (beyond named satellites)
    for (let i = 0; i < 16; i++) {
      const type = rng.pick(GALAXY_TYPES);
      const dist = rng.range(900_000, 3_500_000);
      const theta = rng.next() * Math.PI * 2;
      const phi = Math.acos(2 * rng.next() - 1);
      const galaxy = new Galaxy({
        id: `lg-bg-${i}`,
        name: `Local Field Galaxy ${rng.int(100, 999)}`,
        type,
        position: [
          dist * Math.sin(phi) * Math.cos(theta),
          dist * Math.cos(phi) * 0.4,
          dist * Math.sin(phi) * Math.sin(theta),
        ],
        size: rng.range(0.12, 0.7),
        color: [rng.range(0.7, 1), rng.range(0.7, 1), rng.range(0.8, 1)],
        starCount: rng.int(8_000, 28_000),
        rotation: rng.range(0.0002, 0.001),
        age: `${rng.range(2, 13).toFixed(1)} Gyr`,
        distanceLy: `${(dist / 800).toFixed(1)} Mly (scaled)`,
        seed: rng.fork(i).seed,
      });
      this.group.add(galaxy.group);
      this.galaxies.push(galaxy);
    }

    // Subtle relative motion paths (visualized as very slow drift)
    this._velocities = this.galaxies.map(() => ({
      y: rng.range(-20, 20),
      spin: rng.range(0.0001, 0.0004),
    }));
  }

  setOpacity(o) {
    this.opacity = o;
    this.group.visible = o > 0.02;
    for (const g of this.galaxies) g.setOpacity(o);
  }

  update(dt) {
    for (let i = 0; i < this.galaxies.length; i++) {
      const g = this.galaxies[i];
      g.update(dt);
      // Slow orbital drift of satellites around MW origin region
      const v = this._velocities[i];
      g.group.position.y += Math.sin(performance.now() * 0.00005 + i) * v.y * dt * 0.01;
    }
  }

  getSearchEntries() {
    return this.galaxies.map((g) => ({
      id: g.info.id,
      name: g.info.name,
      category: 'Galaxy',
      position: g.group.position.clone(),
      radius: (g.cfg.size || 1) * 15_000,
      info: g.info,
    }));
  }
}

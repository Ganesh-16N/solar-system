/**
 * Determines active scale level(s) from camera distance and drives
 * smooth cross-fades between layers (no loading screens).
 */

import { SCALE_LEVELS } from '../config/universe.js';
import { smoothstep } from '../utils/MathUtils.js';

export class ScaleManager {
  constructor() {
    this.distance = 0;
    this.level = SCALE_LEVELS.SOLAR;
    this.levelId = 'solar';
    /** Per-layer opacity 0–1 for smooth blending */
    this.weights = {
      solar: 1,
      stellar: 0,
      galactic: 0,
      localGroup: 0,
      cluster: 0,
      cosmic: 0,
    };
  }

  update(cameraPosition) {
    this.distance = cameraPosition.length();
    this.level = this._resolveLevel(this.distance);
    this.levelId = this.level.id;
    this._updateWeights(this.distance);
    return this;
  }

  _resolveLevel(d) {
    if (d < SCALE_LEVELS.SOLAR.max) return SCALE_LEVELS.SOLAR;
    if (d < SCALE_LEVELS.STELLAR.max) return SCALE_LEVELS.STELLAR;
    if (d < SCALE_LEVELS.GALACTIC.max) return SCALE_LEVELS.GALACTIC;
    if (d < SCALE_LEVELS.LOCAL_GROUP.max) return SCALE_LEVELS.LOCAL_GROUP;
    if (d < SCALE_LEVELS.CLUSTER.max) return SCALE_LEVELS.CLUSTER;
    return SCALE_LEVELS.COSMIC;
  }

  _updateWeights(d) {
    // Soft ramps so layers overlap during transitions
    this.weights.solar = 1 - smoothstep(1_500, 6_000, d);
    this.weights.stellar = smoothstep(2_000, 5_000, d) * (1 - smoothstep(50_000, 120_000, d));
    this.weights.galactic = smoothstep(30_000, 70_000, d) * (1 - smoothstep(400_000, 900_000, d));
    this.weights.localGroup = smoothstep(250_000, 500_000, d) * (1 - smoothstep(3_000_000, 6_000_000, d));
    this.weights.cluster = smoothstep(1_500_000, 3_000_000, d) * (1 - smoothstep(15_000_000, 25_000_000, d));
    this.weights.cosmic = smoothstep(8_000_000, 14_000_000, d);
  }

  /** Human-readable scale label for HUD */
  getLabel() {
    return this.level.name;
  }

  /** Approximate scientific distance caption */
  getDistanceCaption() {
    const d = this.distance;
    if (d < 500) return `${(d / 50).toFixed(2)} AU (scene)`;
    if (d < 10_000) return 'Inner stellar neighborhood';
    if (d < 80_000) return 'Nearby stars · tens of light-years (scaled)';
    if (d < 500_000) return 'Milky Way · kiloparsec scale';
    if (d < 4_000_000) return 'Local Group · megaparsec approach';
    if (d < 20_000_000) return 'Galaxy clusters · large-scale structure';
    return 'Cosmic web · observable-universe hierarchy';
  }
}

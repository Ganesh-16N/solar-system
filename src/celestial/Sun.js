/**
 * The Sun — bright emissive core (no shadow-casting artifacts).
 */

import * as THREE from 'three';
import { CelestialBody } from './CelestialBody.js';

export class Sun extends CelestialBody {
  constructor(data) {
    super(data);
    this._addLight();
  }

  _addLight() {
    // Main sun light — no shadows (point-light cube shadows cause black patches)
    this.light = new THREE.PointLight(0xfff2d6, 4.5, 0, 0.22);
    this.light.castShadow = false;
    this.group.add(this.light);

    // Cool fill so night sides of planets stay readable (not pure black)
    this.ambientBoost = new THREE.PointLight(0x6688cc, 0.35, 0, 0);
    this.group.add(this.ambientBoost);
  }

  update(daysDelta, elapsedDays) {
    super.update(daysDelta, elapsedDays);
  }

  setIntensity(v) {
    if (this.light) this.light.intensity = v;
  }
}

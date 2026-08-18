/**
 * Simulation time — pause, scale, delta accumulation.
 */

import { BASE_DAY_PER_SECOND } from '../config/constants.js';

export class TimeController {
  constructor() {
    this.paused = false;
    this.scale = 1; // multiplier on base day rate
    this.elapsedDays = 0;
    this.realDelta = 0;
    this._last = performance.now();
  }

  /** Map UI slider 0–100 → exponential-ish scale */
  setScaleFromSlider(value) {
    // 0 = paused-ish slow, 20 ≈ 1×, 100 ≈ very fast
    if (value <= 0) {
      this.scale = 0;
      return;
    }
    this.scale = Math.pow(value / 20, 2.2);
  }

  getScaleLabel() {
    if (this.scale === 0) return '0×';
    if (this.scale < 0.1) return `${this.scale.toFixed(2)}×`;
    if (this.scale < 10) return `${this.scale.toFixed(1)}×`;
    return `${Math.round(this.scale)}×`;
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
  }

  /**
   * Call once per frame.
   * @returns {{ dt: number, daysDelta: number, elapsedDays: number }}
   */
  update() {
    const now = performance.now();
    let dt = (now - this._last) / 1000;
    this._last = now;
    // Clamp huge spikes (tab switch)
    dt = Math.min(dt, 0.1);
    this.realDelta = dt;

    let daysDelta = 0;
    if (!this.paused && this.scale > 0) {
      daysDelta = dt * BASE_DAY_PER_SECOND * this.scale;
      this.elapsedDays += daysDelta;
    }

    return { dt, daysDelta, elapsedDays: this.elapsedDays };
  }
}

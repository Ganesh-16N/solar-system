/**
 * Shooting stars + occasional meteor showers.
 */

import * as THREE from 'three';
import { randomRange } from '../utils/MathUtils.js';

export class MeteorSystem {
  constructor(scene) {
    this.scene = scene;
    this.meteors = [];
    this.timer = 0;
    this.showerMode = false;
    this.showerTimer = 0;
  }

  spawn(shower = false) {
    const start = new THREE.Vector3(
      randomRange(-400, 400),
      randomRange(80, 250),
      randomRange(-400, 400)
    );
    const dir = new THREE.Vector3(
      randomRange(-1, 1),
      randomRange(-0.8, -0.2),
      randomRange(-1, 1)
    ).normalize();

    const length = shower ? randomRange(8, 20) : randomRange(5, 14);
    const positions = new Float32Array([
      0, 0, 0,
      dir.x * length, dir.y * length, dir.z * length,
    ]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: shower ? 0xaaddff : 0xffeebb,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    const line = new THREE.Line(geo, mat);
    line.position.copy(start);
    this.scene.add(line);

    this.meteors.push({
      line,
      dir,
      speed: randomRange(80, 180),
      life: randomRange(0.6, 1.4),
      maxLife: 1.2,
    });
  }

  triggerShower(duration = 8) {
    this.showerMode = true;
    this.showerTimer = duration;
  }

  update(dt) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.spawn(this.showerMode);
      this.timer = this.showerMode ? randomRange(0.05, 0.15) : randomRange(2, 6);
    }

    if (this.showerMode) {
      this.showerTimer -= dt;
      if (this.showerTimer <= 0) this.showerMode = false;
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.life -= dt;
      m.line.position.addScaledVector(m.dir, m.speed * dt);
      m.line.material.opacity = Math.max(0, m.life / m.maxLife);
      if (m.life <= 0) {
        this.scene.remove(m.line);
        m.line.geometry.dispose();
        m.line.material.dispose();
        this.meteors.splice(i, 1);
      }
    }
  }
}

/**
 * Occasional comets with glowing tails.
 */

import * as THREE from 'three';
import { AU } from '../config/constants.js';
import { randomRange } from '../utils/MathUtils.js';

export class CometSystem {
  constructor(scene, count = 3) {
    this.scene = scene;
    this.comets = [];
    for (let i = 0; i < count; i++) {
      this.comets.push(this._spawn(true));
    }
  }

  _spawn(initial = false) {
    const group = new THREE.Group();

    // Nucleus
    const nucleus = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 12, 12),
      new THREE.MeshStandardMaterial({
        color: 0xccddee,
        emissive: 0x446688,
        emissiveIntensity: 0.5,
        roughness: 0.6,
      })
    );
    group.add(nucleus);

    // Tail particles
    const tailCount = 200;
    const positions = new Float32Array(tailCount * 3);
    for (let i = 0; i < tailCount; i++) {
      positions[i * 3] = -i * 0.15 + (Math.random() - 0.5) * 0.2;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.15 * (i * 0.02);
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.15 * (i * 0.02);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x88ccff,
      size: 0.4,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const tail = new THREE.Points(geo, mat);
    group.add(tail);

    // Dust tail (warmer)
    const dustMat = new THREE.PointsMaterial({
      color: 0xffcc88,
      size: 0.3,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dust = new THREE.Points(geo.clone(), dustMat);
    dust.rotation.y = 0.15;
    group.add(dust);

    const perihelion = randomRange(0.5, 3) * AU;
    const aphelion = randomRange(20, 45) * AU;
    const semiMajor = (perihelion + aphelion) / 2;
    const ecc = (aphelion - perihelion) / (aphelion + perihelion);
    const inclination = randomRange(-0.4, 0.4);
    const angle = initial ? Math.random() * Math.PI * 2 : 0;
    const speed = randomRange(0.3, 0.8);

    this.scene.add(group);

    return {
      group,
      nucleus,
      tail,
      dust,
      semiMajor,
      ecc,
      inclination,
      angle,
      speed,
      life: randomRange(80, 200),
    };
  }

  update(daysDelta) {
    for (let i = 0; i < this.comets.length; i++) {
      const c = this.comets[i];
      c.angle += (c.speed * daysDelta * 0.08) / Math.sqrt(c.semiMajor / AU);
      c.life -= daysDelta * 0.1;

      const r = (c.semiMajor * (1 - c.ecc * c.ecc)) / (1 + c.ecc * Math.cos(c.angle));
      const x = r * Math.cos(c.angle);
      const z = r * Math.sin(c.angle);
      const y = Math.sin(c.angle) * c.inclination * r * 0.15;
      c.group.position.set(x, y, z);

      // Point tail away from sun (origin)
      c.group.lookAt(0, 0, 0);
      c.group.rotateY(Math.PI);

      // Scale tail by proximity to sun
      const proxim = Math.max(0.3, Math.min(2, (5 * AU) / (r + 1)));
      c.tail.scale.set(proxim, proxim, proxim);
      c.dust.scale.set(proxim * 0.8, proxim * 0.8, proxim * 0.8);

      if (c.life <= 0 || r > 60 * AU) {
        this.scene.remove(c.group);
        this.comets[i] = this._spawn(false);
      }
    }
  }
}

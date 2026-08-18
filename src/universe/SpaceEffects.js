/**
 * Interstellar dust, cosmic radiation, solar wind, space fog, meteor fields.
 */

import * as THREE from 'three';
import { getStarSpriteTexture } from '../utils/StarTexture.js';

export class SpaceEffects {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'spaceEffects';
    scene.add(this.group);

    this._buildDust();
    this._buildRadiation();
    this._buildMeteorField();
    this._buildGasClouds();
  }

  _buildDust() {
    const n = 8000;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 500 + Math.random() * 80_000;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) * 0.4;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 15,
        color: 0x886655,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        fog: false,
      })
    );
    this.group.add(this.dust);
  }

  _buildRadiation() {
    const n = 2000;
    const pos = new Float32Array(n * 3);
    this._radVel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 2000;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 2000;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2000;
      this._radVel.push(new THREE.Vector3(
        (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 40
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.radiation = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 2,
        color: 0xaaffcc,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(this.radiation);
  }

  _buildMeteorField() {
    const n = 1200;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 80 + Math.random() * 600;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.meteors = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 1.2,
        color: 0xccbbaa,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(this.meteors);
  }

  _buildGasClouds() {
    this.gasClouds = [];
    for (let i = 0; i < 8; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getStarSpriteTexture(),
          color: new THREE.Color().setHSL(0.55 + Math.random() * 0.2, 0.4, 0.5),
          transparent: true,
          opacity: 0.08,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const r = 3000 + Math.random() * 40_000;
      const a = Math.random() * Math.PI * 2;
      sprite.position.set(Math.cos(a) * r, (Math.random() - 0.5) * 5000, Math.sin(a) * r);
      const s = 2000 + Math.random() * 6000;
      sprite.scale.set(s, s * 0.6, 1);
      this.gasClouds.push(sprite);
      this.group.add(sprite);
    }
  }

  /**
   * @param {number} dt
   * @param {THREE.Vector3} cameraPos
   * @param {number} solarWeight - 1 near solar system
   */
  update(dt, cameraPos, solarWeight = 1) {
    // Dust drifts slowly
    if (this.dust) this.dust.rotation.y += dt * 0.002;

    // Radiation follows camera (cosmic ray visual)
    if (this.radiation) {
      this.radiation.position.copy(cameraPos);
      const pos = this.radiation.geometry.attributes.position;
      for (let i = 0; i < this._radVel.length; i++) {
        pos.array[i * 3] += this._radVel[i].x * dt;
        pos.array[i * 3 + 1] += this._radVel[i].y * dt;
        pos.array[i * 3 + 2] += this._radVel[i].z * dt;
        // Respawn in box
        if (Math.abs(pos.array[i * 3]) > 1000) pos.array[i * 3] *= -0.5;
        if (Math.abs(pos.array[i * 3 + 1]) > 1000) pos.array[i * 3 + 1] *= -0.5;
        if (Math.abs(pos.array[i * 3 + 2]) > 1000) pos.array[i * 3 + 2] *= -0.5;
      }
      pos.needsUpdate = true;
      this.radiation.material.opacity = 0.15 + 0.25 * (1 - solarWeight);
    }

    if (this.meteors) {
      this.meteors.rotation.y += dt * 0.01;
      this.meteors.material.opacity = 0.6 * solarWeight;
    }

    for (const g of this.gasClouds) {
      g.material.opacity = 0.06 + 0.04 * Math.sin(performance.now() * 0.0003 + g.position.x);
    }
  }
}

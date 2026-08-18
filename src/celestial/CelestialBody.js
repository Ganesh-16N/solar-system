/**
 * Base class for planets, moons, and the Sun.
 */

import * as THREE from 'three';
import { AU } from '../config/constants.js';
import { degToRad, ellipticalPosition } from '../utils/MathUtils.js';
import { getTextureForBody, createCloudTexture, createRingTexture } from '../utils/TextureFactory.js';

export class CelestialBody {
  /**
   * @param {object} data - planet config
   * @param {object} options
   */
  constructor(data, options = {}) {
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.isSun = data.id === 'sun';
    this.scaleMode = options.scaleMode || 'educational';

    this.group = new THREE.Group();
    this.group.name = data.id;
    this.group.userData = { bodyId: data.id, isCelestial: true };

    this.mesh = null;
    this.cloudMesh = null;
    this.atmosphereMesh = null;
    this.ringMesh = null;
    this.orbitLine = null;
    this.moons = [];

    this.orbitAngle = Math.random() * Math.PI * 2;
    this.rotationAngle = 0;
    this.semiMajor = (data.distanceAU || 0) * AU;
    this.eccentricity = data.eccentricity || 0;

    this._build();
  }

  _build() {
    const radius = this._getRadius();
    const segs = this.isSun ? 64 : radius > 4 ? 64 : 48;

    const geometry = new THREE.SphereGeometry(radius, segs, segs);
    const texture = getTextureForBody(this.id, this.data);

    let material;
    if (this.isSun) {
      material = new THREE.MeshBasicMaterial({
        map: texture,
        color: 0xffffff,
      });
    } else {
      // Slight emissive lift prevents pure-black night sides (fills look natural)
      const emissive = new THREE.Color(this.data.color || 0x444444);
      material = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: this.data.banded ? 0.65 : 0.78,
        metalness: 0.02,
        color: 0xffffff,
        emissive,
        emissiveIntensity: 0.06,
        envMapIntensity: 0.4,
      });
    }

    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.userData = { bodyId: this.id, isCelestial: true };

    // LOD proxy for distant bodies
    this.lod = new THREE.LOD();
    this.lod.addLevel(this.mesh, 0);

    const lowGeo = new THREE.SphereGeometry(radius, 16, 16);
    const lowMat = material.clone();
    const lowMesh = new THREE.Mesh(lowGeo, lowMat);
    lowMesh.castShadow = false;
    lowMesh.receiveShadow = false;
    lowMesh.userData = { bodyId: this.id, isCelestial: true };
    this.lod.addLevel(lowMesh, radius * 80);

    this.group.add(this.lod);

    if (this.data.hasClouds) {
      this._addClouds(radius);
    }
    if (this.data.hasAtmosphere) {
      this._addAtmosphere(radius);
    }
    if (this.data.hasRings) {
      this._addRings(radius);
    }

    // Axial tilt applied to whole spinning group
    this.spinGroup = new THREE.Group();
    // Reparent mesh into spin group for cleaner rotation
    this.group.remove(this.lod);
    this.spinGroup.add(this.lod);
    if (this.cloudMesh) this.spinGroup.add(this.cloudMesh);
    if (this.atmosphereMesh) this.spinGroup.add(this.atmosphereMesh);
    if (this.ringMesh) this.spinGroup.add(this.ringMesh);
    this.spinGroup.rotation.z = degToRad(this.data.axialTilt || 0);
    this.group.add(this.spinGroup);

    // Ice giants / gas giants get a bit more self-glow for readability
    if (!this.isSun && material.emissive) {
      if (this.id === 'uranus' || this.id === 'neptune') {
        material.emissiveIntensity = 0.12;
      } else if (this.data.banded) {
        material.emissiveIntensity = 0.08;
      }
    }
  }

  _getRadius() {
    if (this.scaleMode === 'real' && this.data.realRadiusKm && !this.isSun) {
      // Extremely small at true scale relative to AU — boost slightly for visibility
      const earthR = 6371;
      return Math.max(0.15, (this.data.realRadiusKm / earthR) * 0.4);
    }
    return this.data.radius;
  }

  _addClouds(radius) {
    const geo = new THREE.SphereGeometry(radius * 1.015, 48, 48);
    const map = createCloudTexture(1024, this.data.cloudOpacity || 0.4);
    const mat = new THREE.MeshStandardMaterial({
      map,
      transparent: true,
      opacity: this.data.cloudOpacity || 0.4,
      depthWrite: false,
      roughness: 1,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.03,
    });
    this.cloudMesh = new THREE.Mesh(geo, mat);
    this.cloudMesh.castShadow = false;
  }

  _addAtmosphere(radius) {
    const geo = new THREE.SphereGeometry(radius * 1.06, 48, 48);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        glowColor: { value: new THREE.Color(0x5eb8ff) },
        coef: { value: 0.55 },
        power: { value: 2.8 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPosition.xyz);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        uniform float coef;
        uniform float power;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          // Fresnel rim — clamp avoids NaN black patches from pow(negative)
          float fresnel = pow(coef * (1.0 - max(dot(vNormal, vViewDir), 0.0)), power);
          fresnel = clamp(fresnel, 0.0, 1.0);
          gl_FragColor = vec4(glowColor, fresnel * 0.65);
        }
      `,
    });
    this.atmosphereMesh = new THREE.Mesh(geo, mat);
  }

  _addRings(radius) {
    const inner = radius * (this.data.ringInner || 1.4);
    const outer = radius * (this.data.ringOuter || 2.4);
    const geo = new THREE.RingGeometry(inner, outer, 128);
    // UV fix for ring texture
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      uv.setXY(i, (v3.length() - inner) / (outer - inner), 0.5);
    }

    const map = createRingTexture(1024);
    const mat = new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      color: this.data.ringColor || 0xffffff,
      opacity: 0.92,
    });
    this.ringMesh = new THREE.Mesh(geo, mat);
    this.ringMesh.rotation.x = Math.PI / 2;
  }

  createOrbitLine(color = 0x3a5a8c) {
    if (this.semiMajor <= 0) return null;

    const points = [];
    const segments = 256;
    const e = this.eccentricity;
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const p = ellipticalPosition(this.semiMajor, e, a);
      points.push(new THREE.Vector3(p.x, 0, p.z));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.orbitLine = new THREE.Line(geo, mat);
    this.orbitLine.frustumCulled = true;
    return this.orbitLine;
  }

  /**
   * @param {number} daysDelta
   * @param {number} elapsedDays
   */
  update(daysDelta, elapsedDays) {
    // Orbital motion
    if (this.data.orbitPeriodDays > 0 && this.semiMajor > 0) {
      const angularSpeed = (Math.PI * 2) / this.data.orbitPeriodDays;
      this.orbitAngle += angularSpeed * daysDelta;
      const p = ellipticalPosition(this.semiMajor, this.eccentricity, this.orbitAngle);
      this.group.position.set(p.x, 0, p.z);
    }

    // Axial rotation (hours → fraction of day)
    if (this.data.rotationPeriodHours) {
      const hoursPerDay = 24;
      const rotationsPerDay = hoursPerDay / Math.abs(this.data.rotationPeriodHours);
      const dir = this.data.rotationPeriodHours < 0 ? -1 : 1;
      this.rotationAngle += dir * rotationsPerDay * daysDelta * Math.PI * 2;
      if (this.spinGroup) {
        this.spinGroup.rotation.y = this.rotationAngle;
      }
    }

    // Animated clouds
    if (this.cloudMesh) {
      this.cloudMesh.rotation.y += daysDelta * 0.15;
    }
  }

  setScaleMode(mode) {
    this.scaleMode = mode;
    // Rebuild radius is complex mid-flight; scale the spin group instead
    const edu = this.data.radius;
    const target = this._getRadius();
    const s = target / edu;
    if (this.spinGroup) this.spinGroup.scale.setScalar(mode === 'real' ? s : 1);

    if (mode === 'real') {
      this.semiMajor = (this.data.distanceAU || 0) * AU * 4; // still compressed AU
    } else {
      this.semiMajor = (this.data.distanceAU || 0) * AU;
    }
  }

  getWorldPosition(target = new THREE.Vector3()) {
    return this.group.getWorldPosition(target);
  }

  getRadius() {
    return this._getRadius() * (this.spinGroup?.scale.x || 1);
  }

  setVisible(v) {
    this.group.visible = v;
  }

  dispose() {
    this.group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

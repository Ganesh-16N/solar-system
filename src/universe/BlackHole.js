/**
 * Realistic black hole: event horizon, accretion disk, photon ring, jets.
 */

import * as THREE from 'three';

const diskVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const diskFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uHot;
  uniform vec3 uCool;
  varying vec2 vUv;
  varying vec3 vPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec2 c = vUv - 0.5;
    float r = length(c) * 2.0;
    float angle = atan(c.y, c.x);

    // Keplerian-ish spiral brightness
    float spiral = sin(angle * 3.0 - r * 8.0 + uTime * 2.0) * 0.5 + 0.5;
    float noise = hash(vec2(angle * 4.0, r * 10.0 - uTime));
    float ring = smoothstep(0.15, 0.35, r) * (1.0 - smoothstep(0.75, 1.0, r));
    float heat = pow(1.0 - r, 1.5) * spiral * (0.7 + 0.3 * noise);
    vec3 col = mix(uCool, uHot, heat + spiral * 0.2);
    float alpha = ring * (0.45 + heat * 0.55);
    // Doppler boost hint
    float doppler = 0.85 + 0.15 * cos(angle - uTime);
    col *= doppler;
    gl_FragColor = vec4(col, alpha);
  }
`;

export class BlackHole {
  /**
   * @param {object} opts
   * @param {THREE.Vector3} opts.position
   * @param {number} opts.scale
   * @param {string} opts.name
   * @param {boolean} opts.jets
   */
  constructor(opts = {}) {
    this.group = new THREE.Group();
    this.group.name = opts.name || 'blackhole';
    this.scale = opts.scale || 1;
    this.group.scale.setScalar(this.scale);

    if (opts.position) this.group.position.copy(opts.position);

    this.info = {
      id: opts.id || 'blackhole',
      name: opts.name || 'Black Hole',
      type: 'Black Hole',
      mass: opts.mass || '—',
      temperature: 'Horizon: ~0 K (Hawking temp negligible)',
      age: opts.age || '—',
      distance: opts.distance || '—',
      radius: opts.radiusLabel || 'Schwarzschild radius (scaled)',
      facts: opts.facts || [
        'Extreme spacetime curvature prevents light escape inside the horizon.',
        'Accretion disk radiates X-rays from infalling plasma.',
        'Photon ring forms from light bent nearly 360°.',
      ],
    };

    this._build(opts.jets !== false);
    this.group.userData = {
      isUniverseObject: true,
      objectType: 'blackHole',
      info: this.info,
    };
  }

  _build(withJets) {
    // Event horizon
    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    this.group.add(horizon);

    // Photon ring
    const photon = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.04, 12, 80),
      new THREE.MeshBasicMaterial({
        color: 0xffeebb,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    photon.rotation.x = Math.PI / 2;
    this.group.add(photon);
    this.photonRing = photon;

    // Accretion disk (shader)
    const diskGeo = new THREE.RingGeometry(1.5, 5.5, 96, 4);
    this.diskMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHot: { value: new THREE.Color(0xffeeaa) },
        uCool: { value: new THREE.Color(0xff4400) },
      },
      vertexShader: diskVertex,
      fragmentShader: diskFragment,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const disk = new THREE.Mesh(diskGeo, this.diskMat);
    disk.rotation.x = Math.PI / 2.15;
    this.group.add(disk);
    this.disk = disk;

    // Secondary cooler disk
    const disk2 = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 7, 64),
      new THREE.MeshBasicMaterial({
        color: 0xff2200,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    disk2.rotation.x = Math.PI / 2.05;
    this.group.add(disk2);
    this.disk2 = disk2;

    // Matter particles
    const n = 400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.6 + Math.random() * 4;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 0.25;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.particles = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        size: 0.08,
        color: 0xffcc66,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    this.group.add(this.particles);
    this._particleAngles = new Float32Array(n);
    this._particleRadii = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this._particleAngles[i] = Math.atan2(pos[i * 3 + 2], pos[i * 3]);
      this._particleRadii[i] = Math.hypot(pos[i * 3], pos[i * 3 + 2]);
    }

    // Gravitational lensing hint — subtle dark halo sphere
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(1.8, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.15,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.group.add(lens);

    if (withJets) {
      this._buildJets();
    }
  }

  _buildJets() {
    const jetMat = new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const geo = new THREE.CylinderGeometry(0.15, 0.45, 12, 12, 1, true);
    this.jetA = new THREE.Mesh(geo, jetMat);
    this.jetA.position.y = 7;
    this.jetB = new THREE.Mesh(geo, jetMat.clone());
    this.jetB.position.y = -7;
    this.jetB.rotation.x = Math.PI;
    this.group.add(this.jetA, this.jetB);
  }

  update(dt) {
    this.diskMat.uniforms.uTime.value += dt;
    this.disk.rotation.z += dt * 0.35;
    this.disk2.rotation.z -= dt * 0.2;
    this.photonRing.rotation.z += dt * 0.15;

    const pos = this.particles.geometry.attributes.position.array;
    for (let i = 0; i < this._particleAngles.length; i++) {
      const r = this._particleRadii[i];
      this._particleAngles[i] += dt * (1.2 / Math.sqrt(r));
      pos[i * 3] = Math.cos(this._particleAngles[i]) * r;
      pos[i * 3 + 2] = Math.sin(this._particleAngles[i]) * r;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;

    if (this.jetA) {
      const pulse = 0.3 + 0.1 * Math.sin(performance.now() * 0.003);
      this.jetA.material.opacity = pulse;
      this.jetB.material.opacity = pulse;
    }
  }
}

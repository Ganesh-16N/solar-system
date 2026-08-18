/**
 * Level 2 — hundreds of nearby stars around the Solar System.
 * GPU Points for bulk + detailed sprites / systems for important stars.
 */

import * as THREE from 'three';
import {
  NEARBY_STARS,
  STAR_SPECTRAL,
  STAR_NAMES_PREFIX,
  STAR_NAMES_SUFFIX,
} from '../config/universe.js';
import { SeededRandom } from '../utils/SeededRandom.js';
import { getStarSpriteTexture, getGlowSpriteTexture } from '../utils/StarTexture.js';
import { StarSystemGenerator, ProceduralSystemView } from './StarSystemGenerator.js';

export class NearbyStars {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'nearbyStars';
    scene.add(this.group);

    this.stars = [];
    this.catalog = [];
    this.loadedSystems = new Map();
    this._activeSystemId = null;
    this.opacity = 1;

    this._build();
  }

  _build() {
    const rng = new SeededRandom(NEARBY_STARS.seed);
    const count = NEARBY_STARS.count;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const glowTex = getGlowSpriteTexture();

    // Known-ish real neighbors first (scaled positions)
    const known = [
      { name: 'Proxima Centauri', class: 'M', dist: 6200, dir: [0.6, 0.1, 0.4] },
      { name: 'Alpha Centauri A', class: 'G', dist: 6400, dir: [0.62, 0.08, 0.38] },
      { name: 'Barnard\'s Star', class: 'M', dist: 9000, dir: [-0.3, 0.5, 0.4] },
      { name: 'Sirius', class: 'A', dist: 14000, dir: [0.2, -0.3, 0.7] },
      { name: 'Epsilon Eridani', class: 'K', dist: 18000, dir: [0.5, -0.4, -0.3] },
      { name: 'Tau Ceti', class: 'G', dist: 20000, dir: [-0.4, 0.2, -0.6] },
      { name: 'Procyon', class: 'F', dist: 16000, dir: [0.1, 0.6, 0.5] },
      { name: 'Altair', class: 'A', dist: 28000, dir: [-0.5, 0.3, 0.5] },
      { name: 'Vega', class: 'A', dist: 32000, dir: [0.3, 0.7, -0.2] },
      { name: 'Fomalhaut', class: 'A', dist: 35000, dir: [0.4, -0.6, -0.4] },
    ];

    let idx = 0;
    for (const k of known) {
      const spec = STAR_SPECTRAL.find((s) => s.class === k.class) || STAR_SPECTRAL[4];
      const len = Math.hypot(...k.dir) || 1;
      const x = (k.dir[0] / len) * k.dist;
      const y = (k.dir[1] / len) * k.dist;
      const z = (k.dir[2] / len) * k.dist;
      this._registerStar(idx, positions, colors, sizes, {
        name: k.name,
        x, y, z,
        spectral: spec,
        hasSystem: true,
        rng,
      });
      idx++;
    }

    while (idx < count) {
      const spec = rng.weighted(STAR_SPECTRAL);
      // Isotropic shell
      const u = rng.next();
      const v = rng.next();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const dist = rng.range(NEARBY_STARS.minDist, NEARBY_STARS.maxDist);
      const x = dist * Math.sin(phi) * Math.cos(theta);
      const y = dist * Math.cos(phi) * 0.7;
      const z = dist * Math.sin(phi) * Math.sin(theta);
      const name = `${rng.pick(STAR_NAMES_PREFIX)} ${rng.pick(STAR_NAMES_SUFFIX)} ${rng.int(1, 999)}`;
      const hasSystem = idx < known.length + NEARBY_STARS.systemsWithPlanets && rng.bool(0.55);

      this._registerStar(idx, positions, colors, sizes, {
        name, x, y, z, spectral: spec, hasSystem, rng,
      });
      idx++;
    }

    // GPU point cloud
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: getStarSpriteTexture() },
        uOpacity: { value: 1 },
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        void main() {
          vColor = color;
          vTwinkle = 0.85 + 0.15 * sin(uTime * 2.0 + position.x * 0.01 + position.z * 0.01);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mv.z) * vTwinkle;
          gl_PointSize = clamp(gl_PointSize, 1.0, 64.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTexture;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vec4 tex = texture2D(uTexture, gl_PointCoord);
          if (tex.a < 0.05) discard;
          gl_FragColor = vec4(vColor * vTwinkle, tex.a * uOpacity);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // Bright glow sprites for notable stars (first 60)
    this.glows = [];
    for (let i = 0; i < Math.min(60, this.catalog.length); i++) {
      const s = this.catalog[i];
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: new THREE.Color(s.color[0], s.color[1], s.color[2]),
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      );
      sprite.position.set(s.x, s.y, s.z);
      const sc = 40 + s.brightness * 80;
      sprite.scale.set(sc, sc, 1);
      sprite.userData = { isUniverseObject: true, objectType: 'star', starId: s.id, info: s.info };
      this.group.add(sprite);
      this.glows.push(sprite);
    }
  }

  _registerStar(i, positions, colors, sizes, { name, x, y, z, spectral, hasSystem, rng }) {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    const tempJitter = rng.range(-0.08, 0.08);
    const r = Math.min(1, spectral.color[0] + tempJitter);
    const g = Math.min(1, spectral.color[1] + tempJitter * 0.5);
    const b = Math.min(1, spectral.color[2]);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;

    const brightness = rng.range(0.5, 1.2) * spectral.size;
    sizes[i] = 8 + brightness * 18;

    const id = `star-${i}`;
    const temp = Math.round(spectral.temp * rng.range(0.92, 1.08));
    const distLy = (Math.hypot(x, y, z) / 600).toFixed(1); // rough scene→ly caption

    const info = {
      id,
      name,
      type: `Star · Class ${spectral.class}`,
      spectralClass: spectral.class,
      temperature: `${temp.toLocaleString()} K`,
      radius: `${spectral.size.toFixed(2)} R☉ (approx)`,
      mass: `${(spectral.size ** 1.5).toFixed(2)} M☉ (approx)`,
      age: `${rng.range(0.1, 12).toFixed(1)} Gyr`,
      distance: `${distLy} ly (scaled)`,
      brightness: brightness.toFixed(2),
      hasSystem,
      facts: [
        `Spectral class ${spectral.class} main-sequence or evolved star.`,
        hasSystem ? 'Hosts a procedural planetary system — approach to explore.' : 'No resolved planets in this catalog entry.',
        `Surface temperature ≈ ${temp.toLocaleString()} K.`,
      ],
    };

    const entry = {
      id,
      name,
      x, y, z,
      color: [r, g, b],
      spectralClass: spectral.class,
      temp,
      brightness,
      hasSystem,
      seed: rng.int(1, 1e9),
      info,
      position: new THREE.Vector3(x, y, z),
    };

    this.catalog.push(entry);
    this.stars.push(entry);
  }

  setOpacity(o) {
    this.opacity = o;
    if (this.points?.material?.uniforms) {
      this.points.material.uniforms.uOpacity.value = o;
    }
    this.group.visible = o > 0.02;
    for (const g of this.glows) {
      g.material.opacity = 0.55 * o;
    }
  }

  /**
   * Load / unload procedural system near camera.
   */
  updateStreaming(cameraPos, daysDelta) {
    let nearest = null;
    let nearestDist = Infinity;

    for (const s of this.catalog) {
      if (!s.hasSystem) continue;
      const d = cameraPos.distanceTo(s.position);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = s;
      }
    }

    // Load system when within approach distance
    if (nearest && nearestDist < 900) {
      if (!this.loadedSystems.has(nearest.id)) {
        const meta = {
          name: nearest.name,
          spectralClass: nearest.spectralClass,
          temp: nearest.temp,
        };
        const data = StarSystemGenerator.generate(nearest.seed, meta);
        const view = new ProceduralSystemView(data, this.group);
        view.group.position.copy(nearest.position);
        // Scale system down relative to interstellar spacing
        view.group.scale.setScalar(2.5);
        this.loadedSystems.set(nearest.id, view);
      }
      this._activeSystemId = nearest.id;
    }

    // Unload distant systems
    for (const [id, view] of this.loadedSystems) {
      const star = this.catalog.find((c) => c.id === id);
      if (!star || cameraPos.distanceTo(star.position) > 2500) {
        view.dispose();
        this.loadedSystems.delete(id);
      } else {
        view.update(daysDelta);
      }
    }
  }

  update(dt, cameraPos, daysDelta = 0.01) {
    if (this.points?.material?.uniforms) {
      this.points.material.uniforms.uTime.value += dt;
    }
    // Subtle glow pulse
    for (let i = 0; i < this.glows.length; i++) {
      const g = this.glows[i];
      const pulse = 0.9 + 0.1 * Math.sin(performance.now() * 0.001 + i);
      g.scale.setScalar((40 + this.catalog[i].brightness * 80) * pulse);
    }
    if (this.opacity > 0.05) {
      this.updateStreaming(cameraPos, daysDelta);
    }
  }

  /** Raycast pick against glow sprites / catalog proximity */
  pick(raycaster, camera) {
    const hits = raycaster.intersectObjects(this.glows, false);
    if (hits.length > 0) {
      return hits[0].object.userData.info;
    }
    // Fallback: nearest star to ray within threshold
    const dir = raycaster.ray.direction;
    const origin = raycaster.ray.origin;
    let best = null;
    let bestScore = 0.998;
    for (const s of this.catalog) {
      const to = s.position.clone().sub(origin).normalize();
      const dot = to.dot(dir);
      if (dot > bestScore) {
        bestScore = dot;
        best = s.info;
      }
    }
    return best;
  }

  getSearchEntries() {
    return this.catalog.map((s) => ({
      id: s.id,
      name: s.name,
      category: 'Star',
      position: s.position.clone(),
      radius: 30,
      info: s.info,
    }));
  }
}

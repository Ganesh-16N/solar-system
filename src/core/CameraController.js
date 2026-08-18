/**
 * OrbitControls + fly (spaceship) mode + smooth focus transitions + warp + hyperjump.
 * Extended for universe-scale travel while keeping original solar-system behavior.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { CAMERA } from '../config/constants.js';
import { UNIVERSE_CAMERA } from '../config/universe.js';

export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.mode = 'orbit'; // 'orbit' | 'fly' | 'cinematic'
    this.autoRotate = false;

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = CAMERA.minDistance;
    this.controls.maxDistance = UNIVERSE_CAMERA.maxDistance;
    this.controls.enablePan = true;
    this.controls.autoRotate = false;
    this.controls.autoRotateSpeed = 0.4;
    this.controls.target.set(...CAMERA.defaultTarget);
    // Allow huge zoom range for universe
    this.controls.zoomSpeed = 1.2;
    this.controls.rotateSpeed = 0.6;

    this.flyVelocity = new THREE.Vector3();
    this.flySpeed = 40;
    this.baseFlySpeed = 40;
    this.keys = {};
    this._focusTween = null;
    this.warping = false;
    this.followTarget = null;
    this._cinematicTime = 0;
    this.onWarpStart = null;
    this.onWarpEnd = null;

    this._bindKeys();
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.flySpeed = this.baseFlySpeed * 3;
      }
      // Boost fly speed with wheel-like keys at universe scale
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        this.baseFlySpeed = Math.min(this.baseFlySpeed * 1.5, 5_000_000);
        this.flySpeed = this.baseFlySpeed * ((this.keys['ShiftLeft'] || this.keys['ShiftRight']) ? 3 : 1);
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        this.baseFlySpeed = Math.max(this.baseFlySpeed / 1.5, 20);
        this.flySpeed = this.baseFlySpeed * ((this.keys['ShiftLeft'] || this.keys['ShiftRight']) ? 3 : 1);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.flySpeed = this.baseFlySpeed;
    });
  }

  setAutoRotate(v) {
    this.autoRotate = v;
    this.controls.autoRotate = v && this.mode === 'orbit';
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'fly' || mode === 'cinematic') {
      this.controls.enabled = false;
      this.controls.autoRotate = false;
    } else {
      this.controls.enabled = true;
      this.controls.autoRotate = this.autoRotate;
      this.followTarget = null;
    }
  }

  toggleFly() {
    this.setMode(this.mode === 'fly' ? 'orbit' : 'fly');
    return this.mode;
  }

  toggleCinematic() {
    if (this.mode === 'cinematic') {
      this.setMode('orbit');
    } else {
      this.setMode('cinematic');
      this._cinematicTime = 0;
    }
    return this.mode;
  }

  /** Follow a world-position provider: () => Vector3 */
  followObject(getPosition, radius = 10) {
    this.followTarget = { getPosition, radius };
    this.setMode('orbit');
  }

  clearFollow() {
    this.followTarget = null;
  }

  reset() {
    if (this._focusTween) this._focusTween.kill();
    this.clearFollow();
    this.setMode('orbit');
    this.baseFlySpeed = 40;
    this.flySpeed = 40;
    gsap.to(this.camera.position, {
      x: CAMERA.defaultPosition[0],
      y: CAMERA.defaultPosition[1],
      z: CAMERA.defaultPosition[2],
      duration: 1.5,
      ease: 'power2.inOut',
      onUpdate: () => this.controls.update(),
    });
    gsap.to(this.controls.target, {
      x: 0,
      y: 0,
      z: 0,
      duration: 1.5,
      ease: 'power2.inOut',
    });
  }

  /**
   * Smooth camera focus on a world position with radius-aware distance.
   */
  focusOn(position, radius = 2, duration = 1.6) {
    if (this.mode === 'fly') this.setMode('orbit');
    if (this._focusTween) this._focusTween.kill();

    // Scale viewing distance for huge objects / cosmic scales
    const viewDist = Math.max(radius * 6 + 8, radius * 2.5, 10);
    const offset = new THREE.Vector3(1, 0.45, 1).normalize().multiplyScalar(viewDist);
    const endPos = position.clone().add(offset);

    // Adaptive duration for long trips
    const dist = this.camera.position.distanceTo(endPos);
    const dur = duration ?? Math.min(4, Math.max(1.2, Math.log10(dist + 10) * 0.8));

    const tl = gsap.timeline();
    tl.to(this.controls.target, {
      x: position.x,
      y: position.y,
      z: position.z,
      duration: dur,
      ease: 'power2.inOut',
    }, 0);
    tl.to(this.camera.position, {
      x: endPos.x,
      y: endPos.y,
      z: endPos.z,
      duration: dur,
      ease: 'power2.inOut',
      onUpdate: () => this.controls.update(),
    }, 0);
    this._focusTween = tl;
    return tl;
  }

  /** Cinematic warp toward a target then settle */
  warpTo(position, radius = 2) {
    if (this.warping) return;
    this.warping = true;
    this.setMode('orbit');
    this.onWarpStart?.('warp');

    const mid = this.camera.position.clone().lerp(position, 0.5);
    const dist = this.camera.position.distanceTo(position);
    mid.y += Math.min(dist * 0.15, 50000);

    const endOffset = new THREE.Vector3(1, 0.4, 1).normalize().multiplyScalar(Math.max(radius * 5 + 6, 20));
    const endPos = position.clone().add(endOffset);

    const tl = gsap.timeline({
      onComplete: () => {
        this.warping = false;
        this.onWarpEnd?.();
      },
    });
    tl.to(this.camera.position, {
      x: mid.x,
      y: mid.y,
      z: mid.z,
      duration: 0.5,
      ease: 'power1.in',
    });
    tl.to(this.controls.target, {
      x: position.x,
      y: position.y,
      z: position.z,
      duration: 0.8,
      ease: 'power2.out',
    }, '-=0.2');
    tl.to(this.camera.position, {
      x: endPos.x,
      y: endPos.y,
      z: endPos.z,
      duration: 0.9,
      ease: 'power3.out',
      onUpdate: () => this.controls.update(),
    }, '-=0.6');
  }

  /**
   * Hyper jump — longer-range cinematic travel between galaxies / scales.
   */
  hyperJump(position, radius = 1000, onComplete) {
    if (this.warping) return;
    this.warping = true;
    this.setMode('orbit');
    this.onWarpStart?.('hyper');

    const start = this.camera.position.clone();
    const dist = start.distanceTo(position);
    const duration = Math.min(5.5, Math.max(2.2, Math.log10(dist + 10) * 0.9));

    const mid = start.clone().lerp(position, 0.45);
    // Arc out of the plane for drama
    const up = new THREE.Vector3(0, 1, 0);
    mid.addScaledVector(up, dist * 0.12);

    const viewDist = Math.max(radius * 3, dist * 0.02, 100);
    const endOffset = new THREE.Vector3(1, 0.35, 0.8).normalize().multiplyScalar(viewDist);
    const endPos = position.clone().add(endOffset);

    const tl = gsap.timeline({
      onComplete: () => {
        this.warping = false;
        this.onWarpEnd?.();
        onComplete?.();
      },
    });

    // Stretch phase
    tl.to(this.camera.position, {
      x: mid.x,
      y: mid.y,
      z: mid.z,
      duration: duration * 0.35,
      ease: 'power3.in',
      onUpdate: () => {
        this.camera.lookAt(position);
      },
    });
    tl.to(this.controls.target, {
      x: position.x,
      y: position.y,
      z: position.z,
      duration: duration * 0.5,
      ease: 'power2.inOut',
    }, '-=0.1');
    // Arrive
    tl.to(this.camera.position, {
      x: endPos.x,
      y: endPos.y,
      z: endPos.z,
      duration: duration * 0.55,
      ease: 'power4.out',
      onUpdate: () => this.controls.update(),
    }, '-=0.25');

    this._focusTween = tl;
    return tl;
  }

  /** Jump to a bookmark definition */
  goToBookmark(bookmark) {
    if (!bookmark) return;
    const pos = new THREE.Vector3(...bookmark.position);
    const target = new THREE.Vector3(...(bookmark.target || [0, 0, 0]));
    const radius = bookmark.radius || pos.distanceTo(target) * 0.05 || 100;
    this.hyperJump(target, radius, () => {
      this.controls.target.copy(target);
      this.controls.update();
    });
    // Ensure final camera matches bookmark framing if provided
    gsap.delayedCall(0.05, () => {
      /* hyperJump handles motion */
    });
  }

  /** Fly-through intro path */
  playIntroFlythrough(onComplete) {
    this.setMode('orbit');
    this.controls.enabled = false;
    const cam = this.camera;
    const target = this.controls.target;

    cam.position.set(0, 20, 40);
    target.set(0, 0, 0);

    const tl = gsap.timeline({
      onComplete: () => {
        this.controls.enabled = true;
        if (onComplete) onComplete();
      },
    });

    tl.to(cam.position, { x: 30, y: 40, z: 80, duration: 2.5, ease: 'power1.inOut', onUpdate: () => cam.lookAt(target) });
    tl.to(cam.position, { x: 0, y: 80, z: 220, duration: 2.5, ease: 'power2.inOut', onUpdate: () => {
      target.set(0, 0, 0);
      this.controls.update();
    }});
  }

  update(dt) {
    if (this.followTarget) {
      const pos = this.followTarget.getPosition();
      if (pos) {
        this.controls.target.lerp(pos, 1 - Math.exp(-3 * dt));
      }
    }

    if (this.mode === 'fly') {
      this._updateFly(dt);
    } else if (this.mode === 'cinematic') {
      this._updateCinematic(dt);
    } else {
      this.controls.update();
    }

    // Adaptive fly speed by distance from origin (universe scale)
    if (this.mode === 'fly' && !this.keys['ShiftLeft'] && !this.keys['ShiftRight']) {
      const d = this.camera.position.length();
      const auto = Math.max(40, d * 0.08);
      // Don't override manual base unless far
      if (d > 5000 && this.baseFlySpeed < auto * 0.5) {
        this.flySpeed = Math.max(this.baseFlySpeed, auto * 0.3);
      }
    }
  }

  _updateFly(dt) {
    const speed = this.flySpeed * dt;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
    const up = this.camera.up.clone();

    if (this.keys['KeyW']) this.camera.position.addScaledVector(forward, speed);
    if (this.keys['KeyS']) this.camera.position.addScaledVector(forward, -speed);
    if (this.keys['KeyA']) this.camera.position.addScaledVector(right, -speed);
    if (this.keys['KeyD']) this.camera.position.addScaledVector(right, speed);
    if (this.keys['KeyQ'] || this.keys['Space']) this.camera.position.addScaledVector(up, speed);
    if (this.keys['KeyE'] || this.keys['ControlLeft']) this.camera.position.addScaledVector(up, -speed);

    if (this.keys['ArrowLeft']) this.camera.rotation.y += dt * 1.2;
    if (this.keys['ArrowRight']) this.camera.rotation.y -= dt * 1.2;
    if (this.keys['ArrowUp']) this.camera.rotation.x += dt * 0.8;
    if (this.keys['ArrowDown']) this.camera.rotation.x -= dt * 0.8;
    this.camera.rotation.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.camera.rotation.x));
  }

  _updateCinematic(dt) {
    this._cinematicTime += dt;
    const t = this._cinematicTime;
    const r = 200 + Math.sin(t * 0.05) * 50;
    // Gentle orbit around current target
    const target = this.controls.target;
    this.camera.position.x = target.x + Math.cos(t * 0.08) * r;
    this.camera.position.z = target.z + Math.sin(t * 0.08) * r;
    this.camera.position.y = target.y + 60 + Math.sin(t * 0.12) * 20;
    this.camera.lookAt(target);
  }

  dispose() {
    this.controls.dispose();
  }
}

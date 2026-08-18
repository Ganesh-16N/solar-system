/**
 * Main application orchestrator.
 * Solar System remains primary; Universe is layered on top.
 */

import * as THREE from 'three';
import GUI from 'lil-gui';
import { CAMERA } from '../config/constants.js';
import { TimeController } from './TimeController.js';
import { CameraController } from './CameraController.js';
import { PostProcessing } from './PostProcessing.js';
import { SolarSystem } from '../systems/SolarSystem.js';
import { Universe } from '../universe/Universe.js';
import { UIManager } from '../ui/UIManager.js';
import { AudioManager } from '../audio/AudioManager.js';

export class App {
  constructor() {
    this.canvas = document.getElementById('canvas');
    this.time = new TimeController();
    this.audio = new AudioManager();
    this.clock = new THREE.Clock();
    this.fps = 60;
    this._frames = 0;
    this._fpsTime = 0;
    this.running = false;
  }

  async init() {
    this.ui = new UIManager(this);
    this.ui.setProgress(0.05, 'Creating renderer');

    this._createRenderer();
    this.ui.setProgress(0.12, 'Building scene');

    this.scene = new THREE.Scene();
    // Deep space blue — not pure black (avoids “dead” patches)
    this.scene.background = new THREE.Color(0x050814);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA.fov,
      window.innerWidth / window.innerHeight,
      CAMERA.near,
      CAMERA.far
    );
    this.camera.position.set(...CAMERA.defaultPosition);

    this.cameraController = new CameraController(this.camera, this.canvas);
    this.cameraController.onWarpStart = (kind) => {
      this.audio.playWarp?.(kind);
      this.ui?.setWarpOverlay?.(true, kind);
    };
    this.cameraController.onWarpEnd = () => {
      this.ui?.setWarpOverlay?.(false);
    };

    this.ui.setProgress(0.25, 'Igniting the Sun');

    await this._yield();
    this.solarSystem = new SolarSystem(this.scene);
    this.ui.setProgress(0.45, 'Charting nearby stars');

    await this._yield();
    this.universe = new Universe(
      this.scene,
      this.solarSystem,
      this.camera,
      null, // post filled after
      this.renderer
    );
    this.ui.setProgress(0.7, 'Calibrating optics');

    await this._yield();
    this.post = new PostProcessing(this.renderer, this.scene, this.camera);
    this.universe.post = this.post;
    this.universe.quality.post = this.post;

    this.ui.setProgress(0.85, 'Wiring controls');

    this._setupGUI();
    this._bindInteraction();
    this._bindResize();
    this.ui.bindUniverseUI?.();

    this.ui.setProgress(1, 'Launch');
    await this._yield(200);

    this.ui.hideLoader();
    this.running = true;

    // Intro camera path — still begins in Solar System
    this.cameraController.playIntroFlythrough(() => {
      this.ui.toast('Scroll out to explore the Universe · Search galaxies & stars');
    });

    this._animate();
  }

  _createRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.shadowMap.enabled = false;
  }

  _setupGUI() {
    this.gui = new GUI({ title: 'Advanced', width: 280 });
    this.gui.domElement.style.display = 'none';

    const bloom = this.gui.addFolder('Bloom');
    const bloomParams = { strength: 0.55, radius: 0.45, threshold: 0.88 };
    bloom.add(bloomParams, 'strength', 0, 3, 0.01).onChange((v) => this.post.setBloom(v));
    bloom.add(bloomParams, 'radius', 0, 2, 0.01).onChange((v) => this.post.setBloom(null, v));
    bloom.add(bloomParams, 'threshold', 0, 1, 0.01).onChange((v) => this.post.setBloom(null, null, v));

    const fx = this.gui.addFolder('Effects');
    const fxParams = { postProcessing: true, exposure: 1.25, meteors: true };
    fx.add(fxParams, 'postProcessing').onChange((v) => {
      this.post.enabled = v;
    });
    fx.add(fxParams, 'exposure', 0.3, 2, 0.01).onChange((v) => {
      this.renderer.toneMappingExposure = v;
    });
    fx.add(fxParams, 'meteors').onChange((v) => {
      if (v) this.solarSystem.meteors.triggerShower(0);
    });
    fx.add({ shower: () => this.solarSystem.meteors.triggerShower(10) }, 'shower').name('Meteor shower');
    fx.add({ sn: () => {
      const p = this.camera.position.clone().add(new THREE.Vector3(500, 0, 500));
      this.universe.phenomena.triggerSupernova(p);
      this.ui.toast('Supernova ignited');
    } }, 'sn').name('Trigger supernova');

    const sim = this.gui.addFolder('Simulation');
    sim.add({ pause: () => {
      const p = this.time.togglePause();
      document.getElementById('btn-pause').textContent = p ? '▶' : '⏸';
    } }, 'pause').name('Pause / Resume');

    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyG' && !e.repeat) {
        const el = this.gui.domElement;
        el.style.display = el.style.display === 'none' ? '' : 'none';
      }
      if (e.code === 'KeyM' && !e.repeat) {
        this.solarSystem.meteors.triggerShower(8);
        this.ui.toast('Meteor shower!');
      }
      if (e.code === 'KeyP' && !e.repeat) {
        const p = this.time.togglePause();
        document.getElementById('btn-pause').textContent = p ? '▶' : '⏸';
      }
      if (e.code === 'KeyC' && !e.repeat) {
        const mode = this.cameraController.toggleCinematic();
        this.ui.toast(mode === 'cinematic' ? 'Cinematic mode' : 'Orbit mode');
      }
      if (e.code === 'KeyH' && !e.repeat) {
        // Hyperjump to selected or Milky Way overview
        const bm = this.universe.getBookmark('milkyway');
        if (bm) {
          this.audio.playWarp?.('hyper');
          this.cameraController.goToBookmark(bm);
          this.ui.toast('Hyper jump → Milky Way');
        }
      }
    });
  }

  _bindInteraction() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    let clickTimer = null;
    this.canvas.addEventListener('dblclick', (e) => {
      clearTimeout(clickTimer);
      this._updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const id = this.solarSystem.pick(this.raycaster);
      if (id) {
        this.audio.playClick();
        this.ui.selectBody(id, true);
        return;
      }
      const u = this.universe.pick(this.raycaster);
      if (u?.info) {
        this.audio.playClick();
        this.ui.selectUniverseObject(u.info, true);
      }
    });

    this.canvas.addEventListener('click', (e) => {
      clearTimeout(clickTimer);
      clickTimer = setTimeout(() => {
        this._updatePointer(e);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const id = this.solarSystem.pick(this.raycaster);
        if (id) {
          this.audio.playClick();
          this.ui.selectBody(id, false);
          return;
        }
        const u = this.universe.pick(this.raycaster);
        if (u?.info) {
          this.audio.playClick();
          this.ui.selectUniverseObject(u.info, false);
        }
      }, 250);
    });

    const unlock = () => {
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
  }

  _updatePointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _bindResize() {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.post.setSize(w, h);
    });
  }

  takeScreenshot() {
    this.post.render();
    const link = document.createElement('a');
    link.download = `universe-${Date.now()}.png`;
    link.href = this.canvas.toDataURL('image/png');
    link.click();
  }

  _animate = () => {
    if (!this.running) return;
    requestAnimationFrame(this._animate);

    const { dt, daysDelta, elapsedDays } = this.time.update();

    this.solarSystem.update(daysDelta, elapsedDays, dt);
    this.universe?.update(dt, daysDelta);
    this.cameraController.update(dt);

    // LOD updates (existing solar system)
    for (const body of this.solarSystem.bodies.values()) {
      if (body.lod) body.lod.update(this.camera);
    }

    this.post.render();

    this.ui.updateLabels(this.camera, this.solarSystem.bodies);
    this.ui.updateUniverseHUD?.(this.universe);

    // FPS
    this._frames++;
    this._fpsTime += dt;
    if (this._fpsTime >= 0.5) {
      this.fps = Math.round(this._frames / this._fpsTime);
      this.ui.updateFPS(this.fps);
      this._frames = 0;
      this._fpsTime = 0;
    }
  };

  _yield(ms = 16) {
    return new Promise((r) => setTimeout(r, ms));
  }

  dispose() {
    this.running = false;
    this.cameraController.dispose();
    this.audio.dispose();
    this.gui?.destroy();
    this.renderer.dispose();
  }
}

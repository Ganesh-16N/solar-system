/**
 * Universe orchestrator — layers scale levels around the existing Solar System.
 * Does not replace SolarSystem; only extends the scene.
 */

import * as THREE from 'three';
import { ScaleManager } from './ScaleManager.js';
import { NearbyStars } from './NearbyStars.js';
import { MilkyWay } from './MilkyWay.js';
import { LocalGroup } from './LocalGroup.js';
import { CosmicWeb } from './CosmicWeb.js';
import { NebulaField } from './NebulaField.js';
import { PhenomenaManager } from './Phenomena.js';
import { SpaceEffects } from './SpaceEffects.js';
import { StarLifecycleManager } from './StarLifecycle.js';
import { UNIVERSE_CAMERA, BOOKMARKS_DEFAULT } from '../config/universe.js';
import { QualityManager } from './QualityManager.js';

export class Universe {
  /**
   * @param {THREE.Scene} scene
   * @param {import('../systems/SolarSystem.js').SolarSystem} solarSystem
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../core/PostProcessing.js').PostProcessing} post
   * @param {THREE.WebGLRenderer} renderer
   */
  constructor(scene, solarSystem, camera, post, renderer) {
    this.scene = scene;
    this.solarSystem = solarSystem;
    this.camera = camera;
    this.post = post;
    this.renderer = renderer;

    this.scale = new ScaleManager();
    this.quality = new QualityManager(renderer, post, camera);
    this.bookmarks = BOOKMARKS_DEFAULT.map((b) => ({ ...b }));
    this.catalog = [];

    this.group = new THREE.Group();
    this.group.name = 'universe';
    scene.add(this.group);

    // Layers
    this.nearbyStars = new NearbyStars(scene);
    this.milkyWay = new MilkyWay(scene);
    this.localGroup = new LocalGroup(scene);
    this.cosmicWeb = new CosmicWeb(scene);
    this.nebulas = new NebulaField(scene, 18);
    this.phenomena = new PhenomenaManager(scene);
    this.spaceEffects = new SpaceEffects(scene);
    this.lifecycle = new StarLifecycleManager(scene);

    // Initially hide distant layers (solar start)
    this.nearbyStars.setOpacity(0);
    this.milkyWay.setOpacity(0);
    this.localGroup.setOpacity(0);
    this.cosmicWeb.setOpacity(0);

    this._rebuildCatalog();
  }

  _rebuildCatalog() {
    this.catalog = [
      ...this.nearbyStars.getSearchEntries(),
      ...this.milkyWay.getSearchEntries(),
      ...this.localGroup.getSearchEntries(),
      ...this.cosmicWeb.getSearchEntries(),
      ...this.nebulas.getSearchEntries(),
      ...this.phenomena.getSearchEntries(),
      ...this.lifecycle.getSearchEntries(),
    ];
  }

  /**
   * Per-frame update: scale weights, LOD, streaming, animations.
   */
  update(dt, daysDelta) {
    const camPos = this.camera.position;
    this.scale.update(camPos);
    const w = this.scale.weights;

    // Cross-fade layers
    this.nearbyStars.setOpacity(w.stellar);
    this.milkyWay.setOpacity(Math.max(w.galactic, w.stellar * 0.25));
    this.localGroup.setOpacity(Math.max(w.localGroup, w.galactic * 0.35));
    this.cosmicWeb.setOpacity(Math.max(w.cluster, w.cosmic, w.localGroup * 0.4));
    this.nebulas.setOpacity(Math.max(w.stellar, w.galactic) * 0.9);
    this.phenomena.setOpacity(Math.max(w.stellar * 0.5, w.galactic, w.localGroup, w.cosmic));
    this.lifecycle.setVisible(w.stellar > 0.15);

    // Fade local decorative starfield as we leave the Solar System
    // so nearby stars / Milky Way take over
    if (this.solarSystem?.starfield) {
      const sf = this.solarSystem.starfield;
      const localStarOpacity = w.solar;
      if (sf.stars?.material) sf.stars.material.opacity = localStarOpacity;
      if (sf.stars2?.material) sf.stars2.material.opacity = 0.85 * localStarOpacity;
      if (sf.milkyWay?.material) sf.milkyWay.material.opacity = 0.45 * localStarOpacity;
      // Sky dome fades at stellar scale — deep space color beyond
      if (sf.skyDome) {
        sf.skyDome.visible = w.solar > 0.05;
        if (w.solar < 0.3) {
          this.scene.background = new THREE.Color(0x02040a);
        } else if (sf.skyDome.material?.map) {
          this.scene.background = sf.skyDome.material.map;
        }
      }
    }

    // Adaptive camera planes
    const dist = this.scale.distance;
    const near = UNIVERSE_CAMERA.nearAtDistance(dist);
    if (Math.abs(this.camera.near - near) / Math.max(near, 0.001) > 0.15) {
      this.camera.near = near;
      this.camera.far = UNIVERSE_CAMERA.far;
      this.camera.updateProjectionMatrix();
    }

    // Layer updates
    this.nearbyStars.update(dt, camPos, daysDelta);
    this.milkyWay.update(dt);
    this.localGroup.update(dt);
    this.cosmicWeb.update(dt);
    this.nebulas.update(dt);
    this.phenomena.update(dt, camPos);
    this.spaceEffects.update(dt, camPos, w.solar);
    this.lifecycle.update(dt);

    this.quality.update(dt, dist);
  }

  /**
   * Pick universe object (after solar system pick fails).
   */
  pick(raycaster) {
    // Nearby star glows
    const starInfo = this.nearbyStars.pick(raycaster, this.camera);
    if (starInfo) return { kind: 'universe', info: starInfo };

    // Generic raycast against userData universe objects
    const targets = [];
    const collect = (root) => {
      root.traverse?.((o) => {
        if (o.userData?.isUniverseObject && (o.isMesh || o.isSprite || o.isPoints)) {
          targets.push(o);
        }
      });
    };
    collect(this.milkyWay.group);
    collect(this.localGroup.group);
    collect(this.nebulas.group);
    collect(this.phenomena.group);
    collect(this.lifecycle.group);

    // Cap for performance
    const hits = raycaster.intersectObjects(targets.slice(0, 400), false);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData?.info) obj = obj.parent;
      if (obj?.userData?.info) return { kind: 'universe', info: obj.userData.info };
    }

    // Sgr A proximity pick when near galactic centre
    const sag = this.milkyWay.center;
    const dist = this.camera.position.distanceTo(sag);
    if (dist < 8000) {
      const dir = raycaster.ray.direction;
      const to = sag.clone().sub(raycaster.ray.origin).normalize();
      if (to.dot(dir) > 0.995) {
        return { kind: 'universe', info: this.milkyWay.sagA.info };
      }
    }

    return null;
  }

  search(query) {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return this.catalog
      .filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          e.category.toLowerCase().includes(q) ||
          e.id.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }

  getBookmark(id) {
    return this.bookmarks.find((b) => b.id === id);
  }

  addBookmark(bookmark) {
    this.bookmarks.push(bookmark);
  }

  getStats() {
    return {
      level: this.scale.getLabel(),
      distance: this.scale.getDistanceCaption(),
      cameraDistance: this.scale.distance,
      starsNearby: this.nearbyStars.catalog.length,
      galaxies: 1 + this.localGroup.galaxies.length + this.cosmicWeb.clusterGalaxies.length,
      catalogSize: this.catalog.length,
      quality: this.quality.tier,
    };
  }
}

/**
 * Assembles and updates the full Solar System.
 */

import * as THREE from 'three';
import { PLANET_DATA, PLANET_ORDER } from '../config/planets.js';
import { AU } from '../config/constants.js';
import { CelestialBody } from '../celestial/CelestialBody.js';
import { Sun } from '../celestial/Sun.js';
import { Starfield } from '../celestial/Starfield.js';
import { createAsteroidBelt, createKuiperBelt } from '../celestial/AsteroidBelt.js';
import { CometSystem } from '../celestial/Comet.js';
import { MeteorSystem } from '../celestial/MeteorSystem.js';

export class SolarSystem {
  constructor(scene) {
    this.scene = scene;
    this.bodies = new Map();
    this.orbitLines = new THREE.Group();
    this.orbitLines.name = 'orbits';
    scene.add(this.orbitLines);

    this.scaleMode = 'educational';
    this.blackHoleMode = false;
    this.eclipseMode = null; // null | 'solar' | 'lunar'

    this._build();
  }

  _build() {
    // Starfield / space environment
    this.starfield = new Starfield(this.scene);

    // Stronger fill lighting — night sides stay blue-grey, never pure black voids
    this.ambient = new THREE.AmbientLight(0x6a7a9a, 0.55);
    this.scene.add(this.ambient);
    this.hemi = new THREE.HemisphereLight(0x88aaff, 0x221100, 0.55);
    this.scene.add(this.hemi);

    // Sun
    this.sun = new Sun(PLANET_DATA.sun);
    this.scene.add(this.sun.group);
    this.bodies.set('sun', this.sun);

    // Planets
    for (const id of PLANET_ORDER) {
      const data = PLANET_DATA[id];
      const body = new CelestialBody(data);
      this.scene.add(body.group);

      const orbit = body.createOrbitLine(0x3a5a8c);
      if (orbit) this.orbitLines.add(orbit);

      // Moons
      if (data.moonsData) {
        for (const md of data.moonsData) {
          const moon = new CelestialBody(md);
          moon.semiMajor = md.orbitRadius || 5;
          // Parent relative — add moon group as child of planet group
          body.group.add(moon.group);
          // Moon orbit visual
          const moonOrbit = moon.createOrbitLine(0x556688);
          if (moonOrbit) {
            moonOrbit.scale.setScalar(1);
            body.group.add(moonOrbit);
            moon._moonOrbitLine = moonOrbit;
          }
          body.moons.push(moon);
          this.bodies.set(md.id, moon);
        }
      }

      this.bodies.set(id, body);
    }

    // Belts
    this.asteroidBelt = createAsteroidBelt();
    this.scene.add(this.asteroidBelt.points);
    this.kuiperBelt = createKuiperBelt();
    this.scene.add(this.kuiperBelt.points);

    // Comets & meteors
    this.comets = new CometSystem(this.scene, 3);
    this.meteors = new MeteorSystem(this.scene);

    // Black hole mesh (hidden)
    this._buildBlackHole();
  }

  _buildBlackHole() {
    const group = new THREE.Group();
    group.visible = false;

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(8, 64, 64),
      new THREE.MeshBasicMaterial({ color: 0x000000 })
    );
    group.add(core);

    // Accretion disk
    const diskGeo = new THREE.RingGeometry(12, 40, 128);
    const diskMat = new THREE.MeshBasicMaterial({
      color: 0xff6600,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const disk = new THREE.Mesh(diskGeo, diskMat);
    disk.rotation.x = Math.PI / 2.3;
    group.add(disk);

    const disk2 = disk.clone();
    disk2.material = diskMat.clone();
    disk2.material.color.set(0xff2200);
    disk2.material.opacity = 0.4;
    disk2.scale.set(1.2, 1.2, 1.2);
    group.add(disk2);

    // Photon ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(10, 0.4, 16, 100),
      new THREE.MeshBasicMaterial({
        color: 0xffdd88,
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
      })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    this.blackHole = group;
    this.blackHoleDisk = disk;
    this.blackHoleDisk2 = disk2;
    this.scene.add(group);
  }

  getBody(id) {
    return this.bodies.get(id);
  }

  getAllBodies() {
    return Array.from(this.bodies.values());
  }

  getSelectableBodies() {
    return this.getAllBodies().filter((b) => b.id !== 'moon' || true);
  }

  setOrbitsVisible(v) {
    this.orbitLines.visible = v;
    // Moon orbits
    for (const body of this.bodies.values()) {
      for (const moon of body.moons || []) {
        if (moon._moonOrbitLine) moon._moonOrbitLine.visible = v;
      }
    }
  }

  setStarfieldVisible(v) {
    this.starfield.setVisible(v);
  }

  setConstellationsVisible(v) {
    this.starfield.setConstellationsVisible(v);
  }

  setScaleMode(mode) {
    this.scaleMode = mode;
    for (const body of this.bodies.values()) {
      if (body.id === 'moon') continue;
      body.setScaleMode(mode);
      // Rebuild orbit line scale by repositioning
      if (body.orbitLine) {
        body.orbitLine.geometry.dispose();
        this.orbitLines.remove(body.orbitLine);
        const line = body.createOrbitLine(0x3a5a8c);
        if (line) this.orbitLines.add(line);
      }
    }
  }

  setBlackHoleMode(enabled) {
    this.blackHoleMode = enabled;
    this.blackHole.visible = enabled;
    this.sun.group.visible = !enabled;
    if (enabled) {
      this.sun.setIntensity(0.15);
    } else {
      this.sun.setIntensity(2.8);
    }
  }

  /**
   * Align Earth–Moon–Sun for eclipse demos.
   */
  setEclipseMode(mode) {
    this.eclipseMode = mode;
    if (!mode) return;

    const earth = this.bodies.get('earth');
    const moon = this.bodies.get('moon');
    if (!earth || !moon) return;

    // Place Earth on +X axis
    earth.orbitAngle = 0;
    earth.group.position.set(earth.semiMajor, 0, 0);

    if (mode === 'solar') {
      // Moon between Sun and Earth
      moon.orbitAngle = Math.PI; // depends on moon local axes; place toward sun
      moon.group.position.set(-moon.data.orbitRadius || -5.5, 0, 0);
    } else if (mode === 'lunar') {
      // Earth between Sun and Moon
      moon.orbitAngle = 0;
      moon.group.position.set(moon.data.orbitRadius || 5.5, 0, 0);
    }
  }

  update(daysDelta, elapsedDays, dt) {
    // Skip free orbit if locking eclipse
    const lockEclipse = !!this.eclipseMode;

    for (const body of this.bodies.values()) {
      if (body.id === 'moon') continue; // updated via parent
      if (lockEclipse && (body.id === 'earth')) {
        // Keep earth fixed on axis; still rotate
        if (body.data.rotationPeriodHours) {
          const rotationsPerDay = 24 / Math.abs(body.data.rotationPeriodHours);
          const dir = body.data.rotationPeriodHours < 0 ? -1 : 1;
          body.rotationAngle += dir * rotationsPerDay * daysDelta * Math.PI * 2;
          if (body.spinGroup) body.spinGroup.rotation.y = body.rotationAngle;
        }
        if (body.cloudMesh) body.cloudMesh.rotation.y += daysDelta * 0.15;
      } else if (!lockEclipse || body.id === 'sun') {
        body.update(daysDelta, elapsedDays);
      } else if (lockEclipse) {
        // Other planets still move
        body.update(daysDelta, elapsedDays);
      }

      // Update moons
      for (const moon of body.moons || []) {
        if (lockEclipse && this.eclipseMode) {
          // keep placed
          if (moon.data.rotationPeriodHours) {
            const rpd = 24 / Math.abs(moon.data.rotationPeriodHours);
            moon.rotationAngle += rpd * daysDelta * Math.PI * 2;
            if (moon.spinGroup) moon.spinGroup.rotation.y = moon.rotationAngle;
          }
        } else {
          // Moon orbits in parent local space
          if (moon.data.orbitPeriodDays > 0) {
            const angularSpeed = (Math.PI * 2) / moon.data.orbitPeriodDays;
            moon.orbitAngle += angularSpeed * daysDelta;
            const r = moon.data.orbitRadius || 5;
            moon.group.position.set(
              Math.cos(moon.orbitAngle) * r,
              Math.sin(moon.orbitAngle * 0.1) * 0.3,
              Math.sin(moon.orbitAngle) * r
            );
          }
          if (moon.data.rotationPeriodHours) {
            const rpd = 24 / Math.abs(moon.data.rotationPeriodHours);
            moon.rotationAngle += rpd * daysDelta * Math.PI * 2;
            if (moon.spinGroup) moon.spinGroup.rotation.y = moon.rotationAngle;
          }
        }
      }
    }

    this.asteroidBelt.update(daysDelta);
    this.kuiperBelt.update(daysDelta);
    this.comets.update(daysDelta);
    this.meteors.update(dt);
    this.starfield.update(dt);

    if (this.blackHoleMode) {
      this.blackHoleDisk.rotation.z += dt * 0.4;
      this.blackHoleDisk2.rotation.z -= dt * 0.25;
    }
  }

  /**
   * Raycast pick against celestial meshes.
   */
  pick(raycaster) {
    const meshes = [];
    for (const body of this.bodies.values()) {
      body.group.traverse((o) => {
        if (o.isMesh && o.userData?.isCelestial) meshes.push(o);
      });
    }
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      return hits[0].object.userData.bodyId;
    }
    return null;
  }
}

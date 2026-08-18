/**
 * Accelerated star lifecycle visualization for demo objects.
 * Stages: Nebula → Protostar → Main Sequence → Red Giant →
 * White Dwarf | Supernova → Neutron Star | Black Hole
 */

import * as THREE from 'three';
import { getGlowSpriteTexture } from '../utils/StarTexture.js';
import { BlackHole } from './BlackHole.js';

export const LIFECYCLE_STAGES = [
  'nebula',
  'protostar',
  'mainSequence',
  'redGiant',
  'whiteDwarf',
  'supernova',
  'neutronStar',
  'blackHole',
];

const STAGE_META = {
  nebula: { color: 0xaa44ff, size: 80, label: 'Stellar Nebula' },
  protostar: { color: 0xffaa66, size: 25, label: 'Protostar' },
  mainSequence: { color: 0xfff0c0, size: 18, label: 'Main Sequence' },
  redGiant: { color: 0xff4422, size: 55, label: 'Red Giant' },
  whiteDwarf: { color: 0xddeeff, size: 8, label: 'White Dwarf' },
  supernova: { color: 0xffffff, size: 100, label: 'Supernova' },
  neutronStar: { color: 0x88aaff, size: 6, label: 'Neutron Star' },
  blackHole: { color: 0x000000, size: 12, label: 'Black Hole' },
};

export class StarLifecycleDemo {
  /**
   * Demo star that evolves over accelerated simulation time.
   */
  constructor(position, opts = {}) {
    this.group = new THREE.Group();
    this.group.position.copy(position);
    this.stageIndex = opts.startStage || 0;
    this.stageTimer = 0;
    this.stageDuration = opts.stageDuration || 8; // seconds per stage
    this.massive = opts.massive !== false; // massive → SN path
    this._blackHole = null;

    this.sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowSpriteTexture(),
        color: STAGE_META.nebula.color,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.group.add(this.sprite);

    this.core = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xfff0c0 })
    );
    this.group.add(this.core);

    this._applyStage(LIFECYCLE_STAGES[this.stageIndex]);
  }

  _applyStage(stage) {
    this.stage = stage;
    const meta = STAGE_META[stage];
    this.sprite.material.color.set(meta.color);
    this.sprite.scale.setScalar(meta.size * 4);
    this.core.visible = stage !== 'nebula' && stage !== 'blackHole' && stage !== 'supernova';
    this.core.material.color.set(meta.color);
    this.core.scale.setScalar(meta.size * 0.15);

    if (stage === 'blackHole') {
      if (!this._blackHole) {
        this._blackHole = new BlackHole({
          name: 'Stellar Black Hole',
          scale: 4,
          jets: false,
          mass: '~10 M☉',
          facts: ['Remnant of a massive star after core collapse.'],
        });
        this.group.add(this._blackHole.group);
      }
      this._blackHole.group.visible = true;
      this.sprite.visible = false;
    } else if (this._blackHole) {
      this._blackHole.group.visible = false;
      this.sprite.visible = true;
    }

    this.info = {
      id: 'lifecycle-demo',
      name: `Evolving Star · ${meta.label}`,
      type: `Star Lifecycle · ${meta.label}`,
      facts: [
        'Accelerated educational simulation of stellar evolution.',
        `Current stage: ${meta.label}.`,
        this.massive
          ? 'Massive-star track: may end as neutron star or black hole.'
          : 'Low-mass track: planetary nebula → white dwarf.',
      ],
    };
    this.group.userData = { isUniverseObject: true, objectType: 'starLifecycle', info: this.info };
  }

  update(dt) {
    this.stageTimer += dt;
    if (this.stageTimer >= this.stageDuration) {
      this.stageTimer = 0;
      this.stageIndex = this._nextStage(this.stageIndex);
      this._applyStage(LIFECYCLE_STAGES[this.stageIndex]);
    }

    // Animate current stage
    const pulse = 0.9 + 0.1 * Math.sin(performance.now() * 0.005);
    if (this.stage === 'supernova') {
      const t = this.stageTimer / this.stageDuration;
      this.sprite.scale.setScalar(STAGE_META.supernova.size * 4 * (1 + t * 6));
      this.sprite.material.opacity = 1 - t;
    } else if (this.stage === 'redGiant') {
      this.sprite.scale.setScalar(STAGE_META.redGiant.size * 4 * pulse);
    } else if (this.core.visible) {
      this.core.rotation.y += dt;
    }

    this._blackHole?.update(dt);
  }

  _nextStage(i) {
    const stage = LIFECYCLE_STAGES[i];
    if (stage === 'redGiant') {
      // Branch
      return this.massive
        ? LIFECYCLE_STAGES.indexOf('supernova')
        : LIFECYCLE_STAGES.indexOf('whiteDwarf');
    }
    if (stage === 'whiteDwarf') return 0; // restart
    if (stage === 'supernova') {
      return Math.random() > 0.45
        ? LIFECYCLE_STAGES.indexOf('neutronStar')
        : LIFECYCLE_STAGES.indexOf('blackHole');
    }
    if (stage === 'neutronStar' || stage === 'blackHole') return 0;
    return (i + 1) % LIFECYCLE_STAGES.length;
  }
}

export class StarLifecycleManager {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'starLifecycle';
    scene.add(this.group);

    // A few demo stars near the stellar neighborhood
    this.demos = [
      new StarLifecycleDemo(new THREE.Vector3(9000, 400, 6000), { massive: true, stageDuration: 7 }),
      new StarLifecycleDemo(new THREE.Vector3(-11000, -200, 8000), { massive: false, stageDuration: 9 }),
      new StarLifecycleDemo(new THREE.Vector3(5000, 1200, -14000), { massive: true, stageDuration: 6 }),
    ];
    for (const d of this.demos) this.group.add(d.group);
  }

  setVisible(v) {
    this.group.visible = v;
  }

  update(dt) {
    for (const d of this.demos) d.update(dt);
  }

  getSearchEntries() {
    return this.demos.map((d, i) => ({
      id: `lifecycle-${i}`,
      name: d.info.name,
      category: 'Star Lifecycle',
      position: d.group.position.clone(),
      radius: 40,
      info: d.info,
    }));
  }
}

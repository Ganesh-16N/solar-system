/**
 * Glassmorphism UI — solar system panels + universe maps, search, stats.
 */

import * as THREE from 'three';
import { PLANET_DATA, BODY_ORDER } from '../config/planets.js';
import { formatDistance } from '../utils/MathUtils.js';
import { AU } from '../config/constants.js';
import { BOOKMARKS_DEFAULT } from '../config/universe.js';

export class UIManager {
  constructor(app) {
    this.app = app;
    this.labelsVisible = true;
    this.labelElements = new Map();
    this.selectedId = null;
    this.selectedUniverseInfo = null;
    this.measureMode = false;
    this.measurePoints = [];

    this.$ = (id) => document.getElementById(id);
    this._cacheDom();
    this._buildPlanetList();
    this._bindEvents();
    this._initLabels();
  }

  _cacheDom() {
    this.loader = this.$('loader');
    this.progressFill = this.$('progress-fill');
    this.progressText = this.$('progress-text');
    this.topBar = this.$('top-bar');
    this.planetPanel = this.$('planet-panel');
    this.infoPanel = this.$('info-panel');
    this.bottomBar = this.$('bottom-bar');
    this.fpsEl = this.$('fps-counter');
    this.modeBadge = this.$('mode-badge');
    this.measureHud = this.$('measure-hud');
    this.labelsContainer = this.$('labels-container');
    this.toastEl = this.$('toast');
    this.crosshair = this.$('crosshair');
    this.planetList = this.$('planet-list');
    this.searchInput = this.$('planet-search');
    this.searchResults = this.$('search-results');
    this.scaleHud = this.$('scale-hud');
    this.statsPanel = this.$('stats-panel');
    this.navPanel = this.$('nav-panel');
    this.bookmarkList = this.$('bookmark-list');
    this.minimap = this.$('minimap');
    this.warpOverlay = this.$('warp-overlay');
  }

  setProgress(p, label) {
    const pct = Math.round(p * 100);
    this.progressFill.style.width = `${pct}%`;
    this.progressText.textContent = label ? `${pct}% — ${label}` : `${pct}%`;
  }

  hideLoader() {
    this.loader.classList.add('fade-out');
    [this.topBar, this.planetPanel, this.bottomBar, this.fpsEl, this.scaleHud, this.navPanel, this.statsPanel, this.minimap]
      .forEach((el) => {
        if (el) el.classList.add('visible');
      });
  }

  bindUniverseUI() {
    this._buildBookmarks();
    this._buildNavButtons();
    this._bindMinimap();
  }

  _buildPlanetList() {
    this.planetList.innerHTML = '';
    for (const id of BODY_ORDER) {
      const d = PLANET_DATA[id];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'planet-item';
      item.dataset.id = id;
      item.innerHTML = `
        <span class="planet-swatch" style="background:${this._cssColor(d.color)};color:${this._cssColor(d.color)}"></span>
        <span class="planet-item-name">${d.name}</span>
        <span class="planet-item-dist">${id === 'sun' ? 'Center' : d.distanceAU + ' AU'}</span>
      `;
      item.addEventListener('click', () => {
        this.app.audio.playClick();
        this.selectBody(id, true);
      });
      this.planetList.appendChild(item);
    }
  }

  _buildBookmarks() {
    if (!this.bookmarkList) return;
    this.bookmarkList.innerHTML = '';
    for (const bm of BOOKMARKS_DEFAULT) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nav-btn';
      btn.textContent = bm.name;
      btn.addEventListener('click', () => {
        this.app.audio.playClick();
        this.app.audio.playWarp?.('hyper');
        this.app.cameraController.goToBookmark(bm);
        this.toast(`Navigate → ${bm.name}`);
      });
      this.bookmarkList.appendChild(btn);
    }
  }

  _buildNavButtons() {
    const hyper = this.$('btn-hyperjump');
    if (hyper) {
      hyper.addEventListener('click', () => {
        this.app.audio.playClick();
        const info = this.selectedUniverseInfo;
        if (info && this.app.universe) {
          const entry = this.app.universe.catalog.find((c) => c.id === info.id || c.name === info.name);
          if (entry) {
            this.app.audio.playWarp?.('hyper');
            this.app.cameraController.hyperJump(entry.position, entry.radius || 1000);
            this.toast(`Hyper jump → ${entry.name}`);
            return;
          }
        }
        const bm = this.app.universe?.getBookmark('nearby');
        if (bm) {
          this.app.audio.playWarp?.('hyper');
          this.app.cameraController.goToBookmark(bm);
          this.toast('Hyper jump → Nearby Stars');
        }
      });
    }

    const cine = this.$('btn-cinematic');
    if (cine) {
      cine.addEventListener('click', () => {
        this.app.audio.playClick();
        const mode = this.app.cameraController.toggleCinematic();
        cine.classList.toggle('active', mode === 'cinematic');
        this.toast(mode === 'cinematic' ? 'Cinematic mode' : 'Orbit mode');
      });
    }

    const mapBtns = document.querySelectorAll('[data-map-level]');
    mapBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.app.audio.playClick();
        const level = btn.dataset.mapLevel;
        const map = {
          solar: 'sol',
          stellar: 'nearby',
          galactic: 'milkyway',
          localGroup: 'localgroup',
          cosmic: 'cosmic',
        };
        const bm = this.app.universe?.getBookmark(map[level] || 'sol');
        if (bm) {
          this.app.audio.playWarp?.('hyper');
          this.app.cameraController.goToBookmark(bm);
          this.toast(`${btn.textContent}`);
        }
      });
    });
  }

  _bindMinimap() {
    // Minimap is CSS/canvas free — updated in updateUniverseHUD
  }

  _cssColor(hex) {
    return `#${(hex >>> 0).toString(16).padStart(6, '0')}`;
  }

  _initLabels() {
    for (const id of BODY_ORDER) {
      const d = PLANET_DATA[id];
      const el = document.createElement('div');
      el.className = 'planet-label';
      el.innerHTML = `<span>${d.name}</span><span class="dist">${id === 'sun' ? '0 AU' : d.distanceAU + ' AU'}</span>`;
      this.labelsContainer.appendChild(el);
      this.labelElements.set(id, el);
    }
    const moon = PLANET_DATA.earth.moonsData[0];
    const el = document.createElement('div');
    el.className = 'planet-label';
    el.innerHTML = `<span>${moon.name}</span><span class="dist">Satellite</span>`;
    this.labelsContainer.appendChild(el);
    this.labelElements.set('moon', el);
  }

  _bindEvents() {
    this.$('btn-pause').addEventListener('click', () => {
      this.app.audio.playClick();
      const paused = this.app.time.togglePause();
      this.$('btn-pause').textContent = paused ? '▶' : '⏸';
      this.toast(paused ? 'Simulation paused' : 'Simulation resumed');
    });

    this.$('btn-reset-cam').addEventListener('click', () => {
      this.app.audio.playClick();
      this.app.cameraController.reset();
      this.toast('Camera reset · Solar System');
    });

    this.$('btn-fly').addEventListener('click', () => {
      this.app.audio.playClick();
      const mode = this.app.cameraController.toggleFly();
      this.$('btn-fly').classList.toggle('active', mode === 'fly');
      this.crosshair.classList.toggle('hidden', mode !== 'fly');
      this.toast(mode === 'fly' ? 'Fly mode — WASD · +/- speed · Shift boost' : 'Orbit mode');
    });

    this.$('btn-warp').addEventListener('click', () => {
      this.app.audio.playClick();
      if (this.selectedUniverseInfo) {
        const entry = this.app.universe?.catalog.find(
          (c) => c.id === this.selectedUniverseInfo.id || c.name === this.selectedUniverseInfo.name
        );
        if (entry) {
          this.app.audio.playWarp?.('warp');
          this.app.cameraController.warpTo(entry.position, entry.radius || 50);
          this.toast(`Warp → ${entry.name}`);
          return;
        }
      }
      const id = this.selectedId || 'earth';
      const body = this.app.solarSystem.getBody(id);
      if (body) {
        const pos = body.getWorldPosition();
        this.app.audio.playWarp?.('warp');
        this.app.cameraController.warpTo(pos, body.getRadius());
        this.toast(`Warp → ${body.name}`);
      }
    });

    this.$('time-scale').addEventListener('input', (e) => {
      const v = Number(e.target.value);
      this.app.time.setScaleFromSlider(v);
      this.$('time-scale-val').textContent = this.app.time.getScaleLabel();
    });
    this.app.time.setScaleFromSlider(20);
    this.$('time-scale-val').textContent = this.app.time.getScaleLabel();

    this.$('tog-orbits').addEventListener('change', (e) => {
      this.app.solarSystem.setOrbitsVisible(e.target.checked);
    });
    this.$('tog-labels').addEventListener('change', (e) => {
      this.labelsVisible = e.target.checked;
      if (!e.target.checked) {
        this.labelElements.forEach((el) => el.classList.remove('visible'));
      }
    });
    this.$('tog-stars').addEventListener('change', (e) => {
      this.app.solarSystem.setStarfieldVisible(e.target.checked);
    });
    this.$('tog-constellations').addEventListener('change', (e) => {
      this.app.solarSystem.setConstellationsVisible(e.target.checked);
    });
    this.$('tog-auto-rotate').addEventListener('change', (e) => {
      this.app.cameraController.setAutoRotate(e.target.checked);
    });
    this.$('tog-measure').addEventListener('change', (e) => {
      this.measureMode = e.target.checked;
      this.measurePoints = [];
      this.measureHud.classList.toggle('show', e.target.checked);
      this.measureHud.textContent = e.target.checked
        ? 'Click two bodies to measure distance'
        : '';
    });

    this.$('scale-mode').addEventListener('change', (e) => {
      this.app.audio.playClick();
      this.app.solarSystem.setScaleMode(e.target.value);
      this.toast(e.target.value === 'real' ? 'Real-ish scale (compressed AU)' : 'Educational scale');
    });

    this.$('special-mode').addEventListener('change', (e) => {
      this.app.audio.playClick();
      this._applySpecialMode(e.target.value);
    });

    this.$('info-close').addEventListener('click', () => {
      this.infoPanel.classList.add('collapsed');
      this.selectedId = null;
      this.selectedUniverseInfo = null;
      this._highlightList(null);
    });

    this.$('btn-focus-planet').addEventListener('click', () => {
      this.app.audio.playClick();
      if (this.selectedUniverseInfo) {
        const entry = this.app.universe?.catalog.find(
          (c) => c.id === this.selectedUniverseInfo.id || c.name === this.selectedUniverseInfo.name
        );
        if (entry) {
          this.app.cameraController.focusOn(entry.position, entry.radius || 100);
          return;
        }
      }
      if (!this.selectedId) return;
      const body = this.app.solarSystem.getBody(this.selectedId);
      if (body) this.app.cameraController.focusOn(body.getWorldPosition(), body.getRadius());
    });

    this.$('btn-narrate').addEventListener('click', () => {
      this.app.audio.playClick();
      if (this.selectedUniverseInfo) {
        const d = this.selectedUniverseInfo;
        const text = `${d.name}. ${d.type || ''}. ${(d.facts && d.facts[0]) || ''}`;
        this.app.audio.narrate(text);
        return;
      }
      if (!this.selectedId) return;
      const d = this._getData(this.selectedId);
      const text = `${d.name}. ${d.type}. ${d.funFacts?.[0] || ''} Distance from Sun: ${d.distanceKm}.`;
      this.app.audio.narrate(text);
    });

    this.$('btn-fullscreen').addEventListener('click', () => {
      this.app.audio.playClick();
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });

    this.$('btn-screenshot').addEventListener('click', () => {
      this.app.audio.playClick();
      this.app.takeScreenshot();
      this.toast('Screenshot saved');
    });

    this.$('btn-audio').addEventListener('click', async () => {
      const on = await this.app.audio.toggle();
      this.$('btn-audio').textContent = on ? '🔊' : '🔇';
      this.toast(on ? 'Audio on' : 'Audio muted');
    });

    // Search — planets + universe catalog
    this.searchInput.addEventListener('input', () => this._onSearch());
    this.searchInput.addEventListener('focus', () => this._onSearch());
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-wrap')) {
        this.searchResults.classList.remove('open');
      }
    });
  }

  _applySpecialMode(mode) {
    this.app.solarSystem.setBlackHoleMode(false);
    this.app.solarSystem.setEclipseMode(null);
    this.modeBadge.classList.remove('show');

    if (mode === 'none') {
      this.toast('Normal mode');
      return;
    }
    if (mode === 'blackhole') {
      this.app.solarSystem.setBlackHoleMode(true);
      this.modeBadge.textContent = 'BLACK HOLE MODE';
      this.modeBadge.classList.add('show');
      this.app.cameraController.focusOn(new THREE.Vector3(0, 0, 0), 20);
      this.toast('Black hole mode engaged');
      return;
    }
    if (mode === 'solar-eclipse') {
      this.app.solarSystem.setEclipseMode('solar');
      this.modeBadge.textContent = 'SOLAR ECLIPSE';
      this.modeBadge.classList.add('show');
      const earth = this.app.solarSystem.getBody('earth');
      this.app.cameraController.focusOn(earth.getWorldPosition(), 4);
      this.toast('Solar eclipse alignment');
      return;
    }
    if (mode === 'lunar-eclipse') {
      this.app.solarSystem.setEclipseMode('lunar');
      this.modeBadge.textContent = 'LUNAR ECLIPSE';
      this.modeBadge.classList.add('show');
      const earth = this.app.solarSystem.getBody('earth');
      this.app.cameraController.focusOn(earth.getWorldPosition(), 6);
      this.toast('Lunar eclipse alignment');
    }
  }

  _getData(id) {
    if (id === 'moon') return PLANET_DATA.earth.moonsData[0];
    return PLANET_DATA[id];
  }

  selectBody(id, focus = false) {
    if (this.measureMode && id) {
      this.measurePoints.push(id);
      if (this.measurePoints.length === 1) {
        this.measureHud.textContent = `From: ${this._getData(id).name} — click second body`;
      } else if (this.measurePoints.length >= 2) {
        const a = this.app.solarSystem.getBody(this.measurePoints[0]);
        const b = this.app.solarSystem.getBody(this.measurePoints[1]);
        if (a && b) {
          const dist = a.getWorldPosition().distanceTo(b.getWorldPosition());
          const au = dist / AU;
          this.measureHud.textContent = `${a.name} ↔ ${b.name}: ${formatDistance(au)} (${dist.toFixed(1)} units)`;
        }
        this.measurePoints = [];
      }
      return;
    }

    this.selectedId = id;
    this.selectedUniverseInfo = null;
    this._highlightList(id);
    this._showInfo(id);
    if (focus) {
      const body = this.app.solarSystem.getBody(id);
      if (body) this.app.cameraController.focusOn(body.getWorldPosition(), body.getRadius());
    }
  }

  selectUniverseObject(info, focus = false) {
    this.selectedId = null;
    this.selectedUniverseInfo = info;
    this._highlightList(null);
    this._showUniverseInfo(info);
    if (focus) {
      const entry = this.app.universe?.catalog.find((c) => c.id === info.id || c.name === info.name);
      if (entry) {
        this.app.cameraController.focusOn(entry.position, entry.radius || 100);
      }
    }
  }

  _highlightList(id) {
    this.planetList.querySelectorAll('.planet-item').forEach((el) => {
      el.classList.toggle('active', el.dataset.id === id);
    });
  }

  _showInfo(id) {
    const d = this._getData(id);
    if (!d) return;

    this.infoPanel.classList.remove('collapsed');
    this.$('info-name').textContent = d.name;
    this.$('info-type').textContent = d.type;
    this.$('info-image').style.background = d.imageGradient || '#111';

    const stats = [
      ['Diameter', d.realRadiusKm ? `${(d.realRadiusKm * 2).toLocaleString()} km` : '—'],
      ['Mass', d.mass],
      ['Gravity', d.gravity],
      ['Distance from Sun', d.distanceKm],
      ['Length of day', d.dayLength],
      ['Length of year', d.yearLength],
      ['Moons', String(d.moons ?? 0)],
      ['Temperature', d.temperature],
    ];

    this.$('info-stats').innerHTML = stats
      .map(
        ([label, value]) =>
          `<div class="stat-row"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`
      )
      .join('');

    this.$('info-atm-text').textContent = d.atmosphere || '—';
    this.$('info-facts-list').innerHTML = (d.funFacts || []).map((f) => `<li>${f}</li>`).join('');
  }

  _showUniverseInfo(info) {
    this.infoPanel.classList.remove('collapsed');
    this.$('info-name').textContent = info.name || '—';
    this.$('info-type').textContent = info.type || info.category || 'Cosmic object';
    this.$('info-image').style.background =
      'radial-gradient(circle at 40% 40%, #1a3060, #050810 70%)';

    const stats = [
      ['Type', info.type || '—'],
      ['Distance', info.distance || '—'],
      ['Radius', info.radius || '—'],
      ['Mass', info.mass || '—'],
      ['Temperature', info.temperature || '—'],
      ['Age', info.age || '—'],
      ['Brightness', info.brightness || '—'],
    ].filter(([, v]) => v && v !== '—');

    this.$('info-stats').innerHTML = stats
      .map(
        ([label, value]) =>
          `<div class="stat-row"><span class="stat-label">${label}</span><span class="stat-value">${value}</span></div>`
      )
      .join('');

    this.$('info-atm-text').textContent = info.atmosphere || info.spectralClass
      ? `Spectral: ${info.spectralClass || '—'} · Density: ${info.density || '—'}`
      : 'Deep-space object';
    this.$('info-facts-list').innerHTML = (info.facts || info.funFacts || [])
      .map((f) => `<li>${f}</li>`)
      .join('');
  }

  _onSearch() {
    const q = this.searchInput.value.trim().toLowerCase();
    if (!q) {
      this.searchResults.classList.remove('open');
      this.searchResults.innerHTML = '';
      return;
    }

    const planetMatches = BODY_ORDER.concat(['moon']).filter((id) => {
      const d = this._getData(id);
      return d.name.toLowerCase().includes(q) || id.includes(q);
    });

    const universeMatches = this.app.universe?.search(q) || [];

    const items = [];
    for (const id of planetMatches) {
      items.push({ kind: 'planet', id, label: this._getData(id).name, cat: 'Planet' });
    }
    for (const e of universeMatches) {
      items.push({ kind: 'universe', entry: e, label: e.name, cat: e.category });
    }

    this.searchResults.innerHTML = items
      .slice(0, 24)
      .map(
        (it, i) =>
          `<li data-idx="${i}"><span class="search-cat">${it.cat}</span> ${it.label}</li>`
      )
      .join('');
    this.searchResults.classList.toggle('open', items.length > 0);

    this.searchResults.querySelectorAll('li').forEach((li) => {
      li.addEventListener('click', () => {
        this.app.audio.playClick();
        const it = items[Number(li.dataset.idx)];
        if (it.kind === 'planet') {
          this.selectBody(it.id, true);
        } else {
          this.selectUniverseObject(it.entry.info || it.entry, false);
          this.app.audio.playWarp?.('hyper');
          this.app.cameraController.hyperJump(it.entry.position, it.entry.radius || 1000);
          this.toast(`Travel → ${it.label}`);
        }
        this.searchResults.classList.remove('open');
        this.searchInput.value = '';
      });
    });
  }

  updateLabels(camera, bodies) {
    if (!this.labelsVisible) return;
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Hide planet labels when zoomed far into universe
    const camDist = camera.position.length();
    const showPlanets = camDist < 8000;

    for (const [id, el] of this.labelElements) {
      if (!showPlanets) {
        el.classList.remove('visible');
        continue;
      }
      const body = bodies.get(id);
      if (!body) {
        el.classList.remove('visible');
        continue;
      }
      const pos = body.getWorldPosition();
      const projected = pos.clone().project(camera);
      if (projected.z > 1) {
        el.classList.remove('visible');
        continue;
      }
      const x = (projected.x * 0.5 + 0.5) * w;
      const y = (-projected.y * 0.5 + 0.5) * h;
      if (x < -50 || x > w + 50 || y < -50 || y > h + 50) {
        el.classList.remove('visible');
        continue;
      }
      const dist = camera.position.distanceTo(pos);
      if (dist > 2500 || dist < body.getRadius() * 1.2) {
        el.classList.remove('visible');
        continue;
      }
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.classList.add('visible');
    }
  }

  updateUniverseHUD(universe) {
    if (!universe) return;
    const stats = universe.getStats();
    if (this.scaleHud) {
      this.scaleHud.innerHTML = `<span class="scale-level">${stats.level}</span><span class="scale-dist">${stats.distance}</span>`;
    }
    if (this.statsPanel) {
      this.statsPanel.innerHTML = `
        <div class="stat-mini"><span>Scale</span><b>${stats.level}</b></div>
        <div class="stat-mini"><span>Catalog</span><b>${stats.catalogSize}</b></div>
        <div class="stat-mini"><span>Nearby stars</span><b>${stats.starsNearby}</b></div>
        <div class="stat-mini"><span>Galaxies</span><b>${stats.galaxies}</b></div>
        <div class="stat-mini"><span>Quality</span><b>${stats.quality}</b></div>
      `;
    }
    // Minimap scale indicator
    if (this.minimap) {
      const levels = ['solar', 'stellar', 'galactic', 'localGroup', 'cluster', 'cosmic'];
      const idx = levels.indexOf(universe.scale.levelId);
      this.minimap.querySelectorAll('.mm-ring').forEach((ring, i) => {
        ring.classList.toggle('active', i === idx);
      });
    }
  }

  setWarpOverlay(on, kind = 'warp') {
    if (!this.warpOverlay) return;
    this.warpOverlay.classList.toggle('active', on);
    this.warpOverlay.dataset.kind = kind || 'warp';
  }

  updateFPS(fps) {
    this.fpsEl.textContent = `FPS: ${fps}`;
  }

  toast(msg, ms = 2200) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.toastEl.classList.remove('show'), ms);
  }
}

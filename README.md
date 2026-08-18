# Solar System Explorer

Premium interactive 3D Solar System built with **Three.js**, **Vite**, **GSAP**, and **lil-gui**.

Explore all eight planets, the Moon, asteroid & Kuiper belts, comets, and cinematic space effects in real time.

![Three.js](https://img.shields.io/badge/Three.js-0.172-black?logo=threedotjs)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite)
![License](https://img.shields.io/badge/license-MIT-green)

---

## Features

### Celestial bodies
- **Sun** with volumetric glow, corona, and point-light shadows  
- **Mercury → Neptune** with procedural NASA-inspired PBR textures  
- **Earth** atmosphere scattering, animated clouds, day/night via lighting  
- **Moon** orbiting Earth  
- **Saturn** (and Uranus) rings with transparency & Cassini-style gaps  
- **Asteroid belt** between Mars and Jupiter  
- **Kuiper belt** beyond Neptune  
- Occasional **comets** with dual tails  

### Visual quality
- Physically based lighting (ACES tone mapping)  
- Soft shadows (PCF)  
- UnrealBloom + vignette post-processing  
- Dense starfield (~33k points), nebulas, Milky Way band  
- Optional constellation overlays  
- Level of Detail (LOD) on planets  
- Frustum culling on belts & orbits  

### Animation & camera
- Orbital revolution + axial rotation (period-accurate ratios)  
- Time scale slider & pause/resume  
- OrbitControls (zoom, pan, damping)  
- Auto-rotate  
- Double-click / panel select to **focus** with GSAP transitions  
- **Warp speed** camera jump  
- **Spaceship (fly)** mode — WASD + arrows  
- Intro fly-through  

### UI
- Dark futuristic **glassmorphism** HUD  
- Planet list, search, info panel (stats, atmosphere, fun facts)  
- Toggles: orbits, labels, stars, constellations, measure tool  
- FPS counter, screenshot, fullscreen  
- Scale modes: Educational / Real-ish  
- Special modes: Solar eclipse, Lunar eclipse, Black hole  

### Audio
- Procedural ambient space drone + sparse cinematic pads (Web Audio)  
- UI click sounds  
- Optional speech-synthesis **narration**  

---

## Quick start

```bash
# From this folder
npm install
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

### Production build

```bash
npm run build
npm run preview
```

---

## Controls

| Input | Action |
|--------|--------|
| Left drag | Orbit camera |
| Scroll | Zoom |
| Right drag | Pan |
| Double-click body | Focus camera |
| Single-click body | Open info |
| **P** | Pause / resume |
| **G** | Toggle advanced lil-gui |
| **M** | Trigger meteor shower |
| Fly mode: **WASD** | Move |
| Fly mode: **Arrows** | Look |
| Fly mode: **Shift** | Boost |
| Fly mode: **Q / E** | Up / down |

---

## Project structure

```
solar-system/
├── index.html
├── package.json
├── vite.config.js
├── public/
│   ├── audio/          # optional external assets
│   └── textures/       # optional external textures
└── src/
    ├── main.js
    ├── style.css
    ├── config/
    │   ├── constants.js
    │   └── planets.js      # scientific facts + scene params
    ├── core/
    │   ├── App.js
    │   ├── CameraController.js
    │   ├── PostProcessing.js
    │   └── TimeController.js
    ├── celestial/
    │   ├── CelestialBody.js
    │   ├── Sun.js
    │   ├── Starfield.js
    │   ├── AsteroidBelt.js
    │   ├── Comet.js
    │   └── MeteorSystem.js
    ├── systems/
    │   └── SolarSystem.js
    ├── ui/
    │   └── UIManager.js
    ├── audio/
    │   └── AudioManager.js
    └── utils/
        ├── MathUtils.js
        └── TextureFactory.js   # procedural HD textures
```

---

## Architecture notes

- **Educational scale** keeps all planets visible (true planetary radii differ by orders of magnitude).  
- **Real scale** shrinks planets toward true relative size while keeping a compressed AU for navigation.  
- Textures are **procedural** (canvas → Three.js textures) so the project works offline without CORS issues. You can swap in NASA / Solar System Scope maps inside `TextureFactory.js`.  
- Simulation time maps UI slider → days/second so orbital periods stay relatively consistent.

---

## Tech stack

- [Three.js](https://threejs.org/) (WebGL, EffectComposer, UnrealBloomPass, OrbitControls)  
- [Vite](https://vitejs.dev/) + ES modules  
- [GSAP](https://gsap.com/) camera animation  
- [lil-gui](https://lil-gui.georgealways.com/) advanced panel  

---

## License

MIT — free to use and modify. Planetary facts are approximate for educational presentation.

/**
 * Universe-scale constants.
 * Scene units are compressed so the full observable-universe hierarchy
 * fits in a real-time WebGL camera while the Solar System remains at origin.
 */

/** Distance bands (camera distance from Solar System origin) */
export const SCALE_LEVELS = {
  SOLAR: { id: 'solar', name: 'Solar System', min: 0, max: 4_000 },
  STELLAR: { id: 'stellar', name: 'Nearby Stars', min: 2_500, max: 80_000 },
  GALACTIC: { id: 'galactic', name: 'Milky Way', min: 40_000, max: 600_000 },
  LOCAL_GROUP: { id: 'localGroup', name: 'Local Group', min: 300_000, max: 4_000_000 },
  CLUSTER: { id: 'cluster', name: 'Galaxy Clusters', min: 2_000_000, max: 20_000_000 },
  COSMIC: { id: 'cosmic', name: 'Cosmic Web', min: 10_000_000, max: 80_000_000 },
};

export const UNIVERSE_CAMERA = {
  far: 100_000_000,
  maxDistance: 60_000_000,
  minDistance: 2,
  /** Adaptive near plane by distance (avoids z-fighting) */
  nearAtDistance(dist) {
    if (dist < 500) return 0.1;
    if (dist < 50_000) return dist * 0.0002;
    if (dist < 1_000_000) return dist * 0.0005;
    return dist * 0.001;
  },
};

/** Nearby-star shell around the Solar System */
export const NEARBY_STARS = {
  count: 320,
  systemsWithPlanets: 48,
  minDist: 6_000,
  maxDist: 70_000,
  seed: 0x51a75eed,
};

/** Milky Way — Solar System sits in an arm; galactic centre is offset */
export const MILKY_WAY = {
  seed: 0x4d11c4a,
  starCount: 120_000,
  armCount: 4,
  radius: 140_000,
  thickness: 6_000,
  /** Galactic centre relative to Solar System (Orion Arm approx) */
  centerOffset: [95_000, 0, 35_000],
  bulgeRadius: 18_000,
  barLength: 28_000,
  rotationSpeed: 0.0008,
  sagAMassDisplay: '4.3 × 10⁶ M☉',
};

export const GALAXY_TYPES = [
  'spiral',
  'barredSpiral',
  'elliptical',
  'lenticular',
  'irregular',
  'ring',
];

export const LOCAL_GROUP = {
  seed: 0x10ca167,
  galaxies: [
    {
      id: 'milkyway',
      name: 'Milky Way',
      type: 'barredSpiral',
      isPrimary: true,
    },
    {
      id: 'andromeda',
      name: 'Andromeda (M31)',
      type: 'spiral',
      position: [2_200_000, 80_000, -900_000],
      size: 1.15,
      color: [0.85, 0.88, 1.0],
      starCount: 55_000,
      rotation: 0.0004,
      age: '10 Gyr',
      distanceLy: '2.5 million ly',
    },
    {
      id: 'triangulum',
      name: 'Triangulum (M33)',
      type: 'spiral',
      position: [1_600_000, -120_000, 1_100_000],
      size: 0.55,
      color: [0.9, 0.85, 1.0],
      starCount: 45_000,
      rotation: 0.0006,
      age: '8 Gyr',
      distanceLy: '2.7 million ly',
    },
    {
      id: 'lmc',
      name: 'Large Magellanic Cloud',
      type: 'irregular',
      position: [180_000, -40_000, 90_000],
      size: 0.22,
      color: [1.0, 0.75, 0.65],
      starCount: 25_000,
      rotation: 0.001,
      age: '1.5 Gyr',
      distanceLy: '163,000 ly',
    },
    {
      id: 'smc',
      name: 'Small Magellanic Cloud',
      type: 'irregular',
      position: [150_000, 30_000, 120_000],
      size: 0.14,
      color: [0.95, 0.8, 0.9],
      starCount: 15_000,
      rotation: 0.0012,
      age: '2 Gyr',
      distanceLy: '200,000 ly',
    },
    {
      id: 'draco',
      name: 'Draco Dwarf',
      type: 'elliptical',
      position: [-220_000, 180_000, -60_000],
      size: 0.08,
      color: [0.9, 0.9, 0.85],
      starCount: 8_000,
      rotation: 0.0003,
      age: '12 Gyr',
      distanceLy: '260,000 ly',
    },
    {
      id: 'fornax',
      name: 'Fornax Dwarf',
      type: 'elliptical',
      position: [90_000, -200_000, -250_000],
      size: 0.1,
      color: [0.95, 0.88, 0.8],
      starCount: 10_000,
      rotation: 0.00025,
      age: '11 Gyr',
      distanceLy: '460,000 ly',
    },
  ],
};

export const COSMIC_WEB = {
  seed: 0xc05b1c,
  filamentCount: 28,
  superclusterCount: 12,
  voidCount: 8,
  extent: 35_000_000,
  particlePerFilament: 4_500,
};

export const NEBULA_TYPES = [
  'emission',
  'reflection',
  'planetary',
  'dark',
  'supernovaRemnant',
];

export const STAR_SPECTRAL = [
  { class: 'O', temp: 35000, color: [0.6, 0.7, 1.0], size: 2.8, weight: 0.02 },
  { class: 'B', temp: 20000, color: [0.7, 0.8, 1.0], size: 2.2, weight: 0.06 },
  { class: 'A', temp: 8500, color: [0.85, 0.9, 1.0], size: 1.6, weight: 0.12 },
  { class: 'F', temp: 6500, color: [1.0, 0.98, 0.9], size: 1.3, weight: 0.18 },
  { class: 'G', temp: 5500, color: [1.0, 0.95, 0.75], size: 1.0, weight: 0.22 },
  { class: 'K', temp: 4200, color: [1.0, 0.75, 0.45], size: 0.85, weight: 0.24 },
  { class: 'M', temp: 3200, color: [1.0, 0.5, 0.35], size: 0.65, weight: 0.16 },
];

export const STAR_NAMES_PREFIX = [
  'Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta',
  'Proxima', 'Kepler', 'Gliese', 'Wolf', 'Luyten', 'Ross', 'Barnard',
  'Sirius', 'Vega', 'Altair', 'Deneb', 'Rigel', 'Polaris', 'Aldebaran',
  'Cygnus', 'Lyra', 'Orion', 'Draco', 'Phoenix', 'Aquila', 'Centauri',
  'Tau', 'Sigma', 'Rho', 'Pi', 'Mu', 'Nu', 'Xi', 'Omicron',
];

export const STAR_NAMES_SUFFIX = [
  'Prime', 'Major', 'Minor', 'Ceti', 'Eridani', 'Cygni', 'Pegasi',
  'Tauri', 'Scorpii', 'Leonis', 'Virginis', 'Aquarii', 'Persei',
  'Indi', 'Hydrae', 'Serpentis', 'Borealis', 'Australis',
];

export const BOOKMARKS_DEFAULT = [
  { id: 'sol', name: 'Solar System', position: [0, 80, 220], target: [0, 0, 0], level: 'solar' },
  { id: 'earth', name: 'Earth View', position: [55, 25, 55], target: [50, 0, 0], level: 'solar' },
  { id: 'nearby', name: 'Nearby Stars', position: [0, 8_000, 25_000], target: [0, 0, 0], level: 'stellar' },
  { id: 'milkyway', name: 'Milky Way Overview', position: [0, 180_000, 220_000], target: [95_000, 0, 35_000], level: 'galactic' },
  { id: 'sgrA', name: 'Sagittarius A*', position: [92_000, 4_000, 38_000], target: [95_000, 0, 35_000], level: 'galactic' },
  { id: 'andromeda', name: 'Andromeda Galaxy', position: [2_200_000, 400_000, -400_000], target: [2_200_000, 80_000, -900_000], level: 'localGroup' },
  { id: 'localgroup', name: 'Local Group', position: [800_000, 1_200_000, 1_500_000], target: [500_000, 0, 0], level: 'localGroup' },
  { id: 'cosmic', name: 'Cosmic Web', position: [0, 12_000_000, 18_000_000], target: [0, 0, 0], level: 'cosmic' },
];

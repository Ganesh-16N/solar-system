/**
 * Global simulation constants.
 * Educational scale is used by default so all planets remain visible.
 */

export const AU = 50; // scene units per AU (educational)
export const REAL_AU = 149597870.7; // km

/** Default time scale: 1 sim-day per real second at slider = 20 */
export const BASE_DAY_PER_SECOND = 1;

export const CAMERA = {
  fov: 55,
  near: 0.1,
  far: 100_000_000, // extended for universe exploration
  defaultPosition: [0, 80, 220],
  defaultTarget: [0, 0, 0],
  minDistance: 2,
  maxDistance: 60_000_000,
};

export const BLOOM = {
  strength: 0.55,
  radius: 0.45,
  threshold: 0.88,
};

export const STARFIELD = {
  count: 45000,
  radius: 3500,
  nebulaCount: 12,
};

export const ASTEROID_BELT = {
  innerAU: 2.2,
  outerAU: 3.2,
  count: 4000,
};

export const KUIPER_BELT = {
  innerAU: 30,
  outerAU: 50,
  count: 6000,
};

export const COLORS = {
  sun: 0xffdd66,
  orbit: 0x3a5a8c,
  label: 0xaaccff,
  measure: 0xffd166,
  blackHole: 0x000000,
};

/** Soft shadow cascade-ish settings */
export const SHADOWS = {
  mapSize: 2048,
  bias: -0.0002,
  normalBias: 0.02,
};

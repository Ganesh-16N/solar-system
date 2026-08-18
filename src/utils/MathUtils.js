/**
 * Lightweight math helpers for orbital mechanics & camera work.
 */

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function degToRad(d) {
  return (d * Math.PI) / 180;
}

export function radToDeg(r) {
  return (r * 180) / Math.PI;
}

/** Keplerian-ish position on ellipse in XZ plane */
export function ellipticalPosition(semiMajor, eccentricity, trueAnomaly) {
  const r = (semiMajor * (1 - eccentricity * eccentricity)) / (1 + eccentricity * Math.cos(trueAnomaly));
  return {
    x: r * Math.cos(trueAnomaly),
    z: r * Math.sin(trueAnomaly),
    r,
  };
}

export function formatDistance(au) {
  if (au < 0.01) return `${(au * 149597870.7).toFixed(0)} km`;
  if (au < 1) return `${au.toFixed(3)} AU`;
  if (au < 10) return `${au.toFixed(2)} AU`;
  return `${au.toFixed(1)} AU`;
}

export function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

export function randomSpherePoint(radius) {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  return {
    x: radius * Math.sin(phi) * Math.cos(theta),
    y: radius * Math.sin(phi) * Math.sin(theta),
    z: radius * Math.cos(phi),
  };
}

/**
 * Deterministic PRNG (mulberry32) for procedural generation.
 */

export class SeededRandom {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
    this._state = this.seed || 1;
  }

  /** @returns {number} [0, 1) */
  next() {
    let t = (this._state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min, max) {
    return min + this.next() * (max - min);
  }

  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  pick(arr) {
    return arr[this.int(0, arr.length - 1)];
  }

  /** Weighted pick: items = [{ weight, ... }] */
  weighted(items) {
    let total = 0;
    for (const it of items) total += it.weight;
    let r = this.next() * total;
    for (const it of items) {
      r -= it.weight;
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  }

  bool(p = 0.5) {
    return this.next() < p;
  }

  /** Gaussian-ish via Box–Muller */
  gaussian(mean = 0, std = 1) {
    const u = 1 - this.next();
    const v = this.next();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    return mean + z * std;
  }

  /** Derive a child seed for subsystems */
  fork(label = 0) {
    const n = typeof label === 'string'
      ? [...label].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 0x9e3779b1), this.seed)
      : (this.seed ^ (label * 0x9e3779b1)) >>> 0;
    return new SeededRandom(n >>> 0);
  }
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

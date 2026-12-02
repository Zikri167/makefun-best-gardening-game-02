// rng.js — deterministic seeded random number generation.
// Every gameplay roll (weather, prices, pests, orders) flows through here so
// a seed always reproduces the same year. No Math.random anywhere in state.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  function next() {
    // mulberry32
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    chance(p) { return next() < p; },
    range(min, max) { return min + next() * (max - min); },
    state() { return s; },
  };
}

// A tiny hash so visual-only variation (cloud shapes, sway phase) can be
// derived from an index without touching the gameplay RNG stream.
export function hash01(n) {
  let x = Math.imul(n + 1, 2654435761) >>> 0;
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/**
 * Pure deterministic noise & hash utilities for time-continuous generative trails.
 * Zero per-frame Math.random() calls anywhere in the trail rendering pipeline.
 */

export function hash11(p: number): number {
  const s = Math.sin(p * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function hash12(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 10000;
}

// 2D Simplex Noise (Gustavson's compact implementation)
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

const GRAD2: ReadonlyArray<[number, number]> = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
];

function dotGrad(hashIdx: number, x: number, y: number): number {
  const g = GRAD2[hashIdx & 7];
  return g[0] * x + g[1] * y;
}

function permHash(i: number, j: number): number {
  let h = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) & 7;
}

/** Smooth continuous 2D Simplex noise in approximately [-1, 1]. */
export function simplex2D(xin: number, yin: number): number {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);

  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;

  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;

  let n0 = 0;
  let n1 = 0;
  let n2 = 0;

  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 >= 0) {
    t0 *= t0;
    n0 = t0 * t0 * dotGrad(permHash(i, j), x0, y0);
  }

  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 >= 0) {
    t1 *= t1;
    n1 = t1 * t1 * dotGrad(permHash(i + i1, j + j1), x1, y1);
  }

  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 >= 0) {
    t2 *= t2;
    n2 = t2 * t2 * dotGrad(permHash(i + 1, j + 1), x2, y2);
  }

  return 70 * (n0 + n1 + n2);
}

/** 3-octave Fractal Brownian Motion built on deterministic simplex2D. */
export function fbm2D(x: number, y: number, octaves: number = 3): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * simplex2D(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

/** Divergence-free 2D curl velocity field for silky drifting bubbles & optical remnants. */
export function curl2D(x: number, y: number): { x: number; y: number } {
  const eps = 0.015;
  const n1 = simplex2D(x, y + eps);
  const n2 = simplex2D(x, y - eps);
  const n3 = simplex2D(x + eps, y);
  const n4 = simplex2D(x - eps, y);
  const dx = (n1 - n2) / (2 * eps);
  const dy = -(n3 - n4) / (2 * eps);
  return { x: dx, y: dy };
}

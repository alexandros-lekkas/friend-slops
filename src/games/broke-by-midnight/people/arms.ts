/**
 * The arms you see of yourself: a hand and a forearm in one smooth piece, with the sleeve, cuff or bangle your friends see on
 * you. One shape at rest and one that pushes. Slow, so tools/arms.mjs runs it ahead of time and saves the result in src/people/own.
 */
import { Color } from 'three';
import { facing } from './hand';
import type { Mould, Thin } from './mould';
import { brick, egg, limb, melt, polygonize, type Shape, type V } from './sculpt';
import { coat, type Stuff } from './stuff';

const { abs, hypot, max, min, sin, cos } = Math;

// A right hand with the middle of its palm at 0: fingers along +z, the back up, the thumb at +x, the forearm along -z.

/** A soft sausage along a curve, thinner towards its end. */
const sausage = ([a, b, c]: readonly [V, V, V], ra: number, rb: number): Shape => {
  const n = 8;
  const at = (t: number): V => [0, 1, 2].map((k) => a[k] * (1 - t) ** 2 + 2 * b[k] * t * (1 - t) + c[k] * t * t) as unknown as V;
  return melt(0.004, ...Array.from({ length: n }, (_, i) => limb(at(i / n), at((i + 1) / n), ra + ((rb - ra) * i) / n, ra + ((rb - ra) * (i + 1)) / n)));
};
const LONG = [0.94, 1, 0.97, 0.85];
/** Fingers fallen half shut, as a hand hangs, and spread flat to push. */
const HANDS: Record<'rest' | 'push', Shape> = {
  rest: melt(0.016,
    melt(0.03, brick([0, 0, -0.01], [0.046, 0.026, 0.044], 0.024), egg([0, -0.003, -0.04], [0.041, 0.031, 0.042])),
    melt(0.0035, ...LONG.map((l, i) => { const x = 0.0385 - i * 0.0257; return sausage([[x * 0.98, 0.008, 0.02], [x * 1.08, 0.022, 0.034 + 0.078 * l], [x * 1.04, -0.042, 0.036 + 0.074 * l]], 0.0192, 0.0172); })),
    sausage([[0.022, 0.002, -0.036], [0.07, 0.006, -0.024], [0.082, -0.006, 0.026]], 0.0215, 0.0178)),
  push: melt(0.02,
    melt(0.03, brick([0, 0, -0.008], [0.047, 0.02, 0.048], 0.02), egg([0, -0.002, -0.045], [0.042, 0.03, 0.04])),
    melt(0.006, ...LONG.map((l, i) => { const x = 0.0385 - i * 0.0257; return sausage([[x, 0.002, 0.024], [x * 1.12, 0.008, 0.03 + 0.05 * l], [x * 1.24, -0.004, 0.03 + 0.094 * l]], 0.0188, 0.0162); })),
    sausage([[0.026, -0.004, -0.035], [0.068, -0.004, -0.018], [0.082, -0.006, 0.03]], 0.0212, 0.0172)),
};
/** How far the pushing hand bends back at the wrist. */
const BENT = 1.02;

interface Piece { shape: Shape; color: string; stuff: Stuff; fine?: number }
interface Arm { skin: string; hand: number; wrist: number; arm: number; worn?: (top: (z: number) => number) => Piece[]; left?: (top: (z: number) => number) => Piece[] }
const smooth = (a: number, b: number, v: number) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Cloth round the arm: from its open end at `z0` back, `out` thick, a little wider here and there. */
const sleeve = (top: (z: number) => number, z0: number, out: number, flare = 0, long = 0.95): Shape => (x, y, z) => {
  const r = top(z) + out + flare * smooth(-0.16, 0.02, z - z0) + 0.0018 * sin(z * 70 + x * 20) * smooth(0.05, 0.12, z0 - z);
  const [a, b] = [hypot(x, y * 1.04) - r, max(z - z0, -long - z)];
  return (min(0, max(a, b)) + hypot(max(0, a + 0.007), max(0, b + 0.007)) - (max(a, b) > -0.007 ? 0.007 : 0)) * 0.86;
};
/** A band of it, thicker: cuffs and rolled ends. */
const roll = (top: (z: number) => number, z0: number, wide: number, out: number): Shape => (x, y, z) => {
  const [a, b] = [hypot(x, y * 1.04) - top(z) - out, abs(z - z0 + wide / 2) - wide / 2];
  const s = 0.01;
  return (hypot(max(0, a + s), max(0, b + s)) - s + min(0, max(a, b) + s)) * 0.86;
};
/** A stripe along a sleeve, `at` metres to the side of its top. */
const stripe = (cloth: Shape, z0: number, at: number, wide: number): Shape => (x, y, z) => max(cloth(x, y, z) - 0.0022, abs(x - at) - wide / 2, -y, z - z0) * 0.8;

const [CREAM, GOLD] = ['#ffdcae', '#e8a537'];
export const ARMS: Record<string, Arm> = {
  // Short sleeves in the strongman's red, just in sight behind a thick bare arm.
  0: { skin: '#df8c5e', hand: 1.08, wrist: 0.042, arm: 0.056, worn: (t) => [{ shape: sleeve(t, -0.19, 0.014, 0.004), color: '#d8533a', stuff: 'cloth' }, { shape: roll(t, -0.182, 0.026, 0.021), color: CREAM, stuff: 'cloth', fine: 0.8 }] },
  1: { skin: '#a0632f', hand: 0.92, wrist: 0.0315, arm: 0.041, left: (t) => [{ shape: (x, y, z) => hypot(hypot(x, y) - t(-0.115) - 0.004, max(0, abs(z + 0.115) - 0.006)) - 0.0088, color: GOLD, stuff: 'metal', fine: 0.7 }] },
  2: { skin: '#f0ab7c', hand: 1.04, wrist: 0.037, arm: 0.046, worn: (t) => [{ shape: sleeve(t, -0.108, 0.017), color: '#477c4b', stuff: 'cloth' }, { shape: roll(t, -0.085, 0.036, 0.024), color: CREAM, stuff: 'cloth', fine: 0.8 }, ...[-0.017, 0.017].map((at): Piece => ({ shape: stripe(sleeve(t, -0.108, 0.017), -0.108, at, 0.013), color: CREAM, stuff: 'cloth', fine: 0.7 }))] },
  3: { skin: '#c67d48', hand: 1, wrist: 0.035, arm: 0.045, worn: (t) => [{ shape: sleeve(t, -0.165, 0.013, 0.004), color: '#e69a32', stuff: 'cloth' }, { shape: roll(t, -0.14, 0.05, 0.022), color: '#e69a32', stuff: 'cloth', fine: 0.8 }] },
  4: { skin: '#eda06a', hand: 0.94, wrist: 0.0325, arm: 0.042, worn: (t) => [{ shape: sleeve(t, -0.108, 0.016), color: '#ca9ad4', stuff: 'cloth' }, { shape: roll(t, -0.085, 0.048, 0.022), color: '#ca9ad4', stuff: 'cloth', fine: 0.8 }] },
  5: { skin: '#da8f5a', hand: 0.95, wrist: 0.033, arm: 0.042, worn: (t) => [{ shape: sleeve(t, -0.108, 0.016), color: '#ffd9b2', stuff: 'cloth' }, { shape: roll(t, -0.085, 0.034, 0.0225), color: '#c4362f', stuff: 'cloth', fine: 0.8 }, { shape: stripe(sleeve(t, -0.108, 0.016), -0.108, 0.006, 0.022), color: '#c4362f', stuff: 'cloth', fine: 0.7 }] },
};

/** `last` is where the corners of what only the left arm wears begin. */
export interface Own { last: number; mould: Mould }

/** Sculpts one arm. Along the plain forearm points stand further apart, and `thin` takes away what makes no difference. */
export function armOf(key: string, pose: 'rest' | 'push', thin: Thin): Own {
  const { skin, hand: k, wrist, arm, worn, left } = ARMS[key];
  const top = (z: number) => wrist * 0.9 + (arm - wrist * 0.9) * smooth(-0.05, -0.34, z) + 0.02 * smooth(-0.34, -0.9, z);
  const fingers = HANDS[pose];
  const [c, s] = [cos(BENT), sin(BENT)];
  const wristAt: V = [0, 0, -0.066 * k];
  const hand: Shape = pose === 'rest' ? (x, y, z) => fingers(x / k, y / k, z / k) * k
    // Turned about the wrist: fingers up, palm ahead.
    : facing(fingers, [0, 0.066 * k * s, wristAt[2] + 0.066 * k * c], [1, 0, 0], [0, c, -s], [0, s, c], k);
  const fore: Shape = (x, y, z) => max(hypot(x, y * 1.06, max(0, z - wristAt[2])) - top(z), -0.95 - z) * 0.9;
  const pieces: Piece[] = [{ shape: melt(0.03, hand, fore), color: skin, stuff: 'skin' }, ...(worn?.(top) ?? [])];
  const only = left?.(top) ?? [];
  const [position, normal, color, index]: number[][] = [[], [], [], []];
  let last = -1;
  const paint = new Color();
  for (const [i, piece] of [...pieces, ...only].entries()) {
    if (i === pieces.length) last = index.length;
    const cell = (piece.stuff === 'skin' ? 0.0058 : 0.0052) * k * (piece.fine ?? 1);
    const m = polygonize(piece.shape, [-0.13, -0.11, pose === 'rest' ? -0.52 : -0.92], [0.13, 0.17, 0.17], cell);
    // Points come from a coarse grid: pull each onto the surface.
    const e = cell * 0.3;
    for (let q = 0; q < m.position.length; q += 3) for (let turn = 0; turn < 3; turn++) {
      const [x, y, z] = m.position.subarray(q, q + 3);
      const d = piece.shape(x, y, z);
      const n = [piece.shape(x + e, y, z) - piece.shape(x - e, y, z), piece.shape(x, y + e, z) - piece.shape(x, y - e, z), piece.shape(x, y, z + e) - piece.shape(x, y, z - e)];
      const l = hypot(...n) || 1;
      const go = turn < 2 ? max(-cell, min(cell, (d * 2 * e) / l)) * 0.8 : 0;
      for (let a = 0; a < 3; a++) { m.position[q + a] -= (n[a] / l) * go; m.normal[q + a] = n[a] / l; }
    }
    // Under a sleeve there is nothing to see.
    const under = i === 0 ? pieces.slice(1) : [];
    const kept: number[] = [];
    for (let t = 0; t < m.index.length; t += 3) {
      const tri = [m.index[t], m.index[t + 1], m.index[t + 2]];
      if (!tri.every((v) => m.position[v * 3 + 2] < (pose === 'rest' ? -0.48 : -0.88) || under.some(({ shape }) => shape(m.position[v * 3], m.position[v * 3 + 1], m.position[v * 3 + 2]) < -0.004))) kept.push(...tri);
    }
    const list = thin(new Uint32Array(kept), m.position, m.normal, 3, [0.02, 0.02, 0.02], piece.stuff === 'skin' ? 0.0008 : 0.0011);
    const named = new Map<number, number>();
    for (const v of list) {
      let j = named.get(v);
      if (j === undefined) {
        named.set(v, (j = position.length / 3));
        const [x, y, z] = m.position.subarray(v * 3, v * 3 + 3), [a, b, d] = m.normal.subarray(v * 3, v * 3 + 3);
        // Softly darker where fingers lie side by side, and where the arm goes into the sleeve.
        const deep = 0.02 * k;
        const near = min(...pieces.map(({ shape }) => shape(x + a * deep, y + b * deep, z + d * deep)));
        paint.set(piece.color);
        position.push(x, y, z);
        normal.push(a, b, d);
        color.push(...coat(piece.stuff, paint, 0.5 + 0.5 * max(0, min(1, near / deep))));
      }
      index.push(j);
    }
  }
  const count = position.length / 3;
  return { last: last < 0 ? index.length : last, mould: { position: new Float32Array(position), normal: new Float32Array(normal), color: new Float32Array(color), index: new Uint32Array(index), uv: new Float32Array(count * 2), skinIndex: new Uint16Array(count * 4), skinWeight: new Float32Array(count * 4) } };
}

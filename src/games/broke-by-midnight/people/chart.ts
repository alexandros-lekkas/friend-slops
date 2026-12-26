/** The front of a head as a small map: how far forward the skin is and how it is painted. Lids, brows and lips are laid on it. */
import * as THREE from 'three';

const [ACROSS, DOWN] = [45, 60];
const { abs, ceil, floor, max, min } = Math;
const clamp = (v: number, lo: number, hi: number) => max(lo, min(hi, v));
const [SKIN, HAIR] = [1, 6];

export interface Chart {
  x: number; y0: number; y1: number;
  /** Forward, then the four numbers of the paint. */
  data: Float32Array;
  /** Where the face ends below. */
  chin: number;
  /** The lower edge of a moustache, if there is one. */
  lip?: number;
  /** The lower edge of hair or a brim over the left (+x) and the right eye. */
  brim: number[];
  /** The upper edge of glasses, if there are any. */
  glass?: number;
}
const charts = new WeakMap<THREE.BufferGeometry, Chart>();

/** Seen from the head's bone, which is `neck` above the floor. Made once for every shape. */
export function chartOf(g: THREE.BufferGeometry, neck: number, eyes: { x: number; y: number; w: number; h: number }): Chart {
  const old = charts.get(g);
  if (old) return old;
  const eyeY = eyes.y - neck;
  const c: Chart = { x: eyes.x * 2.3, y0: 0, y1: eyeY + eyes.h * 3, data: new Float32Array(ACROSS * DOWN * 5).fill(-1), chin: 0, brim: [9, 9] };
  const [pos, col, list] = [g.getAttribute('position').array, g.getAttribute('color').array, g.index!.array];
  const px = (x: number) => ((x + c.x) / (2 * c.x)) * (ACROSS - 1);
  const py = (y: number) => ((y - c.y0) / (c.y1 - c.y0)) * (DOWN - 1);
  const [X, Y] = [[0, 0, 0], [0, 0, 0]];
  const worn: number[] = [];
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, d] = [list[i], list[i + 1], list[i + 2]];
    const kind = floor(col[a * 4 + 3] * 0.5 + 0.02);
    if (pos[a * 3 + 2] < 0.02 || pos[a * 3 + 1] - neck < c.y0 - 0.05 || pos[a * 3 + 1] - neck > c.y1 + 0.05 || abs(pos[a * 3]) > c.x + 0.05) continue;
    if (kind !== SKIN) { worn.push(a, b, d); continue; }
    [a, b, d].forEach((v, k) => { X[k] = px(pos[v * 3]); Y[k] = py(pos[v * 3 + 1] - neck); });
    const area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
    if (area <= 1e-6) continue;
    for (let y = max(0, ceil(min(...Y))); y <= min(DOWN - 1, floor(max(...Y))); y++) for (let x = max(0, ceil(min(...X))); x <= min(ACROSS - 1, floor(max(...X))); x++) {
      const q = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / area;
      const r = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / area;
      const s = 1 - q - r;
      if (q < -1e-4 || r < -1e-4 || s < -1e-4) continue;
      const z = pos[a * 3 + 2] * s + pos[b * 3 + 2] * q + pos[d * 3 + 2] * r;
      const at = (y * ACROSS + x) * 5;
      if (z <= c.data[at]) continue;
      c.data[at] = z;
      for (let n = 0; n < 4; n++) c.data[at + 1 + n] = col[a * 4 + n] * s + col[b * 4 + n] * q + col[d * 4 + n] * r;
    }
  }
  // Under hair and hats no skin was kept: it goes on as it bent before, a little rounder.
  const mid = ACROSS >> 1;
  const carry = (at: number, from: number, before: number) => {
    if (c.data[at] > 0 || c.data[from] <= 0) return;
    c.data.copyWithin(at, from, from + 5);
    if (c.data[before] > 0) c.data[at] = max(0.01, c.data[from] + clamp(c.data[from] - c.data[before], -0.02, 0) - 0.0003);
  };
  const eyeRow = clamp(Math.round(py(eyeY)), 1, DOWN - 2);
  for (let y = eyeRow; y < DOWN; y++) carry((y * ACROSS + mid) * 5, ((y - 1) * ACROSS + mid) * 5, ((y - 2) * ACROSS + mid) * 5);
  for (let y = eyeRow; y >= 0; y--) carry((y * ACROSS + mid) * 5, ((y + 1) * ACROSS + mid) * 5, ((y + 2) * ACROSS + mid) * 5);
  for (let y = 0; y < DOWN; y++) for (const s of [1, -1]) for (let k = 1; k <= mid; k++) carry((y * ACROSS + mid + s * k) * 5, (y * ACROSS + mid + s * (k - 1)) * 5, (y * ACROSS + mid + s * max(0, k - 2)) * 5);

  let most = 0;
  c.chin = c.y0;
  for (let y = eyeY; y > c.y0; y -= 0.004) {
    const deep = spot(c, 0, y)[0];
    most = max(most, deep);
    if (deep < most - eyes.x * 0.6) break;
    c.chin = y;
  }
  // What is worn in front of the skin: a moustache between eyes and chin, and hair or a brim over the eyes.
  for (const v of worn) {
    const [x, y, z, kind] = [pos[v * 3], pos[v * 3 + 1] - neck, pos[v * 3 + 2], floor(col[v * 4 + 3] * 0.5 + 0.02)];
    if (z < spot(c, x, y)[0] - 0.004) continue;
    if (kind === HAIR && abs(x) < eyes.x * 0.3 && y > c.chin && y < eyeY - eyes.h * 0.5) c.lip = min(c.lip ?? 9, y);
    const side = x > 0 ? 0 : 1;
    if ((kind === 4 || kind === 7) && abs(abs(x) - eyes.x) < eyes.w * 1.5 && abs(y - eyeY) < eyes.h * 2.4) c.glass = max(c.glass ?? -9, y);
    if (kind !== 4 && kind !== 7 && kind !== 5 && abs(abs(x) - eyes.x) < eyes.w * 1.1 && y > eyeY + eyes.h * 0.8) c.brim[side] = min(c.brim[side], y);
  }
  charts.set(g, c);
  return c;
}

const SPOT = new Float32Array(5);
/** The same five numbers anywhere on it. Use them before asking again. */
export function spot(c: Chart, x: number, y: number): Float32Array {
  const u = clamp(((x + c.x) / (2 * c.x)) * (ACROSS - 1), 0, ACROSS - 1.001), v = clamp(((y - c.y0) / (c.y1 - c.y0)) * (DOWN - 1), 0, DOWN - 1.001);
  const i = floor(u), j = floor(v);
  const a = u - i, b = v - j, at = (j * ACROSS + i) * 5, d = c.data;
  for (let n = 0; n < 5; n++) SPOT[n] = (d[at + n] * (1 - a) + d[at + 5 + n] * a) * (1 - b) + (d[at + ACROSS * 5 + n] * (1 - a) + d[at + ACROSS * 5 + 5 + n] * a) * b;
  return SPOT;
}
/** How far forward the skin is there. */
export function forward(c: Chart, x: number, y: number): number {
  const u = clamp(((x + c.x) / (2 * c.x)) * (ACROSS - 1), 0, ACROSS - 1.001), v = clamp(((y - c.y0) / (c.y1 - c.y0)) * (DOWN - 1), 0, DOWN - 1.001);
  const i = floor(u), j = floor(v);
  const a = u - i, b = v - j, at = (j * ACROSS + i) * 5, d = c.data;
  return (d[at] * (1 - a) + d[at + 5] * a) * (1 - b) + (d[at + ACROSS * 5] * (1 - a) + d[at + ACROSS * 5 + 5] * a) * b;
}

/** Shapes the cast is dressed with: arms with mitten hands, sleeves, trousers, shoes, collars, hair and hats. All in metres, on the +x side where there are two. */
import { front, loft, print, smooth } from './tailor';
import type { Frame, Part } from './dress';
import { above, below, both, cut, egg, grow, join, limb, melt, mirror, put, type Shape, type V } from './sculpt';

const { abs, atan2, cos, hypot, max, min, sin, PI } = Math;
export type Rows = readonly (readonly number[])[];
export type P2 = readonly [number, number];
export const ease = (a: number, b: number, v: number) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The larger of two distances, with the edge between them rounded by about `k`. */
export const edge = (a: number, b: number, k = 0.012) => { const h = max(k - abs(a - b), 0); return max(a, b) + (h * h) / (4 * k); };

/** A soft tube through points: [x, y, z, radius]. Only the pieces beside the nearest point are asked. */
export const tube = (rows: Rows, each = 8): Shape => {
  const p = smooth(rows, each);
  const n = p.length;
  const flat = Float64Array.from(p.flatMap((q) => q.slice(0, 4)));
  const pieces = p.slice(1).map((b, i) => limb([p[i][0], p[i][1], p[i][2]], [b[0], b[1], b[2]], p[i][3], b[3]));
  const [lo, hi] = [-1, 1].map((s) => [0, 1, 2].map((k) => max(...p.map((q) => s * q[k] + q[3])) * s));
  return (x, y, z) => {
    const far = hypot(max(0, lo[0] - x, x - hi[0]), max(0, lo[1] - y, y - hi[1]), max(0, lo[2] - z, z - hi[2]));
    if (far > 0.07) return far;
    let [best, at] = [9, 0];
    for (let i = 0, k = 0; i < n; i++, k += 4) {
      const [a, b, c] = [flat[k] - x, flat[k + 1] - y, flat[k + 2] - z];
      const d = Math.sqrt(a * a + b * b + c * c) - flat[k + 3];
      if (d < best) { best = d; at = i; }
    }
    for (let i = max(0, at - 2); i < min(n - 1, at + 2); i++) best = min(best, pieces[i](x, y, z));
    return best;
  };
};

/** Distance to a flat outline, seen from the front. */
export function outline(points: readonly P2[]): (x: number, y: number) => number {
  return (x, y) => {
    let [d, inside] = [9, false];
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [ax, ay] = points[i];
      const [bx, by] = [points[j][0] - ax, points[j][1] - ay];
      const t = max(0, min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by)));
      d = min(d, hypot(x - ax - bx * t, y - ay - by * t));
      if (ay > y !== points[j][1] > y && x < (bx * (y - ay)) / by + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}
/** Cloth lying on something: an outline seen from the front, `off` above it. */
export const patch = (under: Shape, points: readonly P2[], off: number, thick: number, corner = 0.004): Shape => {
  const o = outline(points);
  return (x, y, z) => {
    if (z < 0) return 0.12 - z;
    const flat = o(x, y) - corner;
    // Far beside it the cloth under it need not be asked.
    return flat > 0.05 ? flat : edge(abs(under(x, y, z) - off) - thick, flat, thick * 1.6);
  };
};
/** A point `out` metres in front of the front of something. */
export const on = (a: Shape, x: number, y: number, out = 0): V => {
  let z = 0.6;
  for (let i = 0; i < 70; i++) z -= (a(x, y, z) - out) * 0.8;
  return [x, y, z];
};
/** A soft tube lying on something: [x, y, radius, how far out its middle lies]. */
export const along = (under: Shape, rows: Rows, each = 6): Shape => tube(rows.map(([x, y, r, out = 0]) => [...on(under, x, y, out), r]), each);
/** A thin sheet turned round the upright axis: [distance out, height]. */
export function sheet(points: Rows, thick: number, deep = 1, wave?: (a: number, r: number, y: number) => P2, z0 = 0): Shape {
  const line = points;
  return (x, y, z) => {
    let r = hypot(x, (z - z0) / deep);
    if (wave) { const [dr, dy] = wave(atan2((z - z0) / deep, x), r, y); r -= dr; y -= dy; }
    let best = 9;
    for (let i = 1; i < line.length; i++) {
      const [ar, ay] = line[i - 1];
      const [br, by] = [line[i][0] - ar, line[i][1] - ay];
      const t = max(0, min(1, ((r - ar) * br + (y - ay) * by) / (br * br + by * by || 1)));
      best = min(best, hypot(r - ar - br * t, y - ay - by * t));
    }
    return (best - thick) * min(1, deep) * 0.94;
  };
}
/** A round cord where the surface `a` meets `across`. */
export const piping = (a: Shape, across: Shape, r: number, inside = 0.003): Shape => (x, y, z) => hypot(a(x, y, z) + inside, across(x, y, z)) - r;
/** What of `a` lies between two heights, `by` thicker: belts, bands, hems. */
export const band = (a: Shape, y: number, half: number, by: number, k = 0.008): Shape => (x, yy, z) => { const o = abs(yy - y) - half; return o > 0.06 ? o : edge(a(x, yy, z) - by, o, k); };
export const drop = (a: Shape, at: V, turn: V = [0, 0, 0], size = 1): Shape => put(a, at, turn, size);

// --- Bodies ----------------------------------------------------------------------------------------------------

/** From the shoulder to the wrist: thickness at the shoulder, in the middle of the upper arm, at the elbow, the forearm and the wrist. */
export function armRows(f: Frame, [a, b, c, d, e]: readonly number[], gap: number): number[][] {
  const [s, m, h] = [f.shoulder, f.elbow, f.hand];
  const l = hypot(h[0] - m[0], h[1] - m[1], h[2] - m[2]);
  const at = (p: V, q: V, t: number, r: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, r];
  const w = 1 - gap / l;
  return [[s[0] - a * 0.75, s[1] + a * 0.35, s[2], a * 0.82], [...s, a], at(s, m, 0.5, b), [...m, c], at(m, h, w * 0.5, d), at(m, h, w, e)];
}
/** A closed soft hand at the end of the rows: one round mitten and a thumb lying across its front. */
export const mitt = (rows: Rows, k: number): Shape => {
  const [x, y, z] = rows[rows.length - 1];
  const at = (a: number, b: number, c: number): V => [x + a * k, y - b * k, z + c * k];
  const ball = melt(0.03 * k, egg(at(0.004, 0.045, 0.002), [0.068 * k, 0.07 * k, 0.074 * k]), egg(at(-0.004, 0.082, 0), [0.056 * k, 0.05 * k, 0.062 * k]));
  const thumb = tube([[...at(-0.018, 0.012, 0.046), 0.022 * k], [...at(-0.034, 0.046, 0.066), 0.027 * k], [...at(-0.022, 0.078, 0.062), 0.0265 * k]], 4);
  // The fingers fold in under the thumb.
  const fold = tube([[...at(0.004, 0.036, 0.078), 0.004 * k], [...at(0.01, 0.075, 0.075), 0.006 * k], [...at(0.002, 0.1, 0.068), 0.004 * k]], 4);
  const fist = melt(0.03 * k, tube(rows), ball);
  return melt(0.004 * k, (x, y, z) => fist(x, y, z) + 0.017 * k * ease(0.017 * k, 0, fold(x, y, z)), thumb);
};
/** A sleeve: the arm's rows made wider by `by`, cut straight across at `end` (0 the shoulder, 1 the elbow, 2 the wrist) and hollow there. */
export interface Sleeve { shape: Shape; tube: Shape; past: Shape }
export function sleeve(f: Frame, rows: Rows, end: number, by: number | readonly number[], hollow = 0.014): Sleeve {
  const wide = rows.map((r, i) => [r[0], r[1], r[2], r[3] + (typeof by === 'number' ? by : by[i])]);
  const t = tube(wide);
  const [p, q, u] = end <= 1 ? [f.shoulder, f.elbow, end] : [f.elbow, rows[rows.length - 1], end - 1];
  const at = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * u);
  const l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const way = [0, 1, 2].map((k) => (q[k] - p[k]) / l);
  const past: Shape = (x, y, z) => (x - at[0]) * way[0] + (y - at[1]) * way[1] + (z - at[2]) * way[2];
  return { tube: t, past, shape: (x, y, z) => { const [d, o] = [t(x, y, z), past(x, y, z)]; return max(edge(d, o, 0.01), -edge(d + hollow, -0.03 - o, 0.004)); } };
}
/** Sleeves sewn to a body: soft over the shoulder, and apart from the armpit at `y` down, or they would hang there like a cape. */
export const sewn = (body: Shape, s: Shape, k: number, y: number): Shape => (x, yy, z) => {
  const [a, b, soft] = [body(x, yy, z), s(abs(x), yy, z), 0.001 + k * ease(y - 0.05, y + 0.02, yy)];
  const h = max(soft - abs(a - b), 0) / soft;
  return min(a, b) - h * h * soft * 0.25;
};
/** A band round a sleeve from `from` to `to` metres before its end, `by` thicker. */
export const cuff = (s: Sleeve, from: number, to: number, by: number, k = 0.01): Shape => (x, y, z) => {
  const o = s.past(x, y, z);
  const mid = -(from + to) / 2;
  const off = abs(o - mid) - abs(to - from) / 2;
  if (off > 0.06) return off;
  const d = s.tube(x, y, z);
  return max(edge(d - by, off, k), -edge(d + 0.012, -0.02 - o, 0.004));
};
/** A shirt's cuff as it comes out of a jacket: a plain ring `long` past the sleeve's end. */
export const peep = (s: Sleeve, long: number, by = -0.004, k = 0.014): Shape => (x, y, z) => { const o = abs(s.past(x, y, z) - long / 2 + 0.004) - long / 2 - 0.004; return o > 0.06 ? o : edge(s.tube(x, y, z) - by, o, k); };
/** Trousers: hips melted into two legs. Rows as for `loft`. */
export const trousers = (hips: Rows, leg: Rows, k = 0.03): Shape => melt(k, loft(hips, 2.3, 0.02), mirror(loft(leg, 2.25, 0.012)));
/** The crease down the front of each leg and the cloth pulled at the crotch. */
export const pressed = (a: Shape, crotch: number, w: number): Shape => {
  const lines = [1, -1].flatMap((s) => [
    { l: limb([s * 0.02, crotch + 0.015, 0.14], [s * w * 0.62, crotch + 0.055, 0.12], 0), wide: 0.018, deep: -0.007 },
    { l: limb([s * 0.02, crotch + 0.01, -0.14], [s * w * 0.62, crotch + 0.05, -0.12], 0), wide: 0.018, deep: -0.007 },
  ]);
  const fly = limb([0, crotch + 0.02, 0.15], [0, crotch + 0.3, 0.17], 0);
  return (x, y, z) => {
    const d = a(x, y, z);
    if (abs(d) > 0.05) return d;
    let by = -0.003 * Math.exp(-((fly(x, y, z) / 0.045) ** 2)) * ease(0.006, 0, abs(x));
    for (const f of lines) by += f.deep * Math.exp(-((f.l(x, y, z) / f.wide) ** 2));
    return (d - by) * 0.92;
  };
};
/** Turns the feet out a little and makes both. */
export const pair = (a: Shape, x: number, turn = 0.2, size = 1, z = 0): Shape => mirror(put(a, [x, 0, z], [0, turn, 0], size));
const TOE = melt(0.05, egg([0, 0.064, 0.082], [0.078, 0.058, 0.102]), egg([0, 0.07, -0.016], [0.07, 0.07, 0.076]), limb([0, 0.08, -0.012], [0, 0.13, -0.012], 0.062, 0.06));
/** A plain round-toed shoe on a pale sole. */
export const shoes = (color: string, bottom: string, x: number, size = 1, turn = 0.22): Part[] => [
  { color, stuff: 'leather', on: 'legs', fine: 0.8, shape: pair(melt(0.008, above(TOE, 0.017), both(grow(TOE, 0.005), (_x, y, z) => max(z - 0.02 - (y - 0.06) * 0.5, 0.03 - y, y - 0.105))), x, turn, size) },
  { color: bottom, stuff: 'plain', on: 'legs', fine: 0.8, shape: pair(print(0, 0.0245, 0.0765, 0.069, 0.0945, 0.009), x, turn, size) },
];
/** Thick soft trainers, all in one pale colour, with a tongue and a stripe. */
export const trainers = (color: string, bottom: string, trim: string, x: number, size = 1, turn = 0.22): Part[] => {
  const up = melt(0.05, egg([0, 0.07, 0.085], [0.084, 0.062, 0.102]), egg([0, 0.076, -0.016], [0.074, 0.074, 0.08]), limb([0, 0.09, -0.012], [0, 0.135, -0.012], 0.068, 0.068));
  return [
    { color, on: 'legs', fine: 0.8, shape: pair(melt(0.012, above(up, 0.022), put(egg([0, 0, 0], [0.042, 0.02, 0.05]), [0, 0.142, 0.055], [0.65, 0, 0])), x, turn, size) },
    { color: bottom, stuff: 'plain', on: 'legs', fine: 0.8, shape: pair(print(0, 0.034, 0.0835, 0.0745, 0.097, 0.012), x, turn, size) },
    { color: trim, on: 'legs', fine: 0.6, shape: pair(both(grow(up, 0.005), (_x, y, z) => max(abs(y - 0.118 + z * 0.1) - 0.0165, z - 0.115)), x, turn, size) },
  ];
};

// --- Clothes ---------------------------------------------------------------------------------------------------

/** A turned-down shirt collar: two flaps in front and a roll round the back of the neck. `y` is where the neck begins, `w` how wide it is, `open` how far down it is unbuttoned. */
export const collar = (cloth: Shape, y: number, w: number, open: number, deep = 0.07, z0 = 0.01, off = 0.012): Shape => {
  const flap = mirror(patch(cloth, [[0.004, y - open * 0.85], [w * 0.55, y + 0.02], [w * 1.02, y + 0.03], [w * 1.42, y - deep * 0.3], [w * 1.0, y - deep - 0.022], [w * 0.4, y - deep * 0.7]], off, 0.0105, 0.006));
  const back = both(sheet([[w * 0.95, y - 0.015], [w * 1.02, y + 0.024], [w * 1.12, y + 0.028], [w * 1.42, y - 0.02]], 0.009, 0.92, undefined, z0), (_x, _y, z) => z - 0.045);
  const near = melt(0.012, flap, back);
  return (x, yy, z) => { const far = max(y - deep - 0.05 - yy, yy - y - 0.08, abs(x) - w * 1.7 - 0.03); return far > 0.05 ? far : near(x, yy, z); };
};
/** A soft stand-up collar, open in front down to `open` below the neck, and the cord along its edge. */
export const stand = (cloth: Shape, y: number, w: number, open: number, high = 0.045, z0 = 0.012): { shape: Shape; trim: Shape } => {
  const turn: Rows = [[w * 1.12, y - 0.03], [w * 1.06, y], [w * 1.12, y + high * 0.6], [w * 1.3, y + high]];
  const wall = sheet(turn, 0.0125, 0.95, undefined, z0);
  // In front it falls open to both sides.
  const gap: Shape = (x, yy, z) => (z < 0 ? 0.2 : max(0.2 - z * 9, (0.012 + max(0, yy - (y - open)) * 0.62 - abs(x)) * 0.8));
  const flap = mirror(patch(cloth, [[0.008, y - open], [w * 0.62, y + 0.012], [w * 1.12, y + 0.02], [w * 1.42, y - 0.022], [w * 0.98, y - open * 0.52], [0.03, y - open - 0.012]], 0.014, 0.0105));
  const wallCut: Shape = (x, yy, z) => edge(wall(x, yy, z), z < 0.02 ? -1 : gap(x, yy, z), 0.01);
  const edgeLine = mirror(tube([[0.006, y - open + 0.004, on(cloth, 0.006, y - open, 0.02)[2], 0.0085], [w * 0.34, y - open * 0.45, on(cloth, w * 0.34, y - open * 0.45, 0.026)[2], 0.0085], [w * 0.68, y + 0.016, z0 + w * 0.92, 0.0085], [w * 1.12, y + high * 0.72, z0 + w * 0.42, 0.0085], [w * 1.29, y + high * 1.05, z0 - w * 0.2, 0.0085], [w * 0.92, y + high * 1.05, z0 - w * 0.93, 0.0085], [0, y + high * 1.05, z0 - w * 1.26, 0.0085]], 8));
  return { shape: melt(0.012, wallCut, flap), trim: edgeLine };
};
/** One lapel of a jacket, mirrored: from the button at `low` to the neck at `high`, `w` wide, with its notch. */
export const lapels = (cloth: Shape, low: number, high: number, w: number, neck: number, off = 0.01, thick = 0.008): Shape => {
  const h = high - low;
  return mirror(patch(cloth, [[0.004, low], [neck * 0.62, high - h * 0.18], [neck, high], [neck + w * 0.42, high - h * 0.06], [neck + w * 0.72, high - h * 0.24], [neck + w * 0.42, high - h * 0.3], [neck + w * 0.82, high - h * 0.33], [neck + w * 0.6, high - h * 0.52], [0.03, low + h * 0.05]], off, thick));
};
/** A tied bow. */
export const bow = (at: V, k = 1): Shape => put(melt(0.006, mirror(grow(melt(0.02, egg([0.05, 0, 0], [0.03, 0.034, 0.016]), egg([0.03, 0, 0.002], [0.026, 0.021, 0.015])), (x, y) => -0.003 * ease(0.007, 0, abs(y)) * ease(0.075, 0.03, x))), egg([0, 0, 0.008], [0.017, 0.02, 0.016])), at, [-0.1, 0, 0], k);
/** Round buttons lying on cloth. */
export const buttons = (cloth: Shape, at: readonly P2[], r = 0.012, out = 0.004): Shape => join(...at.map(([x, y]) => egg(on(cloth, x, y, out), [r, r, r * 0.55])));
/** A front opening shaped like a V from `low` to `high`, `w` half as wide at the top. */
export const vee = (low: number, high: number, w: number, bend = 1): Shape => (x, y, z) => max((abs(x) - w * max(0, (y - low) / (high - low)) ** bend) * 0.8, low - y, 0.01 - z);

// --- Hair ------------------------------------------------------------------------------------------------------

/** Hair over a skull: `by` thick, above a line `front` high over the face, `ear` at the ears and `nape` behind. `at` is how far forward the sides come. */
export const shell = (skull: Shape, by: number | Shape, front_: number, ear: number, nape: number, at = 0.06, peak = 0): Shape => (x, y, z) => {
  const line = nape + (ear - nape) * ease(-0.13, -0.02, z) + (front_ - ear - peak * ease(0.05, 0, abs(x))) * ease(at - 0.02, at + 0.07, z);
  const d = skull(x, y, z) - (typeof by === 'number' ? by : by(x, y, z)) * (0.5 + 0.5 * ease(0, 0.08, y - line));
  return edge(d, (line - y) * 0.7, 0.018);
};
/** Grooves of combed hair: `lines` gives how far along a groove's row a point lies. */
export const combed = (a: Shape, lines: Shape, deep: number): Shape => (x, y, z) => { const d = a(x, y, z); return abs(d) > 0.05 ? d : (d + deep * (0.5 + 0.5 * cos(lines(x, y, z) * 2 * PI)) ** 3) * 0.9; };
/** Lumps on a ball round [x, y, z] of half sizes `size`, keeping those `keep` allows. */
export const puffs = (n: number, [x, y, z]: V, size: V, r: number, keep: (p: V) => boolean, turn = 0): Shape[] => {
  const out: Shape[] = [];
  for (let i = 0; i < n; i++) {
    const h = 1 - (2 * (i + 0.5)) / n;
    const q = Math.sqrt(1 - h * h);
    const a = i * 2.39996 + turn;
    const p: V = [x + cos(a) * q * size[0], y + h * size[1], z + sin(a) * q * size[2]];
    const s = r * (0.92 + 0.16 * (0.5 + 0.5 * sin(i * 7.3)));
    if (keep(p)) out.push(egg(p, [s, s, s]));
  }
  return out;
};
/** A felt hat with a softly dented crown, standing on y = 0. `r` is how wide the head is there. */
export const fedora = (r: number, wide: number, tall: number): { crown: Shape; brim: Shape; ribbon: Shape } => {
  const body = loft([[-0.02, r, r * 1.03], [tall * 0.25, r * 0.97, r * 1.0], [tall * 0.55, r * 0.89, r * 0.93], [tall * 0.8, r * 0.79, r * 0.84], [tall * 0.95, r * 0.64, r * 0.69], [tall, r * 0.5, r * 0.55]], 2.05, 0.045);
  const crown = grow(body, (x, y, z) => -0.012 * ease(tall * 0.75, tall, y) * Math.exp(-((x / 0.05) ** 2)) * ease(-r, 0, z) - 0.012 * Math.exp(-(((abs(x) - r * 0.6) / 0.06) ** 2) - (((z - r * 0.7) / 0.08) ** 2)) * ease(tall * 0.4, tall * 0.85, y));
  const brim: Shape = (x, y, z) => {
    const q = hypot(x, z * 0.97);
    const m = max(0, q - r) / (wide - r);
    const c = z / (q || 1);
    return edge((abs(y - m * m * (0.02 * (1 - c * c) + (c > 0 ? -0.012 : 0.012) * c * c)) - 0.013) * 0.92, max(q - wide, r - 0.03 - q), 0.02);
  };
  return { crown, brim, ribbon: (x, y, z) => edge(body(x, y, z) - 0.006, abs(y - 0.046) - 0.034, 0.008) };
};
/** A ring standing upright, seen from the side it is turned to. */
export const hoop = (at: V, r: number, thick: number, turn: V = [0, 0, 0]): Shape => put((x, y, z) => hypot(hypot(x, y) - r, z) - thick, at, turn);
// --- Heads and hands -------------------------------------------------------------------------------------------

export const GOLD = '#efb043', CREAM = '#ffdcae', SHOE = '#3b3033', SOLE = '#e2bd9c';
/** Overlapping balls of hair: [x, y, z, radius]. */
export const balls = (at: Rows, k = 0.008): Shape => melt(k, ...at.map(([x, y, z, r]) => egg([x, y, z], [r, r, r])));

/** A round head with small flat ears. */
export const skullOf = (y: number, [a, b, c]: V, jaw = 0.94): Shape => melt(0.07, egg([0, y, 0], [a, b, c]), egg([0, y - b * 0.34, 0.01], [a * jaw, b * 0.72, c * jaw]));
/** A plain ball of a head. */
export const ball = (y: number, r: number): Shape => egg([0, y, 0], [r, r * 1.015, r * 0.975]);
export const ears = (x: number, y: number, k = 1): Shape => mirror(cut(egg([x, y, -0.012], [0.026 * k, 0.042 * k, 0.03 * k]), egg([x + 0.024 * k, y, 0.012 * k], [0.012 * k, 0.024 * k, 0.017 * k])));
export const eyes = (skull: Shape, x: number, y: number, w = 0.0265, h = 0.056) => ({ x, y, z: front(skull, x, y) + 0.001, w, h });
export const mouth = (skull: Shape, y: number, w = 0.05) => ({ x: 0, y, z: front(skull, 0, y), w });
/** Neck and arms in one skin. */
export const flesh = (color: string, skull: Shape, neck: number, r: number, arm: Rows, hand: number, more: Shape[] = []): Part[] => [
  { color, stuff: 'skin', on: 'head', shape: skull, fine: 0.95 },
  { color, stuff: 'skin', on: 'arms', fine: 0.72, shape: melt(0.03, limb([0, neck - 0.08, 0], [0, neck + 0.08, 0.004], r), ...more, mirror(mitt(arm, hand))) },
];
/** A box with soft edges: its middle, half its sizes, how round. */
export const edgeBox = ([x, y, z]: V, [a, b, d]: V, r = 0.008): Shape => (px, py, pz) => { const q = [abs(px - x) - a + r, abs(py - y) - b + r, abs(pz - z) - d + r]; return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - r; };

export { above, below, both, cut, egg, front, grow, join, limb, loft, melt, mirror, print, put };

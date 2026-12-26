/**
 * Shapes the six people of the card room (outfits3.ts) are dressed with: sleeves, trousers, shoes, collars, hair and a felt hat.
 * They began in Broke by Midnight. Metres, and on the +x side where there are two.
 */
import { stitch, thread, type Brush, type Frame, type Part } from './dress';
import { above, both, brick, cut, egg, grow, join, limb, melt, mirror, put, type Shape, type V } from './sculpt';
import { collar as ankle, feet, folds, front, lace, lip, loft, onto, print, round, smooth, softArm, upper } from './tailor';

const { abs, atan2, cos, exp, hypot, max, min, sin, sqrt, PI } = Math;
export type Rows = readonly (readonly number[])[];
type P2 = readonly [number, number];
type Fold = Parameters<typeof folds>[1][number];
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
      const d = sqrt(a * a + b * b + c * c) - flat[k + 3];
      if (d < best) { best = d; at = i; }
    }
    for (let i = max(0, at - 2); i < min(n - 1, at + 2); i++) best = min(best, pieces[i](x, y, z));
    return best;
  };
};
/** Combed hair as one thick lock: a tube through points with grooves that run along it and turn a little on the way. */
export const lock = (rows: Rows, grooves: number, deep: number, twist = 1.5): Shape => {
  const line = smooth(rows, 8);
  const a = tube(rows);
  // Two ways straight across it at every point, carried along so that they never flip.
  let u = [0, 0, 0];
  const across = line.map((_, i) => {
    const [p, q] = [line[max(0, i - 1)], line[min(line.length - 1, i + 1)]];
    const l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) || 1;
    const t = [(q[0] - p[0]) / l, (q[1] - p[1]) / l, (q[2] - p[2]) / l];
    if (!i) u = abs(t[1]) < 0.8 ? [0, 1, 0] : [0, 0, 1];
    const d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2];
    const w = [u[0] - t[0] * d, u[1] - t[1] * d, u[2] - t[2] * d];
    const n = hypot(w[0], w[1], w[2]) || 1;
    u = [w[0] / n, w[1] / n, w[2] / n];
    return [...u, t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  });
  return (x, y, z) => {
    const d = a(x, y, z);
    if (d > 0.03 || d < -0.03) return d;
    let [best, at] = [9, 0];
    for (let i = 0; i < line.length; i++) { const l = hypot(x - line[i][0], y - line[i][1], z - line[i][2]) - line[i][3]; if (l < best) { best = l; at = i; } }
    const c = across[at];
    const o = [x - line[at][0], y - line[at][1], z - line[at][2]];
    const turn = atan2(o[0] * c[3] + o[1] * c[4] + o[2] * c[5], o[0] * c[0] + o[1] * c[1] + o[2] * c[2]);
    const fade = ease(0, 0.12, at / line.length) * ease(1, 0.85, at / line.length);
    return (d + deep * fade * (0.5 + 0.5 * cos(turn * grooves + (at / line.length) * twist * 2 * PI)) ** 3) * 0.88;
  };
};

/** Distance to a flat outline, seen from the front. */
function outline(points: readonly P2[]): (x: number, y: number) => number {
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
    return flat > 0.05 ? flat : edge(abs(under(x, y, z) - off) - thick, flat, thick * 1.6);
  };
};
/** A point `out` metres in front of the front of something. */
export const on = (a: Shape, x: number, y: number, out = 0): V => [x, y, front(grow(a, out), x, y)];
/** A thin sheet turned round the upright axis: [distance out, height]. */
const sheet = (line: Rows, thick: number, deep = 1, z0 = 0): Shape => (x, y, z) => {
  const r = hypot(x, (z - z0) / deep);
  let best = 9;
  for (let i = 1; i < line.length; i++) {
    const [ar, ay] = line[i - 1];
    const [br, by] = [line[i][0] - ar, line[i][1] - ay];
    const t = max(0, min(1, ((r - ar) * br + (y - ay) * by) / (br * br + by * by || 1)));
    best = min(best, hypot(r - ar - br * t, y - ay - by * t));
  }
  return (best - thick) * min(1, deep) * 0.94;
};
/** What of `a` lies between two heights, `by` thicker: belts and bands. */
export const band = (a: Shape, y: number, half: number, by: number, k = 0.008): Shape => (x, yy, z) => { const o = abs(yy - y) - half; return o > 0.06 ? o : edge(a(x, yy, z) - by, o, k); };
/** A stripe sewn onto something, where `off` is below 0. */
export const lane = (a: Shape, off: Shape, by = 0.0035): Shape => mirror((x, y, z) => edge(a(x, y, z) - by, off(x, y, z), 0.004));

// --- Arms and sleeves ------------------------------------------------------------------------------------------

/** From the shoulder to the wrist: thickness at the shoulder, in the middle of the upper arm, at the elbow, the forearm and the wrist. `k` is the size of the hand. */
export function armRows(f: Frame, [a, b, c, d, e]: readonly number[], k: number): number[][] {
  const [s, m, h] = [f.shoulder, f.elbow, f.hand];
  const l = hypot(h[0] - m[0], h[1] - m[1], h[2] - m[2]);
  const at = (p: V, q: V, t: number, r: number) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, r];
  const w = 1 - (0.086 * k) / l;
  return [[s[0] - a * 0.75, s[1] + a * 0.35, s[2], a * 0.82], [...s, a], at(s, m, 0.5, b), [...m, c], at(m, h, w * 0.55, d), at(m, h, w, e)];
}
export interface Sleeve { shape: Shape; tube: Shape; past: Shape }
/** A sleeve: the arm's rows made wider by `by`, cut straight across at `end` (0 the shoulder, 1 the elbow, 2 the wrist) and hollow there. */
export function sleeve(f: Frame, rows: Rows, end: number, by: number | readonly number[], hollow = 0.014): Sleeve {
  const t = tube(rows.map((r, i) => [r[0], r[1], r[2], r[3] + (typeof by === 'number' ? by : by[i])]));
  const [p, q, u] = end <= 1 ? [f.shoulder, f.elbow, end] : [f.elbow, rows[rows.length - 1], end - 1];
  const at = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * u);
  const l = hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  const way = [0, 1, 2].map((k) => (q[k] - p[k]) / l);
  const past: Shape = (x, y, z) => (x - at[0]) * way[0] + (y - at[1]) * way[1] + (z - at[2]) * way[2];
  return { tube: t, past, shape: (x, y, z) => { const [d, o] = [t(x, y, z), past(x, y, z)]; return max(edge(d, o, 0.01), -edge(d + hollow, -0.03 - o, 0.004)); } };
}
/** A band round a sleeve from `from` to `to` metres before its end, `by` thicker. */
export const cuff = (s: Sleeve, from: number, to: number, by: number, k = 0.01): Shape => (x, y, z) => {
  const off = abs(s.past(x, y, z) + (from + to) / 2) - abs(to - from) / 2;
  if (off > 0.06) return off;
  const d = s.tube(x, y, z);
  return max(edge(d - by, off, k), -edge(d + 0.012, -0.02 - s.past(x, y, z), 0.004));
};
/** Neck, chest and arms in one skin, and the head in its own. The hollow of a loose fist is filled, or light shows through it. */
export const flesh = (color: string, skull: Shape, f: Frame, r: number, arm: Rows, hand: number, more: Shape[] = [], shut = 0.66): Part[] => [
  { color, stuff: 'skin', on: 'head', shape: skull },
  { color, stuff: 'skin', on: more.length ? undefined : 'arms', fine: 0.62, shape: melt(0.03, limb([0, f.neck - 0.09, 0], [0, f.neck + 0.08, 0.004], r), ...more, mirror(melt(0.01, softArm(f, arm, hand, shut), egg([f.hand[0] - 0.012 * hand, f.hand[1] - 0.012 * hand, f.hand[2] + 0.012 * hand], [0.03 * hand, 0.034 * hand, 0.036 * hand])))) },
];

// --- How cloth lies --------------------------------------------------------------------------------------------

const both2 = (list: Fold[]): Fold[] => list.flatMap((l) => [l, { ...l, at: [-l.at[0], l.at[1], l.at[2]] as V, to: [-l.to[0], l.to[1], l.to[2]] as V }]);
/** Cloth that bunches where it is tucked in: `y` the waist, `w` and `d` half the width and depth there. */
export const tucked = (y: number, w: number, d: number, deep = 0.009): Fold[] => [
  { at: [-w * 0.95, y + 0.1, d * 0.5], to: [-w * 0.12, y + 0.05, d], wide: 0.019, deep }, { at: [w * 0.95, y + 0.14, d * 0.45], to: [w * 0.25, y + 0.075, d], wide: 0.019, deep },
  { at: [w * 0.95, y + 0.06, d * 0.5], to: [w * 0.45, y + 0.03, d * 0.9], wide: 0.014, deep: deep * 0.6 }, { at: [-w * 0.95, y + 0.18, d * 0.45], to: [-w * 0.6, y + 0.14, d * 0.85], wide: 0.017, deep: deep * 0.55 },
  { at: [w * 0.95, y + 0.11, -d * 0.5], to: [-w * 0.3, y + 0.05, -d], wide: 0.024, deep }, { at: [-w * 0.95, y + 0.15, -d * 0.4], to: [-w * 0.2, y + 0.11, -d], wide: 0.022, deep: deep * 0.7 },
];
/** Creases of a sleeve: inside the elbow, and from the armpit. `r` is how thick the sleeve is. */
export const elbows = (f: Frame, r: number, deep = 0.007): Fold[] => {
  const [e, s] = [f.elbow, f.shoulder];
  return both2([
    { at: [e[0] - r * 0.95, e[1] + 0.012, e[2] + r * 0.2], to: [e[0] + r * 0.2, e[1] + 0.035, e[2] + r], wide: 0.012, deep }, { at: [e[0] - r * 0.9, e[1] - 0.03, e[2] + r * 0.3], to: [e[0] + r * 0.4, e[1] - 0.022, e[2] + r], wide: 0.011, deep: deep * 0.8 },
    { at: [e[0] + r, e[1] - 0.01, e[2] - r * 0.2], to: [e[0], e[1] + 0.02, e[2] - r], wide: 0.012, deep: deep * 0.7 },
    { at: [s[0] - 0.02, s[1] - r * 1.4, r * 0.75], to: [s[0] + r * 0.5, s[1] - 0.005, r], wide: 0.015, deep: -deep * 0.8 }, { at: [s[0] - 0.02, s[1] - r * 1.4, -r * 0.75], to: [s[0] + r * 0.4, s[1] - 0.01, -r], wide: 0.015, deep: -deep * 0.7 },
  ]);
};
/** Trousers: hips melted into two legs. Rows as for `loft`. */
export const trousers = (hips: Rows, leg: Rows, k = 0.03): Shape => melt(k, loft(hips, 2.3, 0.02), mirror(loft(leg, 2.25, 0.012)));
/** Cloth pulled at the crotch, behind the knees and where it breaks over a shoe. `x` is the middle of a leg, `r` how thick it is, `ironed` how sharp its crease is. */
export const worn = (a: Shape, crotch: number, w: number, d: number, knee: V, x: number, r: number, low: number, ironed = 0): Shape => folds(a, [
  { at: [0.0, crotch + 0.02, d], to: [0, crotch + 0.3, d], wide: 0.005, deep: -0.004 },
  ...both2([
    { at: [0.02, crotch + 0.015, d], to: [w * 0.62, crotch + 0.055, d * 0.9], wide: 0.018, deep: -0.009 }, { at: [0.02, crotch - 0.012, d], to: [w * 0.6, crotch - 0.035, d * 0.9], wide: 0.016, deep: -0.006 },
    { at: [0.02, crotch + 0.01, -d], to: [w * 0.62, crotch + 0.05, -d * 0.9], wide: 0.019, deep: -0.01 },
    { at: [knee[0] - r, knee[1] + 0.02, -r * 0.4], to: [knee[0] + r * 0.6, knee[1] + 0.005, -r], wide: 0.013, deep: 0.007 }, { at: [knee[0] + r, knee[1] - 0.03, -r * 0.4], to: [knee[0] - r * 0.4, knee[1] - 0.025, -r], wide: 0.013, deep: 0.006 },
    { at: [x + r, low + 0.055, r * 0.2], to: [x - r * 0.3, low + 0.035, r], wide: 0.013, deep: 0.007 }, { at: [x - r, low + 0.085, r * 0.2], to: [x + r * 0.2, low + 0.068, r], wide: 0.012, deep: 0.005 },
    ...(ironed ? [{ at: [x, low + 0.1, r * 1.05] as V, to: [knee[0] * 0.98, crotch - 0.03, r * 1.15] as V, wide: 0.007, deep: ironed }, { at: [x, low + 0.05, -r * 1.05] as V, to: [knee[0], crotch - 0.03, -r * 1.15] as V, wide: 0.007, deep: ironed }] : []),
  ]),
]);

// --- Thread ----------------------------------------------------------------------------------------------------

/** Tops are painted where they are, trousers this much higher, so that neither colour runs into the other. */
export const RAISED = 1.08;
export const topWrap = round(0.14);
export const lowWrap = (x: number, y: number, z: number): [number, number] => [topWrap(x, y, z)[0], y + RAISED];
/** The thread on trousers: fly and slanted pockets in front, two pockets behind, and the hems. */
export function sewTrousers(c: Brush, back: boolean, body: Shape, waist: number, crotch: number, w: number, hem: number, color: string): void {
  thread(c, back
    ? [-1, 1].flatMap((s) => [...onto(body, lowWrap, [[s * w * 0.24, waist - 0.05], [s * w * 0.74, waist - 0.058]], true), ...onto(body, lowWrap, [[s * w * 0.25, waist - 0.062], [s * w * 0.25, waist - 0.12], [s * w * 0.5, waist - 0.142], [s * w * 0.72, waist - 0.125], [s * w * 0.74, waist - 0.066]], true)])
    : [...onto(body, lowWrap, [[0.03, waist], [0.03, crotch + 0.075], [0.022, crotch + 0.045], [0.002, crotch + 0.03]]), ...[-1, 1].flatMap((s) => onto(body, lowWrap, [0, 0.25, 0.5, 0.75, 1].map((t) => [s * w * (0.56 + 0.38 * t), waist - 0.012 - 0.1 * t ** 1.4])))],
  color);
  stitch(c, hem + RAISED, color, -0.75, 0.75);
}

// --- Shoes -----------------------------------------------------------------------------------------------------

/** Turns the feet out a little and makes both. */
export const pair = (a: Shape, x: number, turn = 0.2, size = 1): Shape => feet(a, x, 0, turn, size);
const TOE = melt(0.05, egg([0, 0.064, 0.082], [0.078, 0.058, 0.102]), egg([0, 0.07, -0.016], [0.07, 0.07, 0.076]), limb([0, 0.08, -0.012], [0, 0.13, -0.012], 0.062, 0.06));
/** Leather shoes with a cap over the toes, three laces and a pale sole with its welt. */
export const shoes = (color: string, bottom: string, x: number, size = 1, turn = 0.22): Part[] => {
  // The cap ends in a small step.
  const up = grow(above(TOE, 0.022), (_x, y, z) => 0.0035 * ease(0.108, 0.112, z - (y - 0.06) * 0.35) - 0.0025 * exp(-(((z - (y - 0.06) * 0.35 - 0.104) / 0.004) ** 2)));
  return [
    { color, stuff: 'leather', on: 'legs', fine: 0.62, shape: pair(melt(0.006, up, both(grow(TOE, 0.005), (_x, y, z) => max(z + 0.03 - (y - 0.06) * 0.5, 0.03 - y, y - 0.1)), put(egg([0, 0, 0], [0.036, 0.013, 0.04]), [0, 0.129, 0.052], [0.62, 0, 0])), x, turn, size) },
    { color: '#2b2324', on: 'legs', fine: 0.45, shape: pair(join(...[0, 1, 2].map((i) => tube([[-0.027 - i * 0.003, 0.131 - i * 0.0085, 0.049 + i * 0.0175, 0.0048], [0, 0.1385 - i * 0.0085, 0.056 + i * 0.0175, 0.0048], [0.027 + i * 0.003, 0.131 - i * 0.0085, 0.049 + i * 0.0175, 0.0048]], 4))), x, turn, size) },
    { color: bottom, stuff: 'plain', on: 'legs', fine: 0.7, shape: pair(join(print(0, 0.019, 0.08, 0.072, 0.102, 0.008), print(0.014, 0.031, 0.0835, 0.0755, 0.104, 0.008)), x, turn, size) },
  ];
};
/** Thick soft trainers, with a padded collar, laces and a stripe over the instep. */
export const trainers = (color: string, bottom: string, trim: string, tie: string, x: number, size = 1, turn = 0.22): Part[] => {
  const up = upper();
  const s = (a: Shape) => pair(a, x, turn, size);
  return [
    { color, on: 'legs', fine: 0.65, shape: s(grow(up, (_x, y, z) => -0.003 * exp(-(((z - 0.112 - (y - 0.06) * 0.3) / 0.0035) ** 2)) - 0.0025 * exp(-(((z + 0.052 - y * 0.12) / 0.0035) ** 2)))) },
    { color: trim, on: 'legs', fine: 0.55, shape: s(both(grow(up, 0.0055), mirror(put(brick([0, 0, 0], [0.03, 0.06, 0.016], 0.006), [0.07, 0.09, 0.03], [-0.55, 0, 0])))) },
    { color: trim, on: 'legs', fine: 0.6, shape: s(join(ankle(), lip)) },
    { color: tie, on: 'legs', fine: 0.5, shape: s(lace(4, 0.0068)) },
    { color: bottom, stuff: 'plain', on: 'legs', fine: 0.65, shape: s(grow(print(0, 0.044, 0.094, 0.076, 0.1, 0.014), (_x, y) => -0.003 * exp(-(((y - 0.024) / 0.0035) ** 2)))) },
  ];
};

// --- Collars and small things ----------------------------------------------------------------------------------

/** A turned-down shirt collar: two flaps in front and a roll round the back of the neck. `y` is where the neck begins, `w` how wide it is, `open` how far down it is unbuttoned. */
export const collar = (cloth: Shape, y: number, w: number, open: number, deep = 0.07, z0 = 0.01, off = 0.012): Shape => {
  const flap = mirror(patch(cloth, [[0.004, y - open * 0.85], [w * 0.55, y + 0.02], [w * 1.02, y + 0.03], [w * 1.42, y - deep * 0.3], [w * 1.0, y - deep - 0.022], [w * 0.4, y - deep * 0.7]], off, 0.0095, 0.005));
  const back = both(sheet([[w * 0.95, y - 0.015], [w * 1.02, y + 0.024], [w * 1.12, y + 0.028], [w * 1.42, y - 0.02]], 0.009, 0.92, z0), (_x, _y, z) => z - 0.045);
  const near = melt(0.012, flap, back);
  return (x, yy, z) => { const far = max(y - deep - 0.05 - yy, yy - y - 0.08, abs(x) - w * 1.7 - 0.03); return far > 0.05 ? far : near(x, yy, z); };
};
/** A soft stand-up collar, open in front down to `open` below the neck, and the cord along its edge. */
export const stand = (cloth: Shape, y: number, w: number, open: number, high = 0.045, z0 = 0.012): { shape: Shape; trim: Shape } => {
  const wall = sheet([[w * 1.12, y - 0.03], [w * 1.06, y], [w * 1.12, y + high * 0.6], [w * 1.3, y + high]], 0.0125, 0.95, z0);
  // In front it falls open to both sides.
  const gap: Shape = (x, yy, z) => (z < 0 ? 0.2 : max(0.2 - z * 9, (0.012 + max(0, yy - (y - open)) * 0.62 - abs(x)) * 0.8));
  const flap = mirror(patch(cloth, [[0.008, y - open], [w * 0.62, y + 0.012], [w * 1.12, y + 0.02], [w * 1.42, y - 0.022], [w * 0.98, y - open * 0.52], [0.03, y - open - 0.012]], 0.014, 0.0105));
  const wallCut: Shape = (x, yy, z) => edge(wall(x, yy, z), z < 0.02 ? -1 : gap(x, yy, z), 0.01);
  const zOf = (x: number, yy: number, out: number) => on(cloth, x, yy, out)[2];
  const trim = mirror(tube([[0.006, y - open + 0.004, zOf(0.006, y - open, 0.02), 0.0075], [w * 0.34, y - open * 0.45, zOf(w * 0.34, y - open * 0.45, 0.026), 0.0075], [w * 0.68, y + 0.016, z0 + w * 0.92, 0.0075], [w * 1.12, y + high * 0.72, z0 + w * 0.42, 0.0075], [w * 1.29, y + high * 1.05, z0 - w * 0.2, 0.0075], [w * 0.92, y + high * 1.05, z0 - w * 0.93, 0.0075], [0, y + high * 1.05, z0 - w * 1.26, 0.0075]], 8));
  return { shape: melt(0.012, wallCut, flap), trim };
};
/** Buttons with a rim and two holes, lying on cloth. */
export const buttons = (cloth: Shape, at: readonly P2[], r = 0.012, out = 0.004): Shape => join(...at.map(([x, y]): Shape => {
  const [px, py, pz] = on(cloth, x, y, out);
  const disc: Shape = (a, b, c) => { const q = hypot(a, b); return edge(q - r, abs(c) - r * (0.42 - 0.2 * ease(r * 0.8, r * 0.6, q)), r * 0.25); };
  const holes = join(limb([-r * 0.26, 0, -r], [-r * 0.26, 0, r], r * 0.13), limb([r * 0.26, 0, -r], [r * 0.26, 0, r], r * 0.13));
  return (a, b, c) => { const d = hypot(a - px, b - py, c - pz) - r * 1.5; return d > 0.03 ? d : max(disc(a - px, b - py, c - pz), -holes(a - px, b - py, c - pz)); };
}));
/** A front opening shaped like a V from `low` to `high`, `w` half as wide at the top. */
export const vee = (low: number, high: number, w: number, bend = 1): Shape => (x, y, z) => max((abs(x) - w * max(0, (y - low) / (high - low)) ** bend) * 0.8, low - y, 0.01 - z);
/** A zip: teeth in two rows on a tape, from `low` to `high`, and its slider. */
export const zip = (cloth: Shape, low: number, high: number): { tape: Shape; teeth: Shape; slider: Shape } => {
  const z = Array.from({ length: 33 }, (_, i) => on(cloth, 0, low + ((high - low) * i) / 32)[2]);
  const at = (y: number) => { const t = max(0, min(31.999, ((y - low) / (high - low)) * 32)); return z[t | 0] + (z[(t | 0) + 1] - z[t | 0]) * (t % 1); };
  return {
    tape: patch(cloth, [[-0.0115, low], [0.0115, low], [0.0115, high], [-0.0115, high]], 0.0025, 0.006),
    teeth: (x, y, q) => { const off = max(abs(x) - 0.0052, low + 0.004 - y, y - high + 0.006); return off > 0.03 ? off : edge(edge(off, abs(q - at(y) - 0.008) - 0.0035, 0.002), abs(((y / 0.0115) % 1) - 0.5) * 0.0115 - 0.0035, 0.002); },
    slider: join(edgeBox([0, high - 0.006, at(high) + 0.013], [0.0115, 0.0145, 0.0075], 0.005), cut(edgeBox([0, high - 0.042, at(high - 0.04) + 0.0155], [0.0105, 0.021, 0.0042], 0.004), limb([0, high - 0.052, 0], [0, high - 0.052, 1], 0.0045))),
  };
};
/** A box with soft edges: its middle, half its sizes, how round. */
export const edgeBox = ([x, y, z]: V, [a, b, d]: V, r = 0.008): Shape => (px, py, pz) => { const q = [abs(px - x) - a + r, abs(py - y) - b + r, abs(pz - z) - d + r]; return hypot(max(q[0], 0), max(q[1], 0), max(q[2], 0)) + min(max(...q), 0) - r; };
/** A buckle: a frame round the end of a belt, and its pin. */
export const buckle = ([x, y, z]: V, w: number, h: number): Shape => join(cut(edgeBox([x, y, z], [w, h, 0.009], 0.007), edgeBox([x, y, z + 0.004], [w - 0.012, h - 0.011, 0.03], 0.004)), edgeBox([x + w * 0.1, y, z + 0.004], [w * 0.85, 0.0042, 0.0055], 0.003));

// --- Hair ------------------------------------------------------------------------------------------------------

/** Hair over a skull: `by` thick, above a line `high` over the face, `ear` at the ears and `nape` behind. `at` is how far forward the sides come. */
export const shell = (skull: Shape, by: number, high: number, ear: number, nape: number, at = 0.06): Shape => (x, y, z) => {
  const line = nape + (ear - nape) * ease(-0.13, -0.02, z) + (high - ear) * ease(at - 0.02, at + 0.07, z);
  const d = skull(x, y, z) - by * (0.5 + 0.5 * ease(0, 0.08, y - line));
  return edge(d, (line - y) * 0.7, 0.018);
};
/** Grooves of combed hair: `lines` gives how far along a groove's row a point lies. */
export const combed = (a: Shape, lines: Shape, deep: number, sharp = 3): Shape => (x, y, z) => { const d = a(x, y, z); return abs(d) > 0.05 ? d : (d + deep * (0.5 + 0.5 * cos(lines(x, y, z) * 2 * PI)) ** sharp) * 0.9; };
/** Balls on an oval round [x, y, z] of half sizes `size`, keeping those `keep` allows. */
export const puffs = (n: number, [x, y, z]: V, size: V, r: number, keep: (p: V) => boolean, turn = 0): number[][] => {
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    const h = 1 - (2 * (i + 0.5)) / n;
    const q = sqrt(1 - h * h);
    const a = i * 2.39996 + turn;
    const p: V = [x + cos(a) * q * size[0], y + h * size[1], z + sin(a) * q * size[2]];
    if (keep(p)) out.push([...p, r * (0.88 + 0.24 * (0.5 + 0.5 * sin(i * 7.3)))]);
  }
  return out;
};
/** Overlapping balls of hair: [x, y, z, radius]. Only those nearby are asked. */
export const balls = (at: Rows, k = 0.008): Shape => (x, y, z) => {
  let [a, b] = [9, 9];
  for (const q of at) { const d = hypot(x - q[0], y - q[1], z - q[2]) - q[3]; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  const h = max(k - (b - a), 0);
  return a - (h * h) / (4 * k);
};
/** A felt hat with a pinched crown, standing on y = 0. `r` is how wide the head is there. */
export const fedora = (r: number, wide: number, tall: number): { crown: Shape; brim: Shape; ribbon: Shape; bow: Shape } => {
  const body = loft([[-0.02, r, r * 1.03], [tall * 0.25, r * 0.97, r], [tall * 0.55, r * 0.89, r * 0.93], [tall * 0.8, r * 0.79, r * 0.84], [tall * 0.95, r * 0.64, r * 0.69], [tall, r * 0.5, r * 0.55]], 2.05, 0.045);
  const crown = grow(body, (x, y, z) => -0.024 * ease(tall * 0.7, tall, y) * exp(-((x / 0.045) ** 2)) * ease(-r, 0, z) - 0.018 * exp(-(((abs(x) - r * 0.6) / 0.055) ** 2) - (((z - r * 0.7) / 0.07) ** 2)) * ease(tall * 0.4, tall * 0.85, y));
  const brim: Shape = (x, y, z) => {
    const q = hypot(x, z * 0.97);
    const m = max(0, q - r) / (wide - r);
    const c = z / (q || 1);
    // The edge is bound with a band of its own.
    const thick = 0.0115 + 0.0035 * ease(wide - 0.02, wide - 0.016, q);
    return edge((abs(y - m * m * (0.02 * (1 - c * c) + (c > 0 ? -0.012 : 0.012) * c * c)) - thick) * 0.92, max(q - wide, r - 0.03 - q), 0.014);
  };
  const ribbon: Shape = (x, y, z) => edge(body(x, y, z) - 0.006, abs(y - 0.046) - 0.034, 0.008);
  const side: Shape = (x, y, z) => (x < 0 ? 0.3 : edge(body(x, y, z) - 0.013, max(abs(z + 0.02) - 0.03 - 0.35 * abs(abs(z + 0.02) - 0.03) * 0, abs(y - 0.046) - 0.026 - 0.25 * min(0.03, abs(z + 0.02))), 0.007));
  const knot: Shape = (x, y, z) => (x < 0 ? 0.3 : edge(body(x, y, z) - 0.018, max(abs(z + 0.02) - 0.008, abs(y - 0.046) - 0.029), 0.006));
  return { crown, brim, ribbon, bow: join(side, knot) };
};
/** A ring standing upright, seen from the side it is turned to. */
export const hoop = (at: V, r: number, thick: number, turn: V = [0, 0, 0]): Shape => put((x, y, z) => hypot(hypot(x, y) - r, z) - thick, at, turn);
/** A round head, fuller at the cheeks. */
export const skullOf = (y: number, [a, b, c]: V, jaw = 0.94): Shape => melt(0.07, egg([0, y, 0], [a, b, c]), egg([0, y - b * 0.34, 0.01], [a * jaw, b * 0.72, c * jaw]));
/** A plain ball of a head. */
export const ball = (y: number, r: number): Shape => egg([0, y, 0], [r, r * 1.015, r * 0.975]);

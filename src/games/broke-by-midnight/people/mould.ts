/** Makes the meshes of people. Slow, so tools/people.mjs runs it ahead of time and saves the result in src/people/made. */
import { Color } from 'three';
import { apart } from './armpit';
import { ARM, BETWEEN, CHEST, FOOT, FORE, HALF, HAND, HEAD, HIPS, SHIN, THIGH, TIE } from './bones';
import { proportion, type Frame, type Outfit, type Part } from './dress';
import { hypot, polygonize, type Shape, type V } from './sculpt';
import { coat, stuffOf } from './stuff';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Painted views cover this many metres. */
export const VIEW = 1.8;
/** Until weights.ts has settled the rest, only these move anything. */
const BONES = 13;

export interface Mould {
  position: Float32Array;
  normal: Float32Array;
  color: Float32Array;
  uv: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  index: Uint32Array;
}
/** Drops the triangles that make no difference. Points stay where they are, so their attributes can be worked out after. */
export type Thin = (index: Uint32Array, position: Float32Array, attributes: Float32Array, width: number, weights: number[], error: number) => Uint32Array;

const ALLOWED = {
  head: [HEAD], chest: [CHEST], body: [HIPS, CHEST], tie: [TIE],
  arms: [CHEST, ARM, ARM + 1, FORE, FORE + 1],
  legs: [HIPS, THIGH, THIGH + 1, SHIN, SHIN + 1, FOOT, FOOT + 1],
};
const ALL = Array.from({ length: BONES }, (_, i) => i).filter((i) => i !== HEAD);

function segments(f: Frame): { a: V; b: V; r: number }[] {
  const flip = (v: V): V => [-v[0], v[1], v[2]];
  const list: { a: V; b: V; r: number }[] = [
    { a: [0, f.waist - 0.1, 0], b: [0, f.waist - 0.02, 0], r: 0.17 },
    { a: [0, f.waist + 0.14, 0], b: [0, f.neck - 0.14, 0], r: 0.2 },
    { a: [0, f.neck + 0.05, 0], b: [0, f.neck + 0.3, 0], r: 0.2 },
  ];
  const toe: V = [f.ankle[0], 0.05, 0.14];
  const pairs: [V, V, number][] = [[f.shoulder, f.elbow, 0.09], [f.elbow, f.hand, 0.09], [f.hip, f.knee, 0.1], [f.knee, f.ankle, 0.1], [f.ankle, toe, 0.09]];
  for (const [a, b, r] of pairs) list.push({ a, b, r }, { a: flip(a), b: flip(b), r });
  return list;
}
const near = (p: V, { a, b, r }: { a: V; b: V; r: number }) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const t = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l2, 0, 1);
  return hypot(p[0] - a[0] - d[0] * t, p[1] - a[1] - d[1] * t, p[2] - a[2] - d[2] * t) - r;
};

/** The box a shape really fills, found with a coarse look first: most parts are far smaller than the body. */
function tight(shape: Shape, lo: V, hi: V): [V, V] {
  const step = 0.04;
  const [a, b] = [[9, 9, 9], [-9, -9, -9]];
  for (let x = lo[0]; x <= hi[0]; x += step) for (let y = lo[1]; y <= hi[1]; y += step) for (let z = lo[2]; z <= hi[2]; z += step) {
    if (shape(x, y, z) > step * 1.3) continue;
    [x, y, z].forEach((v, i) => { a[i] = Math.min(a[i], v); b[i] = Math.max(b[i], v); });
  }
  const far = step * 1.5;
  return [[Math.max(lo[0], a[0] - far), Math.max(lo[1], a[1] - far), Math.max(lo[2], a[2] - far)], [Math.min(hi[0], b[0] + far), Math.min(hi[1], b[1] + far), Math.min(hi[2], b[2] + far)]];
}

/** Moves the points of a mesh onto the surface itself, no further than `most`. The grid leaves them a little beside it, which shows as dents. */
function settle(shape: Shape, position: Float32Array, normal: Float32Array, most: number): void {
  const e = 0.0015;
  for (let i = 0; i < position.length; i += 3) {
    let left = most;
    for (let k = 0; k < 2 && left > 0; k++) {
      const [x, y, z] = [position[i], position[i + 1], position[i + 2]];
      const g = [shape(x + e, y, z) - shape(x - e, y, z), shape(x, y + e, z) - shape(x, y - e, z), shape(x, y, z + e) - shape(x, y, z - e)];
      const l = Math.hypot(...g);
      if (l < e * 0.4) break;
      const by = clamp((shape(x, y, z) * 2 * e) / l, -left, left);
      left -= Math.abs(by);
      for (let j = 0; j < 3; j++) { position[i + j] -= (g[j] / l) * by; normal[i + j] = normal[i + j] * 0.5 + (g[j] / l) * 0.5; }
    }
    const l = hypot(normal[i], normal[i + 1], normal[i + 2]) || 1;
    for (let j = 0; j < 3; j++) normal[i + j] /= l;
  }
}

/** How much of the sky a point can see, looking at everything around it. */
const RAYS: V[] = Array.from({ length: 72 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 72;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
});
/** The same shape remembered on a grid of 1 cm, worked out where it is asked for. Good enough a few centimetres away, and many times quicker. */
function remembered(all: Shape): Shape {
  const [cell, nx, ny, nz] = [0.01, 212, 224, 150];
  const [x0, y0, z0] = [-1.05, -0.12, -0.74];
  const known = new Float32Array(nx * ny * nz).fill(NaN);
  const at = (i: number, j: number, k: number): number => {
    const q = (k * ny + j) * nx + i;
    const v = known[q];
    return v === v ? v : (known[q] = all(x0 + i * cell, y0 + j * cell, z0 + k * cell));
  };
  return (x, y, z) => {
    const [a, b, c] = [(x - x0) / cell, (y - y0) / cell, (z - z0) / cell];
    const [i, j, k] = [Math.floor(a), Math.floor(b), Math.floor(c)];
    if (i < 0 || j < 0 || k < 0 || i > nx - 2 || j > ny - 2 || k > nz - 2) return all(x, y, z);
    const [u, v, w] = [a - i, b - j, c - k];
    const row = (jj: number, kk: number) => at(i, jj, kk) * (1 - u) + at(i + 1, jj, kk) * u;
    return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
  };
}
/** Always looks the same ways, whichever way the surface faces, so that shade changes smoothly round a limb. */
function openness(rough: Shape, p: V, n: V, far: number): number {
  let sum = 0;
  let total = 0;
  for (const d of RAYS) {
    const up = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
    if (up < 0.05) continue;
    let at = 0.014;
    let seen = 1;
    while (at < far) {
      const h = rough(p[0] + d[0] * at, p[1] + d[1] * at, p[2] + d[2] * at);
      seen = Math.min(seen, clamp(0.5 + (h * 5) / at, 0, 1));
      if (seen < 0.02) break;
      at += Math.max(0.012, h * 0.9);
    }
    // Things further away block less.
    sum += up * (1 - (1 - seen) * (1 - Math.min(1, at / far) * 0.6));
    total += up;
  }
  return sum / total;
}

/** Whether a surface turns between two points in a way that light would show, such as across a fold. */
const creased = (a: V, b: V, m: V, most: number): boolean => {
  const n = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  return (n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / (Math.hypot(...n) || 1) < most;
};
/** Whether a painting laid round a part would be drawn askew along a straight side. */
function bent(part: Part, p: V, q: V, m: V): boolean {
  if (!part.wrap) return false;
  const [a, b, c] = [p, q, m].map((v) => part.wrap!(v[0], v[1], v[2], false));
  return Math.abs(c[1] - (a[1] + b[1]) / 2) > 0.002 || Math.abs(c[0] - (a[0] + b[0]) / 2) > 0.004;
}
/**
 * Works out the shade in every point, and adds points where it changes in the middle of a triangle. Without them the dark
 * under a shirt or a headband runs far down a leg or a face in streaks.
 */
function shaded(part: Part, position: Float32Array, normals: Float32Array, index: Uint32Array, rough: Shape): { at: V[]; normal: V[]; open: number[]; tris: number[] } {
  const [at, normal, open]: [V[], V[], number[]] = [[], [], []];
  const renamed = new Map<number, number>();
  let tris = Array.from(index, (i) => {
    let j = renamed.get(i);
    if (j === undefined) {
      renamed.set(i, (j = at.length));
      at.push([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
      normal.push([normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]]);
      open.push(openness(rough, at[j], normal[j], 0.3));
    }
    return j;
  });
  const tried = new Map<number, number>();
  for (let pass = 0; pass < 5; pass++) {
    const middle = (a: number, b: number): number => {
      const key = Math.min(a, b) * 1e6 + Math.max(a, b);
      const have = tried.get(key);
      if (have !== undefined) return have;
      tried.set(key, -1);
      const [p, q] = [at[a], at[b]];
      const long = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (long < (part.stuff === 'skin' ? 0.013 : 0.02) || (long < 0.05 && Math.max(open[a], open[b]) < 0.2)) return -1;
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
      const e = 0.002;
      let n: V = [0, 1, 0];
      for (let k = 0; k < 2; k++) {
        const d = part.shape(m[0], m[1], m[2]);
        const g = [part.shape(m[0] + e, m[1], m[2]) - d, part.shape(m[0], m[1] + e, m[2]) - d, part.shape(m[0], m[1], m[2] + e) - d];
        const l = Math.hypot(...g) || 1;
        n = [g[0] / l, g[1] / l, g[2] / l];
        const by = Math.max(-0.006, Math.min(0.006, d * Math.min(2, e / l)));
        for (let i = 0; i < 3; i++) m[i] -= n[i] * by;
      }
      const light = openness(rough, m as unknown as V, n, 0.3);
      if (Math.abs(light - (open[a] + open[b]) / 2) < (part.stuff === 'skin' ? 0.05 : part.stuff === 'hair' ? 0.22 : 0.1) && !creased(normal[a], normal[b], n, part.stuff === 'skin' ? 0.994 : 0.985) && !(part.stain && long > 0.035 && typeof part.color === 'function' && apartBy(part.color(...(m as unknown as V)), mean(part.color(...p), part.color(...q))) > 0.05) && !bent(part, p, q, m as unknown as V)) return -1;
      at.push(m as unknown as V);
      normal.push(n);
      open.push(light);
      tried.set(key, at.length - 1);
      return at.length - 1;
    };
    const next: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      const t = [tris[i], tris[i + 1], tris[i + 2]];
      const m = [middle(t[0], t[1]), middle(t[1], t[2]), middle(t[2], t[0])];
      const cuts = m.filter((v) => v >= 0).length;
      if (!cuts) next.push(...t);
      else if (cuts === 3) next.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]);
      else {
        // Turned so that the first side is cut, and with two cuts the last one is whole.
        const k = cuts === 1 ? m.findIndex((v) => v >= 0) : (m.findIndex((v) => v < 0) + 1) % 3;
        const [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
        const [ab, bc] = [m[k], m[(k + 1) % 3]];
        if (cuts === 1) next.push(a, ab, c, ab, b, c);
        else next.push(ab, b, bc, a, ab, bc, a, bc, c);
      }
    }
    if (next.length === tris.length) break;
    tris = next;
  }
  // Shade from a few rays is rough. Even it out with the points next door, less where they are far off.
  for (let pass = 0; pass < 2; pass++) {
    const sum = open.map((v) => v * 1.5);
    const of = open.map(() => 1.5);
    for (let i = 0; i < tris.length; i += 3) for (let k = 0; k < 3; k++) {
      const [a, b] = [tris[i + k], tris[i + ((k + 1) % 3)]];
      const w = 0.5 / (1 + (hypot(at[a][0] - at[b][0], at[a][1] - at[b][1], at[a][2] - at[b][2]) / 0.012) ** 2);
      sum[a] += open[b] * w; of[a] += w;
      sum[b] += open[a] * w; of[b] += w;
    }
    for (let i = 0; i < open.length; i++) open[i] = sum[i] / of[i];
  }
  return { at, normal, open, tris };
}

/** All parts together. Parts whose box is further off than what is already near are not asked, which is most of them. */
function together(shapes: Shape[], boxes: [V, V][]): Shape {
  const list = shapes.map((shape, i) => ({ shape, lo: boxes[i][0], hi: boxes[i][1] }));
  return (x, y, z) => {
    let d = 1e9;
    for (const { shape, lo, hi } of list) {
      const away = hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]), Math.max(lo[2] - z, 0, z - hi[2]));
      // Many shapes say less than the true distance.
      if (away * 0.6 < d) d = Math.min(d, shape(x, y, z));
    }
    return d;
  };
}

const mean = (a: string, b: string): string => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
/** How much more careful to be with the piece every point belongs to, 1 to 6: a cigar's band is thinner than what a coat can spare. */
function dear({ position, index }: Mould): Uint8Array {
  const count = position.length / 3, first = new Map<string, number>();
  // Points at the same place are one.
  const up = Int32Array.from({ length: count }, (_, i) => { const at = position.subarray(i * 3, i * 3 + 3).join(); const j = first.get(at); if (j === undefined) first.set(at, i); return j ?? i; });
  const top = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { up[top(index[i])] = top(index[i + 1]); up[top(index[i + 1])] = top(index[i + 2]); }
  const box = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    const at = top(i), b = box.get(at) ?? [9, 9, 9, -9, -9, -9];
    box.set(at, b);
    for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], position[i * 3 + k]); b[k + 3] = Math.max(b[k + 3], position[i * 3 + k]); }
  }
  return Uint8Array.from(up, (_, i) => { const b = box.get(top(i))!; return clamp(Math.round(DEAR / hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2])), 1, 6); });
}
/** Metres: pieces larger than this give what they can. */
const DEAR = 0.6;
/** What a point that follows another bone altogether counts, in metres: joints keep points to bend with. */
const BENDS = 0.02;
/** Leaves out what matters least until no more than `most` triangles are left. Normals, colours and bones count beside the shape. */
export function lighter(m: Mould, most: number, thin: Thin): Mould {
  const [count, width] = [m.position.length / 3, 8 + HALF + 4 + 1];
  const extra = new Float32Array(count * width);
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) { extra[i * width + k] = m.normal[i * 3 + k]; extra[i * width + 3 + k] = m.color[i * 4 + k]; }
    for (let k = 0; k < 4; k++) {
      const [bone, w] = [m.skinIndex[i * 4 + k], m.skinWeight[i * 4 + k]];
      // The bones in between count as half of each neighbour: the thinner takes no more than 32 numbers a point.
      if (bone >= HAND) extra[i * width + 8 + HALF + bone - HAND] += w;
      else if (bone < HALF) extra[i * width + 8 + bone] += w;
      else for (const b of BETWEEN[bone - HALF]) extra[i * width + 8 + b] += w / 2;
    }
    // How open it lies, or shade under a chin would smear.
    extra[i * width + 12 + HALF] = m.color[i * 4 + 3];
    extra[i * width + 6] = m.uv[i * 2];
    extra[i * width + 7] = m.uv[i * 2 + 1];
  }
  const weights = [0.012, 0.012, 0.012, 0.02, 0.02, 0.02, 5, 5, ...Array(HALF + 4).fill(BENDS), 0.012];
  const care = dear(m), groups = [1, 2, 3, 4, 5, 6].map((k) => m.index.filter((_, i) => care[m.index[i - (i % 3)]] === k));
  const cut = (e: number) => Uint32Array.from(groups.flatMap((g, k) => (g.length ? [...thin(g, m.position, extra, width, weights, e / (k + 1))] : [])));
  let [lo, hi, best] = [0.0002, 0.05, m.index];
  if (best.length / 3 > most) for (let i = 0; i < 11; i++) { const e = Math.sqrt(lo * hi), t = cut(e); if (t.length / 3 > most) lo = e; else [hi, best] = [e, t]; }
  const named = new Map<number, number>();
  const index = Uint32Array.from(best, (i) => { let j = named.get(i); if (j === undefined) named.set(i, (j = named.size)); return j; });
  const pick = (list: ArrayLike<number>, wide: number) => { const out = new Float32Array(named.size * wide); for (const [i, j] of named) for (let k = 0; k < wide; k++) out[j * wide + k] = list[i * wide + k]; return out; };
  return { position: pick(m.position, 3), normal: pick(m.normal, 3), color: pick(m.color, 4), uv: pick(m.uv, 2), skinIndex: Uint16Array.from(pick(m.skinIndex, 4)), skinWeight: pick(m.skinWeight, 4), index };
}
/** How far down in the sixteen numbers of a colour two places differ, 0 to 1. */
const apartBy = (a: string, b: string): number => Math.max(...[1, 3, 5].map((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)))) / 255;

/** `far`: seen from a distance only. Nothing is kept under the cloth, or it would come through once the cloth is thinned. */
export function mouldBody(o: Outfit, fine: number, thin: Thin, far = false): Mould {
  // Arm and body are cut apart below the armpit.
  const room: [V, V] = [[-0.98, -0.06, -0.66], [0.98, 1.95, 0.66]];
  const slotted = apart(o.parts, o.frame, together(o.parts.map((p) => p.shape), o.parts.map((p) => tight(p.shape, ...room))));
  o = { ...o, parts: o.parts.map((p, i) => ({ ...p, shape: slotted[i] })) };
  const boxes = o.parts.map((p) => tight(p.shape, ...room));
  const all = together(o.parts.map((p) => p.shape), boxes);
  const rough = remembered(all);
  const bones = segments(o.frame);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const skin: number[] = [];
  const weight: number[] = [];
  const index: number[] = [];
  const c = new Color();
  for (const [at, part] of o.parts.entries()) {
    const m = polygonize(part.shape, ...boxes[at], fine * (part.fine ?? 1));
    settle(part.shape, m.position, m.normal, fine * (part.fine ?? 1) * 0.35);
    const other = o.parts.map((q, i) => ({ shape: q.shape, lo: boxes[i][0], hi: boxes[i][1], q })).filter(({ q }) => q !== part);
    const count = m.position.length / 3;
    // Skin under clothes and the like is never seen.
    const buried = new Uint8Array(count);
    // Normals, then how much each bone moves the point, so joints keep enough points to bend, then where its paint is, so stripes stay straight.
    const width = 3 + BONES + 2;
    const extra = new Float32Array(count * width);
    for (let i = 0; i < count; i++) {
      const p: V = [m.position[i * 3], m.position[i * 3 + 1], m.position[i * 3 + 2]];
      const [x, y, z] = p;
      // Near the shoulders and hips it may come out when they bend, so more is kept there.
      const joint = Math.min(...bones.slice(ARM).map((b) => hypot(x - b.a[0], y - b.a[1], z - b.a[2])));
      // The neck shows under the chin as soon as the head tips, so its skin goes on far into the head.
      const neck = part.stuff === 'skin' && y > o.frame.neck - 0.08 && hypot(x, y - o.frame.neck, z) < 0.22;
      // A cuff lies flat under its sleeve and moves with it.
      const flat = far || (part.on === 'arms' && part.stuff !== 'skin');
      const deep = neck ? -0.2 : part.on === 'tie' ? -9 : flat ? -0.0005 : joint < 0.13 ? -0.05 : -0.0115;
      // Hands hang against hips and coats, and leave them: neither hides the other. Nor does a shoe hide the leg that turns in it.
      const loose = (q: Part) => {
        if ((part.on === 'arms') === (q.on === 'arms')) return false;
        // Thick arms press into the side of a shirt, which shows once they are lifted.
        if (q.stuff === 'skin') return true;
        const worn = part.on === 'arms' ? q : part;
        // What has sleeves is loose from the hand only.
        return y < (worn.on ? o.frame.shoulder[1] - 0.12 : o.frame.hand[1] + 0.06);
      };
      // A shirt tucked into trousers would show through the seat of whoever sits down.
      const tucked = (q: Part) => q.on === 'legs' && part.on !== 'legs' && part.stuff !== 'skin';
      const ankle = !far && part.on === 'legs' && y > 0.05 && y < o.frame.ankle[1] + 0.1;
      if (!ankle && other.some(({ q, shape, lo, hi }) => !loose(q) && x > lo[0] && x < hi[0] && y > lo[1] && y < hi[1] && z > lo[2] && z < hi[2] && shape(x, y, z) < (tucked(q) ? -0.0005 : deep))) buried[i] = 1;
      extra.set(m.normal.subarray(i * 3, i * 3 + 3), i * width);
      for (const w of weigh(part, p, bones)) extra[i * width + 3 + w.bone] = w.w;
      if (part.painted && part.wrap) extra.set(part.wrap(...p, z < 0), i * width + 3 + BONES);
    }
    const kept: number[] = [];
    for (let i = 0; i < m.index.length; i += 3) {
      const t = [m.index[i], m.index[i + 1], m.index[i + 2]];
      if (!(buried[t[0]] && buried[t[1]] && buried[t[2]])) kept.push(...t);
    }
    const { at: P, normal: N, open: lit, tris } = shaded(part, m.position, m.normal, thin(new Uint32Array(kept), m.position, extra, width, [...Array(3).fill(part.stuff === 'skin' ? 0.018 : 0.012), ...Array(BONES).fill(0.006), 0.6, 0.6], part.stuff === 'skin' ? 0.0005 : part.stuff === 'gloss' ? 0.0005 : 0.0012), rough);
    // Front and back are painted apart, so points on the seam are needed twice.
    const twin = new Map<number, number>();
    const add = (i: number, back: boolean): number => {
      const key = i * 2 + Number(back);
      const have = twin.get(key);
      if (have !== undefined) return have;
      const at = pos.length / 3;
      twin.set(key, at);
      const [p, n] = [P[i], N[i]];
      // A face stays bright under a brim: it is what people look at.
      const open = part.on === 'head' && (part.stuff === 'skin' || (part.painted && part.stuff !== 'hair')) ? 1 - (1 - lit[i]) * 0.6 : lit[i];
      c.set(typeof part.color === 'string' ? part.color : part.color(...p));
      pos.push(...proportion(o, p, part.on === 'head'));
      nor.push(...n);
      col.push(...coat(stuffOf(part, o), c, open));
      const [across, high] = part.wrap?.(...p, back) ?? p;
      if (part.painted) uv.push((clamp(across / VIEW + 0.5, 0.004, 0.996) + Number(back)) / 2, clamp(high / VIEW, 0, 0.985));
      else uv.push(0.004, 0.996);
      const ws = weigh(part, p, bones);
      for (let k = 0; k < 4; k++) {
        skin.push(ws[k]?.bone ?? 0);
        weight.push(ws[k]?.w ?? 0);
      }
      return at;
    };
    for (let i = 0; i < tris.length; i += 3) {
      const t = [tris[i], tris[i + 1], tris[i + 2]];
      const back = !!part.painted && N[t[0]][2] + N[t[1]][2] + N[t[2]][2] < 0;
      for (const v of t) index.push(add(v, back));
    }
  }
  return {
    position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col), uv: new Float32Array(uv),
    skinIndex: new Uint16Array(skin), skinWeight: new Float32Array(weight), index: new Uint32Array(index),
  };
}

function weigh(part: Part, p: V, bones: ReturnType<typeof segments>): { bone: number; w: number }[] {
  const scored = (part.on ? ALLOWED[part.on] : ALL).map((bone) => {
    if (bone >= BONES) return { bone, d: 0, w: 0 };
    let d = near(p, bones[bone]);
    // A left leg must not drag the right one along.
    if (bone >= ARM) d += Math.max(0, 0.02 - p[0] * (bone % 2 ? 1 : -1)) * 4;
    // Nor should a raised arm drag the shirt up with it.
    if (bone >= ARM && bone < THIGH) d += Math.max(0, 0.17 - Math.abs(p[0])) * 1.6;
    return { bone, d, w: 0 };
  }).sort((a, b) => a.d - b.d).slice(0, 4);
  let sum = 0;
  for (const s of scored) sum += s.w = Math.exp((scored[0].d - s.d) / 0.032);
  for (const s of scored) s.w /= sum;
  return scored;
}

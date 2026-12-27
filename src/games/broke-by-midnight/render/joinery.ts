/** Shapes for furniture: outlines seen from above, and profiles drawn along them. */
import * as THREE from 'three';

/** A closed outline from above. Points run so that the outside is on the left of the walk. */
export type Outline = [x: number, z: number][];
/** Points of a cross-section: how far out from the outline, and how high. */
export type Profile = [out: number, y: number][];

const arc = (cx: number, cz: number, r: number, from: number, to: number, steps: number): Outline =>
  Array.from({ length: steps + 1 }, (_, i) => { const a = from + ((to - from) * i) / steps; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });

/** Half a disc, bulging towards +z, with soft corners at the straight back edge z = -back. `more` adds points at these angles. */
export function halfMoon(r: number, back: number, corner: number, steps = 40, more: number[] = []): Outline {
  const x = Math.sqrt((r - corner) ** 2 - (corner - back) ** 2);
  const a = Math.atan2(x, corner - back);
  const front = [...Array.from({ length: steps + 1 }, (_, i) => -a + (2 * a * i) / steps), ...more].sort((p, q) => p - q).filter((p, i, all) => !i || p - all[i - 1] > 0.004);
  return [
    ...front.map((b): [number, number] => [Math.sin(b) * r, Math.cos(b) * r]),
    ...arc(x, corner - back, corner, a, Math.PI, 7).slice(1),
    ...arc(-x, corner - back, corner, -Math.PI, -a, 7).slice(0, -1),
  ];
}

export const circle = (r: number, n: number): Outline => arc(0, 0, r, 0, Math.PI * 2, n).slice(0, n);

/** A rectangle round the origin with a radius for each corner: front right, back right, back left, front left. */
export function rounded(w: number, d: number, radii: [number, number, number, number], steps = 8): Outline {
  const [a, b, c, e] = radii, x = w / 2, z = d / 2, q = Math.PI / 2;
  return [
    ...arc(x - a, z - a, a, 0, q, steps), ...arc(x - b, b - z, b, q, 2 * q, steps),
    ...arc(c - x, c - z, c, 2 * q, 3 * q, steps), ...arc(e - x, z - e, e, 3 * q, 4 * q, steps),
  ];
}

export const moved = (o: Outline, x: number, z: number): Outline => o.map(([a, b]) => [a + x, b + z]);

/** Which way is out at every point, scaled so that a parallel outline keeps its distance at a corner. */
function outward(o: Outline, closed: boolean): [number, number][] {
  const n = o.length;
  const side = (i: number): [number, number] | undefined => {
    if (!closed && (i < 0 || i >= n - 1)) return;
    const [ax, az] = o[(i + n) % n], [bx, bz] = o[(i + 1 + n) % n];
    const long = Math.hypot(bx - ax, bz - az) || 1;
    return [-(bz - az) / long, (bx - ax) / long];
  };
  return o.map((_, i) => {
    const a = side(i - 1) ?? side(i)!, b = side(i) ?? a;
    const x = a[0] + b[0], z = a[1] + b[1];
    const fit = 2 / Math.max(0.5, x * x + z * z);
    return [x * fit, z * fit];
  });
}

/** A parallel outline, `by` further out. */
export function grown(o: Outline, by: number): Outline {
  const n = outward(o, true);
  return o.map(([x, z], i) => [x + n[i][0] * by, z + n[i][1] * by]);
}

/**
 * Draws a profile along an outline. Profiles go up the outside and over the top. Bends over 40 degrees stay sharp.
 * `fit` can move the profile at every point of the outline, for padding that swells between its seams.
 */
export function sweep(o: Outline, profile: Profile, closed = true, fit?: (p: [number, number], i: number) => [number, number]): THREE.BufferGeometry {
  const out = outward(o, closed);
  // Padding that swells is shaded by its own shape, not by the line it follows.
  const wide = profile.reduce((best, [a], j) => (a > profile[best][0] ? j : best), 0);
  const face = fit ? outward(o.map(([x, z], i) => { const [a] = fit(profile[wide], i); return [x + out[i][0] * a, z + out[i][1] * a]; }), closed) : out;
  const sides = profile.slice(1).map(([a, y], i) => { const da = a - profile[i][0], dy = y - profile[i][1], long = Math.hypot(da, dy) || 1; return [dy / long, -da / long]; });
  const smooth = (i: number, own: number) => {
    const other = i === own ? own - 1 : own + 1, a = sides[own], b = sides[other];
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.76) return a;
    const x = a[0] + b[0], y = a[1] + b[1], long = Math.hypot(x, y);
    return [x / long, y / long];
  };
  const pos: number[] = [], nor: number[] = [];
  const put = (i: number, j: number, s: number) => {
    const [x, z] = o[i], [nx, nz] = out[i], [fx, fz] = face[i], [a, y] = fit ? fit(profile[j], i) : profile[j], [n, ny] = smooth(j, s), flat = Math.hypot(fx, fz);
    pos.push(x + nx * a, y, z + nz * a);
    nor.push((fx / flat) * n, ny, (fz / flat) * n);
  };
  for (let i = 0; i < o.length - (closed ? 0 : 1); i++) {
    const k = (i + 1) % o.length;
    for (let s = 0; s < sides.length; s++) for (const [p, j] of [[i, s], [k, s], [k, s + 1], [i, s], [k, s + 1], [i, s + 1]]) put(p, j, s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** A flat top. Its picture covers w by d metres round (cx, cz). */
export function slab(o: Outline, y: number, w = 1, d = 1, cx = 0, cz = 0): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(new THREE.Shape(o.map(([x, z]) => new THREE.Vector2(x, -z))));
  g.rotateX(-Math.PI / 2).translate(0, y, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + (p.getX(i) - cx) / w, 0.5 - (p.getZ(i) - cz) / d);
  return g;
}

/** A soft bar: the cross-section of a padded rail, `w` wide and `h` high round (out, y). */
export function pad(out: number, y: number, w: number, h: number, steps = 9, power = 0.72, from = -0.5, to = 1): Profile {
  return Array.from({ length: steps + 1 }, (_, i) => {
    // From underneath, round the outside, over the top and down the inside, in half turns.
    const a = (from + (i / steps) * (to - from)) * Math.PI;
    const c = Math.cos(a), s = Math.sin(a);
    return [out + Math.sign(c) * Math.abs(c) ** power * w / 2, y + Math.sign(s) * Math.abs(s) ** power * h / 2];
  });
}

/** Points at even distances, about `step` apart, along an outline. Always an even number of them. */
export function evenly(o: Outline, step: number): Outline {
  const long = o.map(([x, z], i) => { const [a, b] = o[(i + 1) % o.length]; return Math.hypot(a - x, b - z); });
  const total = long.reduce((a, b) => a + b), n = Math.round(total / step / 2) * 2, even: Outline = [];
  let i = 0, from = 0;
  for (let k = 0; k < n; k++) {
    const at = (k / n) * total;
    while (from + long[i] < at) from += long[i++];
    const t = (at - from) / (long[i] || 1), [x, z] = o[i], [a, b] = o[(i + 1) % o.length];
    even.push([x + (a - x) * t, z + (b - z) * t]);
  }
  return even;
}

/** The part of an open line between two distances from its start. */
export function cut(o: Outline, from: number, to: number): Outline {
  const part: Outline = [];
  let at = 0;
  for (let i = 0; i < o.length - 1; i++) {
    const [x, z] = o[i], [a, b] = o[i + 1], long = Math.hypot(a - x, b - z);
    const on = (d: number): [number, number] => [x + (a - x) * (d - at) / long, z + (b - z) * (d - at) / long];
    if (!part.length && from < at + long) part.push(on(Math.max(from, at)));
    if (part.length && to <= at + long + 1e-6) { part.push(on(Math.min(to, at + long))); break; }
    if (part.length) part.push([a, b]);
    at += long;
  }
  return part;
}
export const length = (o: Outline) => o.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - o[i][0], z - o[i][1]), 0);

/** Takes a closed outline apart into its long sides and the bends between them. */
export function runs(o: Outline): Outline[] {
  const n = o.length, straight = o.map(([x, z], i) => { const [a, b] = o[(i + 1) % n]; return Math.hypot(a - x, b - z) > 0.4; });
  const first = straight.indexOf(true);
  if (first < 0) return [[...o, o[0]]];
  const all: Outline[] = [];
  let bend: Outline = [];
  for (let k = 0; k < n; k++) {
    const i = (first + k) % n, next = o[(i + 1) % n];
    if (straight[i]) { if (bend.length > 1) all.push(bend); all.push([o[i], next]); bend = [next]; } else bend.push(next);
  }
  if (bend.length > 1) all.push(bend);
  return all;
}

/** An upright wall in thin strips, every second one of them: laid on a plain wall they read as ribs, without a jagged edge. */
export function stripes(o: Outline, step: number, low: number, high: number): THREE.BufferGeometry {
  const g = sweep(evenly(o, step), [[0, low], [0, high]]), n = g.attributes.position.count;
  for (const name of ['position', 'normal']) {
    const all = g.attributes[name].array, some: number[] = [];
    for (let i = 0; i < n; i += 12) some.push(...all.slice(i * 3, (i + 6) * 3));
    g.setAttribute(name, new THREE.Float32BufferAttribute(some, 3));
  }
  return g;
}

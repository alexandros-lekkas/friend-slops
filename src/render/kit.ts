/** Tools for building models in code, shared by plants.ts and models.ts. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BRICKS, GLASS, GLOW, IRON, METAL, PLANKS, PLASTER, SHINGLES, SMOOTH, SNOW, TILES, TRUNK, WATER, WOOD_X, WOOD_Z, WORN } from './patterns';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { grow, rand, tone, type Shape, type V } from './sculpt';
import { rimmed } from './surface';


export type Vec3 = [number, number, number];
export interface Place {
  at?: Vec3;
  turn?: Vec3;
  size?: Vec3 | number;
}

export function shape(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, worn = WORN, { at = [0, 0, 0], turn = [0, 0, 0], size = 1 }: Place = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const s = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), s));
  const c = tone(color);
  const colors = new Float32Array(g.attributes.position.count * 4);
  for (let i = 0; i < colors.length; i += 4) colors.set([c.r, c.g, c.b, worn], i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  return g;
}

export const ball = (r = 0.5, detail = 14) => new THREE.SphereGeometry(r, detail, Math.ceil(detail * 0.7));
export const tube = (top: number, bottom: number, h: number, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

/** Scenery and things all share this. */
export const surface = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }), 0.12);
/** With both sides like the rest, or it would need a shader of its own. Its shadow comes from the back, as of anything closed. */
export const smooth = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 0.25);

export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
export const solid = (parts: THREE.BufferGeometry[], material: THREE.Material = smooth) => {
  const mesh = new THREE.Mesh(join(parts), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
};
export { rand };
export const lumpy = (a: Shape, deep: number, size: number): Shape =>
  grow(a, (x, y, z) => deep * (Math.sin(x * size + y) * Math.sin(y * size * 1.1 + z) * Math.sin(z * size * 0.9 + x) + 0.5 * Math.sin(x * size * 2.3) * Math.sin(y * size * 2.1) * Math.sin(z * size * 2.2)));

/** A leaf or a frond: a ribbon along some points, folded down the middle, with a cut edge. */
export function blade(points: V[], width: (t: number) => number, color: string, { fold = 0.35, cuts = 0, tip = '' } = {}): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const [a, b] = [tone(color), tone(tip || color)];
  const n = points.length - 1;
  const steps = Math.max(n, cuts ? cuts * 2 : n);
  const at = (t: number) => {
    const f = Math.min(n - 1e-6, t * n);
    const i = Math.floor(f);
    return new THREE.Vector3(...points[i]).lerp(new THREE.Vector3(...points[i + 1]), f - i);
  };
  const edge = (t: number, side: number, k: number) => {
    const here = at(t);
    const way = at(Math.min(1, t + 0.05)).sub(at(Math.max(0, t - 0.05))).normalize();
    const out = new THREE.Vector3(way.z, 0, -way.x).normalize();
    const w = width(t) * (cuts && k % 2 ? 0.55 : 1);
    return here.addScaledVector(out, side * w).add(new THREE.Vector3(0, -Math.abs(w) * fold, 0)).addScaledVector(way, cuts && k % 2 === 0 ? w * 0.35 : 0);
  };
  const push = (v: THREE.Vector3, t: number, dim: number) => {
    pos.push(v.x, v.y, v.z);
    const c = a.clone().lerp(b, t).multiplyScalar(dim);
    col.push(c.r, c.g, c.b, SMOOTH);
  };
  for (let k = 0; k < steps; k++) {
    const [t0, t1] = [k / steps, (k + 1) / steps];
    const [m0, m1] = [at(t0), at(t1)];
    for (const side of [-1, 1]) {
      const [e0, e1] = [edge(t0, side, k), edge(t1, side, k + 1)];
      for (const [v, t, dim] of side > 0 ? [[m0, t0, 0.75], [e0, t0, 1.1], [e1, t1, 1.1], [m0, t0, 0.75], [e1, t1, 1.1], [m1, t1, 0.75]] as const
        : [[m0, t0, 0.75], [e1, t1, 1.1], [e0, t0, 1.1], [m0, t0, 0.75], [m1, t1, 0.75], [e1, t1, 1.1]] as const) push(v, t, dim);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  // Lean the normals upwards, so leaves catch the light together.
  const normal = g.attributes.normal;
  for (let i = 0; i < normal.count; i++) {
    const v = new THREE.Vector3(normal.getX(i), Math.abs(normal.getY(i)) + 0.7, normal.getZ(i)).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** A leaf stalk that rises and then hangs over. */
export const arch = (a: number, out: number, up: number, drop: number, from: V = [0, 0, 0], n = 5): V[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [from[0] + Math.sin(a) * out * t, from[1] + up * Math.sin(t * Math.PI * 0.75) - drop * t * t, from[2] + Math.cos(a) * out * t] as V;
  });
export const pointed = (w: number) => (t: number) => w * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.7 + 0.004;

export const BARK = '#4a382a';
export const PALE = '#7a6248';
export const MOSS = '#3c4f26';
export const GREENS = ['#2c4a26', '#35552a', '#274326', '#3f5c2c'];

export const hewn = (a: Shape, seed: number, r: number): Shape => {
  // A few flat faces cut into a lump.
  const planes = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(rand(i + seed) - 0.5, rand(i + seed + 20) * 0.7 - 0.1, rand(i + seed + 40) - 0.5).normalize());
  return (x, y, z) => planes.reduce((d, n) => Math.max(d, n.x * x + n.y * y + n.z * z - r), a(x, y, z));
};

/** Standing parts have their feet at y=0, fronts towards +z. Blocks are centred like box(). */
type Paint = THREE.ColorRepresentation;
const oak = '#926043', trim = '#553832', iron = '#434450';
export function block(w: number, h: number, d: number, color: Paint, pattern = PLASTER, radius = 0.035, place?: Place) {
  return shape(new RoundedBoxGeometry(w, h, d, 1, radius), color, pattern, place);
}

const finishes = { plaster: [PLASTER, '#e6bd85'], brick: [BRICKS, '#b96850'], planks: [PLANKS, oak] } as const;
export function wall(w: number, h: number, finish: keyof typeof finishes = 'plaster', d = 0.24, color: Paint = finishes[finish][1]) {
  return block(w, h, d, color, finishes[finish][0], 0.045).translate(0, h / 2, 0);
}

/** Mount on the outer face of a wall. */
export function windowFrame(w = 1.2, h = 1.4, lit = true, wood: Paint = trim) {
  const pieces = [
    block(w, h, 0.09, lit ? '#ffbd62' : '#628293', lit ? GLOW : GLASS, 0.025).translate(0, h / 2, 0.04),
    block(w + 0.34, 0.13, 0.36, oak, WOOD_X).translate(0, 0, 0.12),
    block(w + 0.2, 0.13, 0.21, wood, WOOD_X).translate(0, h, 0.08),
    block(w, 0.055, 0.085, wood, WOOD_X).translate(0, h * 0.62, 0.105),
  ];
  for (const i of [-1, 0, 1]) pieces.push(block(i ? 0.12 : 0.055, h, 0.14, wood, TRUNK).translate(i * w / 2, h / 2, 0.07));
  return join(pieces);
}

/** Gable ends face ±z. Width and depth include the overhang. */
export function roof(w: number, d: number, rise = w * 0.32, color: Paint = '#994937') {
  const run = Math.hypot(w / 2, rise), pitch = Math.atan2(rise, w / 2);
  const parts = [block(0.22, 0.23, d + 0.14, trim, WOOD_Z, 0.08).translate(0, rise + 0.04, 0)];
  for (const s of [-1, 1]) {
    parts.push(block(run + 0.06, 0.19, d, color, SHINGLES).rotateZ(-s * pitch).translate(s * w / 4, rise / 2, 0),
      block(0.2, 0.21, d + 0.07, trim, WOOD_Z).translate(s * w / 2, -0.085, 0));
    for (const end of [-1, 1]) parts.push(block(run + 0.25, 0.22, 0.14, oak, WOOD_X).rotateZ(-s * pitch).translate(s * w / 4, rise / 2, end * d / 2));
  }
  return join(parts);
}

/** Top landing at z=0, steps descend toward +z. */
export function stairs(width: number, count: number, rise = 0.18, tread = 0.32, color: Paint = oak) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const y = (count - i) * rise, z = (i + 0.5) * tread;
    parts.push(block(width, y - rise * 0.3, tread, trim, WOOD_X).translate(0, (y - rise * 0.3) / 2, z),
      block(width + 0.08, rise * 0.4, tread + 0.04, color, WOOD_X, 0.018).translate(0, y - rise * 0.2, z));
  }
  return join(parts);
}

export function table(w = 1.7, d = 0.88, h = 0.8, wood: Paint = oak) {
  const pieces = [block(w, 0.11, d, wood, PLANKS).translate(0, h - 0.055, 0)];
  for (const s of [-1, 1]) {
    pieces.push(block(w * 0.84, 0.12, 0.06, trim, WOOD_X).translate(0, h - 0.16, s * d * 0.35));
    for (const t of [-1, 1]) pieces.push(block(0.1, h - 0.1, 0.1, wood, TRUNK, 0.018).translate(t * w * 0.4, (h - 0.1) / 2, s * d * 0.35));
  }
  return join(pieces);
}
export function bench(w = 1.45, wood: Paint = oak) {
  const parts = [table(w, 0.52, 0.47, wood)];
  for (const s of [-1, 1]) parts.push(block(0.08, 0.62, 0.08, trim, TRUNK).rotateX(-0.14).translate(w * 0.4 * s, 0.67, -0.245));
  parts.push(block(w, 0.24, 0.09, wood, WOOD_X).rotateX(-0.14).translate(0, 0.85, -0.22));
  return join(parts);
}

export function crate(size = 1, wood: Paint = '#bc8650') {
  const pieces = [block(0.9, 0.91, 0.9, oak, PLANKS)];
  for (const s of [-1, 1]) {
    pieces.push(block(1.05, 0.12, 0.05, wood, WOOD_X).rotateZ(s * 0.7854).translate(0, 0, s * 0.46));
    for (const t of [-1, 1]) pieces.push(
      block(1, 0.115, 0.09, wood, WOOD_X, 0.012).translate(0, t * 0.44, s * 0.455),
      block(0.09, 0.115, 0.83, wood, WOOD_Z, 0.012).translate(s * 0.455, t * 0.44, 0),
      block(0.115, 0.8, 0.115, wood, TRUNK, 0.014).translate(s * 0.435, 0, t * 0.435));
  }
  return join(pieces).translate(0, 0.5, 0).scale(size, size, size);
}
export function barrel(wood: Paint = oak) {
  const profile = [[0, 0], [0.36, 0], [0.39, 0.035], [0.44, 0.32], [0.45, 0.55], [0.44, 0.78], [0.39, 1.065], [0.36, 1.1], [0, 1.1]];
  const parts = [shape(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 16), wood, TRUNK),
    shape(tube(0.35, 0.35, 0.035, 16), wood, PLANKS).translate(0, 1.095, 0)];
  for (const y of [0.1, 0.34, 0.76, 1]) {
    const r = y === 0.1 || y === 1 ? 0.418 : 0.455, k = y < 0.55 ? 0.006 : -0.006;
    parts.push(shape(tube(r + k, r - k, 0.066, 16), iron, IRON).translate(0, y, 0));
  }
  return join(parts);
}
export function rope(a: Vec3, b: Vec3, sag = 0.3, thickness = 0.035) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const mid = from.clone().lerp(to, 0.5);
  mid.y -= sag * 2;
  return shape(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, to), 16, thickness, 7), '#bb925c', WORN);
}
export function lamp(lit = true) {
  const pieces = [shape(tube(0.15, 0.12, 0.36, 8), lit ? '#ffce75' : '#769396', lit ? GLOW : GLASS).translate(0, 0.26, 0),
    shape(tube(0.16, 0.18, 0.085, 8), iron, IRON).translate(0, 0.043, 0),
    shape(tube(0.055, 0.22, 0.14, 8), iron, IRON).translate(0, 0.5, 0),
    shape(new THREE.TorusGeometry(0.071, 0.015, 5, 12), iron, IRON).translate(0, 0.63, 0)];
  for (const s of [-1, 1]) for (const t of [-1, 1]) pieces.push(shape(tube(0.016, 0.016, 0.4, 6), iron, IRON).translate(s * 0.103, 0.26, t * 0.103));
  return join(pieces);
}

export const metal = (w: number, h: number, d: number, color: Paint = '#829098') => block(w, h, d, color, METAL);
export const glass = (w: number, h: number, d = 0.06, color: Paint = '#497792') => block(w, h, d, color, GLASS);
/** The walking surface is at y=0. */
export const tiles = (w: number, d: number, color: Paint = '#bc8961') => block(w, 0.15, d, color, TILES).translate(0, -0.075, 0);
export const snow = (w: number, d: number, h = 0.24) => block(w, h, d, '#dceafa', SNOW, h / 2).translate(0, -h / 2, 0);
/** Opaque water for a pond, canal or distant sea. Uses the same clock as the grass. */
export const water = (w: number, d: number, color: Paint = '#266e80') => shape(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), color, WATER);

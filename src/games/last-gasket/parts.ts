import { CatmullRomCurve3, Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type BufferGeometry, type ColorRepresentation, type Object3D } from 'three';
import { ball, block, box, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { IRON, METAL, SMOOTH, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';

/** The paint of the boat. */
export const BRASS = '#c98f45', COPPER = '#a85f3e', RIB = '#5b3a30', INK = '#2c2624', LINEN = '#d8c79c', OAK = '#8a5a3a', ENAMEL = '#3f6f66', CREAM = '#b9a273';
/** Red, yellow, blue and green, as they are shouted. */
export const PIPES = ['#d4432f', '#eab02c', '#2f86c4', '#64b04a'];

export type Parts = BufferGeometry[];
export const ring = (r: number, thick: number, color: ColorRepresentation, at: Vec3, turn: Vec3 = [0, 0, 0], n = 28, pattern = METAL) =>
  shape(new TorusGeometry(r, thick, 8, n), color, pattern, { at, turn });
export const rod = (r: number, h: number, color: ColorRepresentation, at: Vec3, turn: Vec3 = [0, 0, 0], pattern = METAL, top = r, sides = 14) =>
  shape(tube(top, r, h, sides), color, pattern, { at, turn });
export const knob = (r: number, color: ColorRepresentation, at: Vec3, size: Vec3 = [1, 1, 1], pattern = METAL, detail = 14) =>
  shape(ball(r, detail), color, pattern, { at, size });
export const bent = (r: number, color: ColorRepresentation, points: Vec3[], n = 24, pattern = METAL) =>
  shape(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), n, r, 9), color, pattern);
export const slab = (w: number, h: number, d: number, color: ColorRepresentation, at: Vec3, turn: Vec3 = [0, 0, 0], pattern = METAL) =>
  block(w, h, d, color, pattern, Math.min(0.035, w / 3, h / 3, d / 3), { at, turn });

/** Something that moves by itself: its parts, about their own middle. */
export function loose(parent: Object3D, parts: Parts, at: Vec3 = [0, 0, 0]): Group {
  const g = new Group();
  g.position.set(...at);
  if (parts.length) g.add(solid(parts, surface));
  parent.add(g);
  return g;
}
/** A lamp of its own colour, which can go on and off. */
export function bulb(parent: Object3D, at: Vec3, r: number, geometry: BufferGeometry = new SphereGeometry(1, 16, 12)): Mesh<BufferGeometry, MeshBasicMaterial> {
  const m = new Mesh(geometry, new MeshBasicMaterial());
  m.position.set(...at);
  m.scale.setScalar(r);
  parent.add(m);
  return m;
}

/** A valve or a ship's wheel in the plane of x and y. */
export function wheel(r: number, color: ColorRepresentation, spokes: number, grips = false): Parts {
  const out: Parts = [ring(r, r * 0.11, color, [0, 0, 0], [0, 0, 0], 28, grips ? WOOD_X : METAL), knob(r * 0.22, BRASS, [0, 0, 0], [1, 1, 0.8])];
  for (let i = 0; i < spokes; i++) {
    const a = i / spokes * Math.PI * 2, long = grips ? r * 1.32 : r;
    out.push(rod(r * 0.065, long, color, [Math.sin(a) * long / 2, Math.cos(a) * long / 2, 0], [0, 0, -a], grips ? WOOD_X : METAL));
    if (grips) out.push(knob(r * 0.1, color, [Math.sin(a) * long, Math.cos(a) * long, 0], [1, 1, 1], WOOD_X, 8));
  }
  return out;
}

/** What was not nailed down. It floats once there is something to float on. */
export const flotsam: { at: Vec3; up: number; parts: () => Parts }[] = [
  { at: [1.2, 0, 2.6], up: 0.13, parts: duck },
  { at: [-1.5, 0, 6.5], up: 0.3, parts: () => [rod(0.2, 0.36, '#8a9a9a', [0, 0.18, 0], [0, 0, 0], METAL, 0.27), ring(0.27, 0.018, INK, [0, 0.36, 0], [Math.PI / 2, 0, 0]), ring(0.25, 0.012, INK, [0, 0.38, 0], [0.5, 0, 0])] },
  { at: [3.7, 0, 6.4], up: 0.34, parts: () => crateParts(0.62) },
  { at: [-3.8, 0, -4.4], up: 0.34, parts: () => crateParts(0.54) },
  { at: [3.8, 0, -4.35], up: 0.1, parts: () => [ring(0.32, 0.1, '#e8e0cc', [0, 0.1, 0], [Math.PI / 2, 0, 0], 24, WORN), ...[0, 1, 2, 3].map((i) => ring(0.32, 0.106, '#c5402f', [0, 0.1, 0], [Math.PI / 2, 0, i * Math.PI / 2], 24, WORN).scale(1, 1, 1)).slice(0, 0)] },
  { at: [2.2, 0, 6.9], up: 0.16, parts: boot },
  { at: [-0.6, 0, -2.9], up: 0.12, parts: () => [rod(0.075, 0.3, '#3f7a52', [0, 0.08, 0], [0, 0, Math.PI / 2], SMOOTH), rod(0.03, 0.12, '#3f7a52', [0.2, 0.08, 0], [0, 0, Math.PI / 2], SMOOTH), slab(0.14, 0.152, 0.152, LINEN, [-0.02, 0.08, 0])] },
];

function duck(): Parts {
  const y = '#f4bf2b';
  return [knob(0.2, y, [0, 0.14, 0], [0.85, 0.72, 1.15], SMOOTH), knob(0.13, y, [0, 0.34, 0.1], [1, 1, 1], SMOOTH), knob(0.09, y, [0, 0.21, -0.2], [0.8, 0.7, 1], SMOOTH),
    knob(0.06, '#e56a22', [0, 0.32, 0.23], [1.1, 0.45, 1], SMOOTH), ...[-1, 1].map((s) => knob(0.022, INK, [s * 0.075, 0.38, 0.195], [1, 1.3, 0.8], SMOOTH, 8))];
}
function boot(): Parts {
  return [rod(0.1, 0.34, '#3d4a3c', [0, 0.23, 0], [0, 0, 0], SMOOTH, 0.115), knob(0.12, '#3d4a3c', [0, 0.09, 0.1], [0.85, 0.72, 1.5], SMOOTH), slab(0.2, 0.05, 0.36, INK, [0, 0.025, 0.07]), ring(0.112, 0.016, '#b4513b', [0, 0.38, 0], [Math.PI / 2, 0, 0], 18, SMOOTH)];
}
function crateParts(s: number): Parts {
  const out: Parts = [slab(s * 0.92, s * 0.92, s * 0.92, OAK, [0, s / 2, 0], [0, 0, 0], WOOD_X)];
  for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(slab(s, s * 0.12, s * 0.12, '#b98650', [0, s / 2 + a * s * 0.44, b * s * 0.44], [0, 0, 0], WOOD_X),
    slab(s * 0.12, s, s * 0.12, '#b98650', [a * s * 0.44, s / 2, b * s * 0.44], [0, 0, 0], WOOD_Z), slab(s * 0.12, s * 0.12, s, '#b98650', [a * s * 0.44, s / 2 + b * s * 0.44, 0], [0, 0, 0], WOOD_Z));
  return out;
}
/** For whoever has the wheel. */
export const captain = (): Parts => [
  rod(0.27, 0.13, '#f1e8d2', [0, 0.13, 0], [0, 0, 0], SMOOTH, 0.36, 24), knob(0.36, '#f1e8d2', [0, 0.19, 0], [1, 0.16, 1], SMOOTH, 20), rod(0.27, 0.1, '#22344a', [0, 0.03, 0], [0, 0, 0], SMOOTH, 0.27, 24), ring(0.268, 0.014, '#e2ad46', [0, 0.045, 0], [Math.PI / 2, 0, 0]),
  knob(0.2, INK, [0, -0.02, 0.2], [1.1, 0.12, 0.8], SMOOTH), knob(0.05, '#e2ad46', [0, 0.1, 0.29], [1, 1, 0.5]),
];
export { box, IRON };

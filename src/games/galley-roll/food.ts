/** What is cooked, thrown and worn. All of it larger than life, to be told apart from across the galley. */
import { LatheGeometry, Mesh, Vector2, type BufferGeometry } from 'three';
import { ball, box, join, shape, smooth, solid, tube } from '../../render/kit';
import { METAL, SMOOTH } from '../../render/patterns';
import type { Kind } from './rules';

const { sin, cos, PI } = Math;
export const cream = '#f1e6c8', brass = '#d0a04c';
const bowl = () => shape(new LatheGeometry([[0.02, 0], [0.2, 0], [0.24, 0.03], [0.37, 0.15], [0.4, 0.2], [0.35, 0.2], [0.3, 0.12], [0, 0.1]].map(([r, y]) => new Vector2(r, y)), 20), cream, SMOOTH);

function tomato(): BufferGeometry[] {
  return [
    ...Array.from({ length: 5 }, (_, i) => shape(ball(0.2, 12), '#d8432c', SMOOTH, { at: [sin(i * 1.257) * 0.09, 0.2, cos(i * 1.257) * 0.09], size: [1, 0.92, 1] })),
    ...Array.from({ length: 5 }, (_, i) => shape(box(0.07, 0.03, 0.2), '#4f8a3a', SMOOTH, { at: [sin(i * 1.257) * 0.1, 0.39, cos(i * 1.257) * 0.1], turn: [0.25, i * 1.257, 0] })),
    shape(tube(0.02, 0.03, 0.12, 6), '#3f6f30', SMOOTH, { at: [0, 0.44, 0], turn: [0, 0, 0.3] }),
  ];
}
function fish(color = '#5fa7b8'): BufferGeometry[] {
  return [
    shape(ball(0.2, 14), color, SMOOTH, { at: [0, 0.2, 0], size: [1.9, 0.95, 0.72] }),
    shape(ball(0.19, 14), '#dfe9dc', SMOOTH, { at: [-0.02, 0.15, 0], size: [1.75, 0.8, 0.68] }),
    ...[-1, 1].flatMap((s) => [
      shape(box(0.25, 0.13, 0.05), '#3d7f94', SMOOTH, { at: [0.47, 0.2 + s * 0.09, 0], turn: [0, 0, s * 0.75] }),
      shape(ball(0.062, 10), '#fffdf0', SMOOTH, { at: [-0.24, 0.27, s * 0.095] }),
      shape(ball(0.036, 8), '#17262c', SMOOTH, { at: [-0.262, 0.28, s * 0.137] }),
      shape(box(0.14, 0.02, 0.12), '#3d7f94', SMOOTH, { at: [0.02, 0.17, s * 0.17], turn: [s * 0.6, 0.4 * s, 0] }),
    ]),
    shape(box(0.25, 0.11, 0.035), '#3d7f94', SMOOTH, { at: [0.03, 0.4, 0], turn: [0, 0, -0.18] }),
    shape(tube(0.055, 0.04, 0.05, 10), '#d98b7d', SMOOTH, { at: [-0.385, 0.18, 0], turn: [0, 0, PI / 2] }),
  ];
}
/** 0 to 2 cuts: it falls apart. 3: ready for the pot. 4: dinner. */
function parts(kind: Kind, stage: number): BufferGeometry[] {
  if (stage < 3) {
    const whole = kind === 'tomato' ? tomato() : fish();
    // Every cut leaves a slice of it beside.
    const slices = Array.from({ length: stage }, (_, i) => shape(tube(0.15, 0.15, 0.05, 14), kind === 'tomato' ? '#f0705a' : '#f3c0a6', SMOOTH, { at: [i ? 0.36 : -0.36, 0.07, 0.17], turn: [0.35, 0, i ? 0.5 : -0.5] }));
    const k = 1 - stage * 0.12;
    return [...whole.map((p) => p.scale(k, k, k)), ...slices];
  }
  if (stage === 3) return Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.4, r = i ? 0.2 : 0;
    return kind === 'tomato' ? shape(box(0.17, 0.13, 0.17), i % 2 ? '#e2553c' : '#f0705a', SMOOTH, { at: [sin(a) * r, 0.08 + (i ? 0 : 0.13), cos(a) * r], turn: [0.2, a, 0.1] })
      : shape(tube(0.12, 0.12, 0.09, 12), i % 2 ? '#f3c0a6' : '#6fb0be', SMOOTH, { at: [sin(a) * r, 0.07 + (i ? 0 : 0.12), cos(a) * r], turn: [0.25, a, 0.2] });
  });
  if (kind === 'tomato') return [bowl(), shape(tube(0.32, 0.3, 0.05, 20), '#e2492a', SMOOTH, { at: [0, 0.16, 0] }),
    shape(ball(0.08, 10), cream, SMOOTH, { at: [0.05, 0.19, 0.04], size: [1.3, 0.3, 1] }), ...[0, 1, 2].map((i) => shape(box(0.13, 0.015, 0.07), '#4f9a3a', SMOOTH, { at: [-0.08 + i * 0.07, 0.205, -0.08 + i % 2 * 0.07], turn: [0, i * 1.3, 0.15] }))];
  return [shape(tube(0.46, 0.34, 0.06, 24), cream, SMOOTH, { at: [0, 0.03, 0] }), shape(tube(0.36, 0.36, 0.01, 24), '#5a9ba0', SMOOTH, { at: [0, 0.062, 0] }), shape(tube(0.33, 0.33, 0.012, 24), cream, SMOOTH, { at: [0, 0.065, 0] }),
    ...fish('#e2953a').map((p) => p.scale(0.82, 0.8, 0.82).translate(0, 0.02, 0)),
    shape(tube(0.1, 0.1, 0.03, 12), '#f6d743', SMOOTH, { at: [0.05, 0.13, 0.27], turn: [0.7, 0, 0.2] })];
}
const molds = new Map<string, BufferGeometry>();
export function food(kind: Kind, stage = 0): Mesh {
  const key = kind + stage;
  if (!molds.has(key)) molds.set(key, join(parts(kind, stage)));
  const mesh = new Mesh(molds.get(key)!, smooth);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** Handle towards +z. */
export const pan = (r = 0.42) => solid([
  shape(new LatheGeometry([[0, 0], [0.3, 0], [0.42, 0.15], [0.39, 0.15], [0.28, 0.035], [0, 0.035]].map(([a, y]) => new Vector2(a * r / 0.42, y)), 24), '#3a4247', METAL),
  shape(tube(0.27 * r / 0.42, 0.27 * r / 0.42, 0.01, 20), '#59636a', METAL, { at: [0, 0.042, 0] }),
  shape(box(0.075, 0.05, 0.3), '#3a4247', METAL, { at: [0, 0.13, r + 0.1], turn: [-0.12, 0, 0] }),
  shape(tube(0.05, 0.042, 0.36, 8), '#c65a34', SMOOTH, { at: [0, 0.17, r + 0.4], turn: [PI / 2 - 0.12, 0, 0] }),
]);

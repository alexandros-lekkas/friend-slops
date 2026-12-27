import { Group, LatheGeometry, Mesh, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry } from 'three';
import { ball, block, box, join, shape, tube } from '../../render/kit';
import { GLOW, SMOOTH } from '../../render/patterns';
import { gilt, GOLD } from './goose';

const { sin, cos, PI } = Math;
const at = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, worn = SMOOTH) => shape(ball(1, 14), color, worn, { at: [x, y, z], size: [sx, sy, sz] });
const turned = (points: [number, number][], color: string) => shape(new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), 20), color, SMOOTH);

/** Twelve treasures, one for each stand, about 0.8 high with their feet at y = 0. Further in they are worth more, and larger. */
const makes: (() => BufferGeometry[])[] = [
  // A bath duck of the late empire.
  () => [at(0, 0.24, 0, 0.32, 0.24, 0.38, '#ffd23e'), at(0, 0.56, 0.14, 0.22, 0.21, 0.22, '#ffd23e'), at(0, 0.52, 0.38, 0.12, 0.05, 0.11, '#ef6c2a'), at(0, 0.36, -0.34, 0.1, 0.09, 0.14, '#ffd23e'), ...[-1, 1].map((s) => at(s * 0.12, 0.62, 0.31, 0.035, 0.045, 0.025, '#241712'))],
  // Cheese.
  () => {
    const wedge = shape(tube(0.52, 0.52, 0.36, 3), '#ffc83d', SMOOTH, { at: [0, 0.2, 0], turn: [0, 0.3, 0] });
    return [wedge, ...[[0.12, 0.28, 0.2], [-0.14, 0.14, 0.22], [0.05, 0.38, -0.05], [-0.2, 0.38, 0.1]].map(([x, y, z], i) => at(x, y, z, 0.085 - i * 0.01, 0.075, 0.085, '#d98d1f'))];
  },
  // The first banana.
  () => [shape(new TorusGeometry(0.36, 0.1, 8, 16, PI * 0.9), '#ffd84a', SMOOTH, { at: [0, 0.48, 0], turn: [0, 0, PI * 1.05] }), at(-0.36, 0.46, 0, 0.06, 0.09, 0.06, '#6b4a22'), at(0.35, 0.56, 0, 0.05, 0.08, 0.05, '#6b4a22')],
  // A teapot.
  () => [at(0, 0.3, 0, 0.33, 0.28, 0.33, '#3fa7a0'), at(0, 0.6, 0, 0.07, 0.07, 0.07, '#ffd064'), shape(tube(0.14, 0.2, 0.06, 14), '#2f827d', SMOOTH, { at: [0, 0.54, 0] }), shape(tube(0.045, 0.08, 0.36, 8), '#3fa7a0', SMOOTH, { at: [0.4, 0.38, 0], turn: [0, 0, -0.75] }), shape(new TorusGeometry(0.15, 0.04, 8, 14), '#ffd064', SMOOTH, { at: [-0.38, 0.33, 0] })],
  // A cup for coming third.
  () => [turned([[0, 0], [0.22, 0], [0.22, 0.08], [0.06, 0.13], [0.06, 0.28], [0.26, 0.42], [0.31, 0.74], [0.26, 0.74], [0.2, 0.46], [0, 0.42]], GOLD), ...[-1, 1].map((s) => shape(new TorusGeometry(0.13, 0.035, 8, 14), GOLD, SMOOTH, { at: [s * 0.34, 0.57, 0] }))],
  // A fish, stuffed.
  () => [at(0, 0.42, 0, 0.46, 0.2, 0.13, '#4e9fd0'), at(0.02, 0.36, 0, 0.4, 0.14, 0.135, '#cfe7ef'), shape(tube(0.02, 0.2, 0.26, 4), '#ef6c4a', SMOOTH, { at: [-0.54, 0.42, 0], turn: [0, 0, -PI / 2], size: [1, 1, 0.3] }), at(0.3, 0.48, 0.1, 0.055, 0.06, 0.03, '#ffffff'), at(0.31, 0.48, 0.125, 0.026, 0.03, 0.015, '#241712'), shape(tube(0.03, 0.05, 0.22, 8), GOLD, SMOOTH, { at: [0, 0.13, 0] }), shape(tube(0.2, 0.22, 0.05, 16), GOLD, SMOOTH, { at: [0, 0.025, 0] })],
  // A bust of nobody.
  () => [at(0, 0.62, 0, 0.21, 0.25, 0.22, '#efe7d6'), at(0, 0.18, 0, 0.33, 0.18, 0.2, '#efe7d6'), shape(tube(0.09, 0.12, 0.2, 10), '#efe7d6', SMOOTH, { at: [0, 0.36, 0] }), at(0, 0.58, 0.22, 0.05, 0.085, 0.07, '#efe7d6'), at(0, 0.485, 0.2, 0.12, 0.035, 0.05, '#7a4b2c'), at(0, 0.8, -0.04, 0.22, 0.12, 0.22, '#d8cdb6')],
  // Somebody's boot.
  () => [shape(tube(0.17, 0.16, 0.46, 12), '#a4433c', SMOOTH, { at: [0, 0.45, -0.1] }), at(0, 0.17, 0.08, 0.17, 0.15, 0.34, '#a4433c'), shape(box(0.3, 0.05, 0.6), '#3a2622', SMOOTH, { at: [0, 0.03, 0.06] }), shape(tube(0.19, 0.19, 0.08, 12), GOLD, SMOOTH, { at: [0, 0.66, -0.1] })],
  // The largest diamond.
  () => [shape(tube(0.24, 0.43, 0.17, 8), '#aef4ff', SMOOTH, { at: [0, 0.68, 0] }), shape(tube(0.43, 0.01, 0.5, 8), '#6fdcf5', SMOOTH, { at: [0, 0.345, 0] }), shape(new OctahedronGeometry(0.12), '#ffffff', GLOW, { at: [0.1, 0.7, 0.34], size: [0.35, 1, 0.35] }), shape(tube(0.17, 0.22, 0.14, 12), GOLD, SMOOTH, { at: [0, 0.07, 0] })],
  // A crown for a wide head.
  () => [shape(tube(0.4, 0.36, 0.26, 24), GOLD, SMOOTH, { at: [0, 0.17, 0] }), shape(tube(0.405, 0.405, 0.05, 24), '#fff0c0', SMOOTH, { at: [0, 0.05, 0] }), at(0, 0.3, 0, 0.34, 0.2, 0.34, '#b22c45'),
    ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * PI * 2; return [shape(tube(0.01, 0.12, 0.3, 4), GOLD, SMOOTH, { at: [sin(a) * 0.38, 0.42, cos(a) * 0.38] }), at(sin(a) * 0.39, 0.6, cos(a) * 0.39, 0.055, 0.055, 0.055, i % 2 ? '#e8405e' : '#45c8c2')]; }).flat()],
  // An egg. Whose, nobody asks.
  () => [at(0, 0.5, 0, 0.33, 0.42, 0.33, '#e0486b'), ...[0.36, 0.62].map((y) => shape(new TorusGeometry(y > 0.5 ? 0.318 : 0.31, 0.025, 6, 24), GOLD, SMOOTH, { at: [0, y, 0], turn: [PI / 2, 0, 0] })), ...Array.from({ length: 6 }, (_, i) => at(sin(i * PI / 3) * 0.335, 0.49, cos(i * PI / 3) * 0.335, 0.05, 0.06, 0.03, '#fff3c9')), shape(tube(0.16, 0.24, 0.12, 14), GOLD, SMOOTH, { at: [0, 0.06, 0] })],
  // A gramophone.
  () => [block(0.5, 0.24, 0.5, '#8a4a2c', SMOOTH, 0.03, { at: [0, 0.12, 0] }), shape(tube(0.2, 0.2, 0.03, 18), '#241a1c', SMOOTH, { at: [0, 0.26, 0] }), shape(tube(0.03, 0.04, 0.3, 8), GOLD, SMOOTH, { at: [-0.16, 0.4, -0.12], turn: [0.3, 0, 0] }), shape(tube(0.37, 0.04, 0.5, 14), GOLD, SMOOTH, { at: [0.04, 0.68, 0.08], turn: [0.95, 0, -0.25] }), shape(new SphereGeometry(0.1, 10, 8), '#c2293b', SMOOTH, { at: [0.1, 0.8, 0.24] })],
];

const molds: BufferGeometry[] = [];
/** The thing from that stand. All of one kind share their clay. */
export function treasure(i: number): Group {
  const mesh = new Mesh(molds[i] ??= join(makes[i]()), gilt), g = new Group();
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

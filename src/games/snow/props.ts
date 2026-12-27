import { BufferAttribute, LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { ball, box, rand, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, SMOOTH, SNOW, WOOD_X } from '../../render/patterns';

export const COAT = ['#e86b49', '#36baaa'];
export const NAMES = ['Red', 'Green'];
const WHITE = '#e4f0fb';

export function pack(radius: number, detail = 16, rough = 0.035) {
  const geometry = ball(radius, detail);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i) / radius, y = vertices.getY(i) / radius, z = vertices.getZ(i) / radius;
    const scale = 1 + rough * Math.sin(7 * x + 2 * y) * Math.cos(5 * z - 3 * y) + rough * 0.35 * Math.cos(13 * y + 4 * x + z);
    vertices.setXYZ(i, x * scale * radius, y * scale * radius, z * scale * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** One turned-out bucket of snow, 1 high. Three on top of each other are a piece of wall. */
export function bucket() {
  const geometry = new LatheGeometry([[0, 0], [0.98, 0], [1, 0.1], [0.94, 0.72], [0.88, 0.92], [0.7, 1], [0, 1.02]].map(([x, y]) => new Vector2(x, y)), 22);
  const at = geometry.attributes.position as BufferAttribute;
  for (let i = 0; i < at.count; i++) {
    const k = 1 + (rand(Math.floor(i / 7) % 22 * 7 + 3) - 0.5) * 0.06;
    at.setXYZ(i, at.getX(i) * k, at.getY(i), at.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function topHat(color: string) {
  return solid([
    shape(tube(0.41, 0.43, 0.07, 22), '#1d2c3d', CANVAS, { at: [0, 0.035, 0] }),
    shape(tube(0.33, 0.27, 0.42, 22), '#26394c', CANVAS, { at: [0, 0.27, 0] }),
    shape(tube(0.292, 0.281, 0.12, 22), color, CANVAS, { at: [0, 0.14, 0] }),
    shape(box(0.12, 0.11, 0.03), '#f0cf7c', SMOOTH, { at: [0, 0.145, 0.29] }),
  ], surface);
}

const carrot = (y: number, z: number, long = 0.3) => shape(tube(0.012, 0.062, long, 9), '#ff8a35', SMOOTH, { at: [0, y, z], turn: [Math.PI / 2, 0, 0] });
const arms = (y: number, out = 0.5) => [-1, 1].flatMap(side => [
  shape(tube(0.02, 0.038, 0.62, 6), '#694a41', WOOD_X, { at: [side * (out + 0.1), y + 0.1, 0], turn: [0, 0, side * -1.13] }),
  shape(tube(0.012, 0.022, 0.24, 6), '#694a41', WOOD_X, { at: [side * (out + 0.27), y + 0.3, 0], turn: [0, 0, side * -0.3] }),
  shape(tube(0.012, 0.022, 0.2, 6), '#694a41', WOOD_X, { at: [side * (out + 0.36), y + 0.17, 0], turn: [0, 0, side * -1.6] }),
]);
const scarfParts = (color: string, y: number, r: number, thick: number) => [
  shape(new TorusGeometry(r, thick, 8, 20).rotateX(Math.PI / 2).scale(1, 1.25, 1), color, CANVAS, { at: [0, y, 0] }),
  shape(box(thick * 2.3, thick * 5.4, thick * 0.9), color, CANVAS, { at: [r * 0.55, y - thick * 3, r * 0.98], turn: [-0.16, 0, 0.13] }),
  shape(box(thick * 2.4, thick * 0.9, thick), '#f6ead3', 1, { at: [r * 0.62, y - thick * 5.4, r * 1.06], turn: [-0.16, 0, 0.13] }),
];

/** The body, without its head. */
export function snowman(color: string, limbs = true) {
  return solid([
    shape(pack(0.7), WHITE, SNOW, { at: [0, 0.52, 0], size: [1, 0.88, 0.98] }),
    shape(pack(0.52), WHITE, SNOW, { at: [0, 1.24, 0], size: [1, 0.93, 0.98] }),
    ...scarfParts(color, 1.62, 0.31, 0.088),
    ...[1.02, 1.24, 1.44].map((y, i) => shape(ball(0.05, 7), '#2b394c', 1, { at: [0, y, [0.48, 0.515, 0.47][i]] })),
    ...limbs ? arms(1.27, 0.5) : [],
  ], surface);
}
/** Its head, with the neck at the origin. It smiles while it has a hat. */
export function snowhead(happy: boolean) {
  return solid([
    shape(pack(0.39), '#edf6ff', SNOW, { at: [0, 0.3, 0] }),
    carrot(0.29, 0.5),
    ...[-1, 1].map(side => shape(ball(0.05, 9), '#1e2839', 1, { at: [side * 0.14, 0.41, 0.35] })),
    ...[-2, -1, 0, 1, 2].map(i => shape(ball(0.026, 6), '#1e2839', 1, { at: [i * 0.062, (happy ? 0.13 : 0.09) + (happy ? 1 : -1) * i * i * 0.013, 0.362 - i * i * 0.008] })),
    // What was under the hat.
    ...[-1, 0, 1].map(i => shape(tube(0.008, 0.017, 0.2, 5), '#694a41', WOOD_X, { at: [i * 0.07, 0.75, 0], turn: [0.2 * i, 0, i * -0.5] })),
  ], surface);
}

/** Warm things around the neck. The origin is the chest of somebody. */
export const scarf = (color: string) => solid(scarfParts(color, 0.3, 0.155, 0.058), surface);
/** What sticks to whoever is hit: first on the head, then all round, then nobody can tell them from a snowman. */
export const cap = () => solid([
  shape(pack(0.27, 12, 0.09), WHITE, SNOW, { at: [0, -0.03, -0.02], size: [1.08, 0.42, 1.08] }),
  shape(pack(0.1, 8, 0.1), WHITE, SNOW, { at: [0.16, -0.12, 0.2] }),
], surface);
export const belly = () => solid([shape(pack(0.4, 14, 0.07), WHITE, SNOW, { at: [0, -0.06, 0], size: [1, 0.72, 1] })], surface);
export const suit = (color: string) => solid([
  shape(pack(0.62, 26), WHITE, SNOW, { at: [0, -0.2, 0], size: [1, 0.86, 1] }),
  shape(pack(0.41, 22), WHITE, SNOW, { at: [0, 0.16, 0], size: [1, 0.72, 1] }),
  ...scarfParts(color, 0.4, 0.25, 0.075),
  ...[-0.13, 0.06, 0.22].map((y, i) => shape(ball(0.045, 7), '#2b394c', 1, { at: [0, y, [0.6, 0.42, 0.4][i]] })),
  ...arms(0.12, 0.38),
], surface);
export const nose = () => solid([carrot(-0.28, 0.42, 0.28)], surface);

import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { SMOOTH, WOOD_X } from '../../render/patterns';

export const COAT = ['#e86b49', '#36baaa'];
export const NAMES = ['Ember', 'Pine'];
export function pack(radius: number, detail = 16) {
  const geometry = ball(radius, detail);
  const vertices = geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i) / radius, y = vertices.getY(i) / radius, z = vertices.getZ(i) / radius;
    const scale = 1 + 0.047 * Math.sin(7 * x + 2 * y) * Math.cos(5 * z - 3 * y) + 0.025 * Math.cos(13 * y + 4 * x + z);
    vertices.setXYZ(i, x * scale * radius, y * scale * radius, z * scale * radius);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function topHat(color: string) {
  return solid([
    shape(tube(0.41, 0.43, 0.08, 20), '#172837', 1, { at: [0, 0.04, 0] }),
    shape(tube(0.31, 0.28, 0.32, 20), '#243646', 1, { at: [0, 0.23, 0] }),
    shape(tube(0.292, 0.284, 0.072, 20), color, 1, { at: [0, 0.14, 0] }),
    shape(box(0.106, 0.08, 0.024), '#eace89', SMOOTH, { at: [0, 0.145, 0.294] }),
  ], surface);
}

export function snowman(color: string, arms = false) {
  return solid([
    shape(pack(0.64), '#dae9f8', 1, { at: [0, 0.51, 0], size: [1, 0.92, 0.98] }),
    shape(pack(0.49), '#e4f2fc', 1, { at: [0, 1.15, 0], size: [1, 0.95, 0.98] }),
    shape(pack(0.34), '#effaff', 1, { at: [0, 1.64, 0] }),
    shape(tube(0.285, 0.34, 0.135, 20), color, 1, { at: [0, 1.46, 0] }),
    shape(box(0.14, 0.37, 0.07), color, 1, { at: [0.24, 1.32, 0.3], turn: [0.25, 0, 0.23] }),
    shape(tube(0.011, 0.079, 0.24, 9), '#ff863c', 1, { at: [0, 1.62, 0.39], turn: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].map(side => shape(ball(0.043, 8), '#202a3e', 1, { at: [side * 0.113, 1.73, 0.307] })),
    ...[0.82, 1.08, 1.27].map((y, i) => shape(ball(0.055, 7), '#324054', 1, { at: [0, y, i ? 0.475 : 0.406] })),
    ...arms ? [-1, 1].flatMap(side => [
      shape(tube(0.025, 0.047, 0.58, 6), '#694a41', WOOD_X, { at: [side * 0.58, 1.23, 0], turn: [0, 0, side * -1.23] }),
      shape(tube(0.018, 0.029, 0.27, 6), '#694a41', WOOD_X, { at: [side * 0.77, 1.43, 0], turn: [0, 0, side * -0.48] }),
    ]) : [],
  ], surface);
}

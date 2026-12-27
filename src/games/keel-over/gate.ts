import { TorusGeometry } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { IRON, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';

const half = Math.PI / 2;
export function lifering(r: number, at: [number, number, number]) {
  return Array.from({ length: 8 }, (_, i) =>
    shape(new TorusGeometry(r, r * 0.23, 8, 8, Math.PI / 4), i % 2 ? '#eee0be' : '#b94e32', WORN,
      { at, turn: [0, 0, i * Math.PI / 4] }));
}
export default function gate() {
  const parts = [...lifering(0.61, [0, 3.18, 0.04])];
  for (const side of [-1, 1]) {
    const x = side * 2.05;
    parts.push(shape(tube(0.15, 0.23, 3.65, 9), '#6c4c32', WOOD_Z, { at: [x, 1.82, 0] }),
      shape(box(0.18, 1.36, 0.2), '#805b3c', WOOD_X, { at: [x - side * 0.41, 3.1, 0], turn: [0, 0, -side * 0.69] }));
    for (const y of [0.5, 0.57, 0.64, 3.48, 3.55]) parts.push(shape(tube(0.22, 0.22, 0.055), '#b39a72', WORN, { at: [x, y, 0] }));
    for (const z of [-0.5, 0.5]) parts.push(shape(tube(0.18, 0.18, 1.25), '#4b3930', WOOD_X, { at: [x, 0.16, z], turn: [0, 0, half] }));
    parts.push(shape(box(0.07, 0.5, 0.07), '#dccbac', WORN, { at: [0.34 * side, 3.84, 0] }));
  }
  parts.push(shape(box(4.7, 0.24, 0.36), '#325e60', WOOD_X, { at: [0, 3.75, 0] }),
    shape(box(4.9, 0.08, 0.48), '#384347', IRON, { at: [0, 3.91, 0] }));
  return solid(parts, surface);
}

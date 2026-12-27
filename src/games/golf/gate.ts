import { Group, TorusGeometry } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, GLOW, GROUND, PLASTER, SMOOTH } from '../../render/patterns';

const cream = '#fff1d0', coral = '#f0604f', teal = '#1f9c9a', sun = '#ffc23d', cars = [sun, coral, '#2f9be8', '#57c14f', '#a765e0', '#ff8f2b'];
/** A piece of the park: a small wheel, a small mill and a very large ball. Feet at the origin, front towards +z. */
export default function gate() {
  const g = new Group(), parts = [shape(box(7, 0.14, 2.6), '#83b94a', GROUND, { at: [0, 0.02, -0.2] })];
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(shape(box(0.8, 0.3, 0.26), i % 2 ? cream : coral, SMOOTH, { at: [side * (1.9 + i * 0.8), 0.15, 1.1] }));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.3, x = -2.3 + Math.sin(a) * 1.2, y = 1.95 + Math.cos(a) * 1.2;
    parts.push(shape(box(0.06, 1.2, 0.06), i % 2 ? coral : cream, SMOOTH, { at: [-2.3 + Math.sin(a) * 0.6, 1.95 + Math.cos(a) * 0.6, -0.5], turn: [0, 0, -a] }),
      shape(tube(0.27, 0.19, 0.26, 10), cars[i], SMOOTH, { at: [x, y - 0.12, -0.3] }), shape(ball(0.07, 6), '#ffdf8a', GLOW, { at: [-2.3 + Math.sin(a + 0.5) * 1.26, 1.95 + Math.cos(a + 0.5) * 1.26, -0.42] }));
  }
  parts.push(shape(new TorusGeometry(1.2, 0.06, 6, 28), cream, SMOOTH, { at: [-2.3, 1.95, -0.5] }), shape(tube(0.16, 0.16, 0.5, 10), sun, SMOOTH, { at: [-2.3, 1.95, -0.45], turn: [Math.PI / 2, 0, 0] }));
  for (const s of [-1, 1]) parts.push(shape(box(0.13, 2.15, 0.13), teal, SMOOTH, { at: [-2.3 + s * 0.5, 1, -0.7], turn: [0, 0, s * 0.47] }));
  parts.push(shape(tube(0.55, 0.9, 1.9, 12), cream, PLASTER, { at: [2.4, 0.95, -0.6] }), shape(tube(0.03, 0.72, 0.8, 12), coral, SMOOTH, { at: [2.4, 2.3, -0.6] }), shape(ball(0.14, 8), sun, SMOOTH, { at: [2.4, 1.75, 0.1] }));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.5, s = Math.sin(a), c = Math.cos(a);
    parts.push(shape(box(0.34, 0.95, 0.05), i % 2 ? coral : cream, CANVAS, { at: [2.4 + s * 0.72, 1.75 + c * 0.72, 0.06], turn: [0, 0, -a] }));
  }
  parts.push(shape(ball(0.42, 16), sun, SMOOTH, { at: [1.65, 0.5, 0.6] }), shape(new TorusGeometry(0.415, 0.045, 6, 24), '#ffffff', SMOOTH, { at: [1.65, 0.5, 0.6], turn: [0.9, 0.4, 0] }));
  g.add(solid(parts, surface));
  return g;
}

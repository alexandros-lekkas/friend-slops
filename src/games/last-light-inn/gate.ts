import { ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import { ball, block, box, roof, shape, smooth, solid, surface, tube } from '../../render/kit';
import { CANVAS, GLOW, IRON, PLANKS, PLASTER, SMOOTH, STONE, WOOD_X, WOOD_Z } from '../../render/patterns';

const TIMBER = '#4b2f2c', WALL = '#c78f68', ROOF = '#5b4a74', SHEET = '#e9ecf2', INK = '#1a2136';
const window = (x: number, y: number, z: number, w: number, h: number) => [
  shape(box(w, h, 0.06), '#ffb855', GLOW, { at: [x, y, z] }), block(w + 0.24, 0.12, 0.26, TIMBER, WOOD_X).translate(x, y - h / 2, z + 0.06), block(w + 0.16, 0.1, 0.16, TIMBER, WOOD_X).translate(x, y + h / 2, z + 0.04),
  ...[-1, 0, 1].map((s) => block(s ? 0.09 : 0.05, h, 0.12, TIMBER, WOOD_Z).translate(x + s * w / 2, y, z + 0.04)), block(w, 0.05, 0.1, TIMBER, WOOD_X).translate(x, y + 0.08, z + 0.05),
];

/** The front of a crooked inn with all its windows lit, and somebody under a bedsheet on the sill. */
export default function gate() {
  const s = new Shape();
  s.moveTo(-3.5, 0); s.lineTo(3.5, 0); s.lineTo(0.25, 2.5);
  const parts = [
    ...[-1, 1].flatMap((k) => [
      shape(box(1.5, 3.7, 0.9), WALL, PLASTER, { at: [k * 2.85, 1.85, -0.1], turn: [0, 0, 0.03 + k * -0.025] }), shape(box(1.8, 0.5, 1.2), '#6f6c7e', STONE, { at: [k * 2.85, 0.2, 0] }),
      ...[2.1, 3.62].map((x) => shape(box(0.2, 3.7, 0.2), TIMBER, WOOD_Z, { at: [k * x, 1.85, 0.36], turn: [0, 0, 0.03 + k * -0.025] })), shape(box(1.6, 0.17, 0.2), TIMBER, WOOD_X, { at: [k * 2.85, 1.12, 0.37] }),
      ...window(k * 2.86, 2.15, 0.38, 0.85, 1.25),
      ...Array.from({ length: 5 }, (_, i) => shape(ball(0.11, 7), i % 2 ? '#c4555a' : '#5d7a52', SMOOTH, { at: [k * 2.86 + (i - 2) * 0.19, 1.6, 0.56] })),
    ]),
    shape(box(7.2, 0.95, 1), WALL, PLASTER, { at: [0, 3.95, -0.1], turn: [0, 0, -0.035] }), shape(box(7.4, 0.26, 0.26), TIMBER, WOOD_X, { at: [0, 3.55, 0.4], turn: [0, 0, -0.035] }), shape(box(7.4, 0.2, 0.22), TIMBER, WOOD_X, { at: [0, 4.4, 0.4], turn: [0, 0, -0.035] }),
    shape(new ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }), '#8fa08d', PLASTER, { at: [0, 4.4, -0.5] }), roof(8.2, 2, 2.75, ROOF).rotateZ(-0.06).translate(0.16, 4.32, -0.05),
    ...window(-0.85, 5.05, 0.42, 0.85, 0.95), ...window(1.05, 5.05, 0.42, 0.85, 0.95),
    shape(box(0.6, 1.9, 0.6), '#8a5650', PLASTER, { at: [2.3, 6.1, -0.5], turn: [0, 0, -0.1] }), shape(box(0.8, 0.16, 0.8), '#5f5b6c', STONE, { at: [2.4, 7.05, -0.5], turn: [0, 0, -0.1] }),
    shape(box(0.12, 0.12, 1.2), TIMBER, WOOD_Z, { at: [-2.2, 3.55, 0.9] }), shape(tube(0.05, 0.3, 0.2, 8), '#2b3346', IRON, { at: [-2.2, 3.3, 1.35] }), shape(tube(0.2, 0.13, 0.36, 8), '#ffb347', GLOW, { at: [-2.2, 3.03, 1.35] }),
  ];
  const root = solid(parts, surface);
  // The guest nobody booked, waving from the porch.
  root.add(solid([
    shape(tube(0.24, 0.5, 0.95, 32), SHEET, CANVAS, { at: [3.5, 0.95, 1.05] }), shape(ball(0.33, 18), SHEET, CANVAS, { at: [3.5, 1.5, 1.05] }), shape(box(0.95, 0.5, 0.95), '#7a4a38', PLANKS, { at: [3.5, 0.24, 1.05] }),
    shape(tube(0.07, 0.13, 0.55, 12), SHEET, CANVAS, { at: [3.02, 1.42, 1.1], turn: [0, 0, 0.7] }), shape(tube(0.07, 0.13, 0.55, 12), SHEET, CANVAS, { at: [3.98, 1.42, 1.1], turn: [0, 0, -0.7] }),
    ...[-1, 1].map((k) => shape(ball(0.085, 12), INK, SMOOTH, { at: [3.5 + k * 0.125, 1.55, 1.34], size: [0.85, 1.3, 0.5] })), shape(ball(0.08, 12), INK, SMOOTH, { at: [3.5, 1.33, 1.35], size: [0.9, 1.2, 0.4] }),
    shape(tube(0.03, 0.27, 0.5, 14), '#5b79b8', CANVAS, { at: [3.56, 1.98, 1.03], turn: [0, 0, -0.3] }), shape(new TorusGeometry(0.27, 0.05, 7, 18), '#fff2d8', CANVAS, { at: [3.5, 1.76, 1.04], turn: [Math.PI / 2, 0, 0] }), shape(ball(0.085, 10), '#fff2d8', CANVAS, { at: [3.66, 2.24, 1.03] }),
    ...([[-0.2, 0.9, '#d9707a'], [0.17, 1.1, '#6f97c4'], [0.1, 0.72, '#e2ad57']] as const).map(([x, y, c]) => shape(ball(0.07, 8), c, SMOOTH, { at: [3.5 + x, y, 1.05 + Math.sqrt((0.37 + (1 - y) * 0.27) ** 2 - x * x)], size: [1, 1, 0.5] })),
  ], smooth));
  return root;
}

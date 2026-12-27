import { LatheGeometry, TorusGeometry, Vector2 } from 'three';
import { ball, block, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { GLOW, METAL, SMOOTH, STONE } from '../../render/patterns';
import { rock } from '../../render/plants';

const PAINT = '#3f6f66', BRASS = '#d09a4c', RIB = '#5b3a30', RED = '#c8442f';

/** The boat run aground, open in the middle, with its tower and scope on top. */
export default function gateModel() {
  const rod = (r: number, h: number, color: string, at: Vec3, turn: Vec3 = [0, 0, 0], top = r) => shape(tube(top, r, h, 18), color, METAL, { at, turn });
  const hoop = (r: number, thick: number, color: string, z: number, y = 1.75) => shape(new TorusGeometry(r, thick, 9, 44), color, METAL, { at: [0, y, z] });
  // From the rim of the way in back to the tail, seen from outside.
  const skin = new LatheGeometry([[2.08, 0.5], [2.42, 0.3], [2.6, -0.4], [2.62, -1.6], [2.3, -2.9], [1.6, -4], [0.5, -4.6]].map(([r, y]) => new Vector2(r, y)), 40).rotateX(Math.PI / 2);
  const parts = [shape(skin, PAINT, METAL, { at: [0, 1.75, 0] }), hoop(2.1, 0.17, BRASS, 0.5), hoop(2.64, 0.09, RIB, -0.5), hoop(2.64, 0.09, RIB, -1.7),
    // Tower.
    shape(tube(0.78, 0.98, 1.3, 22), PAINT, METAL, { at: [0, 4.75, -0.9], size: [1, 1, 1.25] }), shape(tube(0.88, 0.88, 0.12, 22), BRASS, METAL, { at: [0, 5.42, -0.9], size: [1, 1, 1.25] }), shape(tube(0.99, 1, 0.24, 22), RED, METAL, { at: [0, 4.4, -0.9], size: [1, 1, 1.25] }),
    rod(0.085, 1.7, BRASS, [0.3, 6.2, -0.9]), rod(0.12, 0.42, BRASS, [0.3, 7.02, -0.76], [Math.PI / 2, 0, 0]), shape(ball(0.1), '#ffe2a0', GLOW, { at: [0.3, 7.02, -0.55] }), rod(0.03, 1.2, RIB, [-0.35, 5.9, -1.1])];
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI / 10;
    parts.push(shape(ball(0.06, 7), '#f0c880', METAL, { at: [Math.sin(a) * 2.27, 1.75 + Math.cos(a) * 2.27, 0.5] }));
  }
  for (const s of [-1, 1]) {
    parts.push(block(1.3, 0.12, 0.9, RED, METAL, 0.05, { at: [s * 2.95, 1.5, -1.5], turn: [0, s * 0.35, s * 0.12] }));
    // Lamps on brackets, and an eye on each side of the tower.
    parts.push(rod(0.045, 0.6, RIB, [s * 2.55, 3.55, 0.2], [0, 0, -s * 0.9]), shape(tube(0.2, 0.13, 0.24, 14), BRASS, METAL, { at: [s * 2.82, 3.7, 0.3], turn: [Math.PI / 2, 0, 0] }), shape(ball(0.15), '#ffdf98', GLOW, { at: [s * 2.82, 3.7, 0.4] }));
    parts.push(shape(new TorusGeometry(0.17, 0.045, 7, 18), BRASS, METAL, { at: [s * 0.42, 4.85, 0.24], turn: [-0.05, s * 0.36, 0] }), shape(ball(0.16), '#9fe6df', GLOW, { at: [s * 0.42, 4.85, 0.2], size: [1, 1, 0.3] }));
    // What it ran onto.
    parts.push(rock().scale(0.9, 0.62, 0.8).rotateY(s * 2).translate(s * 3, 0, -0.1), rock().scale(0.6, 0.45, 0.6).rotateY(s).translate(s * 2.6, 0, -2.4));
  }
  parts.push(block(3.1, 0.12, 0.8, '#6d4a34', STONE, 0.04, { at: [0, 0.02, 0.6] }), shape(tube(0.6, 0.6, 0.3, 14), '#3d3230', SMOOTH, { at: [0, 1.75, -4.7], turn: [Math.PI / 2, 0, 0] }));
  return solid(parts, surface);
}

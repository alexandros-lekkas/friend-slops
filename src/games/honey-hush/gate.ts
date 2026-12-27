import { TorusGeometry } from 'three';
import { ball, shape, smooth, solid, surface, tube } from '../../render/kit';
import { GLOW, HAIR, SMOOTH, SNOW } from '../../render/patterns';
import { above, both, egg, grow, limb, melt, mirror, sculpt, type Shape, type V } from '../../render/sculpt';

const { sin, cos, PI } = Math;
const FUR = '#75594a', PALE = '#cdb18b', DARK = '#2b1f1b';
const rough = (a: Shape, deep: number, k: number): Shape => grow(a, (x, y, z) => deep * (sin(x * k + y) * sin(y * k * 1.2 + z) + 0.6 * sin(z * k * 2 + x * k * 1.3) * sin(y * k * 1.7)));

/** The mouth of the den, with its owner asleep on top. */
export default function gate() {
  const stones = Array.from({ length: 11 }, (_, i) => {
    const a = i / 10 * PI, r = 0.95 + 0.2 * sin(i * 5);
    return egg([cos(a) * 3.15, 0.2 + sin(a) * 3.15, 0.1 * sin(i * 3)] as V, [r, r * 0.95, 1]);
  });
  const arch = rough(melt(0.25, ...stones), 0.09, 2.6);
  const snow = both(grow(arch, 0.13), above(egg([0, 1.6, 0], [4.6, 3.7, 1.5]), 2.5));
  const skull = melt(0.22, egg([0, 4.75, 0.55], [0.95, 0.75, 0.75]), mirror(egg([0.62, 4.5, 0.65], [0.42, 0.38, 0.45])), mirror(egg([0.72, 5.32, 0.45], [0.3, 0.32, 0.18])), egg([0, 4.7, -0.5], [1.5, 0.95, 0.95]));
  const paws = mirror(melt(0.18, limb([1.25, 4.6, 0], [1.5, 4.1, 0.85], 0.4, 0.34), egg([1.52, 3.85, 1.02], [0.4, 0.42, 0.27])));
  const root = solid([
    sculpt([{ shape: arch, color: '#6d6a70' }, { shape: snow, color: '#e3edf5', worn: SNOW }], [-4.6, -0.8, -1.5], [4.6, 5, 1.6], 0.17, 0.3),
    sculpt([{ shape: rough(melt(0.1, skull, paws), 0.02, 8), color: FUR, worn: HAIR }, { shape: melt(0.14, egg([0, 4.45, 1.2], [0.47, 0.32, 0.4]), mirror(egg([0.2, 4.36, 1.4], [0.27, 0.21, 0.22]))), color: PALE }], [-2.2, 3.2, -1.6], [2.2, 5.8, 1.8], 0.1, 0.2),
  ], surface);
  root.add(solid([
    shape(ball(1, 14), '#1d1514', SMOOTH, { at: [0, 4.65, 1.6], size: [0.23, 0.15, 0.13] }),
    ...[-1, 1].flatMap((s) => [
      shape(new TorusGeometry(0.17, 0.03, 5, 10, PI * 0.8), DARK, SMOOTH, { at: [s * 0.36, 4.98, 1.21], turn: [-0.35, s * 0.3, PI * 1.1], size: [1, 0.7, 1] }),
      ...[-0.24, -0.08, 0.08, 0.24].map((x) => shape(tube(0.05, 0.012, 0.2, 6), '#f0deb8', SMOOTH, { at: [s * 1.52 + x, 3.45, 1.12] })),
      // Honey on both sides of the door.
      shape(ball(1, 14), '#c07a45', 0.25, { at: [s * 3.3, 0.42, 1.35], size: [0.48, 0.42, 0.48] }),
      shape(tube(0.38, 0.38, 0.1, 14), '#ead3a2', 0.25, { at: [s * 3.3, 0.85, 1.35] }),
      shape(tube(0.32, 0.32, 0.03, 14), '#f2a52c', GLOW, { at: [s * 3.3, 0.91, 1.35] }),
      ...[-0.5, 0.4, 1.3].map((a, i) => shape(ball(1, 8), '#f2a52c', SMOOTH, { at: [s * 3.3 + sin(a) * 0.41, 0.72 - i % 2 * 0.06, 1.35 + cos(a) * 0.41], size: [0.07, 0.2, 0.05] })),
    ]),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i + 1.5) / 11 * PI, l = 0.35 + (i * 0.37) % 0.4;
      return shape(tube(0.085, 0.006, l, 6), '#c9e2ee', SMOOTH, { at: [cos(a) * 2.35, 0.1 + sin(a) * 2.35 - l * 0.3, 0.6] });
    }),
  ], smooth));
  return root;
}

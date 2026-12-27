/** The original loan shark’s jowls, slicked hair, square spectacles and cigar, fitted to the house rig. */
import { ease, edge, edgeBox, tube } from './cardroom';
import type { Part } from './dress';
import { both, egg, grow, join, limb, melt, mirror, put, type Shape, type V } from './sculpt';

const { abs, atan2, cos, hypot, max, min } = Math;
const LOW = 0.107;
export const LENDER_EYES = { x: 0.082, y: 1.349 - LOW, z: 0.269, w: 0.028, h: 0.047, glow: false };

export function sharkFace(): Part[] {
  const skull = melt(0.1, egg([0, 1.4, -0.01], [0.222, 0.215, 0.205]), egg([0, 1.225, 0.012], [0.288, 0.165, 0.232]), egg([0, 1.3, 0.01], [0.25, 0.2, 0.215]));
  // Slicked straight back from a high square forehead. The ridges fan out from the brow and meet at the nape.
  const under = melt(0.05, grow(skull, 0.024), egg([0, 1.43, -0.055], [0.222, 0.2, 0.2]), egg([0, 1.32, -0.095], [0.212, 0.17, 0.152]));
  const combs: Shape = (x, y, z) => { const a = atan2(x, hypot(max(0, y - 1.36), max(0, -z)) + 0.01); return (under(x, y, z) - 0.024 * abs(cos(a * 5.5)) ** 0.6 * ease(0.17, -0.03, z) + 0.012) * 0.85; };
  const slick: Shape = (x, y, z) => {
    const brow = 1.55 - 0.012 * ease(0.05, 0, abs(x)) - 2.4 * max(0, abs(x) - 0.175), temple = 1.335 - 0.2 * ease(-0.05, -0.13, z);
    const line = temple + (max(temple, brow) - temple) * ease(0.03, 0.09, z);
    return edge(combs(x, y, z), max((line - y) * 0.75, 1.185 + x * x * 1.6 - y), 0.03);
  };
  const at: V = [0.112, 1.345, 0.244];
  const lens = (a: Shape): Shape => mirror(put(a, at, [-0.03, 0.26, 0]));
  const rim = (hx: number, hy: number, r: number, w: number): Shape => (x, y, z) => { const [a, b] = [abs(x) - hx + r, abs(y) - hy + r]; const d = hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; return hypot(d, max(0, abs(z) - 0.004)) - w; };
  const cigar: [V, V] = [[0.03, 1.205, 0.235], [0.215, 1.135, 0.315]];
  const mid = (t: number): V => [0, 1, 2].map((k) => cigar[0][k] + (cigar[1][k] - cigar[0][k]) * t) as unknown as V;
  const parts: Part[] = [
    { color: '#ffffff', stuff: 'skin', on: 'head', shape: skull },
    { color: '#141220', stuff: 'hair', on: 'head', fine: 0.8, shape: slick },
    { color: '#a96b38', stuff: 'gloss', on: 'head', fine: 0.7, shape: lens(edgeBox([0, 0, -0.005], [0.092, 0.061, 0.007], 0.003)) },
    { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.42, shape: lens(rim(0.092, 0.062, 0.02, 0.0115)) },
    { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.42, shape: join(tube([[-0.03, 1.36, 0.266, 0.01], [0, 1.366, 0.27, 0.01], [0.03, 1.36, 0.266, 0.01]]), mirror(limb([0.2, 1.362, 0.208], [0.275, 1.335, -0.01], 0.01))) },
    { color: '#70321f', stuff: 'leather', on: 'head', fine: 0.5, shape: limb(cigar[0], mid(1.02), 0.033, 0.038) },
    { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.45, shape: both(limb(mid(0), mid(1.2), 0.038, 0.045), slab(mid(0.8), cigar, 0.024)) },
  ];
  return parts.map(part => ({ ...part, shape: put(part.shape, [0, -LOW, 0]) }));
}

const slab = (at: V, [a, b]: [V, V], half: number): Shape => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const w = [0, 1, 2].map((k) => (b[k] - a[k]) / l); return (x, y, z) => abs((x - at[0]) * w[0] + (y - at[1]) * w[1] + (z - at[2]) * w[2]) - half; };

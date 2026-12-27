import { cos, sin } from '../../sim/exact';

const ease = (from: number, to: number, v: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };

/** Broad, gentle rolls; pens sit on small level shoulders. */
export function height(x: number, z: number) {
  const r = Math.sqrt(x*x+z*z);
  const roll = .66 * sin(x*.28) * sin(z*.24) + .38 * (1-cos(x*.39));
  return roll * Math.min(1, Math.max(0, (7.6-r)/2));
}

/** How far the land has fallen to the sea, from 0 to 1. */
export const bay = (x: number, z: number) => ease(0, 13, x * .85 - z * .12 - 21 + 2.4 * sin(z * .16));

/** The field, and the hills behind it that nobody can reach. */
export function land(x: number, z: number) {
  const out = Math.sqrt(x*x+z*z) - 14.6;
  if (out < 0) return height(x, z);
  const back = Math.max(0, -z - 13);
  const hill = back * .085 + ease(16, 60, back) * 5 + (1.5 * sin(x * .085 + 1) * cos(z * .07) + .5 * sin(x * .21 + z * .13)) * ease(0, 14, out) * (z > 8 ? .2 : 1);
  const b = bay(x, z);
  return hill * (1 - b) - 6 * b;
}

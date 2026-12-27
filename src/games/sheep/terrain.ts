import { cos, sin } from '../../sim/exact';

/** Broad, gentle rolls; pens sit on small level shoulders. */
export function height(x: number, z: number) {
  const r = Math.sqrt(x*x+z*z);
  const roll = .66 * sin(x*.28) * sin(z*.24) + .38 * (1-cos(x*.39));
  return roll * Math.min(1, Math.max(0, (7.6-r)/2));
}

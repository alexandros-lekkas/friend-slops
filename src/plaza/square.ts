/** The paved square in the middle and the ways that lead from it to every gate. Nothing grows on them. No three.js, so that `layout.ts` can walk here. */
import { GATES } from '../games/load';

/** Half the side of the square, which stays on the level ground, and of the ways. */
export const HALF = 5.2;
const WAY = 1.56;
/** How far the slabs stand out of the ground. */
export const SLAB = 0.05;

interface Way { x: number; z: number; /** Along it. */ dx: number; dz: number; long: number }
const LANE = -2.5;
const way = (x: number, z: number, u: number, v: number): Way => {
  const long = Math.hypot(u - x, v - z);
  return { x, z, dx: (u - x) / long, dz: (v - z) / long, long };
};
const far = GATES.at(-1)?.clearing ?? 0;
/** Down to the beach, up to the first gate, slantwise to the second, and east along the path with a turning for each clearing. */
export const WAYS: Way[] = [
  way(0, HALF, 0, HALF + 1.04 * 5), way(0, -HALF, 0, -HALF - 1.04 * 9),
  ...GATES.slice(1, 2).map(({ turn }) => { const [s, c] = [Math.sin(turn), -Math.cos(turn)]; return way(s * 6.7, c * 6.7, s * 15, c * 15); }),
  ...far ? [way(HALF, LANE, far + 1.56, LANE)] : [],
  ...GATES.filter((g) => g.clearing).map((g) => { const s = Math.sign(-Math.cos(g.turn)); return way(g.clearing!, LANE + s * WAY, g.clearing!, LANE + s * 4.6); }),
];

const on = ({ x, z, dx, dz, long }: Way, px: number, pz: number, more: number): boolean => {
  const u = (px - x) * dx + (pz - z) * dz, v = (pz - z) * dx - (px - x) * dz;
  return u > -more && u < long + more && Math.abs(v) < WAY + more;
};
/** Whether this spot is paved, or no further than `more` from it. */
export const paved = (x: number, z: number, more = 0): boolean =>
  Math.max(Math.abs(x), Math.abs(z)) < HALF + more || WAYS.some((w) => on(w, x, z, more));

export interface Slab { x: number; z: number; turn: number; wide: number; long: number; shade: number; edge?: boolean }
/** Every slab once. The square is ten by ten with a darker border, the ways are three wide. */
export function slabs(): Slab[] {
  const all: Slab[] = [], side = 1.04, shade = (i: number, j: number) => ((i * 7 + j * 13 + ((i * j) % 5) * 3) % 3 + 3) % 3;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    all.push({ x: (i - 4.5) * side, z: (j - 4.5) * side, turn: 0, wide: side, long: side, shade: shade(i, j), edge: i % 9 === 0 || j % 9 === 0 });
  }
  WAYS.forEach((w, k) => {
    const rows = Math.max(1, Math.round(w.long / side)), long = w.long / rows;
    for (let i = 0; i < rows; i++) for (let j = -1; j <= 1; j++) {
      const u = (i + 0.5) * long, v = j * side, x = w.x + w.dx * u - w.dz * v, z = w.z + w.dz * u + w.dx * v;
      // The slanting way begins under the corner of the square, and a turning begins at the edge of the path.
      if (WAYS.slice(0, k).some((o) => on(o, x, z, -0.2)) || Math.max(Math.abs(x), Math.abs(z)) < HALF + 0.3) continue;
      all.push({ x, z, turn: Math.atan2(-w.dz, w.dx), wide: long, long: side, shade: shade(i + k, j + 4) });
    }
  });
  return all;
}

/** Where every bet lies on the felt. The panel, the printed cloth and the chips all use it.
 *  u runs along the table from zero (0) to the column bets (14), v across it from the threes (0) to red and black. */
import { BETS, COLUMN, DOZEN, EVEN, HIGH, LOW, ODD, RED, BLACK } from './rules';

export const LONG = 14, WIDE = 4.7;
const DOZENS = 3.8, HALVES = [LOW, EVEN, RED, BLACK, ODD, HIGH];

export interface Cell { u: number; v: number; w: number; h: number }
const square = (n: number): Cell => (n ? { u: 1 + Math.floor((n - 1) / 3), v: 2 - ((n - 1) % 3), w: 1, h: 1 } : { u: 0, v: 0, w: 1, h: 3 });
/** The printed boxes, by pick: numbers and outside bets. */
export const CELLS: Cell[] = BETS.slice(0, 49).map((_, pick) => {
  if (pick <= 36) return square(pick);
  if (HALVES.includes(pick)) return { u: 1 + HALVES.indexOf(pick) * 2, v: DOZENS, w: 2, h: WIDE - DOZENS };
  if (pick >= COLUMN) return { u: 13, v: 2 - (pick - COLUMN), w: 1, h: 1 };
  return { u: 1 + (pick - DOZEN) * 4, v: 3, w: 4, h: DOZENS - 3 };
});
/** Where the chip goes: in the middle of a box, or on the line its numbers share. */
export const SPOTS: [u: number, v: number][] = BETS.map((covers, pick) => {
  const box = CELLS[pick];
  if (box) return [box.u + box.w / 2, box.v + box.h / 2];
  const boxes = covers.filter((n) => n).map(square);
  const mid = (list: number[]) => (Math.min(...list) + Math.max(...list) + 1) / 2;
  const u = mid(boxes.map((b) => b.u)), v = mid(boxes.map((b) => b.v));
  if (!covers.includes(0)) return [u, covers.length % 3 ? v : 3];
  return [1, covers.length === 4 ? 3 : v];
});
const inside = new Map(SPOTS.map(([u, v], pick) => [`${u},${v}`, pick]));

/** How near to a line still counts as on it, as a part of a box. */
/** The bet at a point on the felt, or -1. */
export function pickAt(u: number, v: number, touch = false): number {
  const near = touch ? 0.16 : 0.27;
  if (u < 0 || u > LONG || v < 0 || v > WIDE) return -1;
  const snap = (n: number) => (Math.abs(n - Math.round(n)) < near ? Math.round(n) : Math.floor(n) + 0.5);
  if (u > 1 - near / 2 && u < 13 && v < 3 + near / 2) {
    const pick = inside.get(`${snap(u)},${Math.min(3, snap(v))}`);
    if (pick !== undefined) return pick;
    if (v < 3 && u > 1) return inside.get(`${Math.floor(u) + 0.5},${Math.floor(v) + 0.5}`) ?? -1;
  }
  return CELLS.findIndex((c) => u >= c.u && u < c.u + c.w && v >= c.v && v < c.v + c.h);
}
/** The next bet in a direction, for the arrow keys. */
export function next(pick: number, du: number, dv: number): number {
  const [u, v] = SPOTS[pick];
  let best = pick, near = Infinity;
  SPOTS.forEach(([a, b], i) => {
    const on = (a - u) * du + (b - v) * dv, off = Math.abs((a - u) * dv) + Math.abs((b - v) * du);
    if (on > 0.01 && on + off * 2.5 < near) [best, near] = [i, on + off * 2.5];
  });
  return best;
}
const RANGES: Record<number, string> = { [RED]: 'Red', [BLACK]: 'Black', [ODD]: 'Odd', [EVEN]: 'Even', [LOW]: '1-18', [HIGH]: '19-36', [DOZEN]: '1-12', [DOZEN + 1]: '13-24', [DOZEN + 2]: '25-36', [COLUMN]: '1st col', [COLUMN + 1]: '2nd col', [COLUMN + 2]: '3rd col' };
export const nameOf = (pick: number): string => {
  const covers = BETS[pick];
  return RANGES[pick] ?? (covers.length % 3 || covers[0] === 0 ? covers.join(' ') : `${covers[0]}-${covers.at(-1)}`);
};

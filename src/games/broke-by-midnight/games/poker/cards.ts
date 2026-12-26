/** The scene lays cards on the felt. The panel places names and totals around them. */
import { onPage } from '../pins';

export const mine = { p: -1, seen: -1e9 };
export const me = (): number => (performance.now() - mine.seen < 500 ? mine.p : -1);
type Point = [x: number, y: number, z: number];
export const signs = new Map<number | 'pot', Point>();
export const turned = new Set<number>();
export const lying: Point[] = [];
export function cardBoxes(): [number, number, number, number][] {
  return lying.flatMap(([x,y,z]) => {
    const a = onPage(x - 0.1, y, z - 0.14), b = onPage(x + 0.1, y, z + 0.14);
    return a && b ? [[a[0], a[1], b[0] - a[0], b[1] - a[1]] as [number, number, number, number]] : [];
  });
}

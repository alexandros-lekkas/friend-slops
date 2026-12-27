/** The scene lays cards on the felt. The panel places names and totals around them. */
import { onPage } from '../pins';

export const mine = { p: 0, seen: -1e9 };
export const me = (): number | undefined => performance.now() - mine.seen < 500 ? mine.p : undefined;
type Point = [x: number, y: number, z: number];
export const signs = new Map<number | 'pot', Point>();
export const wagers = new Map<number, Point>();
export const turned = new Set<number>();
export const LARGE = 1.18;
export const lying: [...Point, scale: number, turn: number][] = [];
export function cardBoxes(): [number, number, number, number][] {
  return lying.flatMap(([x, y, z, scale, turn]) => {
    const u = Math.cos(turn), v = Math.sin(turn);
    const corner = (side: number) => onPage(x + (u * 0.1 + v * 0.14) * side, y - 0.063 * side, z + (u * 0.14 - v * 0.1) * side);
    const a = corner(-scale), b = corner(scale);
    return a && b ? [[a[0], a[1], b[0] - a[0], b[1] - a[1]] as [number, number, number, number]] : [];
  });
}

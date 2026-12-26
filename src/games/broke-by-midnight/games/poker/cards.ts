/** What the page and the table tell each other: who looks at it, which cards they want to swap, and where things lie. */
import { onPage } from '../pins';

/** The panel fills it in as long as I sit here: my number, and the cards to swap as bits. */
export const mine = { p: -1, seen: -1e9, swap: 0, picks: false };
export const me = (): number => (performance.now() - mine.seen < 300 ? mine.p : -1);
/** The scene fills these in: my five cards, and where signs go, by player and 'pot'. */
export const lying: [x: number, y: number, z: number][] = [];
export const signs = new Map<number | 'pot', [x: number, y: number, z: number]>();
/** Seen from the start of a round: is this hand on the table with its face up? */
export const turned = new Set<number>();

/** Which of my cards is under a finger, or -1. */
export function cardAt(px: number, py: number): number {
  const at = lying.map((p) => onPage(...p));
  if (!at[0] || !at[4]) return -1;
  const wide = Math.hypot(at[4][0] - at[0][0], at[4][1] - at[0][1]) / 4;
  let best = -1, near = 1;
  at.forEach((p, i) => {
    const far = Math.max(Math.abs(px - p![0]) / (wide * 0.62), Math.abs(py - p![1]) / (wide * 1.05));
    if (far < near) [best, near] = [i, far];
  });
  return best;
}

/** Where my cards are on the page. */
export function cardBoxes(): [x: number, y: number, w: number, h: number][] {
  return lying.flatMap(([x, y, z]) => {
    const at = [onPage(x - 0.09, y, z - 0.13), onPage(x + 0.09, y, z - 0.13), onPage(x - 0.09, y, z + 0.13), onPage(x + 0.09, y, z + 0.13)];
    if (at.some((p) => !p)) return [];
    const xs = at.map((p) => p![0]), ys = at.map((p) => p![1]), left = Math.min(...xs), top = Math.min(...ys);
    return [[left, top, Math.max(...xs) - left, Math.max(...ys) - top] as [number, number, number, number]];
  });
}

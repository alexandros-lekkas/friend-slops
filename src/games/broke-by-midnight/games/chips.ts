/** Stakes on the big tables: everybody's in their own colour, thrown in, raked in by the house or paid and pulled home. */
import type { Tables } from '../render/tables';
import type { World } from '../sim/world';
import { colorOf } from './friends';

/** How far the camera may go in on a throw or a card: hardly on a phone, where the outer chips would leave the picture. */
export const closer = () => (innerWidth < innerHeight || innerHeight < 521 ? 0.25 : 1);
export const ease = (from: number, to: number, now: number) => { const s = Math.min(1, Math.max(0, (now - from) / (to - from))); return s * s * (3 - 2 * s); };
export const chipColor = (w: World, p: number) => parseInt(colorOf(w, p).slice(1), 16);
export type Spot = [x: number, z: number];

/** How many chips a stake is. It grows with the stake, but not for ever. */
const chips = (amt: number) => Math.min(9, 1 + Math.floor(Math.log2(Math.max(1, amt / 5)) * 0.8));
/** The chip at a height of a straight pile. */
const level = ([x, z]: Spot, y: number, i: number) => [x + Math.sin(i * 5) * 0.004, y + 0.011 + i * 0.019, z + Math.cos(i * 3) * 0.004] as const;

export function pile(tables: Tables, at: Spot, y: number, amt: number, color: number): void {
  for (let i = 0; i < chips(amt); i++) tables.chip(...level(at, y, i), color);
}
/** `s` seconds into moving a pile, which takes `span`: chip after chip leaves from the top, slides, and clacks down on the ones before it. */
export function slide(tables: Tables, a: Spot, b: Spot, y: number, amt: number, color: number, s: number, span: number): void {
  const n = chips(amt), gap = n > 1 ? Math.min(0.05, (span * 0.45) / (n - 1)) : 0, flight = span - gap * (n - 1);
  for (let k = 0; k < n; k++) {
    const u = Math.min(1, Math.max(0, (s - k * gap) / flight)), from = level(a, y, n - 1 - k), to = level(b, y, k);
    if (!u) { tables.chip(...from, color); continue; }
    const go = 1 - (1 - u) ** 2.3, hop = Math.sin(Math.PI * Math.min(1, go * 1.02)), late = (s - k * gap - flight) / 0.14;
    const bounce = late > 0 && late < 1 ? Math.sin(late * Math.PI) * 0.008 : 0;
    tables.chip(from[0] + (to[0] - from[0]) * go, from[1] + (to[1] - from[1]) * go + hop * (0.03 + k * 0.006) + bounce, from[2] + (to[2] - from[2]) * go, color, u < 1 ? hop * 0.45 : 0, b[0] - a[0], b[1] - a[1]);
  }
}
/** One stake some seconds after the result: what lost goes to the house first, then it pays, then winners pull theirs home. */
export function payday(tables: Tables, after: number, y: number, color: number, amt: number, pay: number, lies: Spot, house: Spot, home: Spot): void {
  if (!pay) { if (after < 0.8) slide(tables, lies, house, y, amt, color, after, 0.7); return; }
  const beside = (at: Spot): Spot => [at[0] + 0.105, at[1]];
  slide(tables, lies, home, y, Math.min(amt, pay), color, after - 1.7, 0.75);
  if (pay <= amt || after < 0.5) return;
  if (after < 1.7) slide(tables, house, beside(lies), y, pay - amt, color, after - 0.5, 0.75);
  else slide(tables, beside(lies), beside(home), y, pay - amt, color, after - 1.75, 0.75);
}
/** Remembers when this page first saw each stake, so that it can be thrown in. Forget them when a table opens again. */
export class Stakes {
  private seen = new Map<string, number>();
  clear(): void { this.seen.clear(); }
  lay(tables: Tables, key: string, now: number, from: Spot, at: Spot, y: number, amt: number, color: number): void {
    if (!this.seen.has(key)) this.seen.set(key, now);
    slide(tables, from, at, y, amt, color, now - this.seen.get(key)!, 0.5);
  }
}
/** The place on a cloth of w by d metres round (x, z) that is nearest to somebody's stool. */
export const nearest = (seat: { x: number; z: number }, x: number, z: number, w: number, d: number): Spot => [
  x + Math.min(w / 2, Math.max(-w / 2, seat.x - x)), z + Math.min(d / 2, Math.max(-d / 2, seat.z - z)),
];

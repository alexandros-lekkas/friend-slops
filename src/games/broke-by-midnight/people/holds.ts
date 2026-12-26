/** Ways to stand or sit that are kept for as long as somebody asks: behind the rail of the start page, in the recap, with a glass or with cards. */
import type { Posing } from './posing';
import { C, hash, swell, frac } from './row';

const { abs, floor, sin } = Math;

/** `rail`: both fists on a rail. `up`: arms up beside the hat. `hide`: a hand over the eyes. `drink`: a glass, sipped now and then. `cards`: a fan of cards, looked at. `owed`: a palm held out for money. */
export type Hold = 'rail' | 'up' | 'hide' | 'drink' | 'cards' | 'owed';

/** `high` and `ahead` are where the top of the rail is, from the feet. */
export function holding(b: Posing, hold: Hold, now: number, own: number, high: number, ahead: number): void {
  if (hold === 'drink') return drinking(b, now, own, high, ahead);
  if (hold === 'cards') return reading(b, now, own);
  if (hold === 'owed') return waiting(b, now, own);
  const { size, f } = b;
  const slow = sin(now * 0.8 + own * 20), breath = sin(now * 1.8 + own * 9);
  b.add(C.hx, 0.02 * slow * size); b.add(C.hr, 0.025 * slow); b.add(C.cr, -0.035 * slow);
  if (hold === 'rail') {
    b.add(C.hp, 0.05); b.add(C.cp, 0.05);
    // Now and then a finger taps.
    const n = now / 5.1 + own * 13, u = frac(n) * 5.1, lead = hash(floor(n) + own * 7) > 0.5 ? 1 : 0, tap = swell(u, 0.4, 0.6, 1.5, 1.8) * abs(sin(u * 9));
    for (const s of [0, 1]) {
      b.palm(s, (s ? -1 : 1) * (0.17 + 0.03 * own) * size, high + 0.045 * size, ahead + 0.01, 1, 0.12, 0.22, 0.1);
      b.grip(s, 1.15 - (s === lead ? 0.5 * tap : 0)); b.elbow(s, 1.15);
    }
  } else if (hold === 'up') {
    const beat = now * 5.2 + own * 6, up = abs(sin(beat));
    b.add(C.hy, 0.012 * up * size); b.add(C.cp, -0.1); b.add(C.np, -0.1 - 0.03 * up); b.add(C.nr, 0.05 * sin(beat)); b.add(C.cr, 0.04 * sin(beat));
    for (const s of [0, 1]) {
      b.hand(s, (s ? -1 : 1) * 0.4 * size, f.neck + (0.2 + 0.035 * up) * size, 0.07 * size);
      b.grip(s, 1.45); b.elbow(s, 1.9);
    }
  } else {
    const lead = own > 0.5 ? 0 : 1, side = lead ? -1 : 1, no = swell(frac(now / 4.3 + own) * 4.3, 0.3, 0.5, 1.5, 1.8) * sin(now * 6);
    b.add(C.hp, 0.03); b.add(C.cp, 0.14 + 0.012 * breath); b.add(C.np, 0.26); b.add(C.nw, side * 0.1 + 0.1 * no); b.add(C.hy, -0.012 * size); b.add(C.cw, side * -0.08);
    b.hand(lead, side * 0.065 * size, f.neck + 0.13 * size, 0.275 * size); b.lay(lead, 1, -1.25, 0.8, 0.35); b.grip(lead, 0.3); b.elbow(lead, 0.7);
  }
}

/** How far a glass is tipped, 0 to 1. The glass itself is drawn in render/props.ts. */
export function sip(now: number, own: number): [raised: number, tipped: number] {
  const long = 6.5 + 3 * own, u = frac(now / long + own * 7) * long;
  return [swell(u, 0.3, 0.95, 2.1, 2.8), swell(u, 0.95, 1.3, 1.8, 2.15)];
}
/** The hand with the glass, side 1 the right one. */
export const DRINKS = 1;
function drinking(b: Posing, now: number, own: number, high: number, ahead: number): void {
  const { size, f } = b, [up, tip] = sip(now, own);
  b.add(C.hp, 0.05 - 0.05 * up); b.add(C.cp, 0.07 - 0.1 * up - 0.06 * tip); b.add(C.np, 0.06 - 0.08 * up - 0.3 * tip); b.add(C.nw, -0.06 * up); b.add(C.cw, 0.1 * up);
  // The other arm lies on the bar.
  b.palm(0, 0.15 * size, high + 0.036 * size, ahead + 0.06, 1, 0, 0.75); b.grip(0, 0.35); b.elbow(0, 1.3);
  b.palm(1, -0.2 * size, high + 0.085 * size, ahead + 0.08, 1, 0, 0.3, 1.45); b.grip(1, 0.85); b.elbow(1, 1);
  b.hand(1, -0.085 * size, f.neck + (0.015 + 0.03 * tip) * size, 0.3 * size, up); b.lay(1, up, -0.2 - 0.25 * tip, 0.95, 1.4); b.grip(1, 0.85, up); b.elbow(1, 0.85 + 0.5 * tip, up);
}
function reading(b: Posing, now: number, own: number): void {
  const { size, f } = b, u = frac(now / 7.3 + own * 11) * 7.3;
  // Closer for a moment, then down again with a look round the table.
  const near = swell(u, 0.4, 0.8, 2.6, 3.2), over = swell(u, 3.5, 3.8, 5, 5.4), sort = swell(u, 1.2, 1.35, 1.6, 1.8);
  b.add(C.cp, 0.05 + 0.05 * near); b.add(C.np, 0.3 + 0.06 * near - 0.32 * over); b.add(C.nw, 0.5 * over * sin(u * 2.4)); b.add(C.nr, 0.06 * near * (own > 0.5 ? 1 : -1));
  const y = f.waist + (0.235 + 0.05 * near - 0.04 * over) * size, z = (0.31 - 0.03 * near) * size;
  b.hand(0, 0.075 * size, y, z); b.lay(0, 1, -0.75, 0.75, 1.1); b.grip(0, 0.7); b.elbow(0, 0.7);
  b.hand(1, (-0.075 - 0.02 * sort) * size, y + 0.03 * sort * size, z); b.lay(1, 1, -0.75, 0.75, 1.1); b.grip(1, 0.7 - 0.3 * sort); b.elbow(1, 0.7);
}
/** Bent over somebody, a palm out, and he has time. Now and then the fingers ask again. */
function waiting(b: Posing, now: number, own: number): void {
  const { size, f } = b, u = frac(now / 3.4 + own) * 3.4, ask = swell(u, 0.5, 0.65, 0.75, 0.95) + swell(u, 1, 1.15, 1.25, 1.5), bend = swell(u, 1.8, 2.3, 3, 3.4);
  b.add(C.hp, 0.09 + 0.03 * bend); b.add(C.cp, 0.13 + 0.04 * bend); b.add(C.np, 0.12 + 0.05 * ask); b.add(C.nr, 0.1 * bend); b.add(C.cw, 0.16); b.add(C.nw, -0.16); b.add(C.hx, 0.02 * size * sin(now * 0.9));
  b.hand(1, -0.2 * size, f.waist + (0.27 + 0.02 * ask) * size, (0.33 + 0.02 * bend) * size); b.lay(1, 1, -0.12 - 0.25 * ask, 0.15, 2.9); b.grip(1, 0.12 + 0.95 * ask); b.elbow(1, 0.35);
}

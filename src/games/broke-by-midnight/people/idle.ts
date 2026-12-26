/** What people do while nothing happens. Everything comes from the match's clock, so everybody sees the same. */
import type { Posing } from './posing';
import { C, clamp, frac, hash, lerp, step, swell } from './row';

const { floor, max, PI, sin } = Math;

export interface Idle {
  /** The match's clock, and what sets this person apart, 0 to 1. */
  now: number;
  own: number;
  /** How idle they are, 0 to 1. */
  calm: number;
  /** Money is on the table and nobody knows yet, 0 to 1. */
  tense: number;
  /** Has something to lie on: left, right. */
  rests: readonly boolean[];
}

/** A slot of time: which habit, on which side, and how far into it. */
function habit(i: Idle, long: number, salt: number): [kind: number, u: number, lead: number] {
  const n = i.now / long + i.own * 17 + salt;
  const slot = floor(n);
  return [hash(slot * 7 + i.own * 31 + salt), frac(n) * long, hash(slot * 3 + i.own * 13) > 0.5 ? 1 : 0];
}

/** Where the eyes wander to while nothing else holds them: aside and down. The head follows quickly, then stays a moment. */
export function glance(now: number, own: number): [aside: number, down: number] {
  const n = now / (1.5 + own) + own * 37, slot = floor(n), much = hash(slot * 5.3 + own * 3);
  // Two glances in five go nowhere.
  if (much < 0.4) return [0, 0];
  return [(hash(slot * 1.7 + own * 19) - 0.5) * 1.5, (hash(slot * 2.9 + own * 7) - 0.35) * 0.32];
}

/** On their feet: weight from one leg to the other, and now and then something for the hands. */
export function standing(b: Posing, i: Idle): void {
  const { size, f } = b;
  const { calm: c, now, own } = i;
  if (c <= 0) return;
  const sway = now * 0.8 + own * 20;
  const shift = Math.tanh(2 * sin(sway + 0.9 * sin(sway * 0.37))) * c;
  b.add(C.hx, shift * 0.055 * size); b.add(C.hy, -Math.abs(shift) * 0.014 * size); b.add(C.hr, shift * 0.07);
  b.add(C.cw, shift * 0.06); b.add(C.cr, -shift * 0.095); b.add(C.nr, -shift * 0.02);
  if (b.phase) { b.w[C.wrist + 2] += 0.02 * sin(now * 1.1 + own * 9) * c; b.w[C.wrist + 5] += 0.02 * sin(now * 0.9 + own * 5) * c; }

  const [kind, u, lead] = habit(i, 4.6, 0);
  const side = lead ? -1 : 1;
  const k = c * swell(u, 0.15, 0.75, 3.4, 4.2);
  if (kind < 0.2) {
    // A hand on the hip.
    b.add(C.hx, -side * 0.03 * size * k); b.add(C.hr, -side * 0.05 * k); b.add(C.cr, side * 0.06 * k);
    b.hand(lead, side * 0.225 * size, f.waist + 0.045 * size, 0.045 * size, k); b.elbow(lead, 1.7, k); b.grip(lead, 0.8, k);
  } else if (kind < 0.38) {
    // Arms folded. The one on top is the one they would use.
    b.add(C.cp, -0.04 * k); b.add(C.np, 0.04 * k);
    b.hand(lead, -side * 0.075 * size, f.shoulder[1] - 0.17 * size, 0.27 * size, k); b.hand(1 - lead, side * 0.06 * size, f.shoulder[1] - 0.225 * size, 0.25 * size, k);
    for (const s of [0, 1]) { b.elbow(s, 2.6, k); b.grip(s, 0.7, k); }
  } else if (kind < 0.52) {
    // How late is it?
    const w = c * swell(u, 0.2, 0.65, 1.9, 2.4);
    b.add(C.np, 0.34 * w); b.add(C.nw, 0.18 * w); b.add(C.cw, -0.08 * w);
    b.hand(0, 0.03 * size, f.shoulder[1] - 0.16 * size, 0.29 * size, w); b.lay(0, w, 0.05, 1.25, 0.05); b.elbow(0, 1.5, w); b.grip(0, 0.9, w);
  } else if (kind < 0.62) {
    // The back of the head.
    const w = c * swell(u, 0.2, 0.7, 1.9, 2.5);
    b.add(C.np, 0.16 * w); b.add(C.nr, side * 0.1 * w); b.add(C.cr, -side * 0.05 * w);
    b.hand(lead, side * 0.17 * size, f.neck + (0.13 + 0.012 * sin(u * 17)) * size, -0.09 * size, w); b.elbow(lead, 2.6, w); b.grip(lead, 0.7 + 0.25 * sin(u * 17), w);
  } else if (kind < 0.76) {
    // A long breath.
    const [full, out] = [c * swell(u, 0.1, 1.1, 1.4, 2), c * swell(u, 1.5, 2.1, 2.5, 3.5)];
    b.add(C.cp, -0.12 * full + 0.11 * out); b.add(C.np, -0.13 * full + 0.12 * out); b.add(C.hy, (0.007 * full - 0.018 * out) * size);
    if (b.phase) for (const s of [0, 1]) b.w[C.wrist + s * 3 + 1] += (0.026 * full - 0.018 * out) * size;
  } else if (kind < 0.88) {
    // On their heels and back.
    const rock = c * swell(u, 0.2, 0.6, 2.4, 3) * sin(u * 4.2);
    b.add(C.hz, 0.032 * rock * size); b.add(C.hp, 0.045 * rock); b.add(C.cp, -0.03 * rock);
  }
}

/** On a stool, or at a counter: hands lie where they can, and get up to something now and then. */
export function sitting(b: Posing, i: Idle): void {
  const { size, f } = b;
  const { calm: c, now, own, tense, rests } = i;
  // Whoever has money on it leans in.
  b.add(C.hp, 0.05 * tense * c); b.add(C.cp, 0.06 * tense * c);
  // Nobody sits straight for long: from one side of the stool to the other, and back.
  const shift = Math.tanh(2.5 * sin(now * 0.55 + own * 20 + 0.9 * sin(now * 0.21 + own * 5))) * c;
  b.add(C.hx, 0.022 * shift * size); b.add(C.hr, 0.045 * shift); b.add(C.cr, -0.075 * shift + 0.02 * sin(now * 0.7 + own * 20) * c); b.add(C.cw, (0.05 * sin(now * 0.43 + own * 9) + 0.05 * shift) * c);
  if (c <= 0) return;
  const [kind, u, lead] = habit(i, 3.9, 3);
  const side = lead ? -1 : 1;
  const k = c * swell(u, 0.1, 0.6, 2.9, 3.6);
  // The more there is to lose, the less they sit still.
  const much = kind + 0.25 * (1 - tense);
  if (much < 0.3) {
    // Fingers drum.
    b.grip(lead, 0.18 + 0.32 * max(0, sin(u * 21)), k);
    b.add(C.np, 0.05 * k);
  } else if (much < 0.5) {
    // A chin wants holding.
    b.add(C.cp, 0.12 * k); b.add(C.np, 0.12 * k); b.add(C.nr, -side * 0.12 * k); b.add(C.cw, side * 0.1 * k);
    b.hand(lead, side * 0.045 * size, f.neck - 0.045 * size, 0.225 * size, k); b.lay(lead, k, -1.05, 0.75, 0.6); b.grip(lead, 1, k); b.elbow(lead, 0.55, k);
  } else if (much < 0.64) {
    // Palms rubbed together, for luck.
    const rub = 0.045 * sin(u * 11) * size;
    for (const s of [0, 1]) { b.hand(s, (s ? -1 : 1) * 0.045 * size, f.waist + 0.17 * size, 0.3 * size + (s ? -rub : rub), k); b.lay(s, k, -0.1, 0.35, 1.45); b.grip(s, 0.12, k); b.elbow(s, 1.1, k); }
  } else if (much < 0.76) {
    // The neck is stiff.
    b.add(C.nr, side * 0.3 * swell(u, 0.2, 0.8, 1.2, 1.8) - side * 0.3 * swell(u, 1.5, 2.1, 2.5, 3.2)); b.add(C.cp, -0.06 * k);
  } else if (much < 0.9 && tense < 0.5) {
    // Leaning back for a moment.
    b.add(C.hp, -0.07 * k); b.add(C.cp, -0.08 * k); b.add(C.np, -0.04 * k);
    if (!rests[lead]) return;
    b.hand(lead, side * 0.21 * size, f.waist - 0.02 * size, 0.2 * size, k); b.lay(lead, k, 0.5, 0.3, 0.2);
  }
}

/** At the sink: one hand holds the plate, the other goes round on it, and now and then it is held up to see. */
export function washing(b: Posing, now: number, own: number): void {
  const { size } = b;
  const u = frac(now / 5.2 + own) * 5.2, up = swell(u, 3.7, 4.1, 4.7, 5.1), a = now * 7.5 + own * 6, on = 1 - up;
  b.add(C.hp, 0.12 - 0.07 * up); b.add(C.cp, 0.14 - 0.08 * up); b.add(C.np, 0.3 - 0.1 * up); b.add(C.cw, 0.03 * sin(a) * on); b.add(C.nr, 0.1 * up);
  const [y, z] = [1 + 0.13 * up, 0.62 - 0.14 * up];
  b.palm(0, (0.13 + 0.01 * sin(a)) * size, y, z, 1, 0.1 - 0.5 * up, 0.5, 0.7); b.grip(0, 0.6); b.elbow(0, 1);
  b.palm(1, (-0.03 - 0.05 * Math.cos(a) * on - 0.09 * up) * size, y + 0.02, z + 0.045 * sin(a) * on, 1, 0.15 - 0.5 * up, 0.5, 0.3 + 0.4 * up); b.grip(1, 0.45); b.elbow(1, 1.1);
}

/** A heel that does not keep still while the wheel turns. How far up it is, 0 to 1. */
export const bounce = (i: Idle, s: number): number => {
  const slot = floor(i.now / 5.3 + i.own * 11);
  return i.tense * i.calm * (hash(slot + i.own * 7) > 0.35 && (hash(slot * 5) > 0.5 ? 1 : 0) === s ? 0.5 + 0.5 * sin(i.now * 33) : 0);
};

/** Voice chat hears them: hands go along with it. */
export function talking(b: Posing, now: number, own: number, k: number, free: readonly number[]): void {
  const { size, f } = b;
  const say = sin(now * 5.1 + own * 9) + 0.6 * sin(now * 7.7 + own * 4);
  b.add(C.np, 0.035 * say * k); b.add(C.nr, 0.04 * sin(now * 2.3 + own) * k); b.add(C.cw, 0.05 * sin(now * 1.7 + own * 3) * k);
  const lead = hash(floor(now / 2.7) + own * 5) > 0.4 ? 1 : 0, u = frac(now / 2.7) * 2.7;
  const m = k * free[lead] * swell(u, 0.1, 0.4, 1.8, 2.4);
  b.hand(lead, (lead ? -1 : 1) * (0.25 + 0.03 * say * 0.6) * size, f.waist + (0.245 + 0.035 * say) * size, 0.28 * size, m);
  b.lay(lead, m, -0.35 + 0.12 * say, 0.2, 1.1); b.grip(lead, 0.25, m);
}

/** What the house does: `deals` while cards go out, `pays` when the round is over, `waits` while bets are being placed. */
export interface House { now: number; since: number; deals: number; pays: number; own: number }
export function dealing(b: Posing, h: House, high: number, ahead: number): void {
  const { size } = b;
  const y = high + 0.035;
  // The shoe is at their left hand's side. Each card is drawn there and sent to the next seat.
  const T = 0.42, n = floor(h.since / T), u = frac(h.since / T);
  const to = [-0.34, -0.12, 0.1, 0.32][n % 4];
  const d = h.deals;
  const out = step(0.2, 0.55, u) * (1 - step(0.72, 1, u));
  b.add(C.hp, 0.07 * d + 0.1 * h.pays); b.add(C.cp, 0.07 * d + 0.06 * h.pays);
  b.add(C.cw, (0.16 * (1 - out) + to * 0.5 * out) * d); b.add(C.np, 0.14 * d); b.add(C.nw, to * 0.8 * out * d);
  const wipe = swell(h.since, 0.1, 0.5, 0.9, 1.5) * h.pays;
  for (const s of [0, 1]) {
    const k = s ? -1 : 1;
    // At rest: fingertips on the rim, a little apart, one now and then tidying.
    const tidy = 0.03 * sin(h.now * 0.9 + s * 2 + h.own * 7) * (1 - d);
    b.palm(s, k * (0.17 + 0.02 * sin(h.now * 0.37 + s)) * size, y, ahead + 0.07 + tidy, 1, 0.04, 0.3);
    b.elbow(s, 0.95);
    // The house pays: both palms go out over the felt and come back.
    b.palm(s, k * lerp(0.13, 0.24, wipe) * size, y + 0.01, ahead + 0.07 + 0.2 * wipe, wipe, 0.02, 0.1);
  }
  b.palm(0, 0.24 * size, y + 0.03, ahead + 0.12, d, 0.1, 0.5, 0.5); b.grip(0, 0.75, d);
  b.palm(1, lerp(0.05, to, out) * size, y + 0.02 + 0.05 * sin(PI * clamp(u * 1.6, 0, 1)), ahead + lerp(0.13, 0.31, out), d, lerp(0.1, -0.15, out), lerp(0.7, -to * 0.8, out)); b.grip(1, lerp(0.8, 0.1, step(0.4, 0.55, u)), d);
}

/** The shark counts, taps his ring and waits. */
export function lending(b: Posing, now: number, high: number, ahead: number, near: number): void {
  const { size } = b;
  const y = high + 0.035 * size;
  b.add(C.hp, -0.03 + 0.09 * near); b.add(C.cp, 0.05 + 0.09 * near); b.add(C.np, 0.05 * sin(now * 0.31));
  const u = frac(now / 7) * 7;
  // Fingers together, or one hand tapping.
  const steeple = swell(u, 0.2, 1, 3.4, 4.2);
  for (const s of [0, 1]) {
    const k = s ? -1 : 1;
    b.palm(s, k * lerp(0.27, 0.05, steeple) * size, y + 0.035 * steeple, ahead + 0.12 * size, 1, 0, lerp(0.35, 0.75, steeple), 0.35 * steeple);
    b.elbow(s, 1.1); b.grip(s, lerp(0.2, 0.55, steeple));
  }
  b.grip(1, 0.12 + 0.3 * max(0, sin(u * 13)), swell(u, 4.6, 4.8, 6.2, 6.5));
}

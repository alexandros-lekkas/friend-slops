/** Knocked over, lying there, and getting up again. */
import { BOXES, HALF_X, HALF_Z } from '../sim/room';
import type { Posing } from './posing';
import { C, clamp, lerp, step, swell } from './row';

const { max, min, PI, sin } = Math;

/** Seconds until the back is on the floor, and seconds it takes to stand up again. */
export const FALL = 0.42;
export const RISE = 0.86;

/** Nobody lies in a table or a machine: the way they fall turns until there is floor for all of them. */
export function clearWay(x: number, z: number, back: boolean, heading: number): [back: boolean, heading: number] {
  const free = (b: boolean, h: number) => {
    let most = 0;
    // From the feet to the top of the hat.
    for (let far = -0.4; far < 1.55; far += 0.24) {
      const k = b ? -far : far, px = x + sin(h) * k, pz = z + Math.cos(h) * k;
      if (Math.abs(px) > HALF_X - 0.2 || Math.abs(pz) > HALF_Z - 0.2) most += 1;
      else for (const o of BOXES) if (Math.abs(px - o.x) < o.w / 2 + 0.24 && Math.abs(pz - o.z) < o.d / 2 + 0.24) { most += 1; break; }
    }
    return most;
  };
  let best: [boolean, number] = [back, heading], least = 99;
  for (let n = 0; n < 16 && least > 0; n++) {
    const h = heading + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * (PI / 8), hits = free(back, h);
    if (hits < least) [best, least] = [[back, h], hits];
  }
  return best;
}

/** `t` seconds after the blow. `back`: they fell on their back, or else on their face. */
export function falling(b: Posing, t: number, now: number, back: boolean, own: number, pull = 0): void {
  const { f, size, tall } = b;
  const u = clamp(t / FALL, 0, 1), drop = u * u;
  // The seat lands first, then the shoulders, then the head and the heels.
  const chest = step(0.45, 1.15, t / FALL), late = step(0.7, 1.35, t / FALL);
  const thud = max(0, sin((t - FALL) * 15)) * Math.exp(-(t - FALL) * 9) * (t > FALL ? 0.05 : 0);
  const stir = swell(t, 0.6, 0.95, 9, 10), wind = sin(now * 7) * 0.05 * step(FALL, 0.8, t);
  const k = back ? 1 : -1;
  const lie = 0.155 * size;
  b.to(C.hy, lerp(tall, lie + thud, drop));
  b.to(C.hz, lerp(0, back ? -0.3 : 0.02, step(0, 1, u)) * size);
  b.to(C.hp, -k * lerp(0, PI / 2 - 0.05, lerp(u, drop, 0.6)));
  b.to(C.cp, back ? 0.62 * sin(PI * min(1, chest * 0.9 + 0.1 * u)) * (1 - late * 0.85) + wind + 0.06 : -0.3 * swell(t / FALL, 0.2, 0.7, 1, 1.4) - 0.06 + wind);
  b.to(C.hr, 0.1 * (own - 0.5) * u); b.to(C.cr, 0.12 * sin(now * 3) * stir);
  // From upright: it comes down last, and looks up again after a moment.
  const flat = back ? -1.42 : 1.1;
  b.to(C.np, lerp(back ? 0.35 * step(0, 0.5, u) : -0.3 * step(0, 0.5, u), flat, late) + (back ? 0.5 : -0.2) * stir * (0.65 + 0.35 * sin(now * 3.1)));
  b.to(C.nw, 0.3 * stir * sin(now * 2.2)); b.to(C.nr, 0.12 * late * (own > 0.5 ? 1 : -1));
  for (const s of [0, 1]) {
    const side = s ? -1 : 1;
    const kick = swell(t / FALL, 0.15, 0.7, 0.95, 1.5);
    const knee = stir * (s === (own > 0.5 ? 1 : 0) ? 1 : 0);
    if (back) b.foot(s, side * 0.17 * size, lerp(f.ankle[1], 0.085 * size, late) + (s ? 0.42 : 0.3) * size * kick, lerp(0.02, 0.25 - 0.17 * knee, step(0.2, 1, u)) * size + 0.22 * size * kick, -0.35 * u - 0.25 * kick);
    else b.foot(s, side * 0.15 * size, lerp(f.ankle[1], 0.14 * size, u) + (s ? 0.22 : 0.12) * size * kick, -0.5 * size * step(0.1, 1, u), lerp(0.2, 1.35, u));
    // Arms go up for balance, stay behind, and slap the floor.
    const fling = swell(t / FALL, 0, 0.35, 0.9, 1.35);
    if (back) {
      b.hand(s, side * lerp(0.5, 0.52, late) * size, f.shoulder[1] - lerp(0.02, 0.24, late) * size, lerp(0.34, -0.065, late) * size);
      b.lay(s, late * 0.8, -1.5, 0, 0);
    } else {
      b.reach(s, side * lerp(0.26, 0.3, late) * size, lerp(tall + 0.25, 0.05 * size, step(0, 0.95, u)), lerp(0.4, 0.62, u) * size);
      b.lay(s, step(0.6, 1, u), 0, 0.2);
    }
    b.grip(s, 0.15 + 0.3 * late, 1); b.elbow(s, lerp(1.2, 0.9, fling));
    if (!pull) continue;
    // One hand at the collar, the other out for anything to hold on to. The heels plough the carpet.
    b.foot(s, side * (0.15 + 0.03 * sin(now * 6 + s * 2)) * size, f.ankle[1] + (0.03 + 0.07 * max(0, sin(now * 8.5 + s * PI))) * size, (0.62 + 0.05 * sin(now * 8.5 + s * PI)) * size, -0.7, pull);
    if (s === (own > 0.5 ? 1 : 0)) b.hand(s, side * 0.13 * size, f.neck + 0.02 * size, 0.17 * size, pull);
    else b.hand(s, side * (0.5 + 0.05 * sin(now * 11)) * size, f.neck + (0.14 + 0.13 * sin(now * 7.4)) * size, (0.16 + 0.12 * sin(now * 5.1)) * size, pull);
    b.lay(s, pull * 0.6, -0.9, 0, 0); b.elbow(s, 1, pull); b.grip(s, s === (own > 0.5 ? 1 : 0) ? 1.3 : 0.1, pull);
  }
  if (!pull) return;
  // He hangs from his collar, half sitting, and every seam in the floor comes through.
  const seam = sin(now * 19 + own * 5) * sin(now * 7.3), swing = sin(now * 5.2 + own * 6);
  b.to(C.hy, (0.36 + 0.02 * max(0, seam)) * size, pull); b.to(C.hz, 0.12 * size, pull);
  b.to(C.hp, -0.62 + 0.04 * seam, pull); b.to(C.cp, 0.22 + 0.05 * seam, pull);
  b.to(C.hr, 0.07 * swing, pull); b.to(C.cr, -0.1 * swing, pull); b.to(C.cw, 0.16 * swing, pull);
  b.to(C.np, -0.02 + 0.1 * seam, pull); b.to(C.nw, 0.35 * sin(now * 3.4 + own * 4), pull); b.to(C.nr, 0.1 * swing, pull);
}

/** `t` from 0, lying, to 1, on their feet. */
export function rising(b: Posing, t: number, back: boolean): void {
  const { f, size, tall } = b;
  const { sin } = Math;
  const lie = 0.155 * size;
  const up = step(back ? 0.5 : 0.18, 1, t), over = step(0.36, 0.68, t);
  if (back) {
    b.to(C.hy, lerp(lie, tall - 0.02, up)); b.to(C.hz, lerp(-0.3 * size, 0, over));
    b.to(C.hp, lerp(lerp(-PI / 2 + 0.05, 0, step(0.02, 0.46, t)), lerp(0.7, 0.04, step(0.68, 1, t)), step(0.4, 0.66, t)));
    const elbow = swell(t, 0, 0.2, 0.38, 0.58);
    b.to(C.cp, lerp(0.06, 0.4, step(0, 0.25, t)) * (1 - 0.8 * step(0.7, 1, t)) + 0.1 * elbow); b.to(C.cw, 0.5 * elbow); b.to(C.cr, -0.28 * elbow);
    b.to(C.np, lerp(lerp(-1.2, 0.1, step(0, 0.28, t)), 0.36 * (1 - step(0.75, 1, t)), over));
  } else {
    b.to(C.hy, lerp(lie, tall - 0.02, up)); b.to(C.hz, lerp(0.02, 0, up) * size);
    b.to(C.hp, lerp(lerp(PI / 2 - 0.05, 0.95, step(0, 0.4, t)), 0.04, step(0.45, 1, t)));
    b.to(C.cp, lerp(-0.1, 0.3, step(0, 0.5, t)) * (1 - 0.8 * step(0.7, 1, t))); b.to(C.np, lerp(0.9, 0.1, step(0, 0.8, t)));
  }
  b.to(C.hr, 0.1 * sin(up * PI));
  for (const s of [0, 1]) {
    const side = s ? -1 : 1;
    const under = step(s ? 0.34 : 0.04, s ? 0.94 : 0.6, t);
    if (back) {
      b.foot(s, side * (f.ankle[0] + 0.03 * (1 - under)), f.ankle[1] + (0.05 * sin(under * PI)) * size, lerp(0.22, s ? -0.06 : 0.07, under) * size, lerp(-0.2, s ? 0.35 * (1 - step(0.85, 1, t)) : 0, under));
      const push = 1 - (s ? step(0.58, 0.84, t) : step(0.42, 0.62, t));
      // Off the floor, to the knees, and off them again.
      const knee = 1 - step(0.78, 1, t);
      b.reach(s, side * lerp(lerp(0.33, 0.19, knee), 0.34, push) * size, lerp(lerp(tall - 0.04, f.knee[1] + 0.17 * size, knee), 0.06 * size, push), lerp(lerp(0.06, 0.2, knee), lerp(-0.36, -0.24, step(0.1, 0.5, t)), push) * size);
      b.lay(s, push, -0.15, -0.6);
    } else {
      b.foot(s, side * (f.ankle[0] + 0.04 * (1 - under)), f.ankle[1] + 0.06 * sin(under * PI) * size, lerp(-0.48, s ? -0.06 : 0.07, under) * size, lerp(1.35, s ? 0.35 * (1 - step(0.85, 1, t)) : 0, under));
      const on = 1 - step(s ? 0.55 : 0.42, s ? 0.9 : 0.78, t);
      b.reach(s, side * 0.27 * size, lerp(tall - 0.02, 0.05 * size, on), lerp(0.12, 0.4, on) * size);
      b.lay(s, on, 0, 0.15);
    }
    b.grip(s, 0.25); b.elbow(s, 0.8);
  }
}

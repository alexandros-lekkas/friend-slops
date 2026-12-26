/** Big wins and big losses. Winning comes six ways, losing three, and everybody has theirs (manners.ts). `t` is seconds since it began. */
import type { Doing } from './acts';
import type { Posing } from './posing';
import { C, clamp, lerp, step, swell } from './row';

const { cos, max, PI, sin } = Math;
const other = (s: number) => (s ? -1 : 1);

/** Down before it and down after it: how high the body is during a jump that leaves the floor at `from`. */
function jump(b: Posing, t: number, from: number, long: number, high: number): void {
  const u = clamp((t - from) / long, 0, 1), up = 4 * u * (1 - u) * high;
  const low = swell(t, from - 0.17, from - 0.05, from - 0.02, from + 0.07) + 0.85 * swell(t, from + long - 0.03, from + long + 0.06, from + long + 0.09, from + long + 0.3);
  b.add(C.hy, (up - 0.1 * low) * b.size); b.add(C.hp, 0.16 * low); b.add(C.cp, 0.14 * low); b.add(C.np, -0.12 * low);
  if (b.phase || up <= 0) return;
  for (const s of [0, 1]) {
    // The feet leave last, are drawn up, and are down again first.
    b.w[C.ankle + s * 3 + 1] += (max(0, up - 0.02) + 0.3 * up * (s ? 1 : 0.75)) * b.size;
    b.w[C.ankle + s * 3 + 2] -= 0.35 * up * b.size;
    b.w[C.toe + s] += up * 3.2;
  }
}

/** Off the table's edge and upright: nobody is glad bent over their chips. */
function sitUp(b: Posing, seated: boolean, k: number): void {
  if (seated) { b.add(C.hp, -0.15 * k); b.add(C.cp, -0.12 * k); b.add(C.hz, -0.03 * b.size * k); }
}

/** Both arms up and apart: seen from the other end of the room. `side` 0 the left one. */
function aloft(b: Posing, s: number, k: number, wide = 0.45, low = 0, sway = 0): void {
  const { size, f } = b;
  b.hand(s, (other(s) * wide + sway) * size, f.neck + (0.42 - low) * size, (0.05 + 0.25 * low) * size, k);
}

export const GLAD: ((b: Posing, d: Doing) => void)[] = [
  // Up in the air, three times, arms and all, each time a little lower.
  (b, { t, seated }) => {
    const { size, f } = b, load = swell(t, 0, 0.12, 0.14, 0.26), k = swell(t, 0.14, 0.3, 2.2, 2.75);
    // On a stool the arms do the jumping.
    const pump = seated ? (0.5 - 0.5 * cos((t - 0.36) * 2 * PI / 0.46)) * swell(t, 0.36, 0.5, 1.8, 2) * lerp(1, 0.55, step(0.4, 1.9, t)) : 0;
    if (seated) { b.add(C.hy, 0.08 * (1 - pump) * k * size); b.add(C.hp, 0.14 * load); b.add(C.np, 0.16 * pump); sitUp(b, seated, k); }
    else { jump(b, t, 0.18, 0.46, 0.3); jump(b, t, 0.84, 0.4, 0.21); jump(b, t, 1.42, 0.32, 0.12); }
    const wave = sin(t * 9) * swell(t, 1.6, 1.75, 2.1, 2.5);
    b.add(C.cp, 0.16 * load - 0.17 * k); b.add(C.np, 0.12 * load - 0.3 * k); b.add(C.cr, 0.1 * wave); b.add(C.hr, -0.06 * wave);
    for (const s of [0, 1]) {
      b.hand(s, other(s) * 0.33 * size, f.waist - 0.02 * size, -0.16 * size, load); b.elbow(s, 1.2, load);
      const late = swell(t, 0.17 + 0.05 * s, 0.33 + 0.05 * s, 2.2, 2.7);
      aloft(b, s, late, 0.46, 0.36 * pump, 0.08 * wave);
      b.grip(s, 1.35, max(load, late)); b.elbow(s, 1.1 - 0.5 * pump, late);
    }
  },
  // Fists go down twice, from the knees, and then a leap with everything thrown open: here I am.
  (b, { t, seated }) => {
    const { size, f } = b;
    const pull = swell(t, 0, 0.16, 0.2, 0.34) + swell(t, 0.42, 0.58, 0.62, 0.78), rise = swell(t, 0.02, 0.12, 0.8, 0.95), open = swell(t, 0.82, 1, 2.2, 2.75);
    const nod = sin(t * 6.4) * swell(t, 1.4, 1.55, 2, 2.3);
    if (seated) b.add(C.hy, 0.08 * swell(t, 0.84, 0.98, 1.05, 1.25) * size); else jump(b, t, 0.86, 0.44, 0.26);
    b.add(C.hy, seated ? 0 : -0.13 * size * pull); b.add(C.hp, 0.18 * pull - 0.06 * open); b.add(C.cp, 0.34 * pull - 0.26 * open);
    b.add(C.np, 0.22 * pull - 0.24 * open + 0.09 * nod); b.add(C.cw, 0.28 * sin(t * 2.4) * open); b.add(C.hr, 0.04 * nod); sitUp(b, seated, open);
    for (const s of [0, 1]) {
      b.hand(s, other(s) * 0.27 * size, f.shoulder[1] + (0.1 - 0.42 * pull) * size, (0.2 - 0.07 * pull) * size, rise); b.elbow(s, 1.3, rise);
      b.hand(s, other(s) * 0.6 * size, f.shoulder[1] + (0.24 + 0.03 * nod) * size, 0.08 * size, open); b.elbow(s, 0.5, open);
      b.lay(s, open, -0.5, -1.1, 1.3);
      b.grip(s, 1.45, rise); b.grip(s, 0.1, open);
    }
  },
  // One arm, straight up, three times, on her toes each time. Then it stays there, and the other hand finds the hip.
  (b, { t, seated, lead }) => {
    const { size, f } = b, k = swell(t, 0.1, 0.24, 2.2, 2.75), side = other(lead), beats = swell(t, 0.1, 0.12, 1.36, 1.5);
    const down = (0.5 - 0.5 * cos((t - 0.24) * 2 * PI / 0.44)) * beats * step(0.24, 0.34, t), load = swell(t, 0, 0.09, 0.11, 0.2);
    const turn = sin((t - 1.4) * 3) * swell(t, 1.4, 1.7, 2.1, 2.5);
    if (seated) b.add(C.hy, 0.07 * (1 - down) * swell(t, 0.1, 0.24, 1.4, 1.8) * size);
    else for (const n of [0, 1, 2]) jump(b, t, 0.16 + 0.44 * n, 0.28, 0.2);
    b.add(C.hx, seated ? 0 : -side * 0.05 * size * k); b.add(C.hr, -side * 0.12 * k); b.add(C.cr, side * (0.26 - 0.2 * down) * k); b.add(C.cp, 0.1 * load + (0.14 * down - 0.12) * k);
    b.add(C.np, (0.2 * down - 0.2) * k); b.add(C.nw, 0.55 * turn); b.add(C.cw, 0.16 * turn); sitUp(b, seated, k);
    b.hand(lead, side * 0.2 * size, f.waist + 0.1 * size, 0.16 * size, load);
    b.hand(lead, side * lerp(0.54, 0.32, down) * size, f.neck + (0.5 - 0.44 * down) * size, (0.04 + 0.16 * down) * size, k); b.grip(lead, 1.45, max(load, k)); b.elbow(lead, 1, k);
    b.hand(1 - lead, -side * 0.235 * size, f.waist + 0.045 * size, 0.045 * size, k); b.elbow(1 - lead, 1.8, k); b.grip(1 - lead, 0.8, k);
  },
  // The strongman: the invisible weight goes up over the head, stays, and then both arms are shown, left and right.
  (b, { t, seated }) => {
    const { size, f } = b, load = swell(t, 0, 0.2, 0.26, 0.42), up = swell(t, 0.26, 0.42, 0.95, 1.15), show = swell(t, 1, 1.16, 2.25, 2.75);
    const which = sin((t - 1.12) * PI / 0.55) * show, shake = 0.012 * sin(t * 47) * up;
    if (seated) b.add(C.hy, 0.07 * up * size); else { b.add(C.hy, -0.17 * load * size); jump(b, t, 0.36, 0.34, 0.15); }
    b.add(C.hp, 0.26 * load); b.add(C.cp, 0.26 * load - 0.16 * up - 0.12 * show); b.add(C.np, 0.2 * load - 0.32 * up - 0.05 * show);
    b.add(C.cw, 0.34 * which); b.add(C.cr, -0.13 * which); b.add(C.hr, 0.05 * which); b.add(C.nw, 0.4 * which); sitUp(b, seated, max(up, show));
    for (const s of [0, 1]) {
      b.hand(s, other(s) * 0.3 * size, f.waist - 0.1 * size, 0.24 * size, load);
      aloft(b, s, up, 0.4 + shake, 0, shake);
      b.hand(s, other(s) * 0.4 * size, f.shoulder[1] + (0.27 + 0.05 * which * other(s)) * size, 0.03 * size, show);
      b.grip(s, 1.45, max(load, up, show)); b.elbow(s, lerp(1.2, 4, show), max(load, up, show));
    }
  },
  // The runner wins a race: knees up on the spot, arms high, and a star at the end.
  (b, { t, seated }) => {
    const { size, f } = b, k = swell(t, 0.05, 0.2, 2.2, 2.75), run = swell(t, 0.08, 0.2, 1.1, 1.24), a = t * 2 * PI / 0.34, star = swell(t, 1.36, 1.5, 1.6, 1.76);
    if (seated) b.add(C.hy, 0.05 * Math.abs(sin(a)) * run * size);
    else {
      b.add(C.hy, 0.05 * Math.abs(sin(a)) * run * size);
      for (const s of [0, 1]) { const knee = max(0, sin(a + s * PI)); b.foot(s, other(s) * 0.1 * size, f.ankle[1] + 0.3 * knee * size, 0.13 * knee * size, 0.5 * knee, run); }
      jump(b, t, 1.32, 0.46, 0.3);
      if (!b.phase) for (const s of [0, 1]) b.w[C.ankle + s * 3] += other(s) * 0.2 * star * size;
    }
    b.add(C.cp, -0.12 * k); b.add(C.np, -0.2 * k); b.add(C.cr, 0.08 * sin(a) * run); b.add(C.hr, -0.05 * sin(a) * run); sitUp(b, seated, k);
    const rock = 0.06 * sin(t * 7) * swell(t, 1.8, 1.9, 2.2, 2.5);
    for (const s of [0, 1]) {
      const beat = run * (0.5 + 0.5 * sin(a + s * PI));
      aloft(b, s, k, 0.44 + 0.12 * star, 0.24 * beat, rock);
      b.grip(s, lerp(1.4, 0.05, star), k); b.elbow(s, 1, k);
    }
  },
  // The singer takes it as applause: both arms sweep up, hips from side to side, and a deep bow.
  (b, { t, seated }) => {
    const { size, f } = b, sweep = step(0.08, 0.5, t), k = swell(t, 0.06, 0.24, 1.36, 1.56), bow = swell(t, 1.42, 1.8, 2.1, 2.7), hips = sin((t - 0.2) * PI / 0.36) * swell(t, 0.2, 0.4, 1.2, 1.45);
    if (seated) b.add(C.hy, 0.05 * k * size); else { jump(b, t, 0.16, 0.34, 0.14); b.add(C.hx, 0.1 * hips * size); b.add(C.hy, -0.02 * Math.abs(hips) * size); }
    b.add(C.hr, 0.16 * hips); b.add(C.cr, -0.24 * hips); b.add(C.nr, 0.06 * hips); b.add(C.cp, -0.17 * k + (seated ? 0.12 : 0.42) * bow); b.add(C.hp, (seated ? 0.02 : 0.5) * bow); b.add(C.hz, seated ? 0 : -0.08 * bow * size); b.add(C.np, -0.22 * k + 0.35 * bow); sitUp(b, seated, k);
    for (const s of [0, 1]) {
      b.hand(s, other(s) * lerp(0.3, 0.52, sweep) * size, lerp(f.waist, f.neck + 0.36 * size, sweep), lerp(0.3, 0.04, sweep) * size, k);
      b.lay(s, k, -1.1, -0.9, 0.9); b.grip(s, 0.05, max(k, bow)); b.elbow(s, 0.8, max(k, bow));
      // One hand on the heart, the other far out.
      if (s) b.hand(s, -0.04 * size, f.shoulder[1] - 0.12 * size, 0.22 * size, bow); else b.hand(s, 0.56 * size, f.shoulder[1] - 0.02 * size, -0.02 * size, bow);
      if (s) b.lay(s, bow, 0, 1.2, 0.2);
    }
  },
];

export const SORRY: ((b: Posing, d: Doing) => void)[] = [
  // First the ceiling, then the hands.
  (b, { t, seated, table, lead }) => {
    const { size, f } = b;
    const up = swell(t, 0, 0.22, 0.42, 0.62), k = swell(t, 0.42, 0.72, 2.2, 2.8);
    b.add(C.np, -0.42 * up + (seated ? 0.4 : 0.5) * k); b.add(C.cp, -0.12 * up + (table ? 0.2 : 0.2) * k); b.add(C.hp, (table ? 0.12 : 0.05) * k);
    b.add(C.hy, seated ? 0 : (0.01 * up - 0.03 * k) * size);
    b.add(C.nw, 0.17 * swell(t, 0.9, 1.05, 1.9, 2.2) * sin(t * 6.3));
    if (seated) {
      for (const s of [0, 1]) {
        b.hand(s, other(s) * 0.135 * size, f.neck + 0.06 * size, 0.235 * size, k);
        b.lay(s, k, -1.35, 0.35, 0.5); b.grip(s, 0.35, k); b.elbow(s, 0.75, k);
      }
    } else {
      b.hand(lead, other(lead) * 0.065 * size, f.neck + 0.13 * size, 0.275 * size, k);
      b.lay(lead, k, -1.25, 0.8, 0.35); b.grip(lead, 0.3, k); b.elbow(lead, 0.5, k);
      b.hand(1 - lead, -other(lead) * 0.21 * size, f.waist + 0.05 * size, 0.07 * size, k); b.elbow(1 - lead, 1.6, k);
    }
  },
  // The air goes out of them. Arms hang like wet towels, and then they pull themselves up again.
  (b, { t, seated, table }) => {
    const { size, f } = b, breath = swell(t, 0, 0.25, 0.3, 0.5), k = swell(t, 0.3, 0.78, 2, 2.8), sway = sin(t * 3.4) * k;
    b.add(C.cp, -0.1 * breath + (table ? 0.34 : 0.55) * k); b.add(C.hp, (table ? 0.22 : 0.3) * k); b.add(C.np, -0.12 * breath + 0.72 * k);
    b.add(C.hy, (0.015 * breath - (seated ? 0.01 : 0.075) * k) * size); b.add(C.hz, seated ? 0 : -0.06 * size * k); b.add(C.cr, 0.04 * sway); b.add(C.nr, 0.08 * sway);
    if (table) return;
    for (const s of [0, 1]) {
      b.hand(s, (other(s) * 0.2 + 0.03 * sin(t * 3.4 - 0.7)) * size, f.waist - 0.02 * size, 0.27 * size, seated ? 0 : k);
      b.grip(s, 0.15, k); b.elbow(s, 0.4, k);
    }
  },
  // Both hands on the head. They look at what happened, then anywhere else.
  (b, { t, seated }) => {
    const { size, f } = b, k = swell(t, 0.05, 0.32, 1.75, 2.15), drop = swell(t, 1.75, 2.1, 2.4, 2.8), away = swell(t, 0.75, 1, 1.45, 1.8);
    b.add(C.cp, -0.16 * k + 0.2 * drop); b.add(C.np, -0.22 * k + 0.12 * away + 0.36 * drop); b.add(C.nw, 0.75 * away - 0.1 * sin(t * 8) * drop); b.add(C.cw, 0.3 * away);
    b.add(C.hp, -0.04 * k + 0.05 * drop); b.add(C.hy, seated ? 0 : (-0.02 * k - 0.035 * drop) * size);
    for (const s of [0, 1]) {
      b.hand(s, other(s) * 0.25 * size, f.neck + (0.3 + 0.01 * sin(t * 5)) * size, -0.03 * size, k);
      b.lay(s, k, -0.2, 1.35, -0.3); b.grip(s, 0.6, k); b.elbow(s, 3.4, k);
    }
  },
];

/** Somebody else's luck: slow claps, hands low. */
export function clapping(b: Posing, { t, own }: Doing): void {
  const { size, f } = b, k = swell(t, 0, 0.25, 1.75, 2.2), beat = 0.42 + 0.08 * own, u = ((t - 0.25) / beat) % 1;
  const gap = t < 0.25 ? 0.6 : u < 0.22 ? step(0.22, 0, u) * 0.7 : 0.7 * step(0.3, 0.95, u);
  b.add(C.np, 0.05 * k + 0.05 * k * cos(u * 2 * PI)); b.add(C.cp, 0.02 * k); b.add(C.nr, 0.08 * k * other(own > 0.5 ? 1 : 0));
  for (const s of [0, 1]) {
    b.hand(s, other(s) * (0.055 + 0.2 * gap) * size, f.waist + (0.24 + (s ? 0 : 0.02) + 0.03 * gap) * size, lerp(0.31, 0.28, gap) * size, k);
    b.lay(s, k, -0.45, 0.25, 1.35); b.grip(s, 0.1, k); b.elbow(s, 0.9, k);
  }
}

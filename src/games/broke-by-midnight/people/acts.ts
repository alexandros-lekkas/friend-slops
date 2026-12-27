/** Things people do once: a shove, a throw, a bet, being glad or sorry. `t` is seconds since it began, `lead` the hand they use. */
import { accuse } from '../games/liars/call';
import { clapping, GLAD, SORRY } from './luck';
import type { Rest } from './seats';
import type { Manner } from './manners';
import type { Posing } from './posing';
import { beat, C, step, swell } from './row';

const { PI, sin } = Math;

export type Act = 'accuse' | 'shove' | 'throw' | 'roll' | 'bet' | 'cheer' | 'win' | 'sulk' | 'shrug' | 'clap' | 'hit' | 'check' | 'allin' | 'fold' | 'show' | 'rake' | 'lose';
export interface Doing { t: number; seated: boolean; lead: number; own: number; /** Hands have something to lie on. */ table?: Rest; manner: Manner }

/** Seconds each of them takes. */
export const LASTS: Record<Act, number> = { accuse: 1, shove: 0.62, throw: 0.85, roll: 0.95, bet: 0.85, cheer: 1.6, win: 2.8, sulk: 2.85, shrug: 1.15, clap: 2.25, hit: 0.5, check: 0.66, allin: 1.16, fold: 0.78, show: 0.85, rake: 1.68, lose: 2.1 };

/** Seconds, then hips ahead and pitch, chest pitch and yaw, and the wrist: out, up from the neck, ahead. For the right hand. */
const THROW = [
  [0, 0, 0, 0, -0.2, 0.26, -0.2, 0.05],
  [0.09, -0.08, -0.12, -0.18, -0.85, 0.34, 0.2, -0.2],
  [0.16, 0.03, 0.02, 0.02, -0.1, 0.24, 0.24, 0.2],
  [0.21, 0.1, 0.14, 0.16, 0.5, 0.08, 0, 0.46],
  [0.33, 0.11, 0.2, 0.26, 0.68, -0.12, -0.42, 0.34],
  [0.6, 0.05, 0.08, 0.12, 0.3, 0.02, -0.5, 0.22],
  [0.85, 0, 0, 0, 0, 0.24, -0.56, 0.06],
];
/** The same for dice: a shaken fist, then out low over the table. */
const ROLL = [
  [0, 0, 0, 0, 0, 0.2, -0.3, 0.26],
  [0.36, -0.02, -0.02, -0.03, -0.35, 0.3, -0.24, 0.12],
  [0.5, 0.06, 0.1, 0.12, 0.25, 0.1, -0.3, 0.44],
  [0.66, 0.05, 0.1, 0.1, 0.3, 0.06, -0.26, 0.42],
  [0.95, 0, 0, 0, 0, 0.2, -0.4, 0.26],
];

/** Where the feet go for it: ahead, left then right. */
export function stance(act: Act | undefined, d: Doing, stand: number[], size: number): void {
  stand[0] = stand[1] = 0;
  if (d.seated || !act) return;
  const lead = act === 'shove' && d.t < 0.36 ? 0.22 : (act === 'throw' && d.t < 0.6) ? 0.2 : 0;
  if (!lead) return;
  stand[1 - d.lead] = lead * size;
  stand[d.lead] = -0.1 * size;
}

// The left hand owns the hole cards. First lift the wrist, then turn the pair onto
// the felt, or flick them away face down. The table takes over at 0.4 seconds.
function layDown(b: Posing, { t, table }: Doing, show: boolean): void {
  if (!table) return;
  const k = swell(t, 0, 0.13, 0.41, 0.76), out = step(0.08, show ? 0.39 : 0.26, t);
  b.add(C.hp, k * 0.09); b.add(C.cp, k * 0.12); b.add(C.cw, -0.17 * k);
  b.palm(0, 0.155 - out * 0.08, table.high + 0.17 - out * 0.115, 0.357 + 0.138 * out, k, -0.4 + 0.5 * out, 0.44, 1.2 + (show ? 1.45 : -1.05) * out);
  b.grip(0, 0.74 * (1 - step(0.17, 0.3, t)), k);
}

export const ACTS: Record<Act, (b: Posing, d: Doing) => void> = {
  accuse,
  // Both palms, and the weight behind them. It has already landed when others see it, so there is no swing back.
  shove(b, { t }) {
    const k = step(0, 0.06, t) * (1 - step(0.2, 0.6, t)), { size, f } = b;
    b.add(C.hz, 0.11 * size * k); b.add(C.hy, -0.045 * size * k); b.add(C.hp, 0.2 * k); b.add(C.cp, 0.14 * k); b.to(C.np, 0.05, k);
    for (const s of [0, 1]) {
      b.hand(s, (s ? -1 : 1) * 0.15 * size, f.shoulder[1] + 0.09 * size, 0.47 * size, k);
      b.lay(s, k, -1.25, 0.12);
      b.grip(s, 0.05, k); b.elbow(s, 0.9, k);
    }
  },
  throw: (b, d) => sling(b, d, THROW, 1),
  roll(b, d) {
    sling(b, d, ROLL, 1);
    const shake = swell(d.t, 0.02, 0.08, 0.28, 0.36) * 0.045 * b.size * sin(d.t * 52);
    if (b.phase) b.w[C.wrist + d.lead * 3 + 1] += shake;
    b.grip(d.lead, 1.35, 1 - step(0.42, 0.5, d.t));
  },
  // Chips go out over the edge and stay there.
  check(b, { t, table }) {
    if (!table) return;
    const k = swell(t, 0, 0.1, 0.48, 0.66);
    const tap = swell(t, 0, 0.11, 0.12, 0.185) + swell(t, 0.22, 0.32, 0.33, 0.4);
    b.add(C.np, 0.09 * (k - tap));
    b.palm(1, -0.17, table.high + 0.042 + 0.08 * tap, table.ahead + 0.036, k, 0.22 - 0.5 * tap, 0.22, 0.45);
    b.grip(1, 0.91, k);
  },
  fold: (b, d) => layDown(b, d, false),
  show: (b, d) => layDown(b, d, true),
  allin(b, { t, table, own }) {
    if (!table) return;
    const load = swell(t, 0, 0.19, 0.23, 0.42), shove = swell(t, 0.21, 0.49, 0.66, 1.16);
    const wind = swell(t, 0.14, 0.42, 0.58, 1.07);
    b.add(C.hp, 0.24 * shove - 0.09 * load); b.add(C.cp, 0.21 * wind);
    b.add(C.cw, (0.23 + own * 0.12) * wind - 0.19 * load); b.add(C.np, -0.15 * shove);
    b.palm(1, -0.29, table.high + 0.105, 0.28, load, 0, 0.62, 1.4);
    b.palm(1, -0.058, table.high + 0.074, table.ahead + 0.22, shove, 0.08, 0.7, 1.44);
    b.grip(1, 0.12, shove); b.elbow(1, 1.75, load);
  },
  rake(b, { t, table }) {
    if (!table) return;
    const k = swell(t, 0.08, 0.48, 1.05, 1.61), pull = step(0.58, 1.06, t);
    b.add(C.hp, k * (0.32 - 0.43 * pull)); b.add(C.cp, 0.25 * k * (1 - pull));
    b.add(C.np, k * (0.08 - 0.23 * pull));
    for (const i of [0, 1]) {
      const cup = step(0.36, 0.68, t);
      b.palm(i, (i ? -1 : 1) * (0.31 - 0.2 * cup), table.high + 0.08, table.ahead + 0.205 - 0.255 * pull, k, 0.21, 0.34 + 0.74 * cup, 1.18);
      b.grip(i, 0.68 * cup, k); b.elbow(i, 1.46, k);
    }
  },
  lose(b, { t }) {
    const sink = swell(t, 0.04, 0.48, 1.35, 2.1);
    b.add(C.hz, -0.085 * sink); b.add(C.hy, -0.049 * sink); b.add(C.hp, -0.21 * sink);
    b.add(C.cp, 0.1 * sink); b.add(C.np, 0.31 * sink); b.add(C.nr, 0.16 * sink);
  },
  bet(b, { t, lead, seated, table }) {
    // Gathered in, pushed out with the shoulder behind it, let go, and back a little too far.
    const { size, w } = b, side = lead ? -1 : 1, load = swell(t, 0, 0.12, 0.14, 0.26), k = swell(t, 0.12, 0.3, 0.44, 0.85);
    const shoulder = swell(t, 0.06, 0.245, 0.415, 0.78);
    b.add(C.hp, -0.05 * load + 0.17 * k); b.add(C.cp, -0.05 * load + 0.17 * shoulder);
    b.add(C.cw, side * (0.14 * load - 0.36 * shoulder)); b.add(C.cr, side * 0.07 * shoulder);
    b.add(C.np, 0.1 * k);
    if (!b.phase) return;
    // A bet starts from the cards or the rail, but it always comes down to the felt.
    if (table) {
      b.elbow(lead, 1.68, load);
      b.palm(lead, side * 0.21, table.high + 0.13, 0.28, load, 0.08, 0.15);
      const lift = 0.09 * step(0.34, 0.18, t);
      b.palm(lead, side * 0.18, table.high + 0.075 + lift, table.ahead + 0.09, k, 0.1, 0.1);
      b.grip(lead, 0.95 - 0.85 * step(0.32, 0.4, t), Math.max(load, k));
      return;
    }
    const [out, up, on] = [0.1, seated ? 0.22 : 0.3, 0.36];
    const h = C.wrist + lead * 3;
    b.hand(lead, side * 0.14 * size, w[h + 1] + 0.07 * size, w[h + 2] - 0.09 * size, load);
    b.hand(lead, side * out * size, w[h + 1] + (up + 0.07 * sin(PI * step(0.1, 0.55, t))) * size, w[h + 2] + on * size, k);
    b.lay(lead, k, 0.15 - 0.35 * step(0.34, 0.44, t), 0.1);
    b.grip(lead, 0.95 - 0.85 * step(0.32, 0.4, t), Math.max(load, k));
  },
  // Somebody who does not show much: a fist comes down twice, and that is it.
  cheer(b, { t, lead, own, seated }) {
    const k = swell(t, 0, 0.16, 1.05, 1.5), { size, f } = b, side = lead ? -1 : 1;
    const pump = 0.5 + 0.5 * Math.cos(t * 2 * PI / 0.44);
    b.add(C.cp, (-0.08 + 0.1 * (1 - pump)) * k); b.add(C.np, (-0.1 + 0.16 * (1 - pump)) * k); b.add(C.hp, 0.03 * k);
    b.add(C.cw, -side * 0.14 * k);
    if (!seated) b.add(C.hy, -0.03 * size * (1 - pump) * k);
    b.hand(lead, side * (0.25 + 0.02 * own) * size, f.neck - (0.12 + 0.2 * (1 - pump)) * size, (0.2 + 0.06 * pump) * size, k);
    b.grip(lead, 1.45, k); b.elbow(lead, 0.45, k);
  },
  win: (b, d) => GLAD[d.manner.glad](b, d),
  sulk: (b, d) => SORRY[d.manner.sorry](b, d),
  clap: clapping,
  // Small losses are not worth a word: palms up, head to one side.
  shrug(b, { t, table, own }) {
    const k = swell(t, 0.05, 0.26, 0.62, 1.05), { size, f, w } = b;
    b.add(C.nw, 0.2 * swell(t, 0, 0.15, 0.6, 0.95) * sin(t * 13)); b.add(C.nr, (own > 0.5 ? 0.16 : -0.16) * k); b.add(C.cp, -0.05 * k);
    if (b.phase) for (const s of [0, 1]) {
      const h = C.wrist + s * 3, side = s ? -1 : 1;
      if (table) b.hand(s, w[h] + side * 0.1 * size, w[h + 1] + 0.1 * size, w[h + 2] - 0.05 * size, k);
      else b.hand(s, side * 0.37 * size, f.waist + 0.2 * size, 0.19 * size, k);
      b.lay(s, k, -0.15, -0.75, 2.5); b.grip(s, 0.15, k); b.elbow(s, 0.25, k);
    }
  },
  hit(b, { t }) {
    const k = swell(t, 0, 0.05, 0.1, 0.5);
    b.add(C.cp, -0.24 * k); b.add(C.np, -0.3 * k); b.add(C.hz, -0.05 * b.size * k);
  },
};

function sling(b: Posing, { t, lead, seated }: Doing, line: number[][], k: number): void {
  const side = lead ? 1 : -1, { size, f } = b;
  const at = (n: number) => beat(line, t, n);
  const on = k * (1 - step(line[line.length - 1][0] - 0.3, line[line.length - 1][0], t));
  if (!seated) { b.add(C.hz, at(1) * size * on); b.add(C.hy, -0.03 * size * on); }
  b.add(C.hp, at(2) * on); b.add(C.cp, at(3) * on); b.add(C.cw, side * at(4) * 0.7 * on); b.add(C.hw, side * at(4) * (seated ? 0.05 : 0.3) * on);
  b.hand(lead, -side * at(5) * size, f.neck + at(6) * size, at(7) * size, on);
  b.elbow(lead, 1.1, on);
  // The other arm goes against it.
  b.hand(1 - lead, side * (0.3 - 0.12 * at(4)) * size, f.neck - (0.34 + 0.15 * at(4)) * size, (0.2 - 0.3 * at(4)) * size, seated ? 0 : on * 0.8);
  b.grip(lead, 0.95 - 0.8 * step(0.14, 0.2, t), on);
}

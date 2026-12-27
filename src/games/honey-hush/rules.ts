import { hypot } from '../../sim/exact';
import { RUNS, TICK } from '../../sim/stride';
import { around, goTo, personality, type Circle, type Point } from '../party/bots';
import { chance, walking, type Field, type Runner } from '../party/walking';

export const ROUND = 90;
/** Beyond this line the bear does not look, and what you carry is yours. */
export const HOME = 4.2;
export const POTS = [-3.2, 3.2];
export const BIG: Point = { x: 0, z: -3.9 };
export const BIG_WORTH = 5;
const REACH = 1.75, STIR = 1.25;
/** Seconds between two shoves. */
export const REST = 2.5;

/** What happens to whoever it catches, in seconds: up to its face, a good lick, through the air, head in the snow. */
export const LICK = { up: 0.4, fly: 1.75, land: 2.6, out: 3.5 };
/** Both paws full: the others are blown out of the cave. */
export const ROAR = { up: 0, fly: 0.15, land: 1.05, out: 1.95 };

export type Phase = 'sleep' | 'stir' | 'watch' | 'settle';
export interface Pocket {
  honey: number; big: boolean; bank: number; scoop: number;
  flight: number; paw: -1 | 0 | 1; fromX: number; fromZ: number;
  /** Stumbling until then, that way. */
  bump: number; bumpX: number; bumpZ: number; rest: number; shoved: number;
}
export interface Drop { x: number; z: number; at: number; big: boolean }
export interface HoneyState {
  phase: Phase; until: number; since: number; cycle: number; pockets: Pocket[]; drops: Drop[];
  /** When the pot between its paws is there again. */
  bigAt: number;
  /** Drawn anew every round: who starts where, who goes first and what the bots are like. */
  luck: number;
}
export type HoneyWorld = Field<HoneyState>;
export type Action = { k: 'shove' };
export type Event = { k: 'snore' | 'snort' | 'heart' | 'stir' | 'watch' | 'doze' | 'grab' | 'lick' | 'roar' | 'fling' | 'plop' | 'scoop' | 'big' | 'bank' | 'shove' | 'miss' | 'drop'; seat?: number };

const fresh = (): Pocket => ({ honey: 0, big: false, bank: 0, scoop: 0, flight: -10, paw: -1, fromX: 0, fromZ: 0, bump: -10, bumpX: 0, bumpZ: 0, rest: 0, shoved: -10 });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const far = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z);
const trip = (bag: Pocket) => bag.paw < 0 ? ROAR : LICK;
export const caught = (w: HoneyWorld, seat: number) => w.clock - w.state.pockets[seat].flight < trip(w.state.pockets[seat]).out;
/** Everybody in one row, so nobody is nearer to the cave: the first four in the middle, the others outside them. By lot, never by who joined first. */
export const slot = (seat: number, luck: number) => seat - seat % 4 + (seat + luck) % 4;
const row = (n: number) => (n % 2 ? 1 : -1) * (Math.floor(n / 2) + 0.5) * 1.35;
export const landing = (seat: number, luck: number): Point => ({ x: row(slot(seat, luck)), z: 6.9 });
/** Now and then it opens one eye and goes back to sleep. */
export const bluff = (cycle: number) => cycle % 4 === 2;

/** The way through the air. Host, guest and picture all ask here. */
export function carried(bag: Pocket, seat: number, clock: number, luck: number) {
  const t = clock - bag.flight, way = trip(bag), end = landing(seat, luck);
  const face = bag.paw < 0 ? { x: bag.fromX, y: 0, z: bag.fromZ } : { x: bag.paw ? 1.25 : -1.25, y: 2.05, z: -3.5 };
  if (t < way.fly) {
    const k = way.up ? clamp(t / way.up, 0, 1) : 1, e = k * k * (3 - 2 * k);
    return { x: bag.fromX + (face.x - bag.fromX) * e, y: face.y * e, z: bag.fromZ + (face.z - bag.fromZ) * e, stage: 'held' as const, t };
  }
  const k = clamp((t - way.fly) / (way.land - way.fly), 0, 1);
  return { x: face.x + (end.x - face.x) * k, y: face.y * (1 - k) + 13 * k * (1 - k), z: face.z + (end.z - face.z) * k, stage: k < 1 ? 'air' as const : 'snow' as const, t: t - way.land };
}

function place(p: Runner, w: HoneyWorld): boolean {
  const bag = w.state.pockets[p.id];
  if (!bag || !caught(w, p.id)) return false;
  const { x, y, z } = carried(bag, p.id, w.clock, w.state.luck);
  p.x = x; p.y = y; p.z = z;
  p.vx = p.vy = p.vz = 0;
  p.grounded = y <= 0;
  return true;
}

function shove(w: HoneyWorld, seat: number, events: Event[]): void {
  const p = w.players[seat], s = w.state, bag = s.pockets[seat];
  if (!p?.here || !bag || !w.clock || w.clock >= ROUND || caught(w, seat) || bag.rest > w.clock) return;
  bag.rest = w.clock + REST;
  bag.shoved = w.clock;
  const pal = w.players.filter((q) => q.here && q.id !== seat && !caught(w, q.id) && far(p, q) < REACH)
    .sort((a, b) => far(p, a) - far(p, b) || a.id - b.id)[0];
  if (!pal) {
    // Into thin air: you stumble yourself, and the bear may be looking.
    const v = hypot(p.vx, p.vz), back = v < 0.1;
    Object.assign(bag, { bump: w.clock + 0.22, bumpX: back ? 0 : p.vx / v, bumpZ: back ? 1 : p.vz / v });
    events.push({ k: 'miss', seat });
    return;
  }
  const other = s.pockets[pal.id], d = far(p, pal);
  Object.assign(other, { bump: w.clock + 0.34, bumpX: d < 0.05 ? 0 : (pal.x - p.x) / d, bumpZ: d < 0.05 ? 1 : (pal.z - p.z) / d, scoop: 0 });
  pal.vx = other.bumpX * 6.5; pal.vz = other.bumpZ * 6.5;
  events.push({ k: 'shove', seat: pal.id });
  if (!other.big && !other.honey) return;
  // It lands between the two of you.
  s.drops.push({ x: (pal.x * 2 + p.x) / 3, z: Math.min(HOME - 0.3, (pal.z * 2 + p.z) / 3), at: w.clock, big: other.big });
  if (other.big) other.big = false; else other.honey--;
  if (s.phase === 'sleep') s.until -= 0.8;
  events.push({ k: 'drop', seat: pal.id });
}

/** Where the bear lies, for bots to walk round each other and the big pot. */
const NOSE: Circle = { ...BIG, radius: 0.5 };
/** The same luck for a bot and a nap in every browser. */
const luck = (p: Runner, w: HoneyWorld, salt = 0) => personality(w.state.luck * 31 + p.id * 97 + w.state.cycle * 13 + salt).taunt;

export const honey = walking<HoneyState, Action, Event>({
  create: () => ({ phase: 'sleep', until: 6, since: 0, cycle: 0, pockets: [], drops: [], bigAt: 0, luck: chance(1e6) }),
  bots: 4,
  spawn(p, w) {
    p.x = row(slot(p.id, w.state.luck)); p.z = 5.3;
    w.state.pockets[p.id] ??= fresh();
  },
  fence(p, w) {
    if (place(p, w)) return;
    const bag = w.state.pockets[p.id];
    if (bag && w.clock < bag.bump) { p.vx = bag.bumpX * 6.5; p.vz = bag.bumpZ * 6.5; }
    else if (bag?.big) {
      const v = hypot(p.vx, p.vz);
      if (v > 3.1) { p.vx *= 3.1 / v; p.vz *= 3.1 / v; }
    }
    p.x = clamp(p.x, -5.6, 5.6); p.z = clamp(p.z, Math.abs(p.x) < 2 ? -4.35 : -4.9, 7.8);
  },
  bot(p, w) {
    const s = w.state, bag = s.pockets[p.id], inside = p.z < HOME, at = slot(p.id, s.luck);
    if (caught(w, p.id) || w.clock < 0.4 + luck(p, w, 1) * 1.05) return {};
    // Some stop late. That is how a newcomer learns what the bear does.
    const warned = s.phase === 'stir' ? w.clock - s.since : s.phase === 'watch' ? STIR + w.clock - s.since : -1;
    if (inside ? warned > (luck(p, w) < 0.45 ? STIR + 0.5 : 0.25 + luck(p, w, 5) * 0.6) : warned >= 0) return {};
    if (s.phase === 'settle' && inside) return {};
    const loot = bag.big || bag.honey >= 3 || bag.honey > 0 && luck(p, w, 3) < 0.3;
    const drop = s.drops.find((d) => far(d, p) < 2.5 && w.clock - d.at > 0.4);
    const brave = w.clock >= s.bigAt && !bag.honey && luck(p, w, 9) < 0.35;
    const goal = loot ? { x: p.x * 0.8, z: 5.4 } : drop && !bag.big ? drop : brave ? BIG : { x: POTS[at % 2] + (at % 4 < 2 ? -0.45 : 0.45), z: -4.3 };
    return { ...(brave || loot ? goTo(p, goal, 0.25) : around(p, goal, [NOSE], 0.4, at % 2 ? 1 : -1)), ...(far(p, goal) < 0.25 && { mx: 0, mz: 0 }), sprint: !!loot && luck(p, w, 4) < 0.35 };
  },
  valid: (a) => !!a && typeof a === 'object' && a.k === 'shove',
  act: (w, seat, _a, events) => shove(w, seat, events),
  step(w, events) {
    if (w.clock >= ROUND) return;
    const s = w.state, before = w.clock - TICK;
    const every = (n: number) => Math.floor(w.clock / n) > Math.floor(before / n);
    const passed = (t: number) => before < t && w.clock >= t;
    const next = (phase: Phase, seconds: number) => { s.phase = phase; s.since = w.clock; s.until = w.clock + seconds; };
    if (s.phase === 'sleep' && (before <= 0 || every(3.6))) events.push({ k: 'snore' });
    if (s.phase !== 'sleep' && s.phase !== 'settle' && every(0.6)) events.push({ k: 'heart' });
    if (w.clock >= s.until) {
      if (s.phase === 'sleep') { next('stir', STIR); events.push({ k: 'stir' }); }
      else if (s.phase === 'stir' && !bluff(s.cycle)) { next('watch', 2.3); events.push({ k: 'watch' }); }
      else if (s.phase === 'settle') { s.cycle++; next('sleep', 5.8 - 2 * w.clock / ROUND + s.cycle % 3 * 0.6); events.push({ k: 'snore' }); }
      else { next('settle', 0.7); events.push({ k: 'doze' }); }
    }
    let noise = 0;
    const first = (s.luck + s.cycle) % w.players.length;
    for (let i = 0; i < w.players.length; i++) {
      const p = w.players[(first + i) % w.players.length];
      const bag = s.pockets[p.id];
      if (!p.here) continue;
      if (caught(w, p.id)) {
        const way = trip(bag);
        if (bag.paw >= 0 && passed(bag.flight + 0.7)) events.push({ k: 'lick', seat: p.id });
        if (passed(bag.flight + way.fly)) events.push({ k: 'fling', seat: p.id });
        if (passed(bag.flight + way.land)) events.push({ k: 'plop', seat: p.id });
        place(p, w);
        continue;
      }
      if (p.y > 0 && w.clock - bag.flight < trip(bag).out + 0.1) { p.y = p.vy = 0; p.grounded = true; }
      const inside = p.z < HOME, speed = hypot(p.vx, p.vz);
      // A third of a second to stand still once its eyes are open.
      if (s.phase === 'watch' && w.clock - s.since > 0.3 && inside && (speed > 0.6 || p.y > 0.12)) {
        const busy = s.pockets.filter((b) => b !== bag && b.paw >= 0 && w.clock - b.flight < LICK.land).map((b) => b.paw);
        const near = p.x < 0 ? 0 : 1, paw = !busy.includes(near) ? near : !busy.length ? 1 - near as 0 | 1 : -1;
        if (bag.big) s.bigAt = w.clock + 4;
        Object.assign(bag, { flight: w.clock, paw, fromX: p.x, fromZ: p.z, honey: 0, big: false, scoop: 0, bump: -10 });
        s.until = Math.max(s.until, w.clock + trip(bag).fly + 0.3);
        events.push({ k: paw < 0 ? 'roar' : 'grab', seat: p.id });
        place(p, w);
        continue;
      }
      if (inside && speed > RUNS && w.clock > bag.bump) noise++;
      const drop = s.drops.findIndex((d) => w.clock - d.at > 0.45 && far(d, p) < 0.85);
      if (drop >= 0 && w.clock > bag.bump && !bag.big && (s.drops[drop].big ? !bag.honey : bag.honey < 3)) {
        if (s.drops.splice(drop, 1)[0].big) bag.big = true; else bag.honey++;
        events.push({ k: 'scoop', seat: p.id });
      }
      const pot = !bag.honey && !bag.big && w.clock >= s.bigAt && far(p, BIG) < 0.8;
      const jars = !bag.big && bag.honey < 3 && POTS.some((x) => hypot(p.x - x, p.z + 4.4) < 1.15);
      if ((pot || jars) && s.phase === 'sleep') {
        bag.scoop += TICK;
        if (pot && bag.scoop >= 0.9) { bag.scoop = 0; bag.big = true; s.bigAt = ROUND; events.push({ k: 'big', seat: p.id }); }
        else if (jars && bag.scoop >= 0.5) { bag.scoop = 0; bag.honey++; events.push({ k: 'scoop', seat: p.id }); }
      } else bag.scoop = 0;
      if (!inside && (bag.honey || bag.big)) {
        if (bag.big) s.bigAt = w.clock + 6;
        bag.bank += bag.honey + (bag.big ? BIG_WORTH : 0);
        bag.honey = 0; bag.big = false;
        events.push({ k: 'bank', seat: p.id });
      }
      if (p.bot && every(0.5) && bag.rest <= w.clock) {
        // They wait for a good moment: honey to win, or a bear to feed.
        const pal = w.players.find((q) => q.id !== p.id && q.here && !caught(w, q.id) && q.z < HOME && far(p, q) < 1.5);
        const rich = pal && (s.pockets[pal.id].honey || s.pockets[pal.id].big);
        if (pal && luck(p, w, 20 + pal.id) < (s.phase === 'watch' ? 0.5 : rich && s.phase === 'sleep' ? 0.45 : 0)) shove(w, p.id, events);
      }
    }
    if (s.phase === 'sleep' && noise) {
      // Running feet: every pair makes its sleep pass that much sooner.
      s.until -= noise * TICK * 0.9;
      if (every(0.9)) events.push({ k: 'snort' });
    }
  },
  over: (w) => w.clock >= ROUND,
});

export function winner(w: HoneyWorld): number | string {
  const best = Math.max(...w.state.pockets.map((p) => p.bank));
  const seats = w.state.pockets.flatMap((p, i) => p.bank === best ? [i] : []);
  return seats.length === 1 ? seats[0] : best ? 'Sweet draw!' : 'The bear kept its honey.';
}

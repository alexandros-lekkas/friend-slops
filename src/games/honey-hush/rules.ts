import { walking, type Field } from '../party/walking';
import { TICK } from '../../sim/stride';

export const ROUND = 90;
export const HOME = 4.2;
export const POTS = [-3.2, 3.2];
export type Phase = 'sleep' | 'stir' | 'watch' | 'settle';
export interface Pocket { honey: number; bank: number; scoop: number; pebble: number; flight: number; fromX: number; fromZ: number }
export interface HoneyState {
  phase: Phase; until: number; cycle: number; pockets: Pocket[];
  noise: null | { x: number; z: number; fromX: number; fromZ: number; at: number; seat: number };
  swat: number; swatX: number;
}
export type HoneyWorld = Field<HoneyState>;
export type Action = { k: 'pebble' };
export type Event = { k: 'snore' | 'stir' | 'watch' | 'fling' | 'scoop' | 'bank' | 'pebble'; seat?: number };
const fresh = (): Pocket => ({ honey: 0, bank: 0, scoop: 0, pebble: 0, flight: -10, fromX: 0, fromZ: 0 });
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const airborne = (w: HoneyWorld, seat: number) => w.clock - w.state.pockets[seat].flight < 1.15;
export const watched = (w: HoneyWorld, x: number, z: number) => z < HOME && (!w.state.noise || Math.hypot(x - w.state.noise.x, z - w.state.noise.z) < 2.5);

const walk = walking<HoneyState, Action, Event>({
  create: () => ({ phase: 'sleep', until: 5.5, cycle: 0, pockets: [], noise: null, swat: -10, swatX: 0 }),
  bots: 4,
  spawn(p, w) {
    p.x = (p.id % 4 - 1.5) * 1.1; p.z = 5.5 + Math.floor(p.id / 4) * 1.2;
    w.state.pockets[p.id] ??= fresh();
  },
  fence(p, w) {
    p.x = clamp(p.x, -5.7, 5.7); p.z = clamp(p.z, -5.3, 7.8);
    const pocket = w.state.pockets[p.id];
    if (pocket && airborne(w, p.id)) {
      const t = clamp((w.clock - pocket.flight) / 1.15, 0, 1);
      p.x = pocket.fromX * (1 - t) + clamp(pocket.fromX, -4, 4) * t;
      p.z = pocket.fromZ * (1 - t) + 6.3 * t;
      p.y = 12 * t * (1 - t); p.vx = p.vy = p.vz = 0; p.grounded = false;
    }
  },
  bot(p, w) {
    const bag = w.state.pockets[p.id];
    if (airborne(w, p.id)) return {};
    // A little hesitation makes the friends feel different, without random movement.
    if (w.clock < p.id * 0.35 || (w.state.phase !== 'sleep' && watched(w, p.x, p.z))) return {};
    const x = POTS[p.id % 2], z = bag.honey >= 3 ? 5.5 : -4.4;
    const dx = (bag.honey >= 3 ? x * 0.6 : x) - p.x, dz = z - p.z;
    const d = Math.hypot(dx, dz);
    return d < 0.2 ? {} : { mx: dx / d, mz: dz / d, sprint: false };
  },
  valid: (a) => !!a && typeof a === 'object' && a.k === 'pebble',
  act(w, seat, _a, events) {
    const p = w.players[seat], bag = w.state.pockets[seat];
    if (!p?.here || !bag || w.clock >= ROUND || airborne(w, seat) || bag.pebble > w.clock || w.state.phase !== 'sleep' || w.state.noise) return;
    const target = w.players.filter(q => q.id !== seat && q.here && q.z < HOME && !airborne(w, q.id))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z) || a.id - b.id)[0];
    if (!target) return;
    bag.pebble = w.clock + 8;
    w.state.noise = { x: target.x, z: target.z, fromX: p.x, fromZ: p.z, at: w.clock, seat };
    w.state.phase = 'stir'; w.state.until = w.clock + 1.4;
    events.push({ k: 'pebble', seat }, { k: 'stir' });
  },
  step(w, events) {
    if (w.clock >= ROUND) return;
    const s = w.state;
    if (s.phase === 'sleep' && (w.clock <= TICK || Math.floor(w.clock / 4.2) > Math.floor((w.clock - TICK) / 4.2))) events.push({ k: 'snore' });
    if (w.clock >= s.until) {
      if (s.phase === 'sleep') { s.phase = 'stir'; s.until = w.clock + 1.15; events.push({ k: 'stir' }); }
      else if (s.phase === 'stir') { s.phase = 'watch'; s.until = w.clock + (s.noise ? 2 : 2.5); events.push({ k: 'watch' }); }
      else if (s.phase === 'watch') { s.phase = 'settle'; s.until = w.clock + 0.7; }
      else { s.phase = 'sleep'; s.noise = null; s.cycle++; s.until = w.clock + 4.7 + (s.cycle % 3) * 0.55; events.push({ k: 'snore' }); }
    }
    for (const p of w.players) {
      if (!p.here) continue;
      const bag = s.pockets[p.id];
      if (airborne(w, p.id)) {
        const t = clamp((w.clock - bag.flight) / 1.15, 0, 1);
        p.x = bag.fromX * (1 - t) + clamp(bag.fromX, -4, 4) * t;
        p.z = bag.fromZ * (1 - t) + 6.3 * t; p.y = 12 * t * (1 - t);
        p.vx = p.vy = p.vz = 0; p.grounded = false;
        continue;
      }
      if (bag.flight > 0 && w.clock - bag.flight < 1.15 + TICK * 2) {
        p.z = 6.3; p.y = p.vy = 0; p.grounded = true;
      }
      if (s.phase === 'watch' && watched(w, p.x, p.z) && (Math.hypot(p.vx, p.vz) > 0.45 || p.y > 0.12)) {
        bag.flight = w.clock; bag.fromX = p.x; bag.fromZ = p.z; bag.honey = bag.scoop = 0;
        s.swat = w.clock; s.swatX = p.x; events.push({ k: 'fling', seat: p.id }); continue;
      }
      const atHoney = POTS.some(x => Math.hypot(p.x - x, p.z + 4.4) < 1.05);
      if (atHoney && bag.honey < 3 && s.phase === 'sleep') {
        bag.scoop += TICK;
        if (bag.scoop >= 0.5) { bag.scoop = 0; bag.honey++; events.push({ k: 'scoop', seat: p.id }); }
      } else bag.scoop = 0;
      if (p.z >= HOME && bag.honey) { bag.bank += bag.honey; bag.honey = 0; events.push({ k: 'bank', seat: p.id }); }
    }
  },
  over: w => w.clock >= ROUND,
});

// The shared predictor receives position and velocity only. Restore the seat and
// walking flags while moving, so an airborne guest follows the host's throw too.
export const honey: typeof walk = {
  ...walk,
  predict(body, me, input, clock, world) {
    const runner = { ...me, ...body };
    walk.predict(runner, me, input, clock, { ...world, clock });
    Object.assign(body, runner);
  },
};

export function winner(w: HoneyWorld): number | string {
  const best = Math.max(...w.state.pockets.map(p => p.bank));
  const seats = w.state.pockets.flatMap((p, i) => p.bank === best ? [i] : []);
  return seats.length === 1 ? seats[0] : best ? 'Sweet draw!' : 'The bear kept its honey.';
}

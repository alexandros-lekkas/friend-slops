/** What everybody's body is at, read from the world. Only from what all can see, so every browser shows the same. */
import type { Act } from '../people/acts';
import type { Job, Stance } from '../people/motion';
import type { Body } from '../../party/types';
import { holding } from '../games/poker/rules';
import { PLACES } from '../sim/room';
import type { Event, World } from '../sim/world';
import { weight, windfall } from './moods';

export function stance(w: World, i: number, body: Body, talks: boolean, look?: Stance['look']): Partial<Stance> {
  const p = w.players[i], t = w.tables[p.at];
  const { vx, vy, vz, yaw, pitch } = body;
  return {
    now: w.clock, vx, vy, vz, yaw, pitch, at: PLACES[p.at]?.kind, seat: Math.max(0, p.seat), talks, look,
    tense: Boolean(t && (t.phase === 'run' || t.phase === 'deal') && t.bets.some((b) => b.p === i && b.pay === undefined)),
    hold: holding(t, i) ? 'cards' : undefined, down: Math.max(0, p.down - w.clock), drag: w.dragging && p.short, air: body.y > 0.02 && Math.abs(vy) > 0.5,
  };
}

/** Behind the tables. */
export function duty(w: World | undefined, place: number, job: Job, yaw: number, look?: Stance['look']): Partial<Stance> {
  const t = w?.tables[place];
  return { now: w?.clock ?? performance.now() / 1000, yaw, job, look, phase: t?.phase, since: t ? w!.clock - t.since : 0 };
}

/** Near enough to see what happened at a table. */
const SEES = 5.5;
/** Those who saw it happen to somebody else, each in their own time. Whoever still has money on something looks after that. */
function others(e: Event & { k: 'net' }, w: World): [player: number, act: Act, delay: number][] {
  const { x, z } = w.players[e.p];
  return w.players.filter((p, i) => p.here && i !== e.p && w.clock >= p.down && Math.hypot(p.x - x, p.z - z) < SEES && !w.tables[p.at]?.bets.some((b) => b.p === i && b.pay === undefined))
    .map((p) => [p.id, (p.id + e.p + Math.floor(w.clock)) % 3 ? 'clap' : 'shrug', 0.45 + ((p.id * 0.37 + w.clock) % 1) * 0.7]);
}

/** What an event makes somebody do, who, and how many seconds later. */
export function deeds(e: Event, w: World): [player: number, act: Act, delay?: number][] {
  if (e.k === 'toast') return [[e.p, 'cheer']];
  if (e.k === 'shove') return [[e.p, 'shove']];
  if (e.k === 'throw') return [[e.p, 'throw']];
  if (e.k === 'roll') return [[e.p, w.players[e.p] && PLACES[e.s].kind === 'craps' ? 'roll' : 'bet']];
  if (e.k === 'bet' || e.k === 'buy' || e.k === 'grab' || e.k === 'spin' || e.k === 'flip') return [[e.p, 'bet']];
  if (e.k === 'net') {
    const net = e.pay - e.stake;
    if (net > 0 && windfall(w, e.p, net, e.stake)) return [[e.p, 'win'], ...others(e, w)];
    return net > 0 ? [[e.p, 'cheer']] : net < 0 ? [[e.p, weight(w, e.p, net) > 0.15 ? 'sulk' : 'shrug']] : [];
  }
  return [];
}

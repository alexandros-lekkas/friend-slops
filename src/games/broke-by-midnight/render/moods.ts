/** Who feels what, and where they look. Only from what the whole room can see, so every browser shows the same faces. */
import type { FeelingName } from '../people/feelings';
import type { Body } from '../../party/types';
import { PLACES } from '../sim/room';
import { leader, type Event, type World } from '../sim/world';

/** What a round means to somebody: a share of what they have. */
export const weight = (w: World, p: number, money: number) => Math.abs(money) / Math.max(100, w.players[p]?.cash ?? 0);
/** A win worth showering coins for. */
export const windfall = (w: World, p: number, net: number, stake: number): boolean => net > 0 && (net >= 4 * stake || weight(w, p, net) > 0.4);

/** What somebody's face goes back to. Nearly always nothing. */
export function mood(w: World, i: number): FeelingName {
  const p = w.players[i];
  if (w.clock < p.down) return 'dazed';
  if (p.short && w.phase === 'last') return 'dread';
  if (w.phase === 'over') return leader(w) === i ? 'joy' : 'sulk';
  const t = w.tables[p.at];
  if (!t || (t.phase !== 'run' && t.phase !== 'deal')) return 'calm';
  const stake = t.bets.reduce((sum, b) => sum + (b.p === i && b.pay === undefined ? b.amt : 0), 0);
  // The stake has left the pocket already.
  const much = stake / Math.max(100, p.cash + stake);
  return much > 0.3 ? 'dread' : much > 0.08 ? 'tense' : 'calm';
}

export type Stir = [player: number, feeling: FeelingName, seconds: number];
/** What an event does to faces, for a moment. */
export function stirs(e: Event, w: World): Stir[] {
  const all = (f: FeelingName, s: number): Stir[] => w.players.flatMap((p, i) => (p.here ? [[i, f, s] as Stir] : []));
  if (e.k === 'net') {
    const net = e.pay - e.stake;
    const beside = (f: FeelingName, s: number): Stir[] => all(f, s).filter(([i]) => i !== e.p && w.players[i].at === e.s);
    if (windfall(w, e.p, net, e.stake)) return [[e.p, 'glee', 2.2], ...beside('joy', 1.4)];
    if (net > 0) return [[e.p, 'joy', 1.5]];
    if (weight(w, e.p, net) > 0.3) return [[e.p, 'dread', 1.8], ...beside('shock', 1)];
    if (weight(w, e.p, net) > 0.1) return [[e.p, 'sulk', 2]];
    return [];
  }
  if (e.k === 'shove' || e.k === 'throw') return e.hit >= 0 ? [[e.hit, 'shock', 0.5], [e.p, 'smug', 1.8]] : [];
  if (e.k === 'bounce') return [[e.hit, 'shock', 0.5], [e.p, 'smug', 1.8]];
  if (e.k === 'tip') return [[e.p, 'joy', 1.2]];
  if (e.k === 'bomb') return [[e.p, 'shock', 0.9]];
  if (e.k === 'golden') return all('joy', 1.5);
  if (e.k === 'dragged') return [[e.p, 'shock', 3]];
  if (e.k === 'pick') return [[e.p, 'smug', 1.2]];
  if (e.k === 'paid') return [[e.p, 'joy', 1.2]];
  return [];
}

const EYES = 1.5;
/** The point somebody looks at: whoever talks nearby, what they play, or now and then the friend next to them. */
export function gaze(w: World, poses: readonly (Body | undefined)[], i: number, talks: { has(id: number): boolean }, out: { set(x: number, y: number, z: number): unknown }): boolean {
  const me = poses[i], p = w.players[i];
  if (!me || w.clock < p.down) return false;
  let [who, near] = [-1, 7];
  let [friend, close] = [-1, 4];
  w.players.forEach((q, j) => {
    const at = poses[j];
    if (j === i || !q.here || !at) return;
    const far = Math.hypot(at.x - me.x, at.z - me.z);
    if (talks.has(j) && far < near) [who, near] = [j, far];
    if (far < close) [friend, close] = [j, far];
  });
  const seat = PLACES[p.at];
  const busy = seat && w.tables[p.at].phase !== 'open';
  if (who < 0 && !busy && Math.floor(w.clock / 2.7 + i * 0.37) % 3 === 0) who = friend;
  const at = poses[who];
  if (at && !(busy && w.tables[p.at].phase === 'run')) { out.set(at.x, at.y + EYES, at.z); return true; }
  if (!seat) return false;
  out.set(...seat.look);
  return true;
}

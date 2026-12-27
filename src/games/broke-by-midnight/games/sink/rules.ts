import type { TableRules } from '../types';
import type { Game } from '../../sim/game';
import { inAlley, platePay } from '../../sim/evening';
import { PLACES } from '../../sim/room';
import { SCRUBS, type Player, type World } from '../../sim/world';

/** Nobody scrubs faster than this. Each host keeps its own time. */
const PACE = 0.15;
const last = new WeakMap<Player, { host: Game; at: number }>();

const sink = PLACES.findIndex((place) => place.kind === 'sink');
/** If all the stools are taken, pass plates down the queue. Each press starts one plate. */
export function queued(w: World, p: Player) {
  return w.phase === 'day' && inAlley(p) && p.at < 0 && w.players.filter((q) => q.here && q.at === sink).length >= PLACES[sink].seats.length;
}

export function startPlate(w: World, p: Player) {
  if (queued(w, p) && !p.plateAt) p.plateAt = w.clock + SCRUBS * 0.2;
}

export function finishPlate(g: Game, p: Player) {
  const w = g.world;
  delete p.plateAt;
  const amt = platePay(w.day);
  p.scrub = 0;
  w.plates++;
  const before = p.cash;
  p.cash += amt;
  if (p.cash > before) p.earned = w.clock;
  g.events.push({ k: 'plate', p: p.id, amt });
}

/** Work for whoever has nothing left to bet: a plate of your own, paid on the spot. */
export const rules: TableRules = {
  act(g, _t, p, a) {
    const w = g.world;
    if (a.k !== 'scrub' || w.phase !== 'day' || !inAlley(p)) return;
    const before = last.get(p);
    if (before?.host === g && w.clock - before.at < PACE) return;
    last.set(p, { host: g, at: w.clock });
    if (++p.scrub < SCRUBS) return;
    finishPlate(g, p);
  },
};

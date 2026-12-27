import type { TableRules } from '../types';
import type { Game } from '../../sim/game';
import { SCRUBS, plateWorth, type Player } from '../../sim/world';

/** Nobody scrubs faster than this. Each host keeps its own time. */
const PACE = 0.15;
const last = new WeakMap<Player, { host: Game; at: number }>();

/** Work for whoever has nothing left to bet: a plate of your own, paid on the spot. */
export const rules: TableRules = {
  act(g, _t, p, a) {
    const w = g.world;
    if (a.k !== 'scrub' || w.phase !== 'day' || w.pile < 1) return;
    const before = last.get(p);
    if (before?.host === g && w.clock - before.at < PACE) return;
    last.set(p, { host: g, at: w.clock });
    if (++p.scrub < SCRUBS) return;
    const amt = plateWorth(w.day);
    p.scrub = 0;
    w.pile--;
    w.plates++;
    p.cash += amt;
    g.events.push({ k: 'plate', p: p.id, amt });
  },
};

import type { TableRules } from '../types';
import type { Player } from '../../sim/world';

const last = new WeakMap<Player, number>();

/** One free toast at a time. The bartender answers where everybody can see. */
export const rules: TableRules = {
  valid: () => false,
  act(g, _t, p, a) {
    if (a.k !== 'toast' || g.world.phase !== 'day') return;
    if (g.world.clock - (last.get(p) ?? -1) < 0.8) return;
    last.set(p, g.world.clock);
    g.events.push({ k: 'toast', p: p.id });
  },
};

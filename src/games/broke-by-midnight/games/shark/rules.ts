import type { TableRules } from '../types';
import { pay } from '../../sim/shark';
import { due } from '../../sim/world';

export const rules: TableRules = {
  // Paid early, tonight's debt can no longer be lost or shaken out of you.
  act(g, _t, p, a) {
    if (a.k === 'pay' && g.world.phase === 'day' && !p.paid && p.cash >= due(g.world)) pay(g, p);
  },
};

import type { TableRules } from '../types';
import { ITEMS, price } from '../../sim/world';

export const rules: TableRules = {
  act(g, _t, p, a) {
    if (a.k !== 'buy') return;
    const { item } = a;
    const w = g.world;
    if (w.phase !== 'day' || typeof item !== 'string' || !Object.hasOwn(ITEMS, item)) return;
    const cost = price(item, w.day);
    if (w.stock[item] < 1 || p.cash < cost || (item === 'coffee' && p.coffee)) return;
    p.cash -= cost;
    w.stock[item]--;
    if (item === 'coffee') p.coffee = true;
    else p[item] += item === 'shoe' ? 3 : 1;
    g.events.push({ k: 'buy', p: p.id, item });
  },
};

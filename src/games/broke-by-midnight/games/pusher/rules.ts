import { pick, type Luck, type TableRules } from '../types';
import type { Table } from '../../sim/world';

export const COIN = 5, PRESS = 1.15, FALL = 0.65, CAP = 7;
export const lane = (i: number) => (i - 1) * 0.92;
/** Coins above the fixed bed. The next visitor inherits whatever is still on the shelf. */
export const piles = (t: Table) => t.last ?? [2, 4, 3];

/** One coin goes in. A deeper overhang is more likely to break, sometimes taking the whole stack. */
export function push(n: number, luck: Luck) {
  const full = n + 1;
  return full > CAP || pick(CAP, luck) < n ? 1 + pick(full, luck) : 0;
}

export const rules: TableRules = {
  maxPick: 2,
  bet(g, t, p, amt, lane) {
    if (t.phase !== 'open' || amt !== COIN) return;
    p.cash -= COIN;
    t.bets.push({ p: p.id, pick: lane, amt });
    g.events.push({ k: 'bet', s: p.at, p: p.id, amt });
    g.go(t, 'run', PRESS);
  },
  step(g, t, s) {
    if (g.world.clock < t.until) return;
    const bet = t.bets[0];
    if (t.phase === 'run') {
      const before = piles(t);
      t.result = [push(before[bet.pick], g.luck)];
      g.go(t, 'deal', FALL);
    } else {
      t.last = [...piles(t)];
      t.last[bet.pick] += 1 - t.result[0];
      g.settle(s, bet, t.result[0]);
      g.go(t, 'done', 0.72);
    }
  },
};

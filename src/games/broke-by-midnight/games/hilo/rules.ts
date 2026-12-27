import { pick, type TableRules } from '../types';

export const HILO_FLIP = 1.7;
export function hiLoPay(choice: number, up: number, next: number): number {
  if (next === up) return 1;
  const winningRanks = choice === 0 ? 13 - up : up - 1;
  return (choice === 0 ? next > up : next < up) ? 12 / winningRanks : 0;
}

/** Round down as elsewhere. Rounding a tiny bet up on a near-certain pick pays more than fair odds. */
export function hiLoTimes(_amt: number, choice: number, up: number, next: number): number {
  return hiLoPay(choice, up, next);
}
/** Nothing beats a king or goes under an ace, so nobody bets on them. */
const end = (rank: number) => rank === 1 || rank === 13;

export const rules: TableRules = {
  maxPick: 1, count: [7, 4],
  valid: (t) => !end(t.rank ?? 7),
  first(_g, t) { t.rank ??= 7; },
  start(g, t, s) {
    g.go(t, 'run', HILO_FLIP);
    g.events.push({ k: 'flip', s, p: t.bets[0].p });
  },
  step(g, t, s) {
    if (g.world.clock < t.until) return;
    if (t.phase === 'run') {
      t.result = [1 + pick(13, g.luck)];
      for (const b of t.bets) g.settle(s, b, hiLoTimes(b.amt, b.pick, t.rank!, t.result[0]));
      if (!end(t.result[0]) || g.world.phase === 'last') return g.go(t, 'done', 3);
      // An ace or a king stays for a moment, then turns over for free.
      g.go(t, 'deal', HILO_FLIP);
      g.events.push({ k: 'flip', s, p: t.bets[0].p });
    } else {
      let next = 1;
      while (end(next)) next = 1 + pick(13, g.luck);
      t.result.push(next);
      g.go(t, 'done', 1.5);
    }
  },
  reset(t) { t.rank = t.result.at(-1); },
};

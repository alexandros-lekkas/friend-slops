import { pick, type TableRules } from '../types';
import { freshTable, type Table } from '../../sim/world';

export const ROWS = 10;
export const BINS = [40, 8, 2.5, 1.2, 0.6, 0.3, 0.6, 1.2, 2.5, 8, 40];
export const DROP = 3.6;
export const MOST_BALLS = 5;
/** Balls of one player that have not landed yet. */
export const inAir = (t: Table, p: number) => t.bets.filter((b) => b.p === p && b.pay === undefined).length;
export const binOf = (path: number) => { let n = 0; for (let i = 0; i < ROWS; i++) n += (path >> i) & 1; return n; };

export const rules: TableRules = {
  maxPick: 0,
  bet(g, t, p, amt) {
    const w = g.world;
    if (inAir(t, p.id) >= MOST_BALLS) return;
    p.cash -= amt;
    const path = pick(2 ** ROWS, g.luck);
    t.bets.push({ p: p.id, amt, pick: path, out: w.clock });
    if (t.phase === 'open') g.go(t, 'run', 1e9);
    g.events.push({ k: 'bet', p: p.id, s: p.at, amt });
  },
  step(g, t, s) {
    const w = g.world;
    for (const b of t.bets) if (b.pay === undefined && w.clock >= b.out! + DROP) g.settle(s, b, BINS[binOf(b.pick)]);
    t.bets = t.bets.filter((b) => w.clock < b.out! + DROP + 0.8);
    if (!t.bets.length) Object.assign(t, freshTable());
  },
};

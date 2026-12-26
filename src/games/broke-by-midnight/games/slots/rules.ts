import { pick, type TableRules } from '../types';
import type { Table } from '../../sim/world';

export const SYMBOLS = ['skull', 'cherry', 'lemon', 'bell', 'bar', 'seven'] as const;
export const TRIPLES = [0, 6, 10, 16, 24, 60];
export const PAIR = 1.2;
export const STOPS = [0.8, 1.4, 2] as const;
/** Three skulls pay nothing and knock you off the stool. */
export function slotsPay(r: number[]): number {
  if (r[0] === r[1] && r[1] === r[2]) return TRIPLES[r[0]];
  return r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? PAIR : 0;
}
/** What the reels show before anybody has played. */
export const REST = [4, 5, 1];
/** What the reels show, or spin away from. */
export const faces = (t: Table) => t.last ?? REST;
/** Which reels to light. */
export const paying = (r: number[]) => r.map((v) => slotsPay(r) > 0 && r.filter((o) => o === v).length > 1);

export const rules: TableRules = {
  maxPick: 0,
  first(g, t) {
    t.result = [0, 1, 2].map(() => pick(6, g.luck));
    g.go(t, 'run', 2.3);
  },
  step(g, t, s) {
    const w = g.world;
    if (w.clock < t.until) return;
    t.last = t.result;
    for (const b of t.bets) {
      g.settle(s, b, slotsPay(t.result));
      const p = w.players[b.p];
      if (t.result.every((r) => r === 0) && p.at === s) {
        g.topple(p, 1, g.luck() - 0.5, 9);
        g.events.push({ k: 'punch', p: b.p });
      }
    }
    g.go(t, 'done', 0.7);
  },
};

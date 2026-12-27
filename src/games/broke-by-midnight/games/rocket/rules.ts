import { type Luck, type TableRules } from '../types';
import { TICK } from '../../sim/move';
import type { Game } from '../../sim/game';
import type { Bet, Table } from '../../sim/world';

export const rocketAt = (t: number) => Math.exp(0.15 * Math.max(0, t));
export const ROCKET_MOST = 100;
/** Fair: from any height, the chance to reach m is height / m. */
export const bursts = (before: number, after: number, luck: Luck) => luck() > before / after;

const hundredths = (m: number) => Math.floor(m * 100) / 100;
/** The sign, the button and the payout all read the height here. */
export const rocketHeight = (t: Table, clock: number) =>
  t.phase === 'run' ? hundredths(rocketAt(clock - t.since)) : t.phase === 'done' ? t.result[0] : 1;
const payAt = (amt: number, height: number) => Math.floor((amt * Math.round(height * 100)) / 100);
export const rocketPay = (t: Table, clock: number, amt: number) => payAt(amt, rocketHeight(t, clock));

function cash(g: Game, s: number, bet: Bet, height: number): void {
  bet.out = height;
  g.events.push({ k: 'grab', p: bet.p });
  // Half a dollar over, so that settling cannot round a whole amount down.
  g.settle(s, bet, (payAt(bet.amt, height) + 0.5) / bet.amt);
}

export const rules: TableRules = {
  maxPick: 0, count: [6, 1.5],
  act(g, t, p, a, bet) {
    if (!bet || a.k !== 'grab' || t.phase !== 'run') return;
    cash(g, p.at, bet, rocketHeight(t, g.world.clock));
  },
  start(g, t) { g.go(t, 'run', 1e9); },
  step(g, t, s) {
    const now = g.world.clock - t.since;
    const m = rocketAt(now);
    // Whoever left, or was knocked off, takes the height they had. Before the start that is the stake.
    for (const b of t.bets) {
      const p = g.world.players[b.p];
      if (b.pay === undefined && (!p?.here || p.at !== s || (g.world.phase === 'last' && g.world.clock - g.world.until >= 8))) cash(g, s, b, hundredths(rocketAt(now - TICK)));
    }
    // Midnight waits for live stakes, not an empty flight.
    if (g.world.phase === 'last' && t.bets.every((b) => b.pay !== undefined)) {
      t.result = [hundredths(m)];
      return g.go(t, 'done', 0);
    }
    if (m >= ROCKET_MOST || bursts(rocketAt(now - TICK), m, g.luck)) {
      t.result = [hundredths(m)];
      for (const b of t.bets) if (b.pay === undefined) g.settle(s, b, 0);
      g.events.push({ k: 'burst' });
      g.go(t, 'done', 3);
    }
  },
};

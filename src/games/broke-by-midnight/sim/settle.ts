/** Paying out one round. Everybody plays with their own money. */
import { WELCOME, lightCap, perkCap } from './evening';
import { BOOST, boosted, noteEarn, type Bet, type Event, type Player, type World } from './world';

/** A bet that just ended. */
export interface Due { s: number; bet: Bet }

function light(w: World, s: number, profit: number, player?: Player) {
  const available = player ? Math.max(0, lightCap(w.day) - (player.lit ?? 0)) : Infinity;
  return profit > 0 && boosted(w, s) ? Math.min(available, Math.floor(profit * BOOST)) : 0;
}

function benefit(w: World, p: Player, stake: number, profit: number) {
  if (w.phase === 'lobby' || !stake || p.out || !profit) return 0;
  if (w.day === 1 && !p.welcomed) return WELCOME;
  if (p.perk === (profit > 0 ? 'double' : 'refund')) return Math.min(perkCap(w.day), Math.abs(profit));
  return 0;
}

/** Quote the same remaining bonus as settlement, without consuming it. */
export function payout(w: World, s: number, stake: number, pay: number, id?: number): number {
  const p = id === undefined ? undefined : w.players[id];
  return pay + light(w, s, pay - stake, p) + (p ? benefit(w, p, stake, pay - stake) : 0);
}

export function payRound(w: World, s: number, due: Due[]): Event[] {
  const events: Event[] = [], nets: Event[] = [];
  for (const p of new Set(due.map((d) => d.bet.p))) {
    const mine = due.filter((d) => d.bet.p === p).map((d) => d.bet);
    const stake = mine.reduce((n, b) => n + b.amt, 0);
    let pay = mine.reduce((n, b) => n + b.pay!, 0);
    // Extras go by the whole round, so nobody wins by betting on both sides.
    const player = w.players[p];
    const lit = light(w, s, pay - stake, player), perk = benefit(w, player, stake, pay - stake);
    player.lit = (player.lit ?? 0) + lit;
    if (perk) {
      if (w.day === 1) player.welcomed = true;
      else delete player.perk;
    }
    const extra = lit + perk;
    if (extra) {
      const best = mine.reduce((a, b) => (b.pay! - b.amt > a.pay! - a.amt ? b : a));
      best.pay! += extra;
      pay += extra;
    }
    const before = w.players[p].cash;
    w.players[p].cash += pay;
    noteEarn(w.players[p], before, w.clock);
    for (const b of mine) events.push({ k: 'result', p, s, stake: b.amt, pay: b.pay! });
    nets.push({ k: 'net', p, s, stake, pay });
  }
  return [...events, ...nets];
}

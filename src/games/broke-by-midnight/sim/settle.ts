/** Paying out one round. Everybody plays with their own money. */
import { BOOST, boosted, type Bet, type Event, type World } from './world';

/** A bet that just ended. */
export interface Due { s: number; bet: Bet }

export function payRound(w: World, s: number, due: Due[]): Event[] {
  const events: Event[] = [], nets: Event[] = [];
  for (const p of new Set(due.map((d) => d.bet.p))) {
    const mine = due.filter((d) => d.bet.p === p).map((d) => d.bet);
    const stake = mine.reduce((n, b) => n + b.amt, 0);
    let pay = mine.reduce((n, b) => n + b.pay!, 0);
    // Extras go by the whole round, so nobody wins by betting on both sides.
    if (pay > stake && boosted(w, s)) {
      const extra = Math.floor((pay - stake) * BOOST), best = mine.reduce((a, b) => (b.pay! - b.amt > a.pay! - a.amt ? b : a));
      best.pay! += extra;
      pay += extra;
    }
    w.players[p].cash += pay;
    for (const b of mine) events.push({ k: 'result', p, s, stake: b.amt, pay: b.pay! });
    nets.push({ k: 'net', p, s, stake, pay });
  }
  return [...events, ...nets];
}

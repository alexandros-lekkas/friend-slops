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
  if (p.perk === (profit > 0 ? 'double' : 'refund')) return Math.min(perkCap(w.day), Math.abs(profit));
  return 0;
}

/** On the first night the house adds a little to everybody's first result, won or lost. It is no part of what the bet paid. */
const greets = (w: World, p: Player, stake: number, profit: number) => w.phase !== 'lobby' && w.day === 1 && !p.welcomed && !p.out && !!stake && !!profit;

/** Quote the same remaining bonus as settlement, without consuming it. */
export function payout(w: World, s: number, stake: number, pay: number, id?: number): number {
  const p = id === undefined ? undefined : w.players[id];
  return pay + light(w, s, pay - stake, p) + (p && !greets(w, p, stake, pay - stake) ? benefit(w, p, stake, pay - stake) : 0);
}

export function payRound(w: World, s: number, due: Due[]): Event[] {
  const events: Event[] = [], nets: Event[] = [];
  for (const p of new Set(due.map((d) => d.bet.p))) {
    const mine = due.filter((d) => d.bet.p === p).map((d) => d.bet);
    const stake = mine.reduce((n, b) => n + b.amt, 0);
    let pay = mine.reduce((n, b) => n + b.pay!, 0);
    // Extras go by the whole round, so nobody wins by betting on both sides.
    const player = w.players[p];
    const lit = light(w, s, pay - stake, player), welcome = greets(w, player, stake, pay - stake), perk = welcome ? 0 : benefit(w, player, stake, pay - stake);
    player.lit = (player.lit ?? 0) + lit;
    if (welcome) player.welcomed = true;
    if (perk) delete player.perk;
    const extra = lit + perk;
    if (extra) {
      const best = mine.reduce((a, b) => (b.pay! - b.amt > a.pay! - a.amt ? b : a));
      best.pay! += extra;
      pay += extra;
    }
    const before = w.players[p].cash;
    w.players[p].cash += pay + (welcome ? WELCOME : 0);
    noteEarn(w.players[p], before, w.clock);
    for (const b of mine) events.push({ k: 'result', p, s, stake: b.amt, pay: b.pay! });
    nets.push({ k: 'net', p, s, stake, pay });
    if (welcome) nets.push({ k: 'welcome', p, amt: WELCOME });
  }
  return [...events, ...nets];
}

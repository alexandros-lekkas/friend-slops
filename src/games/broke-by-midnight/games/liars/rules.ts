import type { Game } from '../../sim/game';
import { PLACES } from '../../sim/room';
import type { Table, World } from '../../sim/world';
import { pick, type Luck, type TableRules } from '../types';

export const ANTE = 50, DICE = 5, SEATS = 6, THINK = 12;
export const PAUSE = 0.68, LIFT = 0.53;
export interface Cup { p: number; seat: number; dice: number[] }
export interface Round {
  hands: Cup[];
  turn: number;
  bid: number;
  bidder: number;
  since: number;
  /** Cups lifted, clockwise from the challenger. */
  shown: number;
  winner?: number;
  total?: number;
}

/** A bid names a minimum count. Ones are ordinary faces. Higher count wins,
 * then higher face. Zero is reserved for a challenge. */
export const quantity = (bid: number) => Math.ceil(bid / 6);
export const face = (bid: number) => (bid - 1) % 6 + 1;
export const encode = (count: number, pip: number) => (count - 1) * 6 + pip;
export const maximum = (r: Round) => r.hands.length * DICE * 6;
export const roll = (luck: Luck) => Array.from({ length: DICE }, () => 1 + pick(6, luck));
const matches = (dice: number[], pip: number) => dice.filter((d) => d === pip).length;
export function verdict(r: Round) {
  const total = r.hands.reduce((n, h) => n + matches(h.dice, face(r.bid)), 0);
  return { total, winner: total >= quantity(r.bid) ? r.bidder : r.turn };
}

/** The guest sees its own roll and the public bid only. Occasionally bluff by one. */
export function decide(dice: number[], n: number, bid: number, luck: Luck) {
  const unseen = (n - 1) * DICE / 6;
  if (bid && quantity(bid) > matches(dice, face(bid)) + unseen + luck() * 1.65 - 0.3) return 0;
  let best = 0, score = -Infinity;
  for (let pip = 1; pip <= 6; pip++) {
    const own = matches(dice, pip);
    const count = Math.max(quantity(bid) + Number(pip <= face(bid)), Math.floor(unseen + own - 0.9), 1);
    const value = own + unseen - count + luck() * 1.8;
    if (count <= n * DICE && value > score) { score = value; best = encode(count, pip); }
  }
  return score < -0.85 ? 0 : best;
}

export const order = (r: Round, i: number) => (i - r.turn + r.hands.length) % r.hands.length;
export function visible(t: Table, viewer: number): Table {
  const r = t.liars!;
  if (r.total !== undefined) return t;
  const hands = r.hands.map((h, i) => (h.p === viewer && viewer >= 0) || order(r, i) < r.shown ? h : { ...h, dice: [] });
  return { ...t, liars: { ...r, hands } };
}

function turn(g: Game, t: Table) {
  const r = t.liars!, h = r.hands[r.turn];
  r.since = g.world.clock;
  t.until = r.since + (h.p < 0 ? 1.15 + g.luck() * 0.72 : THINK);
}

function say(g: Game, t: Table, bid: number) {
  const r = t.liars!;
  if (bid === 0 && r.bid) {
    // The challenger opens first. The bidder is last.
    g.go(t, 'deal', PAUSE);
  } else if (Number.isSafeInteger(bid) && bid > r.bid && bid <= maximum(r)) {
    r.bidder = r.turn;
    r.bid = bid;
    r.turn = (r.turn + 1) % r.hands.length;
    turn(g, t);
  }
}

function refund(g: Game, t: Table, s: number) {
  for (const b of t.bets) g.settle(s, b, 1);
  delete t.liars;
  g.go(t, 'done', 1);
}

export function guests(w: World, s: number, first: number, n: number): Cup[] {
  const occupied = new Set(w.players.filter((p) => p.here && p.at === s).map((p) => p.seat));
  const seats = PLACES[s].seats.length, result: Cup[] = [];
  // Fill the far side first. A spectator can take a seat between rounds.
  for (let i = 0; i < seats && n + result.length < SEATS; i++) {
    const seat = (first + Math.floor(seats / 2) + (i % 2 ? 1 : -1) * Math.ceil(i / 2)) % seats;
    if (!occupied.has(seat)) result.push({ p: -1 - result.length, seat, dice: [] });
  }
  return result;
}

export const rules: TableRules = {
  maxPick: 0,
  count: [5, 1.3],
  bet(g, t, p, amt) {
    if (amt !== ANTE || (t.phase !== 'open' && t.phase !== 'count') || t.bets.length >= SEATS || t.bets.some((b) => b.p === p.id)) return;
    p.cash -= amt;
    t.bets.push({ p: p.id, amt, pick: p.seat });
    g.events.push({ k: 'bet', s: p.at, amt, p: p.id });
    g.countdown(rules, t, p.at);
  },
  start(g, t, s) {
    const w = g.world, hands: Cup[] = [];
    for (const b of t.bets) {
      const p = w.players[b.p];
      if (!p.here || p.at !== s) g.settle(s, b, 1);
      else hands.push({ p: p.id, seat: p.seat, dice: roll(g.luck) });
    }
    if (!hands.length) return refund(g, t, s);
    const first = hands[0].seat;
    for (const guest of guests(w, s, first, hands.length)) hands.push({ ...guest, dice: roll(g.luck) });
    if (hands.length < 2) return refund(g, t, s);
    hands.sort((a, b) => a.seat - b.seat);
    t.liars = { hands, shown: 0, turn: hands.findIndex((h) => h.seat === first), bid: 0, bidder: -1, since: w.clock };
    g.go(t, 'run', THINK);
    turn(g, t);
  },
  act(g, t, p, a) {
    const r = t.liars;
    if (!r || t.phase !== 'run' || r.hands[r.turn].p !== p.id) return;
    if (a.k === 'call') say(g, t, 0);
    if (a.k === 'raise' && a.amt !== undefined && a.amt > 0) say(g, t, a.amt);
  },
  step(g, t, s) {
    const r = t.liars!, w = g.world;
    // A replacement host received only its own dice. Never reroll unseen dice.
    if (r.hands.some((h) => h.dice.length !== DICE)) return refund(g, t, s);
    if (t.phase === 'deal') {
      if (w.clock < t.until) return;
      if (r.shown < r.hands.length) {
        r.shown++;
        t.until = w.clock + LIFT;
        return;
      }
      Object.assign(r, verdict(r));
      const loser = r.winner === r.turn ? r.bidder : r.turn;
      for (const b of t.bets) {
        const seat = r.hands.findIndex((h) => h.p === b.p);
        g.settle(s, b, seat === r.winner ? 2 : seat === loser ? 0 : 1);
      }
      g.go(t, 'done', 4);
      return;
    }
    const h = r.hands[r.turn], p = w.players[h.p];
    if (w.phase === 'last') return say(g, t, r.bid ? 0 : 1);
    if (w.clock < t.until && (h.p < 0 || p.here && p.at === s)) return;
    say(g, t, h.p < 0 ? decide(h.dice, r.hands.length, r.bid, g.luck) : r.bid ? 0 : 1);
  },
  reset(t) { delete t.liars; },
};

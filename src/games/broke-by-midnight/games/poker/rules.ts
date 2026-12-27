/** Texas Hold’em. The button moves one occupied seat each hand. The house takes nothing. */
import { decide } from '../../sim/bluff';
import type { Game } from '../../sim/game';
import { bestFive, strength } from '../../sim/hands';
import { whereabouts } from '../../sim/regulars';
import { LIMITS, type Hand, type Poker, type Table, type World } from '../../sim/world';
import { type Luck, type TableRules } from '../types';

export const smallBlind = (w: World): number => LIMITS[Math.max(1, Math.min(w.day, LIMITS.length)) - 1] / 20;
export const bigBlind = (w: World): number => smallBlind(w) * 2;
export const THINK = 8, TURN = 0.6, SHOWN = 3.8, REVEAL = 0.46;

/** Draw without replacement. No future board is stored in a snapshot. */
export function deal(n: number, out: number[], luck: Luck): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i).filter((c) => !out.includes(c));
  return Array.from({ length: n }, () => deck.splice(Math.floor(luck() * deck.length), 1)[0]);
}

/** Whoever this is, with their own money. */
export const purse = (w: World, p: number): { cash: number } | undefined => (p >= 0 ? w.players[p] : w.regulars?.find((r) => r.look === -1 - p));
export const live = (k: Poker): Hand[] => k.hands.filter((h) => !h.out);
export const pot = (k: Poker): number => k.hands.reduce((n, h) => n + h.all, 0);
/** What it costs h to stay in, never more than they have. */
export const toCall = (w: World, k: Poker, h: Hand): number => h.allIn ? 0 : Math.min(k.price - h.bet, purse(w, h.p)?.cash ?? 0);
export const canRaise = (w: World, k: Poker, h: Hand): boolean =>
  !h.allIn && (!h.acted || k.price - h.bet >= k.minimum) && (purse(w, h.p)?.cash ?? 0) > k.price - h.bet
  && live(k).some((o) => o !== h && !o.allIn && (purse(w, o.p)?.cash ?? 0) > 0);
export const holding = (t: Table | undefined, p: number): boolean =>
  Boolean(t?.poker && !t.poker.showing && t.poker.round !== 5 && t.poker.hands.some((h) => h.p === p && !h.out));

const sits = (w: World, s: number, p: number): boolean => {
  if (p >= 0) return w.players[p].here && w.players[p].at === s;
  const r = w.regulars?.find((q) => q.look === -1 - p);
  return Boolean(r && r.at === s && whereabouts(r, w.clock).there);
};
const seatOf = (w: World, p: number) => (p >= 0 ? w.players[p].seat : w.regulars!.find((r) => r.look === -1 - p)!.seat);

function put(g: Game, t: Table, h: Hand, amt: number): number {
  const from = purse(g.world, h.p)!;
  amt = Math.min(amt, from.cash);
  from.cash -= amt;
  if (!from.cash) h.allIn = true;
  h.bet += amt;
  h.all += amt;
  const bet = t.bets.find((b) => b.p === h.p);
  if (bet) bet.amt = h.all;
  return amt;
}
function fold(t: Table, h: Hand, now: number): void {
  Object.assign(h, { out: true, did: 'fold', last: 'fold', at: now });
  const bet = t.bets.find((b) => b.p === h.p);
  if (bet) bet.pay = 0;
}

function say(g: Game, t: Table, s: number, h: Hand, what: 'fold' | 'call' | 'raise', by?: number): void {
  const w = g.world, k = t.poker!, cost = toCall(w, k, h), old = k.price;
  if (what === 'fold' && cost > 0) fold(t, h, w.clock);
  else {
    let extra = 0;
    if (what === 'raise') {
      if (!canRaise(w, k, h)) return;
      const room = purse(w, h.p)!.cash - cost;
      extra = by ?? Math.min(k.minimum, room);
      if (!Number.isSafeInteger(extra) || extra > room || extra < Math.min(room, k.minimum)) return;
      // A short all-in changes the call but does not reopen betting on its own.
      if (extra >= k.minimum) k.minimum = extra;
      k.raises++;
    }
    const amt = put(g, t, h, cost + extra);
    k.price = Math.max(k.price, h.bet);
    h.did = h.allIn ? 'all in' : extra ? (old ? 'raise' : 'bet') : cost ? 'call' : 'check';
    h.last = h.did;
    h.at = w.clock;
    if (amt) g.events.push({ k: 'bet', p: h.p, s, amt });
  }
  h.acted = true;
  next(g, t);
}

function collect(k: Poker, now: number): void {
  Object.assign(k, { since: now, turn: -1, price: 0, raises: 0 });
  for (const h of k.hands) Object.assign(h, { was: h.bet, bet: 0, acted: false, did: undefined });
}

/** Deal the flop one card at a time, then the turn and river, with a pause for each flip. */
function reveal(g: Game, t: Table): void {
  const k = t.poker!;
  const [c] = deal(1, [...k.board, ...k.hands.flatMap((h) => h.cards)], g.luck);
  k.board.push(c);
  g.events.push({ k: 'card', p: -1, s: g.world.tables.indexOf(t) });
  t.until = g.world.clock + REVEAL;
}

function next(g: Game, t: Table): void {
  const w = g.world, k = t.poker!, left = live(k), n = k.hands.length;
  if (left.length < 2) return end(g, t);
  const rich = left.filter((h) => !h.allIn && purse(w, h.p)?.cash);
  // Only a live opponent can match the unposted part of a short big blind.
  if (rich.length === 1) k.price = Math.max(...left.map((h) => h.bet));
  // Hands start left of the button. Preflop starts after the big blind, heads-up on the button.
  const after = k.turn >= 0 ? k.turn : k.round !== 1 ? n - 1 : n === 2 ? 0 : 1;
  for (let i = 1; i <= n; i++) {
    const index = (after + i) % n, h = k.hands[index];
    if (h.out || h.allIn || !purse(w, h.p)?.cash || (h.bet >= k.price && (h.acted || rich.length < 2))) continue;
    k.turn = index;
    t.until = w.clock + Math.min(w.phase === 'last' ? 3 : THINK, Math.max(0, k.deadline - w.clock));
    if (h.p < 0) h.due = Math.min(t.until, w.clock + (left.some((o) => o.p >= 0) ? 0.55 + g.luck() * 0.7 : 0.16));
    return;
  }
  collect(k, w.clock);
  if (k.round === 4) {
    k.showing = true;
    g.go(t, 'deal', 0.55 + left.length * TURN);
  } else {
    k.round++;
    k.minimum = bigBlind(w);
    reveal(g, t);
  }
}

/** Divide each side pot independently. The first winner left of the button takes an odd chip. */
export function share(hands: Hand[], board: number[]): void {
  const left = hands.filter((h) => !h.out);
  const scores = new Map<Hand, number>();
  for (const h of hands) {
    h.won = 0;
    if (!h.out && left.length > 1) {
      h.best = bestFive([...board, ...h.cards]);
      scores.set(h, strength(h.best));
    }
  }
  const levels = [...new Set(left.map((h) => h.all))].sort((a, b) => a - b);
  levels.forEach((level, i) => {
    const from = levels[i - 1] ?? 0, top = i === levels.length - 1 ? Infinity : level;
    const sum = hands.reduce((n, h) => n + Math.min(h.all, top) - Math.min(h.all, from), 0);
    const who = left.filter((h) => h.all >= level), best = Math.max(...who.map((h) => scores.get(h) ?? 0));
    const winners = who.filter((h) => (scores.get(h) ?? 0) === best);
    winners.forEach((h, n) => { h.won! += Math.floor(sum / winners.length) + Number(n < sum % winners.length); });
  });
}
function end(g: Game, t: Table): void {
  const w = g.world, k = t.poker!, shown = k.showing, s = w.tables.indexOf(t);
  collect(k, w.clock);
  k.round = 5;
  share(k.hands, k.board);
  for (const h of k.hands) {
    const from = purse(w, h.p), won = h.won!;
    if (from) {
      const before = from.cash;
      from.cash += won;
      if (h.p >= 0 && from.cash > before) w.players[h.p].earned = w.clock;
    }
    const bet = t.bets.find((b) => b.p === h.p);
    if (bet) {
      bet.pay = won;
      g.events.push({ k: 'result', p: h.p, s, stake: h.all, pay: won }, { k: 'net', p: h.p, s, stake: h.all, pay: won });
    } else if (from && w.phase !== 'lobby') g.events.push({ k: 'guest', look: -1 - h.p, amt: won - h.all });
  }
  g.go(t, 'deal', shown ? SHOWN : 2.2);
}

/** The host vanished and some cards are known to nobody. Never deal them anew: everybody takes back what they put in. */
export function callOff(g: Game, t: Table): void {
  const k = t.poker;
  if (!k || k.round === 5 || !k.hands.some((h) => !h.out && h.cards.some((c) => c > 51))) return;
  for (const h of k.hands) {
    const from = purse(g.world, h.p);
    if (from) from.cash += h.all;
  }
  close(g, t);
}

function close(g: Game, t: Table): void {
  const k = t.poker!, more = g.world.phase === 'day' || g.world.phase === 'lobby';
  Object.assign(k, { hands: [], board: [], round: 0, showing: false, turn: -1 });
  t.bets = [];
  g.go(t, more && k.in.length ? 'count' : 'open', 1.5);
}

export const rules: TableRules = {
  act(g, t, p, a) {
    const w = g.world, k = (t.poker ??= { in: [], hands: [], board: [], deadline: 0, minimum: 0, round: 0, since: 0, turn: -1, price: 0, raises: 0 });
    if (a.k === 'again') {
      if ((w.phase !== 'day' && w.phase !== 'lobby') || p.cash < 1) return;
      // Pressed twice is still yes. Whoever has had enough gets up.
      if (!k.in.includes(p.id)) k.in = [...k.in, p.id];
      if (t.phase === 'open') g.go(t, 'count', 1.5);
      return;
    }
    const h = k.hands.find((q) => q.p === p.id && !q.out);
    if (!h || t.phase !== 'run') return;
    if ((a.k === 'call' || a.k === 'raise' || a.k === 'fold') && k.hands[k.turn] === h) say(g, t, p.at, h, a.k, a.k === 'raise' ? a.amt : undefined);
  },
  start(g, t, s) {
    const w = g.world, k = t.poker!, cost = bigBlind(w);
    k.in = k.in.filter((p) => sits(w, s, p) && w.players[p].cash > 0);
    if ((w.phase !== 'day' && w.phase !== 'lobby') || !k.in.length) return g.go(t, 'open', 0);
    const guests = (w.regulars ?? []).filter((r) => r.at === s && r.cash >= cost).map((r) => -1 - r.look);
    const all = [...k.in, ...guests.filter((p) => sits(w, s, p))];
    // Guests on their way are worth a short wait, but nobody sits there for three seconds without cards.
    if (all.length < 2 || (all.length < 4 && all.length < k.in.length + guests.length && w.clock - t.since < 2.6)) { t.until = w.clock + 0.1; return; }
    const seats = all.map((p) => ({ p, seat: seatOf(w, p) })).sort((a, b) => a.seat - b.seat);
    const button = (seats.find((q) => q.seat > (t.button ?? -1)) ?? seats[0]).seat;
    t.button = button;
    const order = [...seats.filter((q) => q.seat > button), ...seats.filter((q) => q.seat <= button)];
    const deck = deal(all.length * 2, [], g.luck);
    k.hands = order.map(({ p, seat }, i) => ({ p, seat, cards: [deck[i], deck[i + all.length]], bet: 0, was: 0, all: 0, at: w.clock }));
    t.bets = k.hands.filter((h) => h.p >= 0).map((h) => ({ p: h.p, amt: 0, pick: 0 }));
    Object.assign(k, { round: 1, turn: -1, since: w.clock, deadline: w.clock + 145, board: [], minimum: cost, price: cost, raises: 0, showing: false });
    const [small, big] = all.length === 2 ? [k.hands[1], k.hands[0]] : k.hands;
    for (const h of [small, big]) {
      const amt = put(g, t, h, h === small ? smallBlind(w) : cost);
      g.events.push({ k: 'bet', p: h.p, s, amt });
    }
    g.go(t, 'run', 1.15);
    g.events.push({ k: 'card', p: k.in[0], s });
  },
  step(g, t, s) {
    const w = g.world, k = t.poker!, late = w.clock >= t.until;
    if (t.phase === 'deal') {
      if (late) { if (k.round === 5) close(g, t); else end(g, t); }
      return;
    }
    // A disconnected player cannot check indefinitely. An all-in hand still plays itself out.
    for (const h of k.hands) if (!h.out && !h.allIn && purse(w, h.p)?.cash && !sits(w, s, h.p)) {
      fold(t, h, w.clock);
      if (live(k).length < 2) return end(g, t);
      if (k.hands[k.turn] === h) return next(g, t);
    }
    if (k.turn < 0) {
      if (!late) return;
      if (k.round === 2 && k.board.length < 3) return reveal(g, t);
      return next(g, t);
    }
    const h = k.hands[k.turn];
    if (h.p < 0) {
      if (w.clock < h.due!) return;
      const action = decide(-1 - h.p, h.cards, { price: toCall(w, k, h), pot: pot(k), others: live(k).length - 1,
        raises: k.raises, board: k.board, canRaise: canRaise(w, k, h) }, g.luck);
      return say(g, t, s, h, action);
    }
    if (!late) return;
    k.in = k.in.filter((p) => p !== h.p);
    say(g, t, s, h, 'fold');
  },
};

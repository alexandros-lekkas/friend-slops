/** Five-card draw against each other: an ante, bets, new cards, bets again, and the best hand takes the pot. The house takes nothing. */
import { decide } from '../../sim/bluff';
import type { Game } from '../../sim/game';
import { strength, suggest } from '../../sim/hands';
import { whereabouts } from '../../sim/regulars';
import { LIMITS, type Hand, type Poker, type Table, type World } from '../../sim/world';
import { card, type Luck, type TableRules } from '../types';

/** Every amount is one of three by night: the ante, a bet before the new cards and one after them. All of it stays under the table's limit. */
export const ante = (w: World): number => LIMITS[Math.max(1, Math.min(w.day, LIMITS.length)) - 1] / 20;
export const size = (w: World, k: Poker): number => ante(w) * (k.round === 1 ? 2 : 4);
/** One bet and two raises a round. */
export const RAISES = 3;
export const THINK = 10, SWAP = 14;
/** At the end of a hand: how long until each hand turns over, and how long the winner is seen. */
export const TURN = 0.75, SHOWN = 3.4;

/** Cards nobody has in their hand. */
export function deal(n: number, out: number[], luck: Luck): number[] {
  const got: number[] = [];
  while (got.length < n) {
    const c = card(luck);
    if (!out.includes(c) && !got.includes(c)) got.push(c);
  }
  return got;
}

/** Whoever this is, with their own money. */
export const purse = (w: World, p: number): { cash: number } | undefined => (p >= 0 ? w.players[p] : w.regulars?.find((r) => r.look === -1 - p));
export const live = (k: Poker): Hand[] => k.hands.filter((h) => !h.out);
export const pot = (k: Poker): number => k.hands.reduce((n, h) => n + h.all, 0);
/** What it costs h to stay in, never more than they have. */
export const toCall = (w: World, k: Poker, h: Hand): number => Math.min(k.price - h.bet, purse(w, h.p)?.cash ?? 0);
export const canRaise = (w: World, k: Poker, h: Hand): boolean => k.raises < RAISES && (purse(w, h.p)?.cash ?? 0) > k.price - h.bet
  && live(k).some((o) => o !== h && (purse(w, o.p)?.cash ?? 0) > 0);
/** Holds cards now. */
export const holding = (t: Table | undefined, p: number): boolean => Boolean(t?.poker && t.poker.round < 4 && t.poker.hands.some((h) => h.p === p && !h.out));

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
  h.bet += amt;
  h.all += amt;
  const bet = t.bets.find((b) => b.p === h.p);
  if (bet) bet.amt = h.all;
  return amt;
}
function fold(t: Table, h: Hand, now: number): void {
  Object.assign(h, { out: true, did: 'fold', at: now });
  const bet = t.bets.find((b) => b.p === h.p);
  if (bet) bet.pay = 0;
}

function say(g: Game, t: Table, s: number, h: Hand, what: 'fold' | 'call' | 'raise'): void {
  const w = g.world, k = t.poker!, cost = toCall(w, k, h), old = k.price;
  if (what === 'fold' && cost > 0) fold(t, h, w.clock);
  else {
    const more = what === 'raise' && canRaise(w, k, h);
    const amt = put(g, t, h, k.price - h.bet + (more ? size(w, k) : 0));
    if (h.bet > old) {
      k.price = h.bet;
      k.raises++;
    }
    h.did = !purse(w, h.p)!.cash ? 'all in' : h.bet > old ? (old ? 'raise' : 'bet') : cost ? 'call' : 'check';
    h.at = w.clock;
    if (amt) g.events.push({ k: 'bet', p: h.p, s, amt });
  }
  h.acted = true;
  next(g, t);
}

/** Whose turn is it now? If nobody has anything left to say, the round is over. */
function next(g: Game, t: Table): void {
  const w = g.world, k = t.poker!, all = k.hands.length, left = live(k);
  if (left.length < 2) return end(g, t);
  const rich = left.filter((h) => purse(w, h.p)?.cash);
  for (let i = 1; i <= all; i++) {
    const n = (k.turn + i + all) % all, h = k.hands[n];
    if (h.out || !purse(w, h.p)?.cash || (h.bet >= k.price && (h.acted || rich.length < 2))) continue;
    k.turn = n;
    t.until = w.clock + (w.phase === 'last' ? 4 : THINK);
    // Without a player in the hand nobody wants to watch them think.
    if (h.p < 0) h.due = w.clock + (left.some((o) => o.p >= 0) ? 0.8 + g.luck() * 1.3 : 0.45);
    return;
  }
  if (k.round === 3) return open(g, t);
  round(g, t, 2);
  t.until = w.clock + (w.phase === 'last' ? 5 : SWAP);
  live(k).forEach((h, i) => { h.due = w.clock + 1.2 + i * 0.35 + g.luck() * 1.2; });
}
function round(g: Game, t: Table, n: number): void {
  const k = t.poker!;
  Object.assign(k, { round: n, since: g.world.clock, turn: -1, price: 0, raises: 0 });
  for (const h of k.hands) Object.assign(h, { was: h.bet, bet: 0, acted: false });
}

function swap(g: Game, k: Poker, h: Hand, keep: number): void {
  const fresh = deal(5, k.hands.flatMap((o) => o.cards), g.luck);
  h.cards = h.cards.map((c, i) => ((keep >> i) & 1 ? c : fresh[i]));
  h.drew = h.cards.filter((c) => fresh.includes(c)).length;
  h.at = g.world.clock;
  delete h.did;
  if (h.drew) g.events.push({ k: 'card', p: h.p });
}

/** Cards on the table. */
function open(g: Game, t: Table): void {
  round(g, t, 4);
  g.go(t, 'deal', 0.5 + live(t.poker!).length * TURN);
}
/** Whoever put in less can win only as much from each of the others. */
export function share(hands: Hand[]): void {
  const left = hands.filter((h) => !h.out), levels = [...new Set(left.map((h) => h.all))].sort((a, b) => a - b);
  for (const h of hands) h.won = 0;
  levels.forEach((level, i) => {
    const from = levels[i - 1] ?? 0, top = i === levels.length - 1 ? Infinity : level;
    const sum = hands.reduce((n, h) => n + Math.min(h.all, top) - Math.min(h.all, from), 0);
    const who = left.filter((h) => h.all >= level), best = who.length > 1 ? Math.max(...who.map((h) => strength(h.cards))) : 0;
    const winners = who.length > 1 ? who.filter((h) => strength(h.cards) === best) : who;
    winners.forEach((h, n) => { h.won! += Math.floor(sum / winners.length) + Number(n < sum % winners.length); });
  });
}
function end(g: Game, t: Table): void {
  const w = g.world, k = t.poker!, shown = k.round === 4, s = w.tables.indexOf(t);
  round(g, t, 5);
  share(k.hands);
  for (const h of k.hands) {
    const from = purse(w, h.p), won = h.won!;
    if (from) from.cash += won;
    const bet = t.bets.find((b) => b.p === h.p);
    if (bet) {
      bet.pay = won;
      g.events.push({ k: 'result', p: h.p, s, stake: h.all, pay: won }, { k: 'net', p: h.p, s, stake: h.all, pay: won });
    } else if (from && w.phase !== 'lobby') g.events.push({ k: 'guest', look: -1 - h.p, amt: won - h.all });
  }
  g.go(t, 'deal', shown ? SHOWN : 2.2);
}

function close(g: Game, t: Table): void {
  const k = t.poker!, more = g.world.phase === 'day' || g.world.phase === 'lobby';
  Object.assign(k, { hands: [], round: 0, turn: -1 });
  t.bets = [];
  g.go(t, more && k.in.length ? 'count' : 'open', 1.5);
}

export const rules: TableRules = {
  act(g, t, p, a) {
    const w = g.world, k = (t.poker ??= { in: [], hands: [], round: 0, since: 0, turn: -1, price: 0, raises: 0 });
    if (a.k === 'again') {
      if ((w.phase !== 'day' && w.phase !== 'lobby') || p.cash < ante(w)) return;
      // Pressed twice is still yes. Whoever has had enough gets up.
      if (!k.in.includes(p.id)) k.in = [...k.in, p.id];
      if (t.phase === 'open') g.go(t, 'count', 1.5);
      return;
    }
    const h = k.hands.find((q) => q.p === p.id && !q.out);
    if (!h || t.phase !== 'run') return;
    if (a.k === 'keep') { if (k.round === 2 && h.drew === undefined && Number.isInteger(a.bits)) swap(g, k, h, a.bits & 31); return; }
    if ((a.k === 'call' || a.k === 'raise' || a.k === 'fold') && k.hands[k.turn] === h) say(g, t, p.at, h, a.k);
  },
  start(g, t, s) {
    const w = g.world, k = t.poker!, cost = ante(w);
    k.in = k.in.filter((p) => sits(w, s, p) && w.players[p].cash >= cost);
    if ((w.phase !== 'day' && w.phase !== 'lobby') || !k.in.length) return g.go(t, 'open', 0);
    const guests = (w.regulars ?? []).filter((r) => r.at === s && r.cash >= cost).map((r) => -1 - r.look);
    const all = [...k.in, ...guests.filter((p) => sits(w, s, p))];
    // Guests on their way are worth a short wait.
    if (all.length < 2 || (all.length < 4 && all.length < k.in.length + guests.length && w.clock - t.since < 8)) { t.until = w.clock + 0.3; return; }
    const seats = all.map((p) => ({ p, seat: seatOf(w, p) })).sort((a, b) => a.seat - b.seat);
    const button = (seats.find((q) => q.seat > (t.button ?? -1)) ?? seats[0]).seat;
    t.button = button;
    const order = [...seats.filter((q) => q.seat > button), ...seats.filter((q) => q.seat <= button)];
    const deck = deal(all.length * 5, [], g.luck);
    k.hands = order.map(({ p, seat }, i) => ({ p, seat, cards: deck.slice(i * 5, i * 5 + 5), bet: 0, was: 0, all: 0, at: w.clock }));
    t.bets = k.hands.filter((h) => h.p >= 0).map((h) => ({ p: h.p, amt: 0, pick: 0 }));
    for (const h of k.hands) put(g, t, h, cost);
    round(g, t, 1);
    g.go(t, 'run', 1.4);
    g.events.push({ k: 'bet', p: k.in[0], s, amt: cost }, { k: 'card', p: k.in[0] });
  },
  step(g, t, s) {
    const w = g.world, k = t.poker!, late = w.clock >= t.until;
    if (t.phase === 'deal') { if (late) { if (k.round === 4) end(g, t); else close(g, t); } return; }
    // Whoever gets up, or is thrown off their stool, gives up their cards.
    for (const h of k.hands) if (!h.out && !sits(w, s, h.p)) {
      const turn = k.hands[k.turn] === h;
      fold(t, h, w.clock);
      if (live(k).length < 2) return end(g, t);
      if (turn) return next(g, t);
    }
    if (k.round === 2) {
      for (const h of live(k)) if (h.drew === undefined && (h.p < 0 ? w.clock >= h.due! : late)) swap(g, k, h, h.p < 0 ? suggest(h.cards) : 31);
      if (live(k).some((h) => h.drew === undefined)) return;
      round(g, t, 3);
      t.until = w.clock + 0.9;
      return;
    }
    if (k.turn < 0) { if (late) next(g, t); return; }
    const h = k.hands[k.turn];
    if (h.p < 0) {
      if (w.clock < h.due!) return;
      const others = live(k).filter((o) => o !== h);
      return say(g, t, s, h, decide(-1 - h.p, h.cards, { price: toCall(w, k, h), pot: pot(k), others: others.length, raises: k.raises,
        pat: others.some((o) => o.drew === 0), drawn: k.round === 3, canRaise: canRaise(w, k, h) }, g.luck));
    }
    if (!late) return;
    // Out of time: they go on for nothing or give up, and sit out until they say otherwise.
    k.in = k.in.filter((p) => p !== h.p);
    say(g, t, s, h, 'fold');
  },
};

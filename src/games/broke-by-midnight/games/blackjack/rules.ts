import { card, choosing, face, ready, type TableRules } from '../types';
import type { Game } from '../../sim/game';
import { LEAST, most, type Bet, type Player, type Table } from '../../sim/world';

const worth = (c: number) => Math.min(10, face(c));
export function count(cards: number[]): number {
  let sum = 0, aces = 0;
  for (const c of cards) {
    sum += worth(c);
    if (worth(c) === 1) aces++;
  }
  return aces && sum <= 11 ? sum + 10 : sum;
}
/** Two hands made from a pair are ordinary hands: an ace and a ten in them is just 21. */
export const natural = (cards: number[], split = false) => !split && cards.length === 2 && count(cards) === 21;
export function jackPay(mine: number[], dealer: number[], split = false): number {
  const me = count(mine), her = count(dealer);
  if (me > 21) return 0;
  if (natural(mine, split)) return natural(dealer) ? 1 : 2.5;
  if (natural(dealer)) return 0;
  return her > 21 || me > her ? 2 : me === her ? 1 : 0;
}
/** Picks: a hand, the two hands of a pair, and a stake on the dealer going over 21. */
export const FIRST = 1, SECOND = 2, BUST = 3;
/** What that stake pays by the dealer's card, ace first. Every card comes from a full deck, so the odds are known to all. */
export const BUSTS = [8.45, 2.75, 2.6, 2.45, 2.3, 2.3, 3.7, 3.95, 4.25, 4.55];
export const bustPay = (up: number) => BUSTS[worth(up) - 1];

/** The hand p has to decide on now. */
export const turn = (t: Table, p: number): Bet | undefined => t.phase === 'run' ? t.bets.find((b) => b.p === p && b.cards && !b.stood) : undefined;
export const canDouble = (g: Game['world'], b: Bet) => (g.phase === 'day' || g.phase === 'lobby') && b.cards!.length === 2
  && g.players[b.p].at >= 0 && most(g, g.players[b.p].at, b.p) >= b.amt;
export const canSplit = (g: Game['world'], b: Bet) => canDouble(g, b) && !b.pick && worth(b.cards![0]) === worth(b.cards![1]);

const THINK = 15, MORE = 7;
function draw(g: Game, t: Table, bet: Bet): void {
  bet.cards!.push(card(g.luck));
  if (count(bet.cards!) >= 21) bet.stood = true;
  delete bet.hints;
  g.events.push({ k: 'card', p: bet.p, s: g.world.tables.indexOf(t) });
}

/** Only who has nothing left to decide, and only before the dealer goes on. */
function side(g: Game, t: Table, p: Player, bets: unknown): void {
  const w = g.world, [choice, amt] = Array.isArray(bets) && bets.length === 1 && Array.isArray(bets[0]) ? bets[0] : [];
  if ((w.phase !== 'day' && w.phase !== 'lobby') || t.phase !== 'run' || turn(t, p.id) || choice !== BUST || !Number.isSafeInteger(amt)) return;
  const mine = t.bets.find((b) => b.p === p.id && b.pick === BUST);
  if (mine || amt < Math.max(1, Math.min(LEAST, p.cash)) || amt > most(w, p.at, p.id)) return;
  p.cash -= amt;
  t.bets.push({ p: p.id, amt, pick: BUST, stood: true });
  g.events.push({ k: 'bet', p: p.id, s: p.at, amt });
}

export const rules: TableRules = {
  maxPick: 0, count: [7, 1.5],
  act(g, t, p, a) {
    const w = g.world;
    if (a.k === 'again' && t.phase === 'done') return ready(g, t, p);
    if (a.k === 'bets') return side(g, t, p, a.bets);
    if (a.k === 'hint') {
      const friend = turn(t, a.p);
      if (friend && a.p !== p.id && typeof a.hit === 'boolean') friend.hints = [...(friend.hints ?? []).filter(([q]) => q !== p.id), [p.id, a.hit]];
      return;
    }
    const bet = turn(t, p.id);
    if (!bet) return;
    if (a.k === 'stand') bet.stood = true;
    else if (a.k === 'hit') draw(g, t, bet);
    else if (a.k === 'double' && canDouble(w, bet)) {
      p.cash -= bet.amt;
      bet.amt *= 2;
      draw(g, t, bet);
      bet.stood = true;
    } else if (a.k === 'split' && canSplit(w, bet)) {
      p.cash -= bet.amt;
      const [one, two] = bet.cards!, other: Bet = { p: p.id, amt: bet.amt, pick: SECOND, cards: [two] };
      Object.assign(bet, { pick: FIRST, cards: [one] });
      t.bets.splice(t.bets.indexOf(bet) + 1, 0, other);
      for (const b of [bet, other]) {
        draw(g, t, b);
        // Aces get one card each, as everywhere.
        if (face(one) === 1) b.stood = true;
      }
    } else return;
    t.until = Math.max(t.until, w.clock + MORE);
  },
  start(g, t) {
    t.result = [card(g.luck)];
    for (const b of t.bets) {
      b.cards = [card(g.luck), card(g.luck)];
      b.stood = natural(b.cards);
    }
    g.go(t, 'run', THINK);
  },
  step(g, t, s) {
    if (g.world.clock < t.until && (t.phase === 'deal' || choosing(g.world, t, s).length)) return;
    const { result } = t, sum = count(result);
    // The dealer stands on every 17, and turns no card that cannot change anything.
    const more = sum < 17 && t.bets.some(({ cards, pick }) => !cards || (count(cards) <= 21 && (!natural(cards, pick > 0) || (result.length === 1 && sum >= 10))));
    if (more && t.phase === 'run') return g.go(t, 'deal', 0.7);
    if (more) {
      result.push(card(g.luck));
      g.events.push({ k: 'card', p: -1, s });
      // The longest wait is where the next card can break him.
      return g.go(t, 'deal', count(result) < 17 ? 1.15 : 0.8);
    }
    for (const b of t.bets) g.settle(s, b, b.cards ? jackPay(b.cards, result, b.pick > 0) : count(result) > 21 ? bustPay(result[0]) : 0);
    g.go(t, 'done', 3.6);
  },
};

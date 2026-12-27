/** What five cards are worth against five others, and what they are called. */
import { face } from '../games/types';

export const HANDS = ['Royal flush', 'Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'Pair', 'High card'];
/** An ace is the highest card. */
const rank = (c: number) => (face(c) === 1 ? 14 : face(c));
/** Ranks with how often they are there, the most first and then the highest. */
export const groups = (cards: number[]): [rank: number, times: number][] => {
  const same = new Map<number, number>();
  for (const c of cards) same.set(rank(c), (same.get(rank(c)) ?? 0) + 1);
  return [...same].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
};
/** Put matches together in the winning five, e.g. three tens then two kings. */
export function grouped(cards: number[]): number[] {
  const order = groups(cards);
  return order.length === cards.length ? cards : order.flatMap(([r]) => cards.filter((c) => rank(c) === r));
}
/** Which of the HANDS it is. */
export function kind(cards: number[]): number {
  const all = groups(cards), [first, second] = all.map(([, n]) => n), ranks = all.map(([r]) => r);
  const flush = cards.length === 5 && new Set(cards.map((c) => Math.floor(c / 13))).size === 1;
  const straight = first === 1 && (ranks[0] - ranks[4] === 4 || ranks.join() === '14,5,4,3,2');
  if (flush && straight) return ranks[4] === 10 ? 0 : 1;
  if (first === 4) return 2;
  if (first === 3) return second === 2 ? 3 : 6;
  if (flush) return 4;
  if (straight) return 5;
  return first === 2 ? (second === 2 ? 7 : 8) : 9;
}
/** Orders any two hands, down to the last card. */
export function strength(cards: number[]): number {
  const hand = kind(cards), ranks = groups(cards).map(([r]) => r);
  // In a five-high straight the ace is low.
  if ((hand === 1 || hand === 5) && ranks[0] === 14 && ranks[1] === 5) ranks.push(ranks.shift()!);
  return Array.from({ length: 5 }, (_, i) => ranks[i] ?? 0).reduce((sum, r) => sum * 15 + r, 9 - hand);
}
const ONE = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const many = (r: number) => (r === 6 ? 'Sixes' : `${ONE[r]}s`);
/** In words, as somebody at the table would say it. */
export function title(cards: number[]): string {
  const hand = kind(cards), [[a]] = groups(cards);
  if (hand === 8) return `Pair of ${many(a)}`;
  if (hand === 6) return `Three ${many(a)}`;
  if (hand === 2) return `Four ${many(a)}`;
  return hand === 9 ? `${ONE[a]} high` : HANDS[hand];
}

/** Any five of the seven, including just the board. The order breaks ties consistently for the lights. */
export function bestFive(cards: number[]): number[] {
  if (cards.length <= 5) return cards;
  let best: number[] = [], high = -1;
  for (let a = 0; a < cards.length - 4; a++)
    for (let b = a + 1; b < cards.length - 3; b++)
      for (let c = b + 1; c < cards.length - 2; c++)
        for (let d = c + 1; d < cards.length - 1; d++)
          for (let e = d + 1; e < cards.length; e++) {
            const five = [cards[a], cards[b], cards[c], cards[d], cards[e]], score = strength(five);
            if (score > high) { best = five; high = score; }
          }
  return best;
}

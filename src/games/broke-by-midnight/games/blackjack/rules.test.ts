import { describe, expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { LIMITS } from '../../sim/world';
import { BUST, BUSTS, FIRST, SECOND, bustPay, canSplit, count, jackPay, natural } from './rules';

const s = at('blackjack');
/** People with these hands against this card, everybody in for ten dollars. */
function table(up: number, ...hands: number[][]) {
  const g = started(3, hands.length), w = g.world, t = w.tables[s];
  hands.forEach((_, i) => { goTo(g, i, s); g.act(i, { k: 'bet', amt: 10, pick: 0 }); });
  run(g, 1.6);
  t.result = [up];
  t.bets.forEach((b, i) => { b.cards = hands[i]; b.stood = false; });
  return { g, w, t };
}
const finish = (g: ReturnType<typeof table>['g']) => { while (g.world.tables[s].phase !== 'done') g.step(); };

it('counts aces', () => {
  expect(count([0, 12])).toBe(21);
  expect(count([0, 0, 8])).toBe(21);
  expect(count([0, 9, 9])).toBe(21);
});

describe('the odds, worked out card by card', () => {
  const ranks = Array.from({ length: 13 }, (_, i) => i);
  /** Everything the dealer can end with from one card, and how likely it is. */
  const ends = ranks.map((up) => {
    const list = new Map<string, { cards: number[]; p: number }>();
    const go = (cards: number[], p: number) => {
      if (count(cards) < 17) return ranks.forEach((c) => go([...cards, c], p / 13));
      const key = natural(cards) ? 'natural' : String(Math.min(22, count(cards)));
      const same = list.get(key);
      if (same) same.p += p; else list.set(key, { cards, p });
    };
    go([up], 1);
    return [...list.values()];
  });

  it('leave the house about half a percent on a hand played well', () => {
    let total = 0;
    ranks.forEach((up) => {
      const known = new Map<string, number>();
      const stand = (cards: number[], split: boolean) => ends[up].reduce((n, e) => n + e.p * (jackPay(cards, e.cards, split) - 1), 0);
      const soft = (cards: number[]) => count(cards) !== cards.reduce((n, c) => n + Math.min(10, c + 1), 0);
      function play(cards: number[], split: boolean): number {
        if (count(cards) > 21) return -1;
        const key = `${count(cards)} ${soft(cards)} ${cards.length === 2} ${split}`;
        const old = known.get(key);
        if (old !== undefined) return old;
        const next = ranks.map((c) => [...cards, c]);
        const options = [stand(cards, split)];
        if (count(cards) < 21) options.push(next.reduce((n, c) => n + play(c, split), 0) / 13);
        if (count(cards) < 21 && cards.length === 2) options.push(next.reduce((n, c) => n + 2 * stand(c, split), 0) / 13);
        const best = Math.max(...options);
        known.set(key, best);
        return best;
      }
      for (const a of ranks) for (const b of ranks) {
        let best = play([a, b], false);
        if (Math.min(9, a) === Math.min(9, b)) best = Math.max(best, 2 * ranks.reduce((n, c) => n + (a === 0 ? stand([a, c], true) : play([a, c], true)), 0) / 13);
        total += best / 13 ** 3;
      }
    });
    console.log(`Blackjack, played well: ${(total * 100).toFixed(3)}%`);
    expect(total).toBeLessThan(-0.004);
    expect(total).toBeGreaterThan(-0.008);
  });
  it('leave the house two to five percent on the dealer going over', () => {
    const edges = BUSTS.map((pays, up) => 1 - pays * ends[up].filter((e) => count(e.cards) > 21).reduce((n, e) => n + e.p, 0));
    console.log(`Dealer goes over, ace to ten: ${edges.map((e) => `${(e * 100).toFixed(1)}%`).join(' ')}`);
    for (const e of edges) { expect(e).toBeGreaterThan(0.02); expect(e).toBeLessThan(0.05); }
    expect([bustPay(9), bustPay(12), bustPay(13)]).toEqual([4.55, 4.55, 8.45]);
  });
});

it('pays three to two for a blackjack, and only for a real one', () => {
  expect(jackPay([0, 12], [9, 8])).toBe(2.5);
  expect(jackPay([0, 12], [0, 11])).toBe(1);
  expect(jackPay([0, 12], [9, 8], true)).toBe(2);
  expect(jackPay([4, 5, 9], [0, 12])).toBe(0);
  expect(jackPay([9, 9, 1], [9, 3, 9])).toBe(0);
});

it('the dealer takes a card at 16 and stands on every 17', () => {
  for (const [cards, draws] of [[[9, 5], true], [[9, 6], false], [[0, 5], false]] as const) {
    const { g, t } = table(3, [9, 9]);
    g.act(0, { k: 'stand' });
    run(g, 0.05);
    t.result = [...cards];
    run(g, 0.9);
    expect(t.result.length > 2, String(cards)).toBe(draws);
  }
});

it('turns no card when nothing can change', () => {
  const { g, t } = table(6, [9, 12, 5], [0, 12]);
  for (const b of t.bets) b.stood = true;
  run(g, 0.05);
  expect(t).toMatchObject({ phase: 'done', result: [6] });
  expect(t.bets.map((b) => b.pay)).toEqual([0, 25]);
});

describe('a pair', () => {
  it('becomes two hands with a stake each, played one after the other', () => {
    const { g, w, t } = table(6, [7, 20]);
    const bank = w.players[0].cash;
    g.act(0, { k: 'split' });
    expect(w.players[0].cash).toBe(bank - 10);
    expect(t.bets.map((b) => [b.pick, b.amt, b.cards!.length, b.cards![0]])).toEqual([[FIRST, 10, 2, 7], [SECOND, 10, 2, 20]]);
    t.bets.forEach((b) => { b.cards = b.cards!.slice(0, 1).concat(2); b.stood = false; });
    g.act(0, { k: 'split' });
    expect(t.bets).toHaveLength(2);
    g.act(0, { k: 'double' });
    expect(t.bets.map((b) => b.amt)).toEqual([20, 10]);
    g.act(0, { k: 'stand' });
    finish(g);
    expect(w.players[0].cash).toBe(bank - 20 + t.bets.reduce((n, b) => n + b.pay!, 0));
  });
  it('of aces gets one card each', () => {
    const { g, t } = table(6, [0, 13]);
    g.act(0, { k: 'split' });
    expect(t.bets.map((b) => [b.cards!.length, b.stood])).toEqual([[2, true], [2, true]]);
  });
  it('needs the same worth and enough money', () => {
    const { g, w, t } = table(6, [9, 12]);
    expect(canSplit(w, t.bets[0])).toBe(true);
    w.players[0].cash = 9;
    g.act(0, { k: 'split' });
    expect(t.bets).toHaveLength(1);
    t.bets[0].cards = [9, 8];
    w.players[0].cash = 100;
    g.act(0, { k: 'split' });
    expect(t.bets).toHaveLength(1);
  });
});

describe('while friends are choosing', () => {
  it('I can stake on the dealer going over, once, and only when I am done', () => {
    const { g, w, t } = table(5, [9, 9], [9, 4]);
    const bank = w.players[0].cash;
    const go = (amt: number, pick = BUST) => g.act(0, { k: 'bets', bets: [[pick, amt]] });
    go(20);
    expect(w.players[0].cash).toBe(bank);
    g.act(0, { k: 'stand' });
    for (const bad of [0, -5, 4, 1.5, NaN, LIMITS[w.day - 1] + 1]) go(bad);
    go(20, 0);
    g.act(0, { k: 'bets', bets: null } as never);
    expect(w.players[0].cash).toBe(bank);
    go(20);
    go(20);
    expect(w.players[0].cash).toBe(bank - 20);
    g.act(1, { k: 'stand' });
    run(g, 0.05);
    expect(t.phase).toBe('deal');
    t.result = [5, 9, 9];
    finish(g);
    expect(t.bets.find((b) => b.pick === BUST)!.pay).toBe(46);
  });
  it('the dealer plays on for that stake when every hand is over', () => {
    const { g, t } = table(5, [9, 9, 9], [9, 4]);
    t.bets[0].stood = true;
    g.act(0, { k: 'bets', bets: [[BUST, 10]] });
    t.bets[1].cards = [9, 9, 9];
    t.bets[1].stood = true;
    finish(g);
    expect(count(t.result)).toBeGreaterThanOrEqual(17);
  });
  it('I can tell them to take a card or not, until the next one', () => {
    const { g, t } = table(5, [9, 9], [1, 2]);
    g.act(0, { k: 'hint', p: 1, hit: true });
    g.act(0, { k: 'hint', p: 1, hit: false });
    g.act(1, { k: 'hint', p: 1, hit: true });
    g.act(0, { k: 'hint', p: 7, hit: true });
    g.act(0, { k: 'hint', p: 1 } as never);
    expect(t.bets[1].hints).toEqual([[0, false]]);
    g.act(1, { k: 'hit' });
    expect(t.bets[1].hints).toBeUndefined();
  });
});

it('does not wait for a player who left', () => {
  const { g, t } = table(8, [8, 21], [8, 21]);
  g.leave(1);
  run(g, 0.5);
  expect(t.phase).toBe('run');
  g.act(0, { k: 'stand' });
  run(g, 0.1);
  expect(t.phase).not.toBe('run');
  run(g, 9);
  expect(g.world.tables[s].phase === 'open' || t.bets.every((b) => b.pay !== undefined)).toBe(true);
});

it('counts doubles, splits and dealer bets towards the same table limit', () => {
  const { g, w, t } = table(5, [7, 20], [9, 4]);
  const p = w.players[0];
  t.bets[0].amt = LIMITS[w.day - 1] - 40;
  p.cash -= t.bets[0].amt - 10;
  const before = p.cash;
  g.act(0, { k: 'split' });
  g.act(0, { k: 'double' });
  g.act(0, { k: 'stand' });
  g.act(0, { k: 'bets', bets: [[BUST, 41]] });
  expect(p.cash).toBe(before);
  g.act(0, { k: 'bets', bets: [[BUST, 40]] });
  expect(p.cash).toBe(before - 40);
});

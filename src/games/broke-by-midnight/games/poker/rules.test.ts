import { describe, expect, it } from 'vitest';
import { at, dice, goTo, run, started } from '../../test/helpers';
import { decide } from '../../sim/bluff';
import type { Game } from '../../sim/game';
import { HANDS, kind, strength, suggest, title } from '../../sim/hands';
import { whereabouts } from '../../sim/regulars';
import { GUESTS, LIMITS, worth, type Hand, type Poker, type World } from '../../sim/world';
import { RAISES, ante, holding, live, pot, share } from './rules';

const S = at('poker');
const T = (g: Game) => g.world.tables[S];
const K = (g: Game) => T(g).poker!;
const mine = (g: Game, p = 0) => K(g).hands.find((h) => h.p === p)!;
const until = (g: Game, what: () => unknown, most = 60) => { for (let t = 0; t < most * 60 && !what(); t++) g.step(); expect(what()).toBeTruthy(); };
/** All money there is, on people, in pots and on the floor. */
const all = (w: World) => [...w.players, ...w.regulars!].reduce((n, p) => n + p.cash, 0) + w.tables.reduce((n, t) => n + (t.poker?.hands.some((h) => h.won !== undefined) ? 0 : t.poker?.hands.reduce((m, h) => m + h.all, 0) ?? 0), 0);
/** Friends only, so that nothing is left to the guests. */
const friends = (n: number, seed = 5) => {
  const g = started(seed, n);
  g.world.regulars = [];
  for (let i = 0; i < n; i++) { goTo(g, i, S); g.act(i, { k: 'again' }); }
  g.world.regulars!.forEach((r) => { r.cash = 0; });
  until(g, () => { g.world.regulars!.forEach((r) => { r.cash = 0; }); return K(g).turn >= 0; });
  return g;
};
const turn = (g: Game) => K(g).hands[K(g).turn];

describe('hands', () => {
  it('are ranked and named', () => {
    const say = (c: number[]) => [HANDS[kind(c)], title(c)];
    expect(say([0, 9, 10, 11, 12])).toEqual(['Royal flush', 'Royal flush']);
    expect(say([0, 1, 2, 3, 4])[0]).toBe('Straight flush');
    expect(say([0, 14, 2, 3, 4])[0]).toBe('Straight');
    expect(say([12, 0, 24, 10, 9])[0]).toBe('Straight');
    expect(say([12, 0, 14, 2, 3])[0]).toBe('High card');
    expect(say([0, 13, 26, 39, 4])).toEqual(['Four of a kind', 'Four Aces']);
    expect(say([0, 13, 26, 4, 17])[0]).toBe('Full house');
    expect(say([0, 3, 5, 7, 9])[0]).toBe('Flush');
    expect(say([5, 18, 31, 4, 9])[1]).toBe('Three Sixes');
    expect(say([0, 13, 3, 4, 17])[0]).toBe('Two pair');
    expect(say([2, 15, 5, 7, 22])).toEqual(['Pair', 'Pair of Threes']);
    expect(say([2, 14, 5, 7, 25])[1]).toBe('King high');
  });
  it('beat each other down to the last card', () => {
    const order = [[2, 14, 5, 7, 25], [2, 14, 5, 7, 26], [2, 15, 5, 7, 22], [2, 15, 5, 7, 23], [0, 14, 2, 3, 4], [1, 15, 2 + 13 + 13 - 13 + 13, 3, 4 + 13]];
    const n = order.slice(0, 5).map(strength);
    expect([...n].sort((a, b) => a - b)).toEqual(n);
    // The wheel is the lowest straight.
    expect(strength([1, 15, 3, 4, 5])).toBeGreaterThan(strength([0, 14, 2, 3, 4]));
    expect(strength([0, 1 + 13, 5, 7, 9])).toBe(strength([13, 1, 5 + 13, 7 + 13, 9 + 26]));
  });
  it('suggest what to keep', () => {
    expect(suggest([0, 13, 3, 4, 18])).toBe(0b11011 & suggest([0, 13, 3, 4, 18]) | 0b00011);
    expect(suggest([0, 1, 2, 3, 4])).toBe(31);
    expect(suggest([0, 13, 26, 4, 17])).toBe(31);
    expect(suggest([1, 3, 5, 7, 23])).toBe(0b01111);
    expect(suggest([1, 16, 5, 25, 23])).toBe(0b11000);
  });
});

describe('a hand among friends', () => {
  it('takes an ante from everybody and gives the whole pot to the best hand', () => {
    const g = friends(3), w = g.world, a = ante(w), before = all(w);
    expect(K(g).hands.map((h) => h.all)).toEqual([a, a, a]);
    expect(new Set(K(g).hands.flatMap((h) => h.cards)).size).toBe(15);
    const first = turn(g).p, second = K(g).hands[(K(g).turn + 1) % 3].p;
    g.act(second, { k: 'raise' });
    expect(turn(g).p).toBe(first);
    g.act(first, { k: 'raise' });
    expect(mine(g, first)).toMatchObject({ did: 'bet', all: 3 * a });
    expect(g.events.at(-1)).toEqual({ k: 'bet', p: first, s: S, amt: 2 * a });
    g.act(second, { k: 'raise' });
    expect(mine(g, second)).toMatchObject({ did: 'raise', all: 5 * a });
    expect(g.events.at(-1)).toEqual({ k: 'bet', p: second, s: S, amt: 4 * a });
    g.act(turn(g).p, { k: 'fold' });
    g.act(first, { k: 'call' });
    expect(K(g).round).toBe(2);
    const old = mine(g, first).cards;
    g.act(first, { k: 'keep', bits: 0b00011 });
    g.act(first, { k: 'keep', bits: 0 });
    expect(mine(g, first).cards.slice(0, 2)).toEqual(old.slice(0, 2));
    expect(mine(g, first)).toMatchObject({ drew: 3 });
    g.act(second, { k: 'keep', bits: 31 });
    until(g, () => K(g).round === 3 && K(g).turn >= 0, 3);
    g.act(turn(g).p, { k: 'raise' });
    expect(K(g).price).toBe(4 * a);
    g.act(turn(g).p, { k: 'call' });
    expect(K(g).round).toBe(4);
    const [x, y] = [first, second].map((p) => strength(mine(g, p).cards));
    g.events = [];
    until(g, () => K(g).round === 5, 5);
    const best = x > y ? first : second;
    expect(mine(g, best).won).toBe(a + 9 * a * 2);
    expect(all(w)).toBe(before);
    expect(g.events.filter((e) => e.k === 'net').map((e) => e.k === 'net' && e.pay - e.stake).reduce((n, m) => Number(n) + Number(m), 0)).toBe(0);
    until(g, () => K(g).turn >= 0, 12);
    expect(T(g).bets).toHaveLength(3);
  });
  it('ends without showing when all but one give up', () => {
    const g = friends(2), w = g.world, one = turn(g).p;
    g.act(one, { k: 'raise' });
    g.act(turn(g).p, { k: 'fold' });
    expect(K(g).round).toBe(5);
    expect(mine(g, one).won).toBe(4 * ante(w));
    expect(w.players[one].cash - w.players[1 - one].cash).toBe(2 * ante(w));
  });
  it('never asks for more than the limit of the night', () => {
    LIMITS.forEach((limit, i) => expect(ante({ day: i + 1 } as World) * (1 + RAISES * 2 + RAISES * 4)).toBeLessThan(limit));
  });
  it('takes a second press on Play for the same yes', () => {
    const g = started(5, 1);
    goTo(g, 0, S);
    g.act(0, { k: 'again' });
    g.act(0, { k: 'again' });
    expect(g.world.tables[S].poker!.in).toEqual([0]);
  });

  it('gives up for whoever takes too long, and does not deal them in again', () => {
    const g = friends(3), slow = turn(g).p;
    run(g, 10.1);
    // For nothing they stay in.
    expect(mine(g, slow)).toMatchObject({ did: 'check' });
    g.act(turn(g).p, { k: 'raise' });
    const late = turn(g).p;
    run(g, 10.1);
    expect(mine(g, late).out).toBe(true);
    expect(K(g).in).not.toContain(slow);
    expect(K(g).in).not.toContain(late);
  });
  it('gives up the cards of whoever leaves, falls off their stool or loses the line', () => {
    for (const how of ['leave', 'fall', 'gone'] as const) {
      const g = friends(3), p = turn(g).p;
      if (how === 'leave') g.act(p, { k: 'leave' });
      else if (how === 'fall') g.topple(g.world.players[p], 1, 0, 9);
      else g.leave(p);
      run(g, 0.1);
      expect(mine(g, p).out).toBe(true);
      expect(turn(g).p).not.toBe(p);
      expect(holding(T(g), p)).toBe(false);
    }
  });
  it('lets somebody stay in with the last of their money, for their share of the pot', () => {
    const hand = (all: number, cards: number[], out = false): Hand => ({ p: 0, seat: 0, cards, bet: 0, was: 0, all, at: 0, out });
    const aces = [0, 13, 26, 39, 5], kings = [12, 25, 38, 6, 7], low = [1, 15, 3, 5, 8];
    const hands = [hand(20, aces), hand(100, kings), hand(100, low), hand(50, aces, true)];
    share(hands);
    expect(hands.map((h) => h.won)).toEqual([80, 190, 0, 0]);
    const same = [hand(5, [0, 14, 5, 7, 9]), hand(5, [13, 1, 18, 20, 35]), hand(5, low, true)];
    share(same);
    expect(same.map((h) => h.won)).toEqual([8, 7, 0]);
    const alone = [hand(10, low), hand(30, kings)];
    share(alone);
    expect(alone.map((h) => h.won)).toEqual([0, 40]);
  });
  it('plays on to the end when somebody has nothing left to bet', () => {
    const g = friends(2), w = g.world, before = all(w), one = turn(g).p;
    w.players[1 - one].cash = 3;
    const now = all(w);
    g.act(one, { k: 'raise' });
    g.act(1 - one, { k: 'call' });
    expect(mine(g, 1 - one).did).toBe('all in');
    [0, 1].forEach((p) => g.act(p, { k: 'keep', bits: 31 }));
    until(g, () => K(g).round === 5, 8);
    expect(all(w)).toBe(now);
    expect(before).toBeGreaterThan(now);
  });
});

/** Somebody at the table with the guests of the house. */
function table(seed: number, play: (g: Game, h: Hand, k: Poker) => 'call' | 'raise' | 'fold', seconds: number, watch?: (g: Game) => void): Game {
  const g = started(seed, 1), w = g.world;
  goTo(g, 0, S);
  g.act(0, { k: 'again' });
  for (let i = 0; i < seconds * 60; i++) {
    w.until = w.clock + 200;
    g.step();
    watch?.(g);
    const h = K(g).hands.find((q) => q.p === 0 && !q.out);
    if (i % 20 || !h) continue;
    if (K(g).round === 2) g.act(0, { k: 'keep', bits: suggest(h.cards) });
    else if (turn(g) === h) g.act(0, { k: play(g, h, K(g)) });
  }
  return g;
}

describe('the guests of the house', () => {
  it('come over when a player sits down, and go back when the player leaves', () => {
    const g = started(1, 1), w = g.world;
    run(g, 5);
    goTo(g, 0, S);
    g.act(0, { k: 'again' });
    until(g, () => K(g).hands.length === 4, 14);
    expect(w.regulars!.filter((r) => r.at === S && whereabouts(r, w.clock).there)).toHaveLength(3);
    expect(new Set([w.players[0].seat, ...w.regulars!.filter((r) => r.at === S).map((r) => r.seat)]).size).toBe(4);
    g.act(0, { k: 'leave' });
    until(g, () => !w.regulars!.some((r) => r.at === S), 40);
    run(g, 6);
    expect(T(g).phase).toBe('open');
  });
  it('make room for friends and always leave a stool', () => {
    const g = started(2, 3), w = g.world;
    for (const i of [0, 1, 2]) {
      goTo(g, i, S);
      g.act(i, { k: 'again' });
      run(g, 45);
      const guests = w.regulars!.filter((r) => r.at === S).length, ours = w.players.filter((p) => p.at === S).length;
      expect(guests + ours).toBeLessThan(6);
      if (ours) expect(guests + ours).toBeGreaterThanOrEqual(4);
    }
  });
  it('do not leave me waiting when my friends only sit there', () => {
    const g = started(5, 4);
    for (let i = 0; i < 4; i++) goTo(g, i, S);
    g.act(0, { k: 'again' });
    until(g, () => K(g).hands.length === 2, 40);
    expect(K(g).hands.some((h) => h.p < 0)).toBe(true);
  });
  it('neither make nor lose money together with us', () => {
    let sum = 0;
    const g = table(3, () => 'call', 1);
    const w = g.world;
    // Only at the poker table money moves: the others have none to bet.
    w.tables[S].poker!.hands.length = 0;
    w.regulars!.forEach((r) => { r.bets = 1e9; });
    sum = all(w);
    for (let i = 0; i < 60 * 60; i++) {
      w.regulars!.forEach((r) => { r.bets = 1e9; });
      g.step();
      if (i % 20 === 0 && turn(g)?.p === 0) g.act(0, { k: 'call' });
      if (K(g).round === 2) g.act(0, { k: 'keep', bits: 31 });
      expect(all(w)).toBe(sum);
    }
  });
  it('each have a habit of their own', () => {
    const luck = dice(9), seen = GUESTS.map(() => ({ fold: 0, call: 0, raise: 0 })), N = 4000;
    for (let i = 0; i < N; i++) {
      const cards: number[] = [];
      while (cards.length < 5) { const c = Math.floor(luck() * 52); if (!cards.includes(c)) cards.push(c); }
      seen.forEach((s, look) => { s[decide(look, cards, { price: 10, pot: 30, others: 3, raises: 1, pat: false, drawn: false, canRaise: true }, luck)]++; });
    }
    const [mickey, lola, vince, dot, roxy, earl] = seen.map((s) => ({ fold: s.fold / N, raise: s.raise / N }));
    console.log('fold / raise against a bet:', GUESTS.map((n, i) => `${n} ${Math.round(seen[i].fold / N * 100)}/${Math.round(seen[i].raise / N * 100)}`).join(', '));
    expect(dot.fold).toBeGreaterThan(mickey.fold + 0.15);
    expect(Math.min(lola.raise, vince.raise)).toBeGreaterThan(2 * Math.max(mickey.raise, dot.raise));
    expect(earl.raise).toBeLessThan(0.03);
    expect(roxy.fold).toBeGreaterThan(0.35);
    for (const s of seen) expect(s.fold / N).toBeLessThan(0.85);
  });
  it.runIf(import.meta.env.MODE === 'long')('are no cash machine: calling everything and raising everything both lose', () => {
    const rate = (play: Parameters<typeof table>[1]) => {
      let won = 0, hands = 0;
      for (let seed = 1; seed <= 12; seed++) {
        let was = 0;
        table(seed, play, 500, (g) => {
          const w = g.world, h = K(g).hands.find((q) => q.p === 0);
          for (const p of [w.players[0], ...(w.regulars ?? [])]) if (K(g)?.round === 0 && p.cash < 200) p.cash = 250;
          if (K(g).round === 5 && was !== 5 && h) { won += (h.won! - h.all) / ante(w); hands++; }
          was = K(g).round;
        });
      }
      return [won / hands, hands];
    };
    const [call, n] = rate(() => 'call'), [raise] = rate(() => 'raise');
    const [sane] = rate((_g, h, k) => (kind(h.cards) < 8 ? 'raise' : kind(h.cards) === 8 || k.price === h.bet ? 'call' : 'fold'));
    console.log(`antes won a hand: always call ${call.toFixed(2)}, always raise ${raise.toFixed(2)}, sensible ${sane.toFixed(2)} (${n} hands)`);
    expect(call).toBeLessThan(0);
    expect(raise).toBeLessThan(0);
    expect(sane).toBeGreaterThan(Math.max(call, raise));
    expect(Math.abs(sane)).toBeLessThan(1.5);
  });
  it('go on after a change of host, in the middle of a hand', async () => {
    const { Game: Again } = await import('../../sim/game');
    const g = table(4, () => 'call', 14);
    until(g, () => K(g).round === 1 && K(g).turn >= 0, 60);
    const h = new Again(JSON.parse(JSON.stringify(g.world)), dice(1));
    until(h, () => K(h).round === 5, 60);
    expect(worth(h.world.players[0])).toBeDefined();
    expect(pot(K(h))).toBeGreaterThan(0);
    expect(live(K(h)).length).toBeGreaterThan(0);
  });
});

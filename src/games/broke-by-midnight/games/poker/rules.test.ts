import { describe, expect, it } from 'vitest';
import { at, dice, goTo, run, started } from '../../test/helpers';
import { decide } from '../../sim/bluff';
import type { Game } from '../../sim/game';
import { HANDS, kind, strength, bestFive, grouped, title } from '../../sim/hands';
import { whereabouts } from '../../sim/regulars';
import { GUESTS, worth, type Hand, type Poker, type World } from '../../sim/world';
import { smallBlind, canRaise, holding, live, pot, share } from './rules';

const S = at('poker');
const T = (g: Game) => g.world.tables[S];
const K = (g: Game) => T(g).poker!;
const mine = (g: Game, p = 0) => K(g).hands.find((h) => h.p === p)!;
const until = (g: Game, what: () => unknown, most = 60) => { for (let t = 0; t < most * 60 && !what(); t++) g.step(); expect(what()).toBeTruthy(); };
/** All money there is, on people, in pots and on the floor. */
const all = (w: World) => [...w.players, ...w.regulars!].reduce((n, p) => n + p.cash, 0) + w.tables.reduce((n, t) => n + (t.poker?.hands.some((h) => h.won !== undefined) ? 0 : t.poker?.hands.reduce((m, h) => m + h.all, 0) ?? 0), 0);
/** The guests lie on the floor with their money, so no hand has them in it and no stranger is needed. */
const alone = (g: Game) => {
  run(g, 0.3);
  g.world.regulars!.forEach((r) => Object.assign(r, { at: -1, down: 1e9, cash: 2500 }));
};
/** Friends only, so that nothing is left to the guests. */
const friends = (n: number, seed = 5) => {
  const g = started(seed, n);
  for (const p of g.world.players) p.cash = 2500;
  alone(g);
  for (let i = 0; i < n; i++) { goTo(g, i, S); g.act(i, { k: 'again' }); }
  until(g, () => K(g).turn >= 0);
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
    const order = [[2, 14, 5, 7, 25], [2, 14, 5, 7, 26], [2, 15, 5, 7, 22], [2, 15, 5, 7, 23], [0, 14, 2, 3, 4]];
    const n = order.map(strength);
    expect([...n].sort((a, b) => a - b)).toEqual(n);
    // The wheel is the lowest straight.
    expect(strength([1, 15, 3, 4, 5])).toBeGreaterThan(strength([0, 14, 2, 3, 4]));
    expect(strength([0, 1 + 13, 5, 7, 9])).toBe(strength([13, 1, 5 + 13, 7 + 13, 9 + 26]));
  });
  it('takes any five from seven, including the board, the better full house and an ace-low straight', () => {
    expect(title(bestFive([0, 9, 10, 11, 12, 13, 14]))).toBe('Royal flush');
    expect(strength(bestFive([0, 13, 26, 12, 25, 38, 4]))).toBe(strength([0, 13, 26, 12, 25]));
    expect(title(bestFive([0, 14, 2, 3, 4, 17, 26]))).toBe('Straight');
    expect(grouped([9, 22, 12, 25, 35])).toEqual([9, 22, 35, 12, 25]);
    expect(title([9, 22])).toBe('Pair of Tens');
    expect(title([11, 7])).toBe('Queen high');
  });
});

describe('Texas Hold’em', () => {
  it('posts the button small blind heads-up, acts first preflop and last afterwards, then rotates', () => {
    const g = friends(2), [big, button] = K(g).hands;
    expect(T(g).button).toBe(button.seat);
    expect([big.all, button.all]).toEqual([2 * smallBlind(g.world), smallBlind(g.world)]);
    expect(turn(g)).toBe(button);
    expect(holding(T(g), button.p)).toBe(true);
    g.act(button.p, { k: 'call' });
    expect(turn(g)).toBe(big);
    g.act(big.p, { k: 'call' });
    expect(big.last).toBe('check');
    expect(button.last).toBe('call');
    expect(big.did).toBeUndefined();
    for (const n of [3, 4, 5]) {
      until(g, () => K(g).turn >= 0);
      expect(turn(g)).toBe(big);
      expect(K(g).board).toHaveLength(n);
      g.act(big.p, { k: 'call' }); g.act(button.p, { k: 'call' });
    }
    until(g, () => K(g).round === 5);
    expect(holding(T(g), button.p)).toBe(false);
    expect(big.best).toHaveLength(5);
    until(g, () => K(g).round === 1);
    expect(T(g).button).toBe(big.seat);
  });
  it('posts the first two seats after the button and honours differently sized raises', () => {
    const g = friends(4), [a,b,c,d] = K(g).hands;
    const unit = smallBlind(g.world);
    expect(K(g).hands.map((h) => h.all)).toEqual([unit, 2 * unit, 0, 0]);
    expect(turn(g)).toBe(c);
    for (const amt of [0, -1, 0.1, NaN, Infinity, 9, 1e9]) g.act(c.p, { k: 'raise', amt });
    expect(c.all).toBe(0);
    g.act(c.p, { k: 'raise', amt: 5 * unit });
    expect(c.all).toBe(7 * unit);
    expect(g.events.at(-1)).toMatchObject({ k: 'bet', p: c.p, amt: 7 * unit });
    g.act(d.p, { k: 'raise', amt: 4 * unit });
    expect(turn(g)).toBe(d);
    g.world.players[d.p].cash = 7 * unit + 7;
    g.act(d.p, { k: 'raise', amt: 7 });
    expect(d.did).toBe('all in');
    expect(K(g).minimum).toBe(5 * unit);
    for (const h of [a,b]) g.act(h.p, { k: 'call' });
    expect(turn(g)).toBe(c);
    expect(canRaise(g.world, K(g), c)).toBe(false);
    g.act(c.p, { k: 'call' });
    expect(pot(K(g))).toBe(4 * (7 * unit + 7));
  });
  it('splits a tied main pot, settles side pots separately and gives an odd chip left of the button', () => {
    const hands = [[0, 13], [26, 39], [6, 19], [8, 21]].map((cards, i): Hand =>
      ({ cards, p: i, seat: i, at: 0, bet: 0, was: 0, all: [5, 5, 20, 32][i] }));
    const board = [1, 16, 31, 10, 25];
    share(hands, board);
    expect(hands.map((h) => h.won)).toEqual([10, 10, 0, 42]);
    hands[2].out = true;
    share(hands.slice(0, 3), board);
    expect(hands.slice(0, 3).map((h) => h.won)).toEqual([15, 15, 0]);
    hands[2].all = 5;
    share(hands.slice(0, 3), board);
    expect(hands.slice(0, 3).map((h) => h.won)).toEqual([8, 7, 0]);
  });
  it('keeps an all-in player in the hand, folds a departing player and pays every chip once', () => {
    const g = friends(3), [a,b,c] = K(g).hands, before = all(g.world);
    g.act(c.p, { k: 'raise', amt: g.world.players[c.p].cash - 2 * smallBlind(g.world) });
    g.act(c.p, { k: 'leave' });
    g.act(a.p, { k: 'leave' });
    until(g, () => a.out);
    expect(c.out).toBeFalsy();
    g.act(b.p, { k: 'call' });
    until(g, () => K(g).round === 5);
    expect(K(g).board).toHaveLength(5);
    expect(all(g.world)).toBe(before);
  });
  it('runs out the board without asking for an unmatched bet when the big blind is short', () => {
    const g = started(71, 2);
    alone(g);
    for (const id of [0, 1]) { goTo(g, id, S); g.act(id, { k: 'again' }); }
    g.world.players[1].cash = 3;
    until(g, () => K(g).round === 5, 7);
    expect(K(g).board).toHaveLength(5);
    expect(K(g).hands.map((h) => h.all)).toEqual([3, smallBlind(g.world)]);
  });
  it('keeps an all-in locked if a payout arrives from another table', () => {
    const g = friends(3), [a, b, c] = K(g).hands;
    g.world.players[c.p].cash = 10;
    g.act(c.p, { k: 'call' });
    g.world.players[c.p].cash += 25;
    g.act(c.p, { k: 'leave' });
    g.act(a.p, { k: 'call' });
    g.act(b.p, { k: 'call' });
    until(g, () => K(g).turn >= 0);
    expect(c.out).toBeFalsy();
    g.act(a.p, { k: 'call' });
    g.act(b.p, { k: 'call' });
    expect(K(g).round).toBe(3);
  });
  it('deals reproducible, distinct cards to two through eight friends and settles before the deadline', () => {
    for (let n = 2; n <= 8; n++) {
      const play = () => {
        const g = friends(n, 76 + n), k = K(g), before = all(g.world), start = g.world.clock;
        expect(k.hands).toHaveLength(n);
        expect(k.hands.every((h) => h.cards.length === 2)).toBe(true);
        until(g, () => { if (turn(g)) g.act(turn(g).p, { k: 'call' }); return k.round === 5; });
        expect(all(g.world)).toBe(before);
        expect(g.world.clock - start).toBeLessThan(180);
        expect(new Set([...k.board, ...k.hands.flatMap((h) => h.cards)]).size).toBe(2 * n + 5);
        return k;
      };
      expect(play()).toEqual(play());
    }
  });
  it('sends each guest only their two cards in a fresh snapshot and subsequent updates', async () => {
    const { HostSession } = await import('../../../party/session');
    const { RULES } = await import('../../sim/game');
    const { idleInput } = await import('../../../party/types');
    const g = friends(3);
    const packets = new Map<string, Poker>();
    const full = new Set<string>();
    const host = new HostSession({ ...RULES, create: () => g }, 0, (peer, s) => {
      const tables = JSON.parse(s.w ?? s.d ?? '{}').tables;
      if (s.w) full.add(peer);
      if (tables) packets.set(peer, tables[S].poker);
    });
    host.add('a', 1); host.add('b', 2); host.add('rail', g.join('Rail', 3));
    const send = () => { for (let n = 0; n < 3; n++) host.tick(idleInput(0)); };
    send();
    for (const [peer, seat] of [['a', 1], ['b', 2]] as const) {
      for (const h of packets.get(peer)!.hands) expect(h.cards).toEqual(h.p === seat ? mine(g, seat).cards : [52, 52]);
    }
    const first = turn(g).p;
    full.clear();
    packets.clear();
    g.act(first, { k: 'fold' });
    host.add('late', g.join('Late', 4));
    send();
    expect(full).toEqual(new Set(['late']));
    expect(K(g).showing).toBeFalsy();
    for (const peer of ['rail', 'late', 'a', 'b']) {
      const seat = peer === 'a' ? 1 : peer === 'b' ? 2 : -1;
      for (const h of packets.get(peer)!.hands) expect(h.cards).toEqual(h.p === seat ? mine(g, seat).cards : [52, 52]);
    }
    until(g, () => { if (turn(g)) g.act(turn(g).p, { k: 'call' }); return K(g).round === 5; });
    send();
    for (const h of packets.get('late')!.hands) expect(h.cards).toEqual(h.p === first ? [52, 52] : mine(g, h.p).cards);
    for (const h of packets.get('a')!.hands) expect(h.cards).toEqual(h.p === first && first !== 1 ? [52, 52] : mine(g, h.p).cards);
  });
  it('finishes even if a full table stops responding', () => {
    const g = friends(8);
    until(g, () => K(g).round === 5, 170);
    expect(live(K(g)).length).toBeGreaterThan(0);
  });
});

function table(seed: number, play: (g: Game, h: Hand, k: Poker) => 'call' | 'raise' | 'fold', seconds: number, watch?: (g: Game) => void): Game {
  const g = started(seed, 1), w = g.world;
  w.day = 4;
  w.players[0].cash = 2500;
  goTo(g, 0, S);
  g.act(0, { k: 'again' });
  for (let i = 0; i < seconds * 60; i++) {
    w.until = w.clock + 200;
    g.step();
    watch?.(g);
    const h = K(g).hands.find((q) => q.p === 0 && !q.out);
    if (i % 20 || !h) continue;
    if (turn(g) === h) g.act(0, { k: play(g, h, K(g)) });
  }
  return g;
}

describe('the guests of the house', () => {
  it('come over when a player sits down, and stay at the table when the player leaves', () => {
    const g = started(1, 1), w = g.world;
    g.world.day = 4;
    for (const p of g.world.players) p.cash = 2500;
    run(g, 5);
    goTo(g, 0, S);
    g.act(0, { k: 'again' });
    until(g, () => K(g).hands.length === 4, 14);
    expect(w.regulars!.filter((r) => r.at === S && whereabouts(r, w.clock).there)).toHaveLength(3);
    expect(new Set([w.players[0].seat, ...w.regulars!.filter((r) => r.at === S).map((r) => r.seat)]).size).toBe(4);
    g.act(0, { k: 'leave' });
    run(g, 8);
    expect(w.regulars!.filter((r) => r.at === S && whereabouts(r, w.clock).there).length).toBeGreaterThanOrEqual(2);
    expect(T(g).phase).toBe('open');
  });
  it('make room for friends and always leave a stool', () => {
    const g = started(2, 3), w = g.world;
    g.world.day = 4;
    for (const p of g.world.players) p.cash = 2500;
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
    g.world.day = 4;
    for (const p of g.world.players) p.cash = 2500;
    for (let i = 0; i < 4; i++) goTo(g, i, S);
    g.act(0, { k: 'again' });
    until(g, () => K(g).hands.length >= 2, 40);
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
      expect(all(w)).toBe(sum);
    }
  });
  it('each have a habit of their own', () => {
    const luck = dice(9), seen = GUESTS.map(() => ({ fold: 0, call: 0, raise: 0 })), N = 4000;
    for (let i = 0; i < N; i++) {
      const cards: number[] = [];
      while (cards.length < 5) { const c = Math.floor(luck() * 52); if (!cards.includes(c)) cards.push(c); }
      seen.forEach((s, look) => { s[decide(look, cards.slice(0, 2), { price: 10, pot: 30, others: 3, raises: 1, board: cards.slice(2), canRaise: true }, luck)]++; });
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
          for (const p of [w.players[0], ...(w.regulars ?? [])]) if (K(g)?.round === 0 && p.cash < 2000) p.cash = 2500;
          if (K(g).round === 5 && was !== 5 && h) { won += (h.won! - h.all) / smallBlind(w); hands++; }
          was = K(g).round;
        });
      }
      return [won / hands, hands];
    };
    const [call, n] = rate(() => 'call'), [raise] = rate(() => 'raise');
    const [sane] = rate((g, h, k) => decide(4, h.cards, { price: k.price - h.bet, pot: pot(k), board: k.board, others: live(k).length - 1, raises: k.raises, canRaise: canRaise(g.world, k, h) }, g.luck));
    console.log(`small blinds won a hand: always call ${call.toFixed(2)}, always raise ${raise.toFixed(2)}, sensible ${sane.toFixed(2)} (${n} hands)`);
    expect(call).toBeLessThan(0);
    expect(raise).toBeLessThan(0);
    expect(sane).toBeGreaterThan(Math.max(call, raise));
    expect(Math.abs(sane)).toBeLessThan(1.5);
  });
  it('go on after a change of host, in the middle of a hand', async () => {
    const { Game: Again } = await import('../../sim/game');
    const g = table(4, () => 'call', 1);
    until(g, () => K(g).round === 1 && K(g).turn >= 0, 60);
    const h = new Again(JSON.parse(JSON.stringify(g.world)), dice(1));
    until(h, () => K(h).round === 5, 60);
    expect(worth(h.world.players[0])).toBeDefined();
    expect(pot(K(h))).toBeGreaterThan(0);
    expect(live(K(h)).length).toBeGreaterThan(0);
  });
});

it.each([true, false])('locks an all-in through an outside payout, leaving the seat = %s', (leave) => {
  const g = friends(2), [big, small] = K(g).hands;
  const stack = g.world.players[small.p].cash + small.all;
  g.act(small.p, { k: 'raise', amt: stack - K(g).price });
  if (leave) g.act(small.p, { k: 'leave' });
  g.world.players[small.p].cash++;
  g.world.players[big.p].cash += 100;
  g.step();
  expect(small.out).toBeFalsy();
  expect(canRaise(g.world, K(g), big)).toBe(false);
  g.act(big.p, { k: 'call' });
  until(g, () => K(g).round === 5);
  expect(K(g).board).toHaveLength(5);
  expect(small.won! + big.won!).toBe(2 * stack);
});

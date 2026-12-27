import { expect, it } from 'vitest';
import { RED } from '../games/roulette/rules';
import { PLACES } from '../sim/room';
import { debt, loan, riding } from '../sim/world';
import { at, goTo, started } from './helpers';

it('gives a stool to only one player even when both sit in the same tick', () => {
  const g = started(9, 2), s = at('slots');
  for (const p of g.world.players) {
    Object.assign(p, PLACES[s].seats[0]);
    g.act(p.id, { k: 'sit', s });
  }
  expect(g.world.players.map((p) => p.at)).toEqual([s, -1]);
  g.leave(0);
  g.act(1, { k: 'sit', s });
  expect(g.world.players.map((p) => p.at)).toEqual([-1, s]);
});

it('replays the same crowded floor, settling every departed stake exactly once', () => {
  const replay = () => {
    const g = started(122, 8), w = g.world;
    const kinds = ['roulette', 'blackjack', 'craps', 'horses', 'wheel', 'hilo', 'plinko', 'rocket', 'slots', 'mines'];
    kinds.forEach((kind, i) => {
      const id = i % 8;
      goTo(g, id, at(kind));
      const pick = kind === 'roulette' ? RED : 0;
      for (const amt of [0, -1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER, 25]) g.act(id, { k: 'bet', pick, amt });
      g.leave(id);
      g.act(id, { k: 'bet', pick, amt: 25 });
      expect(g.back(id)).toBe(true);
    });
    w.until = 2;
    for (let tick = 0; tick < 60 * 40 && w.phase !== 'night'; tick++) g.step();
    expect(w.phase).toBe('night');
    const results = g.events.filter((e) => e.k === 'result');
    expect(results.map((e) => e.s).sort()).toEqual(kinds.map(at).sort());
    for (const p of w.players) {
      const mine = results.filter((e) => e.p === p.id);
      const cash = loan(1) + mine.reduce((n, e) => n + e.pay - e.stake, 0);
      const taken = g.events.find((e) => (e.k === 'paid' || e.k === 'dragged') && e.p === p.id);
      expect(riding(w, p.id)).toBe(0);
      if (p.saved) {
        expect(taken).toBeUndefined();
        expect(p.cash).toBe(cash);
      } else {
        expect(taken).toMatchObject({ amt: Math.min(cash, debt(w.day)) });
        expect(p.cash).toBe(Math.max(0, cash - debt(w.day)));
      }
    }
    return { events: g.events, w };
  };
  expect(replay()).toEqual(replay());
});

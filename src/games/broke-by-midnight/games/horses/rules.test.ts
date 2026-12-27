import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { HORSES, horseAt, RACE } from './rules';

it('covers the whole field at the listed payouts', () => {
  expect(HORSES.reduce((s, c) => s + c.chance, 0)).toBeCloseTo(1);
  for (const c of HORSES) {
    expect(c.chance * c.pay).toBeGreaterThan(0.99);
    expect(c.chance * c.pay).toBeLessThanOrEqual(1);
  }
  // The stake needed to guarantee a dollar back must be at least a dollar.
  expect(HORSES.reduce((sum, h) => sum + 1 / h.pay, 0)).toBeGreaterThanOrEqual(1);
});

it('the winning horse is really in front at the end, and only then', () => {
  for (let w = 0; w < 5; w++) for (let f = 0; f <= 1; f += 0.1) {
    expect(horseAt(w, w, f, RACE)).toBe(1);
    expect(horseAt((w + 1) % 5, w, f, RACE)).toBeLessThan(0.96);
    for (let t = 0; t < RACE; t += 0.1) expect(horseAt((w + 1) % 5, w, f, t)).toBeLessThan(1);
  }
});

it('lets a bet move to another horse until they are off, and costs nothing', () => {
  const g = started(3), w = g.world, s = at('horses');
  goTo(g, 0, s);
  g.act(0, { k: 'move', pick: 2 });
  expect(w.tables[s].bets).toEqual([]);
  g.act(0, { k: 'bet', amt: 10, pick: 1 });
  g.act(0, { k: 'bet', amt: 15, pick: 4 });
  const left = w.players[0].cash, until = w.tables[s].until;
  for (const pick of [9, -1, 0.5, 2]) g.act(0, { k: 'move', pick });
  expect(w.tables[s].bets).toEqual([{ p: 0, amt: 25, pick: 2 }]);
  expect([w.players[0].cash, w.tables[s].until]).toEqual([left, until]);
  run(g, 10);
  expect(w.tables[s].phase).toBe('run');
  g.act(0, { k: 'move', pick: 0 });
  expect(w.tables[s].bets[0].pick).toBe(2);
});

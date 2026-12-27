import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { Game } from '../../sim/game';
import { crapsWin, shooter } from './rules';

it('wins on the point and loses on seven', () => {
  expect(crapsWin(0, 11)).toBe(true);
  expect(crapsWin(0, 12)).toBe(false);
  expect(crapsWin(5, 5)).toBe(true);
  expect(crapsWin(5, 7)).toBe(false);
  expect(crapsWin(5, 8)).toBeUndefined();
});

it('settles one shared craps result after the shooter leaves at midnight', () => {
  const rolls = [0.5, 0.2, 0.2, 0.2, 0.2];
  const g = new Game(undefined, () => rolls.shift() ?? 0.2);
  g.join('Shooter', 0);
  g.join('Friend', 1);
  g.act(0, { k: 'start' });
  g.world.day = 2;
  const s = at('craps');
  goTo(g, 0, s);
  goTo(g, 1, s);
  g.act(0, { k: 'bet', amt: 10, pick: 0 });
  g.act(1, { k: 'bet', amt: 5, pick: 1 });
  g.act(0, { k: 'roll' });
  run(g, 1.5);
  expect(g.world.tables[s]).toMatchObject({ point: 4, phase: 'count', shooter: 0 });
  g.leave(0);
  g.world.until = g.world.clock;
  while (g.world.tables[s].phase !== 'done') g.step();
  expect(g.world.tables[s].bets.map((b) => b.pay)).toEqual([20, 0]);
  expect(g.events.filter((e) => e.k === 'net').map((e) => [e.p, e.pay - e.stake])).toEqual([[0, 10], [1, -5]]);
  expect(g.world.phase).toBe('last');
});

it('lets the shooter roll when nobody else has money', () => {
  const g = started(14, 2);
  const s = at('craps');
  goTo(g, 0, s);
  goTo(g, 1, s);
  for (const p of g.world.players) p.cash = p.id ? 0 : 1;
  g.act(0, { k: 'bet', amt: 1, pick: 0 });
  g.act(0, { k: 'roll' });
  expect(g.world.tables[s].phase).toBe('run');
});

const table = (people: number, bets = people) => {
  const g = started(14, people);
  const s = at('craps');
  for (let i = 0; i < people; i++) goTo(g, i, s);
  for (let i = 0; i < bets; i++) g.act(i, { k: 'bet', amt: 10, pick: 0 });
  return { g, s, w: g.world, t: g.world.tables[s] };
};

it('passes the dice to the next bettor when the shooter leaves', () => {
  const { g, s, w, t } = table(4, 3);
  expect(shooter(w, t, s)).toBe(0);
  Object.assign(t, { point: 8, phase: 'count', until: w.clock + 3 });
  g.leave(0);
  // Not to the one who has no bet.
  const next = shooter(w, t, s)!;
  expect([1, 2]).toContain(next);
  g.act(3, { k: 'roll' });
  expect(t.phase).toBe('count');
  g.act(next, { k: 'roll' });
  expect(t).toMatchObject({ phase: 'run', shooter: next });
});

it('lets only the shooter pass the dice, and only to a bettor', () => {
  const { g, s, w, t } = table(3, 2);
  g.act(1, { k: 'pass', p: 1 });
  g.act(0, { k: 'pass', p: 2 });
  g.act(0, { k: 'pass', p: 99 });
  expect(shooter(w, t, s)).toBe(0);
  g.act(0, { k: 'pass', p: 1 });
  expect(shooter(w, t, s)).toBe(1);
});

it('moves the dice on after a seven-out and keeps them otherwise', () => {
  for (const [dice, next] of [[[3, 4], 1], [[4, 4], 0]] as const) {
    const { g, s, w, t } = table(2);
    Object.assign(t, { point: 8, phase: 'run', until: w.clock, result: [...dice] });
    run(g, 0.1);
    expect(t.phase).toBe('done');
    run(g, 3);
    expect(t.phase).toBe('open');
    for (const i of [0, 1]) g.act(i, { k: 'bet', amt: 10, pick: 0 });
    expect(shooter(w, t, s)).toBe(next);
  }
});

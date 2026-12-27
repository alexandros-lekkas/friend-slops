import { expect, it } from 'vitest';
import { spill, sweep } from '../sim/floor';
import { Game } from '../sim/game';
import { FINAL, REVEAL } from '../sim/evening';
import { DAYS, loan, riding, standings, worth } from '../sim/world';
import { at, dice, goTo, run, started } from './helpers';

it('matches last place even when their money is on the table', () => {
  const g = started(9, 2), w = g.world;
  w.players[1].cash = 200;
  goTo(g, 0, at('wheel'));
  g.act(0, { k: 'bet', pick: 0, amt: 100 });
  expect(w.players[g.join('Late', 3)].cash).toBe(200);
  w.players[1].cash = w.players[2].cash = 400;
  const late = w.players[g.join('Later', 4)];
  expect(worth(late)).toBe(worth(w.players[0]) + riding(w, 0));
});

it('does not pass loose money, a parcel or a flying shoe to a replacement', () => {
  const g = started(1, 8), w = g.world, [a, b] = w.players;
  Object.assign(a, { x: 0, z: 0, yaw: 0 });
  Object.assign(b, { x: 0, z: 6 });
  g.act(0, { k: 'throw' });
  expect(g.events.at(-1)).toMatchObject({ k: 'throw', hit: 1 });
  spill(g, b, b.id, 0, 6);
  w.tonight.parcel = { x: 0, z: 6, by: 1 };
  g.leave(1);
  expect(w.tonight.parcel.by).toBe(-1);
  expect(g.join('Late', 4)).toBe(1);
  expect(w.chips.length).toBeGreaterThan(0);
  sweep(g);
  run(g, 0.6);
  expect(w.players[1]).toMatchObject({ cash: loan(1), down: 0 });
});

it('returns a house guest’s spilled money to that guest at midnight', () => {
  const g = started();
  run(g, 0.3);
  const r = g.world.regulars![2], before = r.cash;
  spill(g, r, -1, 0, 0);
  expect(r.cash).toBeLessThan(before);
  sweep(g);
  expect(r.cash).toBe(before);
});

it('pays a stake once even across a host change and a second settlement', () => {
  const g = started(4, 2), s = at('wheel');
  goTo(g, 1, s);
  g.act(1, { k: 'bet', pick: 0, amt: 20 });
  run(g, 5);
  g.leave(0);
  const h = new Game(JSON.parse(JSON.stringify(g.world)), dice(8));
  const t = h.world.tables[s], b = t.bets[0];
  expect(t.phase).toBe('run');
  run(h, 3.2);
  const paid = b.pay!;
  h.settle(s, b, 7);
  h.step();
  expect(h.world.players[1].cash).toBe(loan(1) - 20 + paid);
  expect(h.events.filter((e) => e.k === 'result')).toHaveLength(1);
});

it('keeps the last receipt when its winner leaves and on a fresh snapshot', () => {
  const g = started(47, 2), w = g.world;
  w.day = DAYS;
  w.players[1].cash = 10000;
  w.until = w.clock;
  run(g, FINAL + REVEAL + 6);
  expect(w.phase).toBe('over');
  const final = standings(w);
  expect(final[0].p).toBe(1);
  g.leave(1);
  expect(standings(w)).toEqual(final);
  expect(standings(JSON.parse(JSON.stringify(w)))).toEqual(final);
});

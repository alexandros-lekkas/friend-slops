import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { loan } from '../../sim/world';
import { rocketHeight, rocketPay } from './rules';

it('the rocket pays who lets go in time', () => {
  const g = started(3);
  goTo(g, 0, at('rocket'));
  g.act(0, { k: 'bet', amt: 100, pick: 0 });
  run(g, 1.55);
  expect(g.world.tables[at('rocket')].phase).toBe('run');
  g.act(0, { k: 'grab' });
  expect(g.world.players[0].cash).toBeGreaterThanOrEqual(loan(1));
  g.act(0, { k: 'grab' });
  expect(g.world.players[0].cash).toBeLessThan(loan(1) + 10);
});

it('pays exactly what the button and the sign say', () => {
  for (const amt of [5, 25, 100, 250, 1000]) for (let ticks = 1; ticks < 60; ticks += 7) {
    const g = started(3);
    const w = g.world, s = at('rocket');
    goTo(g, 0, s);
    w.day = 5;
    w.players[0].cash = 5000;
    g.act(0, { k: 'bet', amt, pick: 0 });
    // Straight to a flight that is still going, whatever the luck.
    g.go(w.tables[s], 'run', 1e9);
    w.clock += ticks / 30;
    const t = w.tables[s], bet = t.bets[0];
    const sign = rocketHeight(t, w.clock), quote = rocketPay(t, w.clock, bet.amt);
    g.act(0, { k: 'grab' });
    expect([bet.out, bet.pay]).toEqual([sign, quote]);
    expect(quote).toBe(Math.floor((amt * Math.round(sign * 100)) / 100));
  }
});

it('leaves the burst height on the sign as a whole hundredth', () => {
  const g = started(3);
  const s = at('rocket');
  goTo(g, 0, s);
  g.act(0, { k: 'bet', amt: 5, pick: 0 });
  for (let i = 0; i < 5000 && g.world.tables[s].phase !== 'done'; i++) g.step();
  const t = g.world.tables[s];
  expect(t.phase).toBe('done');
  expect(t.result[0]).toBe(rocketHeight(t, g.world.clock));
  expect(t.result[0]).toBe(Math.round(t.result[0] * 100) / 100);
});

it('gives whoever is knocked off, or leaves, the height they had', () => {
  const g = started(3, 2);
  const w = g.world, s = at('rocket'), t = w.tables[s];
  goTo(g, 0, s);
  goTo(g, 1, s);
  g.act(0, { k: 'bet', amt: 100, pick: 0 });
  g.act(1, { k: 'bet', amt: 100, pick: 0 });
  g.act(1, { k: 'leave' });
  while (t.phase !== 'run') g.step();
  g.step();
  expect(t.bets[1].pay).toBe(100);
  expect(t.bets[0].pay).toBeUndefined();
  g.topple(w.players[0], 1, 0, 9);
  g.step();
  expect(t.bets[0].pay).toBeGreaterThanOrEqual(100);
});

it('does not make everybody watch an empty rocket after the bell', () => {
  const g = started(4), w = g.world, s = at('rocket');
  goTo(g, 0, s);
  g.act(0, { k: 'bet', amt: 25, pick: 0 });
  g.go(w.tables[s], 'run', 1e9);
  g.act(0, { k: 'grab' });
  w.until = w.clock;
  g.step();
  g.step();
  expect(w.dragging).toBe(true);
  expect(g.events.filter((e) => e.k === 'result')).toHaveLength(1);
});

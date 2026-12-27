import { expect, it } from 'vitest';
import { at, dice, goTo, run, started } from '../../test/helpers';
import { buyIn, night } from '../../sim/evening';
import { LIFT, prize, SHOW, speed, swaps } from './rules';

it('follows exactly the public motion, even across a run of faster rounds', () => {
  const g = started(793), s = at('cups'), w = g.world, t = w.tables[s], p = w.players[0];
  Object.assign(p, { out: 'alley', cash: 0 });
  goTo(g, 0, s);
  const fee = buyIn(w);
  for (let i = 0; i < 9; i++) {
    g.act(0, { k: 'roll' });
    let ball = t.result[0], duration = SHOW;
    for (let j = 0; j < swaps(i); j++) {
      run(g, t.until - w.clock + 0.001);
      expect(t.until - t.since).toBeLessThan(duration);
      duration = t.until - t.since;
      const [a, b] = t.result;
      expect(new Set([a, b]).size).toBe(2);
      expect(t.result).toHaveLength(2);
      expect(t.bets[0]).toEqual({ p: 0, amt: 0, pick: -1 });
      ball = ball === a ? b : ball === b ? a : ball;
      g.act(0, { k: 'open', tile: ball });
      expect(t.phase).toBe('run');
    }
    run(g, t.until - w.clock + 0.001);
    expect(t.result).toEqual([]);
    const before = p.cash;
    for (const tile of [-1, 3, 0.5, ball, ball]) g.act(0, { k: 'open', tile });
    expect(t.result).toEqual([ball]);
    expect(t.bets[0].pay).toBe(prize(fee, before, true));
    run(g, LIFT + 0.03);
  }
  expect(p.returned).toBe(true);
  expect(p.cash).toBe(night(w.day).stake);
  g.act(0, { k: 'roll' });
  expect(t.phase).toBe('open');
});

it('requires a first eviction and pays nothing for quitting or waiting', () => {
  const g = started(8), s = at('cups'), p = g.world.players[0], t = g.world.tables[s];
  Object.assign(p, { cash: 0 });
  for (const [out, returned] of [[undefined, false], ['house', false], ['alley', true], ['alley', false]]) {
    Object.assign(p, { out, returned, at: s });
    g.act(0, { k: 'roll' });
    expect(t.phase).toBe(out === 'alley' && !returned ? 'run' : 'open');
  }
  g.act(0, { k: 'leave' });
  run(g, 0.5);
  goTo(g, 0, s);
  g.act(0, { k: 'roll' });
  run(g, 15);
  expect(p.cash).toBe(0);
  expect(t.phase).toBe('open');
});

it.runIf(import.meta.env.MODE === 'long')('measures time to earn a ticket over ten thousand evenings', () => {
  const luck = dice(9721);
  for (const chance of [1, 1 / 3]) {
    let time = 0;
    for (let i = 0; i < 10000; i++) {
      const fee = buyIn(2 + i % 4);
      for (let n = 0, cash = 0; cash < fee; n++) {
        cash += prize(fee, cash, luck() < chance);
        time += SHOW + LIFT + 0.55;
        for (let j = 0; j < swaps(n); j++) time += speed(n, j);
      }
    }
    const average = time / 10000;
    console.log(chance === 1 ? 'Tracking' : 'Guessing', average.toFixed(2), 'seconds to buy in');
    expect(average).toBeGreaterThan(chance === 1 ? 60 : 110);
    expect(average).toBeLessThan(chance === 1 ? 90 : 135);
  }
});

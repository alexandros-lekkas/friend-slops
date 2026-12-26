import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { DAYS, LEAST, MOST, PILE, SCRUBS, debt, loan, pileFor, plateWorth } from '../../sim/world';

it('counts twelve separate scrubs per plate, and pays whoever washed it', () => {
  const g = started(1, 2);
  goTo(g, 0, at('sink'));
  for (let i = 0; i < 12; i++) {
    expect(g.world.plates).toBe(0);
    g.act(0, { k: 'scrub' });
    g.act(0, { k: 'scrub' });
    run(g, 0.2);
  }
  expect(g.world.players.map((p) => p.cash)).toEqual([loan(1) + plateWorth(1), loan(1)]);
  expect(g.world.plates).toBe(1);
});

it('leaves a stake to try again, but even the whole sink will not clear the debt of one or two friends', () => {
  for (const friends of [1, 2]) {
    const g = started(7, friends), w = g.world;
    expect(w.pile).toBe(pileFor(friends));
    for (let day = 1; day <= DAYS; day++) {
      const earned = w.pile * plateWorth(day);
      expect(earned).toBeGreaterThanOrEqual(LEAST * friends);
      expect(loan(day) + earned).toBeLessThan(debt(day));
    }
    goTo(g, 0, at('sink'));
    const plates = w.pile;
    for (let n = 0; n < (plates + 1) * SCRUBS; n++) {
      g.act(0, { k: 'scrub' });
      run(g, 0.2);
    }
    expect(w.players[0].cash).toBe(loan(1) + plates * plateWorth(1));
    expect(w.pile).toBe(0);
    g.join('Late friend', 3);
    expect(w.pile).toBe(0);
  }
  expect(started(7, MOST).world.pile).toBe(PILE);
});

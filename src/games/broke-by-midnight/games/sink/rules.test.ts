import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { loan, plateWorth } from '../../sim/world';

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

import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { buyIn, platePay } from '../../sim/evening';
import { SCRUBS, debt, loan } from '../../sim/world';

it('pays each evictee for twelve distinct scrubs and buys them back once, even with no shared plates', () => {
  const g = started(7, 2), w = g.world, [p, q] = w.players;
  w.day = 2;
  w.pile = 0;
  Object.assign(p, { out: 'alley', cash: 0, owes: 0 });
  goTo(g, 0, at('sink'));
  const plates = Math.ceil(buyIn(w) / platePay(w.day));
  for (let i = 0; i < plates * SCRUBS; i++) {
    g.act(0, { k: 'scrub' });
    g.act(0, { k: 'scrub' });
    run(g, 0.2);
    expect(w.plates).toBe(Math.floor((i + 1) / SCRUBS));
  }
  expect(p).toMatchObject({ at: -1, cash: loan(2) + plates * platePay(2) - buyIn(w), owes: debt(2), returned: true });
  expect(p.out).toBeUndefined();
  expect(q.cash).toBe(loan(1));
});

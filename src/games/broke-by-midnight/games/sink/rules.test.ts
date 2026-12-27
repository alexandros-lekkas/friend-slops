import { expect, it } from 'vitest';
import { Game } from '../../sim/game';
import { PLACES } from '../../sim/room';
import { at, dice, goTo, run, started } from '../../test/helpers';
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

it('passes one plate at a time down a full queue with no duplicate payment on a new host', () => {
  const g = started(9, 8), w = g.world, last = w.players[7];
  w.day = 2;
  for (const p of w.players) Object.assign(p, { out: 'alley', owes: 0, cash: 0 });
  g.act(7, { k: 'scrub' });
  expect(last.plateAt).toBeUndefined();
  const s = at('sink');
  for (const [i, seat] of PLACES[s].seats.entries()) {
    Object.assign(w.players[i], seat);
    g.act(i, { k: 'sit', s });
  }
  if (last.at === s) return; // Everyone has their own stool on a larger floor.
  for (let i = 0; i < 10; i++) g.act(7, { k: 'scrub' });
  expect(last.plateAt).toBeGreaterThan(w.clock);
  const resumed = new Game(structuredClone(w), dice(5));
  run(resumed, 6);
  expect(resumed.world.players[7].cash).toBe(platePay(2));
});

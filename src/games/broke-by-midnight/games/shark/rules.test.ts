import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { chips } from '../../sim/evening';
import { BACK_DOOR } from '../../sim/room';
import { evicted, hauled, slams, THROWS } from '../../sim/shark';
import { DAY, debt, loan, worth } from '../../sim/world';
import { TICK } from '../../sim/move';

it('takes the same from everybody at midnight, and all from whoever cannot pay', () => {
  const g = started(1, 3), w = g.world, [a, b, c] = w.players;
  [a.cash, b.cash, c.cash] = [900, 40, debt(1)];
  run(g, DAY - 1);
  // A decorative spin can still be in motion, depending on how the regulars reached the machines.
  Object.assign(w.tables[at('slots')], { phase: 'run', until: w.clock + 2.3, bets: [] });
  run(g, 1.2);
  expect(g.events.filter((e) => e.k === 'dragged')).toEqual([{ k: 'dragged', p: 1, amt: 40 }]);
  expect(g.events.flatMap((e) => (e.k === 'paid' ? [e.p] : []))).toEqual([0, 2]);
  expect(w).toMatchObject({ phase: 'last', dragging: true });
  run(g, 5);
  expect(w).toMatchObject({ phase: 'night', day: 1 });
  expect([a, b, c].map((p) => [p.cash, p.owes])).toEqual([[900 - debt(1), 0], [0, 0], [0, 0]]);
  // Only those still in get a new stake and a morning bonus.
  run(g, 15);
  expect(w).toMatchObject({ phase: 'day', day: 2 });
  expect([a, b, c].map((p) => p.cash)).toEqual([900 - debt(1) + loan(2) + chips(2), 0, loan(2) + chips(2)]);
  expect(worth(b)).toBe(0);
  expect(b.out).toBe('alley');
});

it('can be paid early, once, and then money lost no longer matters', () => {
  const g = started(1, 2), [p] = g.world.players;
  p.cash = debt(1) - 1;
  goTo(g, 0, at('shark'));
  g.act(0, { k: 'pay' });
  expect(p.paid).toBe(false);
  p.cash = 500;
  for (let i = 0; i < 2; i++) g.act(0, { k: 'pay' });
  expect(p).toMatchObject({ cash: 500 - debt(1), owes: 0, paid: true });
  p.cash = 0;
  run(g, DAY + 6);
  expect(p).toMatchObject({ short: false, owes: 0 });
});

it('gets up half a minute before midnight and goes to whoever has the least', () => {
  const g = started(1, 3), w = g.world, [a, b, c] = w.players;
  [a.cash, b.cash, c.cash] = [900, 100, 40];
  Object.assign(a, { x: 0, z: 2 }); Object.assign(b, { x: 2, z: 2 }); Object.assign(c, { x: -2, z: 9 });
  run(g, DAY - 31);
  expect(w.shark).toBeUndefined();
  run(g, 15);
  expect(w.shark!.to).toBe(2);
  expect(Math.hypot(w.shark!.x - c.x, w.shark!.z - c.z)).toBeLessThan(1.5);
  c.cash = 1000;
  run(g, 5);
  expect(w.shark!.to).toBe(1);
  expect(g.events.filter((e) => e.k === 'prowl')).toHaveLength(1);
});

it('drops the people he drags off beside each other', () => {
  const g = started(1, 6), w = g.world;
  for (const p of w.players) p.cash = 0;
  run(g, DAY + 1);
  expect(w.dragging).toBe(true);
  // By the collar behind him, faster on the outside of the bend but never in a jump, and out into the alley before the door slams.
  const out = evicted(w);
  expect(out.length).toBe(5);
  while (hauled(w) < slams(out.length)) {
    const was = out.map(({ x, z }) => ({ x, z }));
    g.step();
    if (hauled(w) > 0.1 && hauled(w) < THROWS) out.forEach((p, i) => expect(Math.hypot(p.x - was[i].x, p.z - was[i].z) / TICK).toBeLessThan(6));
  }
  run(g, 0.2);
  expect(w.dragging).toBe(true);
  for (const p of out) expect(p).toMatchObject({ y: 0, z: expect.toSatisfy((z: number) => z < BACK_DOOR.z - 1) });
  for (const a of w.players) for (const b of w.players) if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6);
});

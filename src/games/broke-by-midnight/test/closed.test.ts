import { expect, it } from 'vitest';
import { HostSession } from '../../party/session';
import { RULES } from '../sim/game';
import { PLACES } from '../sim/room';
import { at, goTo, started } from './helpers';

it('ignores malformed guest indices and a remote start', () => {
  const host = new HostSession(RULES, 0, () => {});
  host.game.join('A', 0);
  host.add('B', host.game.join('B', 1));
  host.actFrom('B', { k: 'start' });
  expect(host.world.phase).toBe('lobby');
  host.act({ k: 'start' });
  const w = host.world, p = w.players[1], s = at('shop');
  Object.assign(p, PLACES[s].seats[0]);
  for (const bad of ['constructor', [s], String(s), { toString: 1 }]) host.actFrom('B', { k: 'sit', s: bad } as never);
  expect(p.at).toBe(-1);
  host.actFrom('B', { k: 'sit', s });
  const before = structuredClone(p);
  for (const item of [['coffee'], '__proto__', { toString: 1 }]) host.actFrom('B', { k: 'buy', item } as never);
  expect(p).toEqual(before);
});

it('locks the horse picks and the minefield at the bell', () => {
  const g = started(4, 3), w = g.world;
  const h = at('horses'), m = at('mines');
  goTo(g, 0, h);
  goTo(g, 1, m);
  for (const p of [0, 1]) g.act(p, { k: 'bet', pick: 0, amt: 10 });
  g.act(0, { k: 'move', pick: 'constructor' } as never);
  expect(w.tables[h].bets[0].pick).toBe(0);
  w.until = w.clock;
  g.step();
  expect(w.phase).toBe('last');
  g.act(0, { k: 'move', pick: 1 });
  g.act(1, { k: 'open', tile: 2 });
  expect(w.tables[h].bets[0].pick).toBe(0);
  expect(w.tables[m].bets[0]).toMatchObject({ cards: [] });
  g.step();
  expect(w.tables[m].bets[0].pay).toBe(10);
});

it.each(['last', 'night', 'over'] as const)('leaves seats and shoes alone during %s', (phase) => {
  const g = started(12, 2), w = g.world, [a, b] = w.players, s = at('slots');
  w.phase = phase;
  Object.assign(a, PLACES[s].seats[0]);
  Object.assign(b, { x: a.x - 1, z: a.z });
  g.act(0, { k: 'shove' });
  g.act(1, { k: 'throw' });
  g.act(0, { k: 'sit', s });
  expect([a.at, b.down, b.shoe]).toEqual([-1, 0, 1]);
});

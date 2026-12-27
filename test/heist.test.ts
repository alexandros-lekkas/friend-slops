import { expect, it } from 'vitest';
import { closing, displays, goose, heist, loot } from '../src/games/heist/rules';

function start() {
  const g = heist.create();
  g.join('A', 0);
  g.join('B', 1);
  return g;
}
const take = { k: 'take' } as const;

it('steals only carried loot, then locks it in at the door', () => {
  const g = start(), { players, state } = g.world;
  for (const p of players) Object.assign(p, displays[8]);
  g.act(0, take);
  g.act(1, take);
  expect(state.bags.map(loot).slice(0, 2)).toEqual([0, 3]);
  Object.assign(players[1], { x: 0, z: 5 });
  g.step();
  expect(state.bags[1]).toMatchObject({ safe: 3, things: [] });
  g.world.clock = closing;
  Object.assign(players[0], { x: 0, z: 5 });
  g.step();
  expect(state.bags[0].safe).toBe(0);
});

it('requires both carriers at the door even across host transfer', () => {
  const g = start();
  g.world.players.forEach(p => { Object.assign(p, goose); g.act(p.id, take); });
  const next = heist.load!(structuredClone(g.world), undefined);
  const { players, state } = next.world;
  players.forEach(p => { p.z = 3; });
  players[0].z = 5;
  next.step();
  expect(state.bags[0].safe).toBe(0);
  players[1].z = 4;
  next.step();
  expect(state.bags.slice(0, 2).map(b => b.safe)).toEqual([10, 10]);
  expect(state.lift).toEqual([]);
});

it('breaks the carry when a partner leaves', () => {
  const g = start();
  g.world.players.forEach(p => { Object.assign(p, goose); g.act(p.id, take); });
  g.leave(0);
  g.step();
  expect(g.world.state.lift).toEqual([]);
});

it('lets a jumper clear the beam and wakes a guard on the boards', () => {
  const g = start(), { players, state } = g.world;
  players.forEach(p => { p.z = -6; state.bags[p.id].things = [0, 1, 2, 3]; });
  players[1].y = 1;
  g.step();
  expect(state.bags.slice(0, 2).map(loot)).toEqual([2, 4]);
  Object.assign(players[1], { x: 8, y: 0, speed: 3 });
  g.step();
  expect(state.guards[0].target).toBe(1);
});

it('bots finish a whole robbery with a human watching', () => {
  const g = heist.create();
  g.join('A', 0);
  heist.start!(g);
  for (let i = 0; i < 5500 && !heist.over(g.world); i++) g.step();
  expect(heist.over(g.world)).toBe(true);
  expect(g.world.state.bags.slice(1, 4).every(b => b.safe > 0)).toBe(true);
  expect(g.world.state.returned).toBeGreaterThan(0);
});

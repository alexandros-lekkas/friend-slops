import { expect, it } from 'vitest';
import { floor, pane, FUSE, LAND, LAST, FLIGHT } from '../src/games/floor/rules';
import { idleInput } from '../src/games/party/types';

function start() {
  const game = floor.create();
  game.join('A', 0);
  game.join('B', 1);
  return game;
}
it('lets a jumper clear the broken pane and a stationary friend fall', () => {
  const g = start(), { state: s, players } = g.world;
  while (s.tick < 90 + FUSE - 5) g.step();
  for (let i = 0; i < 35; i++) {
    g.drive(0, { ...idleInput(), mx: 1, jump: true });
    g.step();
  }
  expect(s.fell[1]).toBe(90 + FUSE);
  expect(players[1].y).toBeLessThan(-1);
  expect(s.winner).toBe(0);
});
it('stomps the nearest grounded opponent once and carries the countdown through a handoff', () => {
  const g = start(), { players, state: s } = g.world;
  players[1].z = players[0].z - 2.5;
  while (s.tick < 100) g.step();
  g.act(0, { k: 'stomp' });
  expect(s.breaks[pane(players[1])]).toBe(125);
  expect(s.breaks[pane(players[0])]).toBe(90 + FUSE);
  g.act(0, { k: 'stomp' });
  expect(g.events.filter(e => e.kind === 'stomp')).toHaveLength(1);
  const next = floor.load!(JSON.parse(JSON.stringify(g.world)), undefined);
  while (!floor.over(next.world)) next.step();
  expect(next.world.state.winner).toBe(0);
});
it('plays a whole roof with bots', () => {
  const g = start();
  floor.start!(g);
  for (const p of g.world.players) p.bot = true;
  while (!floor.over(g.world) && g.world.clock < 182) g.step();
  expect(g.world.clock).toBeGreaterThan(60);
  expect(g.world.clock).toBeLessThan(180);
  expect(g.world.state.winner).toBeGreaterThanOrEqual(0);
});

it('flings a tomato after landing and preserves its impact and cooldown across a host change', () => {
  const g = start();
  g.join('C', 2);
  const { state: s, players } = g.world;
  s.tick = 500;
  s.fell[0] = s.tick - LAND;
  g.act(0, { k: 'stomp' });
  const target = s.target[0];
  expect([pane(players[1]), pane(players[2])]).toContain(target);
  const next = floor.load!(structuredClone(g.world), undefined);
  for (let n = 0; n < FLIGHT; n++) next.step();
  next.act(0, { k: 'stomp' });
  expect(next.world.state.thrown[0]).toBe(500);
  expect(next.world.state.breaks[target]).toBe(500 + FLIGHT + 25);
});

it('collapses the outer ring first and keeps those panes open', () => {
  const g = start(), s = g.world.state;
  s.tick = LAST - 1;
  g.step();
  expect(s.breaks[0]).toBe(LAST + FUSE);
  expect(s.breaks[12]).toBe(0);
  while (s.tick < LAST + 600) g.step();
  expect(s.breaks[0]).toBe(LAST + FUSE);
  expect(s.breaks[12]).toBe(s.tick + FUSE);
});

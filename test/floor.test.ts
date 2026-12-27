import { expect, it } from 'vitest';
import { floor, pane, FUSE } from '../src/games/floor/rules';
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
  expect(players[1].y).toBeLessThan(-2);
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

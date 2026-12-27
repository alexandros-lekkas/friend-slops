import { expect, it } from 'vitest';
import { aimed, BED, CLIMB, DAZED, floor, pane, FUSE, LAND, LAST, FLIGHT, RELOAD, SMASH, WITHER, xOf, zOf } from '../src/games/floor/rules';
import { idleInput } from '../src/games/party/types';

function start(...more: string[]) {
  const game = floor.create();
  for (const [i, name] of ['A', 'B', ...more].entries()) game.join(name, i);
  return game;
}
type Match = ReturnType<typeof start>;
/** Put somebody down among the ferns, ready to throw. */
function sink({ world: { players, state: s } }: Match, id: number) {
  s.fell[id] = s.tick - LAND - DAZED;
  players[id].y = BED;
}
it('lets a runner clear the broken pane and a stationary friend fall', () => {
  const g = start(), { state: s, players } = g.world;
  while (s.tick < 90 + FUSE - 5) g.step();
  for (let i = 0; i < 35; i++) {
    g.drive(0, { ...idleInput(), mx: 1, jump: true });
    g.drive(1, idleInput());
    g.step();
  }
  expect(s.fell[1]).toBe(90 + FUSE);
  expect(players[1].y).toBeLessThan(-0.5);
  expect(s.winner).toBe(0);
  // The winner is left on whole glass, facing the camera.
  expect(s.breaks[pane(players[0])]).toBe(0);
  g.drive(0, { ...idleInput(), mx: 1 });
  expect(players[0]).toMatchObject({ vx: 0, vz: 0, yaw: 0 });
});
it('stomps the nearest opponent once and carries the countdown through a handoff', () => {
  const g = start(), { players, state: s } = g.world;
  players[1].x = players[0].x;
  players[1].z = players[0].z - 2.5;
  while (s.tick < 100) g.step();
  g.act(0, { k: 'stomp' });
  g.act(0, { k: 'stomp' });
  expect(s.breaks[pane(players[1])]).toBe(100 + SMASH);
  expect(s.breaks[pane(players[0])]).toBe(90 + FUSE);
  expect(g.events.filter((e) => e.kind === 'stomp')).toHaveLength(1);
  const next = floor.load!(JSON.parse(JSON.stringify(g.world)), undefined);
  while (!floor.over(next.world)) next.step();
  expect(next.world.state).toMatchObject({ winner: 0, by: expect.arrayContaining([0]) });
  expect(next.world.state.drops[0]).toBe(1);
});
it('plays a whole roof with bots, and somebody always wins', () => {
  const g = start();
  floor.start!(g);
  for (const p of g.world.players) p.bot = true;
  while (!floor.over(g.world) && g.world.clock < 182) g.step();
  expect(g.world.clock).toBeGreaterThan(30);
  expect(g.world.clock).toBeLessThan(120);
  expect(g.world.state.winner).toBeGreaterThanOrEqual(0);
});
it('lets the fallen walk below the glass, but not jump out of it', () => {
  const g = start('C'), p = g.world.players[0];
  g.world.state.tick = 500;
  sink(g, 0);
  const x = p.x;
  for (let i = 0; i < 40; i++) {
    g.drive(0, { ...idleInput(), mx: 1, jump: i % 2 === 0 });
    g.step();
    expect(p.y).toBe(BED);
  }
  expect(p.x).toBeGreaterThan(x + 1);
});
it('drops a friend with a tomato and climbs back up, across a host change', () => {
  const g = start('C'), { state: s, players } = g.world;
  s.tick = 500;
  Object.assign(players[1], { x: xOf(60), z: zOf(60) });
  Object.assign(players[0], { x: xOf(60), z: zOf(60) + 1 });
  sink(g, 0);
  expect(aimed(g.world, 0)).toBe(60);
  g.act(0, { k: 'stomp' });
  const next = floor.load!(structuredClone(g.world), undefined), t = next.world.state;
  const step = (n: number) => { for (let i = 0; i < n; i++) { next.drive(0, idleInput()); t.breaks[pane(next.world.players[2])] = 0; next.step(); } };
  step(FLIGHT);
  next.act(0, { k: 'stomp' });
  expect(t.thrown[0]).toBe(500);
  step(8);
  expect(t).toMatchObject({ by: expect.arrayContaining([0]), drops: expect.arrayContaining([1]) });
  expect(t.fell[1]).toBe(500 + FLIGHT + 8);
  expect(t.up[0]).toBe(t.fell[1]);
  const hole = t.to[0];
  step(CLIMB + 2);
  expect(t.fell[0]).toBe(0);
  expect(next.world.players[0].y).toBe(0);
  expect(pane(next.world.players[0])).toBe(hole);
  expect(t.breaks[hole]).toBeGreaterThan(t.tick);
  expect(t.end).toBe(0);
});
it('grows no more beanstalks once the roof is nearly gone', () => {
  const g = start('C', 'D'), { state: s, players } = g.world;
  s.tick = WITHER;
  sink(g, 0);
  const i = pane(players[1]);
  s.breaks[i] = s.tick;
  s.owners[i] = 0;
  g.step();
  expect(s.fell[1]).toBe(WITHER + 1);
  expect(s.drops[0]).toBe(1);
  expect(s.up[0]).toBe(0);
});
it('refuses a second tomato until the next one is ripe', () => {
  const g = start('C'), { state: s } = g.world;
  s.tick = 500;
  sink(g, 0);
  g.act(0, { k: 'stomp' });
  s.tick += RELOAD - 1;
  g.act(0, { k: 'stomp' });
  expect(s.thrown[0]).toBe(500);
  s.tick++;
  g.act(0, { k: 'stomp' });
  expect(s.thrown[0]).toBe(500 + RELOAD);
});
it('collapses the outer ring first and keeps those panes open', () => {
  const g = start(), s = g.world.state;
  s.tick = LAST - 1;
  for (const p of g.world.players) p.grounded = false;
  g.step();
  expect(s.breaks[0]).toBe(LAST + FUSE);
  expect(s.breaks[12]).toBe(0);
  while (s.tick < LAST + 600) g.step();
  expect(s.breaks[0]).toBe(LAST + FUSE);
  expect(s.breaks[12]).toBe(s.tick + FUSE);
});

import { expect, it } from 'vitest';
import { HostSession, GuestSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { golf, rolling, DRAG, POWER } from '../src/games/golf/rules';

function play(n = 2) {
  const sim = golf.create();
  for (let i = 0; i < n; i++) sim.join('P' + i, i);
  return sim;
}
const shot = { x: 0, z: -0.45, strokes: 0, hole: 0 };
it('uses constant rolling resistance and rejects malformed and duplicate shots', () => {
  const sim = play(), b = sim.world.state.balls[0];
  for (const x of [NaN, Infinity, 2]) sim.act(0, { ...shot, x });
  expect(b.strokes).toBe(0);
  sim.act(0, shot);
  sim.act(1, shot);
  for (let i = 0; i < 120; i++) sim.step();
  expect(b.z).toBeCloseTo(5 - (POWER * shot.z) ** 2 / (2 * DRAG), 3);
  expect(sim.world.state.balls[1].z).toBe(b.z);
  sim.act(0, shot);
  expect(rolling(b)).toBe(false);
});
it('a running friend deflects a roll but cannot kick a resting ball', () => {
  const sim = play(), b = sim.world.state.balls[0], p = sim.world.players[1];
  Object.assign(p, { x: b.x - 0.4, z: b.z, vx: 4 });
  sim.step();
  expect(rolling(b)).toBe(false);
  sim.act(0, shot);
  sim.step();
  expect(b.vx).toBeGreaterThan(2);
});
it('restores a moving eight-player game and scores a straight putt only once', () => {
  const sim = play(8);
  sim.act(0, { ...shot, x: 0.04, z: -0.77 });
  for (let i = 0; i < 24; i++) sim.step();
  const restored = golf.load!(JSON.parse(JSON.stringify(sim.world)), undefined);
  for (let i = 0; i < 200; i++) { sim.step(); restored.step(); }
  expect(restored.world).toEqual(sim.world);
  expect(sim.world.state.balls[0]).toMatchObject({ sunk: true, points: 6 });
});
it('plays five holes with bots and an idle guest within four minutes', () => {
  const sim = play(1);
  golf.start!(sim);
  for (let i = 0; i < 240 * 60 && !golf.over(sim.world); i++) sim.step();
  expect(golf.over(sim.world)).toBe(true);
  expect(sim.world.state.hole).toBe(4);
  expect(sim.world.state.balls.slice(1).every(b => b.points > 0)).toBe(true);
});

it('sends the same rolling ball to guests and carries it into a replacement host', () => {
  const sim = play(), snapshots: Snap[] = [];
  const host = new HostSession(golf, 0, (_peer, snap) => snapshots.push(structuredClone(snap)), sim);
  host.add('friend', 1);
  for (let i = 0; i < 3; i++) host.tick(idleInput());
  const guest = new GuestSession(golf, 1, snapshots.shift()!, message => {
    if (message.t === 'act') host.actFrom('friend', message.a);
  });
  guest.act(shot);
  for (let i = 0; i < 30; i++) {
    host.tick(idleInput());
    for (const snap of snapshots.splice(0)) {
      guest.receive(snap);
      expect(guest.world.state).toEqual(host.world.state);
    }
  }
  expect(rolling(guest.world.state.balls[1])).toBe(true);
  const replacement = golf.load!(structuredClone(guest.last), undefined);
  const carried = structuredClone(replacement.world.state.balls[1]);
  for (let i = 0; i < 180; i++) replacement.step();
  expect(replacement.world.state.balls[1].strokes).toBe(carried.strokes);
  expect(rolling(replacement.world.state.balls[1])).toBe(false);
});

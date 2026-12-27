import { expect, it } from 'vitest';
import { HostSession, GuestSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { golf, holes, rolling, DRAG, LENGTH, POWER, RADIUS, WIDTH } from '../src/games/golf/rules';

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
it('restores a moving eight-player game', () => {
  const sim = play(8);
  for (let id = 0; id < 8; id++) sim.act(id, { ...shot, x: id * 0.05 - 0.2, z: -0.77 });
  for (let i = 0; i < 24; i++) sim.step();
  const restored = golf.load!(JSON.parse(JSON.stringify(sim.world)), undefined);
  for (let i = 0; i < 200; i++) { sim.step(); restored.step(); }
  expect(restored.world).toEqual(sim.world);
});
/** Rests a ball somewhere and sends another at it. */
function meet(from: [number, number], to: [number, number], v: number) {
  const sim = play(), [a, b] = sim.world.state.balls;
  for (const p of sim.world.players) Object.assign(p, { x: -4.5, z: 7 });
  Object.assign(a, { x: from[0], z: from[1], vx: 0, vz: -v, strokes: 1 });
  Object.assign(b, { x: to[0], z: to[1] });
  return { sim, a, b };
}
it('sends the ball of a friend away faster than it was hit, without costing them a stroke', () => {
  const { sim, a, b } = meet([4, 4], [4, 3], 6);
  let v = 0;
  for (let i = 0; i < 20; i++) { const came = -a.vz; sim.step(); if (rolling(b)) { v = -b.vz / came; break; } }
  expect(v).toBeGreaterThan(1);
  expect(Math.abs(a.vz)).toBeLessThan(-b.vz / 3);
  expect(b.strokes).toBe(0);
  expect(sim.events.map((e) => e.k)).toContain('clack');
});
it('lets everybody hit the ball beside theirs from the tee', () => {
  const sim = play(4);
  sim.act(0, { ...shot, x: 0.8, z: 0 });
  for (let i = 0; i < 20; i++) sim.step();
  // Seat 0 tees off left of seat 1, whose ball goes on to that of seat 3.
  expect(sim.events.flatMap((e) => e.k === 'clack' ? [e.id] : [])).toEqual([1, 3]);
});
it('counts a ball that a friend knocks in, once', () => {
  const [hole] = holes, { sim, b } = meet([hole.x, hole.z + 2], [hole.x, hole.z + 1.2], 4);
  sim.world.clock = 0.35;
  for (let i = 0; i < 120; i++) sim.step();
  expect(b).toMatchObject({ sunk: true, points: 6, strokes: 0 });
  expect(sim.events.filter((e) => e.k === 'sunk' && e.id === 1)).toHaveLength(1);
});
it('a ball at speed throws a friend into the air, a slow one does not', () => {
  for (const [v, up] of [[8, true], [3, false]] as const) {
    const { sim } = meet([4, 4], [4.4, 1.6], v), p = Object.assign(sim.world.players[1], { x: 4, z: 3 });
    let y = 0;
    for (let i = 0; i < 30; i++) { sim.drive(1, idleInput()); sim.step(); y = Math.max(y, p.y); }
    expect(y > 0.2).toBe(up);
  }
});
it('walks after its own ball by itself, and stops as soon as somebody steers or is in', () => {
  const sim = play(), b = sim.world.state.balls[0], p = sim.world.players[0];
  Object.assign(b, { x: 3, z: -4 });
  const go = (seconds: number, mz = 0) => { for (let i = 0; i < seconds * 60; i++) { sim.drive(0, { ...idleInput(), mz }); sim.step(); } };
  go(4);
  expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeLessThan(1.6);
  go(1.5, 1);
  expect(p.z).toBeGreaterThan(0);
  b.sunk = true;
  const { z } = p;
  go(1);
  expect(Math.abs(p.z - z)).toBeLessThan(0.5);
});
it('leaves a way through every hole, and never pushes a ball off the lawn', () => {
  holes.forEach((hole, n) => {
    // At some moment within each ten seconds nothing solid stands on the straight line, or beside it.
    const open = [0, 10, 20].map((from) => Array.from({ length: 100 }, (_, i) => from + i / 10).filter((t) =>
      [-3, -1.5, 0, 1.5, 3].some((x) => hole.bumpers(t).every((b) => {
        const dx = hole.x - x, dz = hole.z - 5, k = Math.min(1, Math.max(0, ((b.x - x) * dx + (b.z - 5) * dz) / (dx * dx + dz * dz)));
        return !b.r || Math.hypot(x + dx * k - b.x, 5 + dz * k - b.z) > b.r + RADIUS;
      }))).length);
    expect(Math.min(...open), `hole ${n + 1}`).toBeGreaterThan(5);
    const sim = play(4), { state } = sim.world;
    state.hole = n;
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 20 === 0) for (const b of state.balls) if (!rolling(b)) Object.assign(b, { vx: Math.sin(i + b.x) * 9, vz: Math.cos(i + b.z) * 9 });
      sim.step();
      for (const b of state.balls) if (Math.abs(b.x) > WIDTH || Math.abs(b.z) > LENGTH) throw Error(`hole ${n + 1}: ${b.x}, ${b.z}`);
    }
  });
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

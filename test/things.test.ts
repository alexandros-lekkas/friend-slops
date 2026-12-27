import { expect, it } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { pass } from './things/rules';

function round() {
  const s = pass.create();
  s.join('A', 0);
  s.join('B', 1);
  return s;
}

it('passes a ball, preserving the flight and a timed catch across a host change', () => {
  const s = round();
  s.act(0, { k: 'grab' });
  for (let i = 0; i < 12; i++) s.step();
  s.act(0, { k: 'throw' });
  for (let i = 0; i < 9; i++) s.step();
  s.act(1, { k: 'grab' });
  expect(s.world.state.moves[1].k).toBe('catch');
  const next = pass.load!(JSON.parse(JSON.stringify(s.world)), undefined);
  next.leave(0);
  for (let i = 0; i < 20; i++) next.step();
  expect(pass.over(next.world)).toBe(true);
  expect(next.world.state.things[0]).toMatchObject({ by: [1], vy: 0, vz: 0 });
});

it('needs both carriers, moves between them and drops when one goes', () => {
  const s = round(), [a,b] = s.world.players, box = s.world.state.things[1];
  Object.assign(a, { x: 1.4 });
  Object.assign(b, { x: 2.6, z: 0, yaw: Math.PI });
  s.act(0, { k: 'grab' });
  s.step();
  expect(box.by).toEqual([0]);
  expect(box.y).toBe(box.radius);
  s.act(1, { k: 'grab' });
  for (let i = 0; i < 24; i++) {
    for (const p of [a,b]) s.drive(p.id, { ...idleInput(), mz: -1 });
    s.step();
  }
  s.act(0, { k: 'throw' });
  expect(box.by).toEqual([0,1]);
  expect(box.x).toBeCloseTo(2);
  expect(box.z).toBeCloseTo(a.z);
  expect(box.y).toBeGreaterThan(box.radius);
  s.leave(1);
  for (let i = 0; i < 30; i++) s.step();
  expect(box.by).toEqual([]);
  expect(box.y).toBe(box.radius);
});

it('shoves the nearest loose load or friend, with friction and a cooldown', () => {
  const s = round(), b = s.world.players[1], ball = s.world.state.things[0];
  b.z = -1;
  s.act(0, { k: 'shove' });
  s.act(0, { k: 'shove' });
  expect(b.vz).toBe(0);
  for (let i = 0; i < 40; i++) s.step();
  expect(ball.z).toBeLessThan(-2);
  expect(ball.vz).toBe(0);
  s.act(0, { k: 'shove' });
  s.drive(1, idleInput());
  expect(b.z).toBeLessThan(-1);
});

import { expect, it, vi } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { ThingPicture } from '../src/games/party/thing-picture';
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

it('draws a delayed guest grab and throw locally, and leaves the host checkpoint authoritative', () => {
  let tick = 0;
  const timer = vi.spyOn(performance, 'now').mockImplementation(() => tick * 1000 / 60);
  try {
    const rules = { ...pass, over: () => false };
    const host = new HostSession(rules, 0, (_peer, snap) => incoming.push({ at: tick + 9, snap }), round());
    const incoming: { at: number; snap: Snap }[] = [], outgoing: (() => void)[][] = [];
    host.world.players[0].x = 4;
    Object.assign(host.world.players[1], { z: 0, yaw: Math.PI });
    host.add('visitor', 1);
    const picture = new ThingPicture();
    let guest: GuestSession<typeof host.world, { k: 'grab' | 'throw' | 'shove' }, never> | undefined;
    const one = () => {
      tick++;
      outgoing[tick]?.forEach(f => f());
      host.tick(idleInput(Math.PI));
      for (const { at, snap } of incoming) if (at === tick) {
        if (guest) guest.receive(snap);
        else guest = new GuestSession(rules, 1, snap, msg => {
          if (msg.t === 'act') (outgoing[tick + 9] ??= []).push(() => host.actFrom('visitor', msg.a));
        });
      }
      if (guest) { guest.frame(1); picture.frame(guest, 1 / 60); }
    };
    const wait = (frames: number) => { for (let i = 0; i < frames; i++) one(); };
    wait(12);
    const visitor = guest!;
    const press = (k: 'grab' | 'throw' | 'shove') => { picture.press(visitor, { k }); visitor.act({ k }); one(); };
    press('grab');
    expect(picture.items[0].by).toEqual([1]);
    expect(visitor.last.state.things[0].by).toEqual([]);
    expect(host.world.state.things[0].by).toEqual([]);
    wait(23);
    expect(visitor.last.state.things[0].by).toEqual([1]);
    press('throw');
    expect(picture.items[0].by).toEqual([]);
    expect(visitor.last.state.things[0].by).toEqual([1]);
    const z = Array.from({ length: 14 }, () => { one(); return picture.points[0].z; });
    expect(z.slice(1).every((n,i) => n < z[i] && z[i] - n < 0.23)).toBe(true);
    wait(28);
    expect(visitor.last.state.moves[1].k).toBe('throw');
    expect(picture.points[0].z).toBeCloseTo(visitor.last.state.things[0].z, 0);
    const resumed = pass.load!(visitor.last, undefined);
    expect(resumed.world.state.things[0].by).toEqual([]);
    // A stale guest still sees a loose ball when the nearer host has just picked it up.
    Object.assign(host.world.state.things[0], { x: 0, y: 0.23, z: -0.8, vx: 0, vy: 0, vz: 0 });
    wait(15);
    host.world.players[0].x = 0;
    host.act({ k: 'grab' });
    press('grab');
    expect(picture.items[0].by).toEqual([1]);
    wait(30);
    expect(picture.items[0].by).toEqual([0]);
    expect(picture.moves[1].k).toBe('catch');
    Object.assign(host.world.players[0], { x: 0, z: -1 });
    wait(24);
    press('shove');
    expect(picture.poses[0].z).toBeLessThan(visitor.poses[0].z);
    const shoved = Array.from({ length: 60 }, () => { one(); return picture.poses[0].z; });
    expect(shoved.slice(1).every((z, i) => Math.abs(z - shoved[i]) < 0.18)).toBe(true);
    expect(shoved.at(-1)).toBeCloseTo(host.world.players[0].z, 1);
  } finally { timer.mockRestore(); }
});

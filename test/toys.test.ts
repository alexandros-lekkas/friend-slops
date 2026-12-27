import { expect, it } from 'vitest';
import { ROCKS, SEATS, TERRACES, soil } from '../src/plaza/layout';
import { slabs } from '../src/plaza/square';
import { Play, Ride } from '../src/plaza/toys';
import { Emote } from '../src/sim/emotes';

const friend = (x = 0, emote: number = Emote.none) => ({
  x, y: 0, z: 0, room: 0, yaw: 0, grounded: true, speed: 0, actor: { p: { emote, look: 0, yaw: 0 }, enough: 0 },
});
const garden = () => new Play({
  floor: { x: 2, z: 2, radius: 5 }, flowers: [{ x: 1, z: 0 }, { x: 14, z: 0 }],
  soil: (x) => Math.abs(x) > 2 ? 'grass' : 'path',
});

it('answers only touchdown, widens both ripples within a quarter second and leaves them where they started', () => {
  const p = garden(), a = friend(4), b = friend(7), c = friend(1);
  const visitors = [a, b, c];
  a.grounded = b.grounded = c.grounded = false;
  p.step(visitors, 1, 0.1);
  a.grounded = true;
  p.step(visitors, 2, 0.1);
  expect(p.seen.get(a)).toMatchObject({ landed: 2, double: false });
  a.x = 6;
  b.grounded = true;
  p.step(visitors, 2.2, 0.1);
  expect(p.seen.get(a)).toMatchObject({ origin: { x: 4, z: 0 }, double: true });
  expect(p.seen.get(b)?.double).toBe(true);
  c.grounded = true;
  p.step(visitors, 2.6, 0.1);
  expect(p.seen.get(c)?.double).toBe(false);
  expect(p.traces.filter(t => t.born >= 0).map(t => t.foot)).toEqual([-1, 1, -1, 1]);
});

it('reuses the oldest of 96 tracks, with no marks on the path, in midair or while pushing a wall', () => {
  const p = garden(), a = friend();
  a.speed = 5;
  p.step([a], 0, 0.1);
  for (let i = 1; i <= 105; i++) {
    a.x = i;
    a.grounded = i < 104;
    p.step([a], i, 0.1);
  }
  expect(p.traces).toHaveLength(96);
  expect(Math.min(...p.traces.map(t => t.born))).toBe(8);
  expect(Math.max(...p.traces.map(t => t.born))).toBe(103);
  a.room = 1;
  p.step([a], 106, 0.1);
  a.grounded = true;
  a.room = 0;
  p.step([a], 107, 0.1);
  p.step([a], 108, 0.1);
  expect(p.seen.get(a)!.landed).toBeLessThan(0);
  expect(Math.max(...p.traces.map(t => t.born))).toBe(103);
});

it('one dancer stirs the nearest flowers, two the flags, three the whole garden, then it settles', () => {
  const p = garden(), a = friend(0, 8), b = friend(0, 8), c = friend(0, 8);
  c.room = 1;
  p.step([a, c], 0, 0.1);
  expect(p.bloom[0]).toBeGreaterThan(0);
  expect([p.bloom[1], p.flags, p.party]).toEqual([0, 0, 0]);
  p.step([a, b, c], 1, 0.1);
  expect(p.flags).toBeGreaterThan(0);
  expect(p.party).toBe(0);
  expect(p.seen.get(c)!.raised).toBeGreaterThan(0);
  c.room = 0;
  p.step([a, b, c], 2, 0.1);
  expect(p.party).toBeGreaterThan(0);
  expect(p.bloom[1]).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) p.step([], 3 + i / 10, 0.1);
  expect(Math.max(...p.bloom, p.party, p.flags)).toBeLessThan(0.01);
  expect(p.seen.size).toBe(0);
});

it('celebrates a fresh nearby reply once for both people, including another wave before lowering a hand', () => {
  const p = garden(), a = friend(0, 1), b = friend(1), c = friend(9, 1);
  p.step([a, b, c], 0, 0.1);
  expect(p.seen.get(a)!.cheer).toBeLessThan(0);
  b.actor.p.emote = Emote.wave;
  p.step([b, a, c], 1, 0.1);
  p.step([a, b, c], 1.2, 0.1);
  expect([p.seen.get(a)?.cheer, p.seen.get(b)?.cheer]).toEqual([1, 1]);
  expect(p.seen.get(c)!.cheer).toBeLessThan(0);
  a.actor.enough = 4;
  p.step([a, b], 2, 0.1);
  expect(p.seen.get(b)?.cheer).toBe(2);
  b.actor.enough = 8;
  p.step([a, b], 5, 0.1);
  expect(p.seen.get(a)?.cheer).toBe(2);
});

it('keeps tracks off the paving, seats, terraces, stepping stones and water', () => {
  for (const { x, z } of [...SEATS, ...TERRACES, ...ROCKS, { x: -9, z: 0 }]) expect(soil(x, z)).toBeUndefined();
  expect(slabs().filter(({ x, z }) => soil(x, z)).map(({ x, z }) => [x, z])).toEqual([]);
  expect(soil(-6, 0)).toBe('path');
  expect(soil(12, 8)).toBe('grass');
  const p = new Play({ floor: { x: 0, z: 0, radius: 7 }, flowers: [], soil });
  const a = { ...friend(), ...SEATS[0], grounded: false };
  p.step([a], 1, 0.1);
  a.grounded = true;
  p.step([a], 2, 0.1);
  expect(p.seen.get(a)!.landed).toBeLessThan(0);
  expect(p.traces.every(t => t.born < 0)).toBe(true);
});

it('swings one still visitor, keeps the rope taut, calms on request and lets them walk off', () => {
  const b = friend(), c = friend(), length = 3;
  const swing = new Ride({ x: 0, y: 1.8, z: 0, yaw: Math.PI / 2, length });
  const guests = [friend(1), { ...friend(), room: 2 }, { ...friend(), grounded: false }, b, c];
  for (let i = 0; i < 10; i++) swing.step(guests, 0.1, true);
  expect(swing.seat(c)).toBeUndefined();
  const seat = swing.seat(b)!;
  expect(seat.x).toBeGreaterThan(0.35);
  expect(Math.hypot(seat.x, seat.z, seat.y - 1.8 - length)).toBeCloseTo(length);
  expect(b.x).toBe(0);
  b.speed = 2;
  expect(swing.seat(b)).toBeUndefined();
  swing.step(guests, 0.1, false);
  expect(swing.seat(c)).toMatchObject({ x: 0, y: 1.8, z: 0 });
  swing.step([], 0.1, true);
  expect(swing.seat(c)).toBeUndefined();
});

it('a wave from a friend by the swing gives the rider a push', () => {
  function arc(helper: ReturnType<typeof friend>) {
    const swing = new Ride({ x: 0, y: 1.8, z: 0, yaw: Math.PI / 2, length: 3 });
    const rider = friend(0, Emote.wave);
    for (let i = 0; i < 10; i++) swing.step([rider, helper], 0.1, true);
    return { angle: swing.angle, leaves: swing.shower < 1 };
  }
  const ordinary = arc(friend(2));
  const pushed = arc(friend(2, Emote.wave));
  expect(pushed.angle).toBeGreaterThan(ordinary.angle * 1.5);
  expect([ordinary.leaves, pushed.leaves]).toEqual([false, true]);
  expect(arc(friend(4, Emote.wave))).toEqual(ordinary);
  expect(arc({ ...friend(2, Emote.wave), room: 1 })).toEqual(ordinary);
});

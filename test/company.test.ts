import { expect, it } from 'vitest';
import { closest, Duet, indicated, type Friend } from '../src/render/company';
import { Emote } from '../src/sim/emotes';

function friend(id: number, z: number, emote: number = Emote.hug): Friend {
  return { id, x: 0, y: 0, z, yaw: 0, aim: 0, tilt: 0, emote, status: 'up', hiding: -1, speed: 0 };
}

it('only pairs mutual, matching invitations, independent of iteration order', () => {
  const a = friend(0, 0), b = friend(1, 1), c = friend(2, 2);
  const people = [c, b, a];
  expect(closest(b, people)).toBe(a);
  expect(closest(b, [...people].reverse())).toBe(a);
  expect(new Duet().step(c, people, 1)).toBe(c);
  expect(new Duet().step(a, people, 1).z).toBeCloseTo(0.27);
  expect(a.z).toBe(0);
  b.emote = Emote.five;
  expect(closest(a, people)).toBeUndefined();
});

it('lifts one rider, and releases both when somebody walks away', () => {
  const a = friend(1, 0, Emote.ride), b = friend(2, 1, Emote.ride);
  const left = new Duet(), right = new Duet();
  const people = [a, b];
  const one = left.step(a, people, 1), two = right.step(b, people, 1);
  expect(left.rider).toBe(false);
  expect(right.rider).toBe(true);
  expect(Math.cos(one.yaw - two.yaw)).toBeCloseTo(1);
  a.speed = 2;
  for (const [act, p] of [[left, a], [right, b]] as const) {
    expect(act.step(p, people, 1).z).toBeCloseTo(p.z);
    expect(act.t).toBe(0);
  }
});

it('keeps a deliberate point and never follows hidden or inaudible friends', () => {
  const a = friend(0, 0), b = friend(1, 1), c = friend(2, 3);
  const people = [a, b, c];
  b.hiding = 3;
  expect(indicated(a, people)).toBe(c);
  expect(closest(a, people, new Set([1]))).toBeUndefined();
  expect(closest(a, people, new Set([1, 2]))).toBe(c);
  a.tilt = 0.7;
  expect(indicated(a, people)).toBeUndefined();
  c.status = 'ghost';
  expect(closest(a, people, new Set([2]))).toBeUndefined();
});

it('releases a hug when pointing directly at the same friend', () => {
  const a = friend(0, 0), b = friend(1, 1);
  const act = new Duet();
  act.step(a, [a, b], 1);
  a.emote = Emote.point;
  b.x = 0.1;
  const pose = act.step(a, [a, b], 0.05);
  expect(act.t).toBe(0);
  expect(pose.aim).toBeCloseTo(Math.atan2(0.1, 1));
  expect(pose.z).toBeLessThan(0.27);
});

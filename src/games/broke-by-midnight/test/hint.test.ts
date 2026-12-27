import { expect, it } from 'vitest';
import { sitHint } from '../hint';
import { PLACES, PUSHER, SHARK, CUPS } from '../sim/room';
import { started } from './helpers';

it('names a nearby open seat and stays quiet for far ones', () => {
  const g = started(), w = g.world, p = w.players[0];
  Object.assign(p, { x: 0, z: 13.2, yaw: Math.PI, sat: false });
  const far = sitHint(w, p, p, w.players);
  expect(far.guide).not.toMatch(/Coin Pusher|20 m/);
  if (far.guide) expect(far.guide).toMatch(/Sit · /);

  const pusher = PLACES.find((place) => place.kind === 'pusher')!;
  Object.assign(p, { x: pusher.seats[0].x, z: pusher.seats[0].z + 1.2, yaw: Math.PI });
  const near = sitHint(w, p, p, w.players);
  expect(near.guide).toMatch(/Coin Pusher/);
  expect(Math.hypot(p.x - PUSHER.x, p.z - PUSHER.z)).toBeLessThan(5);
});

it('names the office and the cups instead of a distant hall table', () => {
  const g = started(), w = g.world, p = w.players[0];
  Object.assign(p, { x: SHARK.x, z: SHARK.z + 2.2, yaw: 0, sat: false });
  expect(sitHint(w, p, p, w.players).guide).toMatch(/Shark/);

  p.out = 'alley';
  Object.assign(p, { x: CUPS.x, z: CUPS.z + 1.4, yaw: Math.PI });
  expect(sitHint(w, p, p, w.players).guide).toMatch(/Cups/);
});

it('hides seats the player may not use tonight', () => {
  const g = started(), w = g.world, p = w.players[0];
  w.day = 1;
  const poker = PLACES.find((place) => place.kind === 'poker')!;
  Object.assign(p, { x: poker.seats[0].x, z: poker.seats[0].z, yaw: poker.seats[0].yaw, sat: false });
  expect(sitHint(w, p, p, w.players).guide).not.toMatch(/Poker/);
});

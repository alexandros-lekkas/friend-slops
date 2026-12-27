import { expect, it } from 'vitest';
import { ground, isPlace, packPlace, readPlace, type Walker } from '../src/plaza/layout';
import { barAt, barX, barZ, LOG } from '../src/plaza/pond';
import { Footing, Recess } from '../src/plaza/recess';

const friend = (x = 0, z = 0): Walker & { room: number; strike?: number } => ({
  x, z, y: 0, vx: 0, vz: 0, vy: 0, speed: 0, yaw: 0, grounded: true, room: 0,
});

it('keeps the old position packet and carries a shared state only in the extended packet', () => {
  const me = friend();
  const old = packPlace(me);
  expect(old.length).toBe(12);
  expect(isPlace(old)).toBe(true);
  const owner = new Recess();
  owner.x = 1.21;
  owner.z = 2.34;
  owner.vx = 3.4;
  owner.to = 2;
  owner.hop = 0.5;
  const extended = packPlace(me, 0, 67, true);
  owner.write(extended);
  expect(extended.length).toBe(21);
  expect(isPlace(extended)).toBe(true);
  expect(readPlace(extended)?.grounded).toBe(true);
  expect(extended[10] >> 1).toBe(67);
  const guest = new Recess();
  guest.read(old);
  expect(guest.x).toBe(0.85);
  guest.read(extended);
  expect(guest.x).toBeCloseTo(owner.x, 2);
  expect(guest.z).toBeCloseTo(owner.z, 2);
  expect(guest.vx).toBeCloseTo(owner.vx, 1);
  expect(guest.to).toBe(2);
  expect(guest.hop).toBeCloseTo(0.5, 1);
});

it('a ball kick belongs to one referee and survives a handoff', () => {
  const kicker = friend(0.15, 3.75);
  kicker.vx = 5;
  kicker.speed = 5;
  const owner = new Recess();
  const guest = new Recess();
  owner.step([kicker], 1 / 60, true);
  guest.step([kicker], 1 / 60, false);
  expect(owner.vx).toBeGreaterThan(3);
  expect(guest.vx).toBe(0);
  const packet = packPlace(kicker, 0, 0, true);
  owner.write(packet);
  guest.read(packet);
  expect(guest.vx).toBeCloseTo(owner.vx, 1);
  guest.step([], 1 / 60, true);
  expect(guest.x).toBeGreaterThan(owner.x);
});

it('the frog hops away from a nearby friend and shares its landing pad', () => {
  const owner = new Recess();
  owner.step([friend(-10.85, 2.45)], 1 / 60, true);
  expect(owner.to).not.toBe(0);
  expect(owner.hop).toBeLessThan(1);
  const packet = packPlace(friend(), 0, 0, true);
  owner.write(packet);
  const guest = new Recess();
  guest.read(packet);
  expect([guest.from, guest.to]).toEqual([owner.from, owner.to]);
});

it('feet ring each slat once and a running friend can knock another off the log', () => {
  expect(barAt(barX, (barZ(0) + barZ(1)) / 2)).toBe(-1);
  const footing = new Footing();
  const player = friend(barX, barZ(0));
  footing.step(player, [player], 1 / 60);
  const first = player.strike;
  expect(first).toBeGreaterThan(0);
  footing.step(player, [player], 1 / 60);
  expect(player.strike).toBe(first);
  player.z = barZ(1);
  footing.step(player, [player], 1 / 60);
  expect(player.strike).not.toBe(first);
  expect(player.strike! & 7).toBe(1);

  const target = friend(LOG.x - 0.15, LOG.z);
  const runner = friend(LOG.x + 0.4, LOG.z);
  runner.vx = -3;
  runner.speed = 3;
  expect(ground(target.x, target.z)).toBe(LOG.top);
  footing.step(target, [target, runner], 1 / 60);
  expect(target.grounded).toBe(false);
  expect(target.vy).toBeGreaterThan(0);
});

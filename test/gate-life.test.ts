import { expect, it } from 'vitest';
import { welcome } from '../src/plaza/life';

it('opens for the nearest walker, stays ajar for its own guests and closes behind the last', () => {
  const at = (x: number, room = 0) => ({ x, z: -6, room });
  const door = (...people: ReturnType<typeof at>[]) => welcome(people, 2, 5, -6);
  expect(door()).toBe(0);
  expect(door(at(5, 1), at(14))).toBe(0);
  expect(door(at(13))).toBe(0);
  expect(door(at(10))).toBeGreaterThan(door(at(11)));
  const occupied = door(at(50, 2));
  expect(occupied).toBeGreaterThan(0);
  expect(occupied).toBeLessThan(1);
  expect(door(at(50, 2), at(11))).toBe(occupied);
  expect(door(at(5), at(50, 2), at(15))).toBe(1);
  expect(door(at(15))).toBe(0);
});

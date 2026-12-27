import { expect, it } from 'vitest';
import { spins } from './lever';

it('spins on a tap or a real pull, and not when somebody thinks better of it', () => {
  expect(spins(0, 0)).toBe(true);
  expect(spins(0.9, 200)).toBe(true);
  expect(spins(0.2, 40)).toBe(false);
});

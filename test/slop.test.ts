import { expect, it } from 'vitest';
import { BANK } from '../src/audio/bank';
import { chirpOf } from '../src/plaza/chirps';
import { outline } from '../src/plaza/slop';

it('has a sound for every letter, and none for what is no letter', () => {
  for (const c of 'abcdefghijklmnopqrstuvwxyzABCXYZ') {
    const { name, take } = chirpOf(c)!;
    expect(BANK).toHaveProperty([name]);
    expect(take).toBeLessThan(BANK[name].takes!);
  }
  for (const c of ' .!?,\'éж1') expect(chirpOf(c)).toBeUndefined();
});
it('is a star with five points, upright and the same on both sides', () => {
  const tip = outline(0);
  expect(tip).toBeCloseTo(1, 1);
  for (let i = 0; i < 5; i++) {
    expect(outline((i / 5) * Math.PI * 2)).toBeCloseTo(tip, 3);
    expect(outline(((i + 0.5) / 5) * Math.PI * 2)).toBeLessThan(tip * 0.85);
  }
  for (const a of [0.2, 0.5, 1.1, 2.3]) expect(outline(-a)).toBeCloseTo(outline(a), 6);
});

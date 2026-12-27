import { expect, it } from 'vitest';
import { BOLD, CAREFUL, play } from './crew';

it.runIf(import.meta.env.MODE === 'long')('everything on every bet is not the way to beat five careful friends', () => {
  const RUNS = 14;
  let won = 0;
  for (let i = 0; i < RUNS; i++) won += Number(play(i + 201, Array.from({ length: 6 }, (_, p) => (p === i % 6 ? BOLD : CAREFUL)), i).leaders.at(-1) === i % 6);
  // An equal chance would be one in six.
  expect(won / RUNS).toBeLessThan(0.3);
});

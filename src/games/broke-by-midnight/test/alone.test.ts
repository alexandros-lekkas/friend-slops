import { expect, it } from 'vitest';
import { CAREFUL, play } from './crew';

it.runIf(import.meta.env.MODE === 'long')('somebody alone has real rivals in the guests of the house', () => {
  const RUNS = 30;
  let won = 0;
  for (let i = 0; i < RUNS; i++) won += Number(play(i + 1, [CAREFUL], i).leaders.at(-1) === 0);
  expect(won / RUNS).toBeGreaterThan(0.25);
  expect(won / RUNS).toBeLessThan(0.85);
});

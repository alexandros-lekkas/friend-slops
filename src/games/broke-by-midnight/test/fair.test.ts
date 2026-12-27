import { expect, it } from 'vitest';
import { worth } from '../sim/world';
import { CAREFUL, play } from './crew';

/** Six people of the same mind: the seat does not matter, the lead changes hands, and most can pay. */
it.runIf(import.meta.env.MODE === 'long')('six equal friends have equal chances, and the first night decides nothing', () => {
  const RUNS = 14, won = Array(6).fill(0);
  let held = 0, short = 0, money = 0;
  for (let i = 0; i < RUNS; i++) {
    const run = play(i + 1, Array(6).fill(CAREFUL), i), last = run.leaders.at(-1)!;
    expect(run.leaders).toHaveLength(5);
    if (last >= 0) won[last]++;
    held += Number(run.leaders[0] === last);
    short += run.short.reduce((a, b) => a + b, 0);
    money += run.g.world.players.reduce((n, p) => n + worth(p), 0);
  }
  expect(Math.max(...won), String(won)).toBeLessThan(RUNS / 2);
  expect(held / RUNS).toBeLessThan(0.6);
  expect(short / (RUNS * 30)).toBeLessThan(0.45);
  expect(money).toBeGreaterThan(0);
});

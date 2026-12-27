import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { BINS, DROP, MOST_BALLS, binOf, inAir } from './rules';

it('pays just below even across all paths', () => {
  let sum = 0;
  for (let path = 0; path < 1024; path++) sum += BINS[binOf(path)];
  expect(sum / 1024).toBeGreaterThan(0.97);
  expect(sum / 1024).toBeLessThan(1);
});

it('plays a round of plinko', () => {
  const g = started(5);
  const w = g.world;
  goTo(g, 0, at('plinko'));
  for (let i = 0; i < 7; i++) g.act(0, { k: 'bet', amt: 5, pick: 0 });
  expect(w.tables[at('plinko')].bets).toHaveLength(MOST_BALLS);
  run(g, 5);
  expect(w.tables[at('plinko')].phase).toBe('open');
});

it('only counts balls still in the air', () => {
  const g = started(5);
  const s = at('plinko');
  goTo(g, 0, s);
  const drop = () => g.act(0, { k: 'bet', amt: 5, pick: 0 });
  for (let i = 0; i < MOST_BALLS; i++) drop();
  expect(inAir(g.world.tables[s], 0)).toBe(MOST_BALLS);
  run(g, DROP + 0.1);
  expect(inAir(g.world.tables[s], 0)).toBe(0);
  drop();
  expect(inAir(g.world.tables[s], 0)).toBe(1);
});

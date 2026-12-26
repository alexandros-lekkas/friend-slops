import { expect, it } from 'vitest';
import { at, goTo, started } from '../../test/helpers';
import { bombAt, minesPay } from './rules';

it('pays for surviving each tile', () => {
  let alive = 1;
  for (let n = 0; n < 6; n++) { alive *= (21 - n) / (25 - n); expect(alive * minesPay(n + 1)).toBeCloseTo(1, 1); }
});

it('plays a round of mines', () => {
  const g = started(5);
  const w = g.world;
  goTo(g, 0, at('mines'));
  g.act(0, { k: 'bet', amt: 100, pick: 0 });
  for (let tile = 0; tile < 25 && w.tables[at('mines')].phase === 'run'; tile++) g.act(0, { k: 'open', tile });
  expect(w.tables[at('mines')].bets[0].pay).toBe(0);
  expect(w.players[0].down).toBeGreaterThan(w.clock);
});

it('shows the bomb where it went off', () => {
  const g = started(5);
  const w = g.world, t = w.tables[at('mines')];
  goTo(g, 0, at('mines'));
  g.act(0, { k: 'bet', amt: 100, pick: 0 });
  expect(bombAt(t)).toBe(-1);
  for (let tile = 0; tile < 25 && t.phase === 'run'; tile++) g.act(0, { k: 'open', tile });
  expect(t.bets[0].pay).toBe(0);
  expect(bombAt(t)).toBe(t.result[0]);
  expect(bombAt(t)).toBeGreaterThanOrEqual(0);
});

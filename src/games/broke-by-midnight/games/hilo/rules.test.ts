import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { Game } from '../../sim/game';
import { hiLoPay, hiLoTimes } from './rules';

it('pays the displayed odds', () => {
  for (let rank = 1; rank <= 13; rank++) for (const pick of [0, 1]) {
    if ((rank === 1 && pick === 1) || (rank === 13 && pick === 0)) continue;
    expect(Array.from({ length: 13 }, (_, i) => hiLoPay(pick, rank, i + 1)).reduce((a, b) => a + b)).toBeCloseTo(13);
  }
});

it('uses the same Hi-Lo reveal for both sides and retains it for the next round', () => {
  const g = started(14, 2);
  const s = at('hilo');
  goTo(g, 0, s);
  goTo(g, 1, s);
  const all = () => g.world.players.reduce((n, p) => n + p.cash, 0), before = all();
  g.act(0, { k: 'bet', amt: 10, pick: 0 });
  g.act(1, { k: 'bet', amt: 10, pick: 1 });
  run(g, 6);
  const t = g.world.tables[s];
  expect(all()).toBe(before);
  const [rank] = t.result;
  run(g, 4);
  expect(t).toMatchObject({ phase: 'open', rank });
});

it('never opens on a card that cannot win', () => {
  for (const [end, luck] of [[1, 0], [13, 0.99]]) {
    const draws = [luck, luck, 0.5];
    const g = new Game(undefined, () => draws.shift() ?? 0.5);
    g.join('P', 0);
    const s = at('hilo');
    goTo(g, 0, s);
    const t = g.world.tables[s];
    g.act(0, { k: 'bet', amt: 10, pick: 0 });
    run(g, 5.8);
    expect(t.result).toEqual([end]);
    expect(t.bets[0].pay).toBeDefined();
    run(g, 4);
    expect(t).toMatchObject({ phase: 'open', rank: 7 });
  }
});

it('takes no bet on an ace or a king', () => {
  const g = started();
  const s = at('hilo');
  goTo(g, 0, s);
  for (const rank of [1, 13]) for (const pick of [0, 1]) {
    g.world.tables[s].rank = rank;
    g.act(0, { k: 'bet', amt: 10, pick });
    expect(g.world.tables[s].bets).toHaveLength(0);
  }
});

it('never gives small bets an edge on the safer side', () => {
  for (let rank = 2; rank <= 12; rank++) for (const amt of [1, 5, 10, 100]) for (const pick of [0, 1]) {
    let paid = 0;
    for (let next = 1; next <= 13; next++) paid += Math.floor(amt * hiLoTimes(amt, pick, rank, next) + 1e-6);
    expect(paid).toBeLessThanOrEqual(13 * amt);
  }
});

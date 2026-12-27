import { describe, expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { LIMITS, loan } from '../../sim/world';
import { BETS, BLACK, COLUMN, DOZEN, EVEN, HIGH, LINES, LOW, MOST_PICKS, ODD, RED, ROLL, SPIN, roulettePay } from './rules';

const s = at('roulette');
const pickOf = (...numbers: number[]) => BETS.findIndex((b, i) => (i >= LINES || i <= 36) && b.length === numbers.length && numbers.every((n) => b.includes(n)));
function table(people = 1, seed = 1) {
  const g = started(seed, people);
  for (let i = 0; i < people; i++) goTo(g, i, s);
  return { g, w: g.world, t: g.world.tables[s] };
}

describe('every bet on the felt', () => {
  it('keeps exactly one thirty-seventh for the house', () => {
    expect(BETS).toHaveLength(157);
    BETS.forEach((covers, pick) => {
      let back = 0;
      for (let n = 0; n <= 36; n++) back += roulettePay(pick, n);
      expect(back, `pick ${pick}: ${covers}`).toBe(36);
    });
  });
  it('is there once, and covers real numbers', () => {
    expect(new Set(BETS.map(String)).size).toBe(BETS.length);
    for (const covers of BETS) expect(covers.every((n) => Number.isInteger(n) && n >= 0 && n <= 36) && new Set(covers).size === covers.length).toBe(true);
    const count = (n: number) => BETS.slice(LINES).filter((b) => b.length === n).length;
    // 60 splits, 12 streets and two threes with zero, 22 corners and the first four, 11 double streets.
    expect([2, 3, 4, 6].map(count)).toEqual([60, 14, 23, 11]);
  });
  it('pays what a casino pays', () => {
    const odds = (pick: number) => roulettePay(pick, BETS[pick][0]) - 1;
    expect([17, pickOf(17, 20), pickOf(16, 17, 18), pickOf(17, 18, 20, 21), pickOf(16, 17, 18, 19, 20, 21), pickOf(0, 1, 2, 3)].map(odds)).toEqual([35, 17, 11, 8, 5, 8]);
    expect([DOZEN, COLUMN + 1, RED, BLACK, ODD, EVEN, LOW, HIGH].map(odds)).toEqual([2, 2, 1, 1, 1, 1, 1, 1]);
    expect([roulettePay(LOW, 18), roulettePay(LOW, 19), roulettePay(HIGH, 19), roulettePay(COLUMN + 2, 36), roulettePay(EVEN, 0), roulettePay(BLACK, 0)]).toEqual([2, 0, 2, 3, 0, 0]);
  });
});

it('money never appears from nowhere', () => {
  const { g, w } = table();
  expect(w.players[0].cash).toBe(loan(1));
  g.act(0, { k: 'bet', amt: 60, pick: RED });
  expect(w.players[0].cash).toBe(loan(1) - 60);
  g.act(0, { k: 'bet', amt: 500, pick: RED });
  g.act(0, { k: 'bet', amt: -50, pick: RED });
  g.act(0, { k: 'bet', amt: 50, pick: BETS.length });
  g.act(0, { k: 'bet', amt: NaN, pick: 1 });
  const bad: unknown[] = [undefined, [], [[RED]], [[RED, -5]], [[RED, 1.5]], [[-1, 5]], [[BETS.length, 5]], [['0', 5]], [null], [[1, 5], [2, LIMITS[w.day - 1]]], [[1, 2]],
    Array.from({ length: MOST_PICKS + 1 }, (_, i) => [i, 5]), Array.from({ length: MOST_PICKS }, (_, i) => [i, 5])];
  for (const bets of bad) g.act(0, { k: 'bets', bets } as never);
  for (const back of [{ pick: BLACK }, { pick: RED, amt: 61 }, { pick: RED, amt: -5 }, { pick: RED, amt: NaN }, { pick: RED, amt: '5' }]) g.act(0, { k: 'back', ...back } as never);
  expect(w.players[0].cash).toBe(loan(1) - 60);
  run(g, 16);
  expect([-60, 60]).toContain(w.players[0].cash - loan(1));
  expect(w.tables[s].phase).toBe('open');
});

describe('chips on the felt', () => {
  it('go down together or not at all, and stack up', () => {
    const { g, w } = table();
    g.act(0, { k: 'bets', bets: [[17, 10], [RED, 30]] });
    g.act(0, { k: 'bets', bets: [[17, 20], [pickOf(17, 20), 5]] });
    expect(w.tables[s].bets).toEqual([{ p: 0, amt: 30, pick: 17 }, { p: 0, amt: 30, pick: RED }, { p: 0, amt: 5, pick: pickOf(17, 20) }]);
    expect(w.players[0].cash).toBe(loan(1) - 65);
  });
  it('stop at the table limit', () => {
    const { g, w } = table();
    g.act(0, { k: 'bets', bets: [[RED, 50]] });
    g.act(0, { k: 'bets', bets: [[17, LIMITS[w.day - 1] - 50]] });
    expect(w.tables[s].bets.map((b) => b.amt)).toEqual([50, LIMITS[w.day - 1] - 50]);
    g.act(0, { k: 'bets', bets: [[17, 50]] });
    expect(w.players[0].cash).toBe(loan(1) - LIMITS[w.day - 1]);
  });
  it('come back until the ball rolls, only my own, and an empty felt waits for nobody', () => {
    const { g, w } = table(2);
    const t = w.tables[s];
    g.act(0, { k: 'bets', bets: [[17, 20], [RED, 50]] });
    g.act(1, { k: 'back', pick: 17 });
    expect(t.bets).toHaveLength(2);
    g.act(0, { k: 'back', pick: 17, amt: 5 });
    expect(t.bets[0].amt).toBe(15);
    g.act(0, { k: 'back' });
    expect(t).toMatchObject({ bets: [], phase: 'open' });
    expect(w.players[0].cash).toBe(loan(1));
    g.act(0, { k: 'bets', bets: [[17, 20]] });
    run(g, 10);
    expect(t.phase).toBe('run');
    g.act(0, { k: 'back' });
    expect(w.players[0].cash).toBe(loan(1) - 20);
  });
  it('give time for another one, but not forever', () => {
    const { g, w } = table();
    const t = w.tables[s];
    let seconds = 0;
    for (; t.phase !== 'run' && seconds < 60; seconds += 2) { g.act(0, { k: 'bets', bets: [[17, 5]] }); run(g, 2); }
    expect(seconds).toBeGreaterThan(12);
    expect(seconds).toBeLessThan(26);
  });
  it('roll at once when everybody is done', () => {
    const { g, w } = table(2);
    const t = w.tables[s];
    g.act(0, { k: 'bets', bets: [[17, 5]] });
    g.act(0, { k: 'roll' });
    run(g, 0.5);
    expect(t.phase).toBe('count');
    g.act(1, { k: 'bets', bets: [[RED, 5]] });
    g.act(1, { k: 'roll' });
    run(g, 0.4);
    expect(t.phase).toBe('count');
    g.act(0, { k: 'roll' });
    run(g, 0.4);
    expect(t.phase).toBe('run');
  });
});

it('nobody knows the number while the ball is on the rim', () => {
  const { g, w } = table();
  const t = w.tables[s];
  g.act(0, { k: 'bets', bets: [[RED, 50]] });
  g.act(0, { k: 'roll' });
  while (t.phase !== 'run') g.step();
  run(g, ROLL - 0.1);
  expect(t.result).toEqual([]);
  run(g, 0.2);
  expect(t.result).toHaveLength(1);
  const [n] = t.result;
  run(g, SPIN - ROLL);
  expect(t).toMatchObject({ phase: 'done', result: [n], last: [n] });
  expect(w.players[0].cash).toBe(loan(1) - 50 + 50 * roulettePay(RED, n));
});

it('remembers the last numbers, and goes on when everybody has seen the result', () => {
  const { g, w } = table();
  const t = w.tables[s];
  for (let i = 1; i <= 3; i++) {
    g.act(0, { k: 'bets', bets: [[RED, 5]] });
    g.act(0, { k: 'roll' });
    run(g, SPIN + 0.6);
    expect(t.phase).toBe('done');
    g.act(0, { k: 'again' });
    run(g, 0.05);
    expect(t.phase).toBe('open');
    expect(t.last).toHaveLength(i);
  }
});

it('rejects a partial refund without a pick before touching any stack', () => {
  const { g, t, w } = table();
  g.act(0, { k: 'bets', bets: [[RED, 20], [BLACK, 5]] });
  g.act(0, { k: 'back', amt: 20 });
  expect(t.bets.map((b) => b.amt)).toEqual([20, 5]);
  expect(w.players[0].cash).toBe(loan(1) - 25);
});

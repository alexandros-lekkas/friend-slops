import { expect, it } from 'vitest';
import { dice } from '../../test/helpers';
import { pick } from '../types';
import { at, goTo, run, started } from '../../test/helpers';
import { REST, faces, paying, slotsPay } from './rules';

it('returns about 1.04 times the stake', () => {
  const back = (n: number, once: (luck: () => number) => number) => {
    const luck = dice(7);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += once(luck);
    return sum / n;
  };
  expect(back(4e5, (l) => slotsPay([0, 0, 0].map(() => pick(6, l))))).toBeCloseTo(1.04, 1);
});

it('keeps the last faces until the next spin stops', () => {
  const g = started(4);
  const s = at('slots'), t = g.world.tables[s];
  goTo(g, 0, s);
  expect(faces(t)).toEqual(REST);
  g.act(0, { k: 'bet', amt: 5, pick: 0 });
  const landed = [...t.result];
  run(g, 4);
  expect(t.phase).toBe('open');
  expect(faces(t)).toEqual(landed);
});

it('lights the reels that pay', () => {
  expect(paying([1, 1, 1])).toEqual([true, true, true]);
  expect(paying([2, 4, 2])).toEqual([true, false, true]);
  expect(paying([0, 0, 0])).toEqual([false, false, false]);
  expect(paying([1, 2, 3])).toEqual([false, false, false]);
});

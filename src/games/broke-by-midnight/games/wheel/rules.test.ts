import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { MONEY_PRIZES, MONEY_WHEEL, moneyWheelPay } from './rules';

it('pays the displayed odds', () => {
  for (let pick = 0; pick < MONEY_PRIZES.length; pick++) {
    expect(MONEY_WHEEL.reduce((sum, _, segment) => sum + moneyWheelPay(pick, segment), 0)).toBe(12);
  }
});

it('handles a one-dollar stake and a bet larger than the money left', () => {
  const g = started(11, 2);
  const s = at('wheel');
  goTo(g, 0, s);
  goTo(g, 1, s);
  g.world.players[1].cash = 1;
  g.act(0, { k: 'bet', amt: 5, pick: 0 });
  g.act(1, { k: 'bet', amt: 5, pick: 1 });
  g.act(1, { k: 'bet', amt: 1, pick: 1 });
  const t = g.world.tables[s];
  expect(t.bets.map((b) => b.amt)).toEqual([5, 1]);
  run(g, 8.5);
  expect(t.bets.map((b) => b.pay)).toEqual(t.bets.map((b) => b.amt * moneyWheelPay(b.pick, t.result[0])));
});

it('stays where it landed until the next spin', () => {
  const g = started(11);
  const s = at('wheel'), t = g.world.tables[s];
  goTo(g, 0, s);
  g.act(0, { k: 'bet', amt: 5, pick: 0 });
  for (let i = 0; i < 900 && t.phase !== 'done'; i++) g.step();
  const landed = [...t.result];
  expect(t.last).toEqual(landed);
  run(g, 4);
  expect(t.phase).toBe('open');
  expect(t.last).toEqual(landed);
});

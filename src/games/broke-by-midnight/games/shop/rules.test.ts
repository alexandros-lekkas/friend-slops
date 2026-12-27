import { expect, it } from 'vitest';
import { at, goTo, started } from '../../test/helpers';
import { loan, price } from '../../sim/world';

it('sells coffee just once per player each day', () => {
  const g = started();
  goTo(g, 0, at('shop'));
  for (let i = 0; i < 2; i++) g.act(0, { k: 'buy', item: 'coffee' });
  expect(g.world.players[0].cash).toBe(loan(1) - price('coffee', 1));
  expect(g.world.stock.coffee).toBe(5);
  expect(g.world.players[0].coffee).toBe(true);
});

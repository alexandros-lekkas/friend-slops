import { expect, it } from 'vitest';
import { at, goTo, run, started } from '../../test/helpers';
import { loan } from '../../sim/world';

it('lets each seated friend clink once per gesture without spending money', () => {
  const g = started(1, 2);
  g.act(0, { k: 'toast' });
  for (const id of [0, 1]) {
    goTo(g, id, at('bar'));
    g.act(id, { k: 'toast' });
    g.act(id, { k: 'toast' });
  }
  expect(g.events.filter((e) => e.k === 'toast')).toEqual([{ k: 'toast', p: 0 }, { k: 'toast', p: 1 }]);
  run(g, 1);
  g.act(0, { k: 'toast' });
  expect(g.events.at(-1)).toEqual({ k: 'toast', p: 0 });
  expect(g.world.players.map((p) => p.cash)).toEqual([loan(1), loan(1)]);
});

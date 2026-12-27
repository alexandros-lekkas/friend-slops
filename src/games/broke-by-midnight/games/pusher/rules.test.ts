import { expect, it } from 'vitest';
import { at, dice, goTo, run, started } from '../../test/helpers';
import { CAP, COIN, FALL, PRESS, piles, push } from './rules';

it('locks a single denomination and pays at the tray even if the player leaves', () => {
  const g = started(4), s = at('pusher'), t = g.world.tables[s], p = g.world.players[0];
  goTo(g, 0, s);
  const cash = p.cash, before = piles(t);
  for (const [amt, pick] of [[10, 0], [5, 3], [5, 1], [5, 2]]) g.act(0, { k: 'bet', amt, pick });
  g.act(0, { k: 'leave' });
  run(g, PRESS + 0.1);
  expect(t.bets).toEqual([{ p: 0, amt: COIN, pick: 1 }]);
  expect(p.cash).toBe(cash - COIN);
  const fallen = t.result[0];
  run(g, FALL + 1);
  expect(p.cash).toBe(cash + COIN * (fallen - 1));
  expect(piles(t)).toEqual([before[0], before[1] + 1 - fallen, before[2]]);
});

it('accounts for every coin over repeated plays, including picking the fullest lane', () => {
  const luck = dice(64), rounds = import.meta.env.MODE === 'long' ? 1000000 : 1000;
  const lanes = [2, 4, 3];
  let out = 0;
  for (let i = 0; i < rounds; i++) {
    const j = lanes.indexOf(Math.max(...lanes)), n = push(lanes[j], luck);
    lanes[j] += 1 - n;
    out += n;
    if (lanes[j] < 0 || lanes[j] > CAP) throw Error('Pile out of bounds');
  }
  expect(out + lanes.reduce((a, b) => a + b)).toBe(rounds + 9);
  if (rounds > 1000) console.log('Coin pusher return', 100 * out / rounds, '%');
});

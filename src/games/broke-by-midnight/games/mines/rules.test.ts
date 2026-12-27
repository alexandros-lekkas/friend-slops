import { expect, it } from 'vitest';
import { at, goTo, started } from '../../test/helpers';
import { bombAt, minesPay, quoteMines, takeMines } from './rules';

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

it('quotes the amount actually added to cash, including a lit table and rounding', () => {
  for (const lit of [false, true]) {
    const g = started(3), s = at('mines'), w = g.world;
    goTo(g, 0, s);
    if (lit) w.tonight.spot = s;
    g.act(0, { k: 'bet', amt: 100, pick: 0 });
    const b = w.tables[s].bets[0];
    b.cards = [0, 1, 2];
    const next = quoteMines(w, s, b.amt, b.cards.length + 1, b.p);
    b.cards.push(3);
    expect(takeMines(w, s, b)).toBe(next);
    const before = w.players[0].cash, quote = takeMines(w, s, b);
    g.act(0, { k: 'grab' });
    expect(quote).toBe(w.players[0].cash - before);
    expect(quote).toBe(lit ? 322 : 211);
    w.tonight.spot = -1;
    expect(takeMines(w, s, b)).toBe(quote);
  }
});

it('quotes both a partially spent light and a fresh double without spending either', () => {
  const g = started(), w = g.world, [p] = w.players, s = at('mines');
  w.day = 3;
  goTo(g, 0, s);
  Object.assign(p, { lit: 240, perk: 'double' });
  w.tonight.spot = s;
  g.act(0, { k: 'bet', amt: 100, pick: 0 });
  const b = w.tables[s].bets[0];
  b.cards = [0, 1, 2, 3];
  const before = p.cash;
  expect(takeMines(w, s, b)).toBe(211 + 10 + 111);
  expect(p).toMatchObject({ lit: 240, perk: 'double' });
  g.act(0, { k: 'grab' });
  expect(p.cash - before).toBe(332);
  expect(p.perk).toBeUndefined();
});

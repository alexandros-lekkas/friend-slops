import { expect, it } from 'vitest';
import { buyIn, canLight, chips, inAlley, isOpen, lightCap, mayPlay, perkCap, WELCOME } from '../sim/evening';
import { shares } from '../sim/final';
import { Game } from '../sim/game';
import { PLACES } from '../sim/room';
import { payRound } from '../sim/settle';
import { DAYS, debt, leader, loan, standings } from '../sim/world';
import { at, dice, run, started } from './helpers';

function close(g: Game) {
  const w = g.world;
  w.until = w.clock;
  g.step();
  g.step();
  if (w.dragging) { w.until = w.clock; g.step(); }
}
function next(g: Game) {
  g.world.until = g.world.clock;
  g.step();
}

it('opens one more area each morning and checks the door even at the seat', () => {
  const g = started(), w = g.world, [p] = w.players;
  for (const [i, kind] of ['wheel', 'craps', 'mines', 'poker'].entries()) {
    const s = at(kind);
    Object.assign(p, PLACES[s].seats[0]);
    if (i) {
      w.day = i;
      g.act(0, { k: 'sit', s });
      expect(p.at).toBe(-1);
    }
    w.day = i + 1;
    g.act(0, { k: 'sit', s });
    expect(p.at).toBe(s);
    g.act(0, { k: 'leave' });
  }
  expect(isOpen(w, 'salon')).toBe(true);
  expect(mayPlay(w, p, 'cups')).toBe(false);
  expect(mayPlay(w, p, 'sink')).toBe(false);
});

it('gives a first bettor a buffer once, and demonstrates a shove without a fine', () => {
  const g = new Game(undefined, dice(8));
  g.join('A', 0);
  g.act(0, { k: 'start' });
  const w = g.world, [p] = w.players;
  run(g, 26);
  expect(g.events.filter((e) => e.k === 'shove' && e.p < 0 && e.hit === 0)).toHaveLength(1);
  expect(p.cash).toBe(loan(1));
  for (let i = 0; i < 2; i++) {
    p.cash -= 20;
    payRound(w, 0, [{ s: 0, bet: { p: 0, amt: 20, pay: 0, pick: 0 } }]);
  }
  expect(p.cash).toBe(loan(1) - 40 + WELCOME);
});

it('honours exactly one alley ticket over disconnects, a new host, a second eviction and a new evening', () => {
  const g = started(9, 3), w = g.world, [p, q, r] = w.players;
  q.cash = r.cash = 10000;
  close(g);
  expect(p).toMatchObject({ cash: 0, owes: 0, out: 'alley' });
  next(g);
  expect(mayPlay(w, p, 'cups')).toBe(true);
  expect(mayPlay(w, p, 'slots')).toBe(false);
  p.cash = buyIn(w) - 1;
  g.leave(0);
  const h = new Game(structuredClone(w), dice(5)), a = h.world.players[0];
  expect(h.back(0)).toBe(true);
  expect(inAlley(a)).toBe(true);
  a.cash += 4;
  h.step();
  expect(a).toMatchObject({ cash: loan(2) + 3, returned: true, owes: debt(2) });
  close(h);
  expect(a).toMatchObject({ out: 'house', cash: 0, owes: 0 });
  next(h);
  h.act(0, { k: 'support', p: 0 });
  expect(a.backing).toBeUndefined();
  h.act(0, { k: 'support', p: 1 });
  expect(a.backing).toBe(1);
  h.act(0, { k: 'throw' });
  expect(a.shoe).toBe(0);
  run(h, 9);
  expect(a.shoe).toBe(1);
  expect(mayPlay(h.world, a, 'cups')).toBe(false);
  h.world.phase = 'over';
  h.act(0, { k: 'start' });
  expect([a.returned, a.out, a.backing]).toEqual([undefined, undefined, undefined]);
});

it('closes the alley at the next bell and does not roll debt forward', () => {
  const g = started(8, 2), [p, q] = g.world.players;
  q.cash = 5000;
  close(g); next(g);
  p.cash = buyIn(g.world) - 1;
  close(g); next(g);
  expect(p).toMatchObject({ cash: 0, owes: 0, out: 'house' });
  expect(q.owes).toBe(debt(3));
});

it('applies each choice once and caps the extra from the light across tables', () => {
  const g = started(42, 3), w = g.world, [a, b, c] = w.players;
  for (const p of w.players) p.cash = debt(1);
  close(g);
  g.act(0, { k: 'perk', perk: '__proto__' } as never);
  g.act(0, { k: 'perk', perk: 'refund' });
  g.act(0, { k: 'perk', perk: 'double' });
  g.act(1, { k: 'perk', perk: 'double' });
  next(g);
  expect(c.cash).toBe(loan(2) + chips(2));
  w.golden = 1e6;
  for (const s of [at('wheel'), at('roulette')]) {
    payRound(w, s, [0, 1].map((p) => ({ s, bet: { p, amt: 100, pick: 0, pay: p * 200 } })));
  }
  expect(a.cash).toBe(loan(2) + perkCap(2));
  expect(b.cash).toBe(loan(2) + 400 + lightCap(2) + perkCap(2));
});

it('settles only the last valid choice on a shared spin, even across snapshots', () => {
  const g = started(1, 3), w = g.world, [a, b, c] = w.players;
  w.day = DAYS;
  a.cash = b.cash = debt(DAYS) + 300;
  c.cash = 10;
  close(g);
  expect(w.phase).toBe('final');
  g.act(0, { k: 'final', pick: 1, amt: 200 });
  g.act(0, { k: 'final', pick: 0, amt: 50 });
  for (const amt of [301, NaN, -1, 0.5]) g.act(0, { k: 'final', pick: 3, amt });
  g.act(1, { k: 'final', pick: 1, amt: 50 });
  g.act(2, { k: 'support', p: 0 });
  expect(g.world.players[g.join('Late', 4)].out).toBe('house');
  const h = new Game(structuredClone(w), () => 0);
  next(h);
  expect(h.world.final?.result).toBe(0);
  h.act(2, { k: 'support', p: 1 });
  h.act(1, { k: 'final', pick: 0, amt: 100 });
  const k = new Game(structuredClone(h.world));
  next(k);
  expect(k.world.phase).toBe('over');
  expect(k.world.players[2].backing).toBe(0);
  expect(standings(k.world).map((s) => s.cash)).toEqual([350, 250, 0, 0]);
  expect(leader(k.world)).toBe(0);
  expect(k.world.players.map((p) => shares(k.world, standings(k.world), p.id))).toEqual([true, false, true, false]);
});

it('keeps the solo rivals in the spin when a friend arrives during the countdown', () => {
  const g = started(), w = g.world;
  run(g, 1);
  w.day = DAYS;
  for (const p of [...w.players, ...w.regulars!]) p.cash = debt(DAYS) + 60;
  close(g);
  const field = standings(w).map((q) => q.p);
  expect(field.length).toBeGreaterThan(1);
  g.join('Late', 1);
  expect(standings(w).filter((q) => !q.out).map((q) => q.p)).toEqual(field);
});

it('ends when every ticket expires instead of playing three nights with nobody left to back', () => {
  const g = started(9, 2);
  close(g);
  expect(g.world.phase).toBe('night');
  next(g);
  close(g);
  expect(g.world.phase).toBe('over');
  expect(g.world.final).toBeUndefined();
  expect(leader(g.world)).toBe(-1);
});

it('never doubles a recirculated coin or a transfer between friends', () => {
  for (const kind of ['pusher', 'liars', 'poker', 'cups']) expect(canLight(kind)).toBe(false);
  for (const kind of ['slots', 'wheel', 'hilo', 'plinko']) expect(canLight(kind)).toBe(true);
});

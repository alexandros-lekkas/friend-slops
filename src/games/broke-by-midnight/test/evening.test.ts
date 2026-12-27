import { expect, it } from 'vitest';
import { buyIn, canLight, chips, inAlley, isOpen, lightCap, mayPlay, perkCap, WELCOME } from '../sim/evening';
import { MONEY_WHEEL } from '../games/wheel/rules';
import { shares } from '../sim/final';
import { Game, RULES } from '../sim/game';
import { PLACES } from '../sim/room';
import { payRound } from '../sim/settle';
import { DAYS, debt, leader, loan, standings } from '../sim/world';
import { at, dice, goTo, run, started } from './helpers';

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
  const told = [0, 1].map(() => {
    p.cash -= 20;
    const bet = { p: 0, amt: 20, pay: 0, pick: 0 };
    const events = payRound(w, 0, [{ s: 0, bet }]);
    // A lost bet stays a lost bet. The present is told on its own.
    expect(bet.pay).toBe(0);
    expect(events.find((e) => e.k === 'net')).toMatchObject({ stake: 20, pay: 0 });
    return events.filter((e) => e.k === 'welcome');
  });
  expect(told).toEqual([[{ k: 'welcome', p: 0, amt: WELCOME }], []]);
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
  g.act(0, { k: 'final', pick: 0, amt: 150 });
  for (const amt of [301, 149, NaN, -1, 0.5]) g.act(0, { k: 'final', pick: 3, amt });
  g.act(1, { k: 'final', pick: 0, amt: 200 });
  expect(w.final!.bets[1]).toBeUndefined();
  g.act(1, { k: 'final', pick: 1, amt: 200 });
  g.act(2, { k: 'support', p: 0 });
  expect(g.world.players[g.join('Late', 4)].out).toBe('house');
  const h = new Game(structuredClone(w), () => 0);
  next(h);
  expect(h.world.final?.result).toBe(0);
  h.act(2, { k: 'support', p: 1 });
  h.act(1, { k: 'final', pick: 2, amt: 200 });
  const k = new Game(structuredClone(h.world));
  next(k);
  expect(k.world.phase).toBe('over');
  expect(k.world.players[2].backing).toBe(0);
  expect(standings(k.world).map((s) => s.cash)).toEqual([550, 100, 0, 0]);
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
  const g = started(9, 1);
  for (const r of g.world.regulars ?? []) Object.assign(r, { cash: 0, out: 'house' });
  close(g);
  expect(g.world.phase).toBe('night');
  next(g);
  close(g);
  expect(g.world.phase).toBe('over');
  expect(g.world.final).toBeUndefined();
  expect(leader(g.world)).toBe(-1);
});

function allShort(people: number, day: number, cash: number[]) {
  const g = started(3, people), w = g.world;
  w.day = day;
  cash.forEach((n, i) => { w.players[i].cash = n; });
  close(g);
  return g;
}

it.each([2, 4, 8].flatMap((n) => [1, 3, 5].map((day) => [n, day] as const)))(
  'saves the richest of %i players when everybody still in is short on night %i',
  (people, day) => {
    const cash = Array.from({ length: people }, (_, i) => 20 + i * 7);
    const g = allShort(people, day, cash), w = g.world, saved = people - 1;
    expect(w.players[saved].out).toBeUndefined();
    expect(w.players[saved]).toMatchObject({ short: false, cash: cash[saved], saved: true });
    for (const p of w.players) if (p.id !== saved) {
      if (day === DAYS) {
        expect(p.out).toBeUndefined();
        expect(p.cash).toBe(Math.ceil(cash[saved] / 2));
      } else {
        expect(p.out).toBe('alley');
        expect(p.cash).toBe(0);
      }
    }
    expect(g.events.flatMap((e) => e.k === 'dragged' ? [e.p] : []).sort((a, b) => a - b)).toEqual(
      w.players.filter((p) => p.id !== saved).map((p) => p.id),
    );
    expect(g.events.filter((e) => e.k === 'paid')).toEqual([]);
    if (day < DAYS) {
      expect(w.phase).toBe('night');
      expect(w.players[saved].out).toBeUndefined();
      next(g);
      expect(w).toMatchObject({ phase: 'day', day: day + 1 });
      expect(w.players[saved].cash).toBe(cash[saved] + loan(day + 1) + chips(day + 1));
      expect(w.players.filter((p) => p.out).map((p) => p.cash)).toEqual(Array(people - 1).fill(0));
    } else {
      expect(w.phase).toBe('final');
      expect(standings(w).filter((s) => !s.out).map((s) => s.p).sort((a, b) => a - b)).toEqual(
        cash.map((_, i) => i),
      );
      for (const p of w.players) if (!p.out) g.act(p.id, { k: 'final', pick: p.id === saved ? 0 : 1, amt: Math.ceil(p.cash / 2) });
      next(g); next(g);
      expect(w.phase).toBe('over');
      expect(standings(w).every((s) => !s.out)).toBe(true);
    }
  },
);

it('breaks a cash tie by who earned last, then by the lower seat, never by chance', () => {
  const later = started(4, 3), w = later.world, s = at('wheel');
  w.players[0].cash = w.players[1].cash = w.players[2].cash = 40;
  goTo(later, 0, s);
  payRound(w, s, [{ s, bet: { p: 0, amt: 10, pick: 0, pay: 20 } }]);
  w.players[0].cash = 80;
  later.world.clock += 1;
  goTo(later, 1, s);
  payRound(w, s, [{ s, bet: { p: 1, amt: 10, pick: 0, pay: 20 } }]);
  w.players[1].cash = 80;
  w.players[2].cash = 80;
  close(later);
  expect(w.players.map((p) => [p.out, p.cash])).toEqual([['alley', 0], [undefined, 80], ['alley', 0]]);

  const seats = started(5, 3);
  for (const p of seats.world.players) p.cash = 55;
  close(seats);
  expect(seats.world.players.map((p) => p.out)).toEqual([undefined, 'alley', 'alley']);
});

it('keeps the saved player in after they disconnect, a snapshot and a new host', () => {
  const g = allShort(4, 3, [30, 90, 50, 10]), saved = 1;
  expect(g.world.players[saved].out).toBeUndefined();
  g.leave(saved);
  const h = new Game(structuredClone(g.world), dice(2));
  expect(h.world.players[saved].here).toBe(false);
  expect(h.world.players[saved].out).toBeUndefined();
  expect(h.world.players[saved].cash).toBe(90);
  expect(h.back(saved)).toBe(true);
  expect(h.world.phase).toBe('night');
  expect(h.world.players.map((p) => p.out)).toEqual(['alley', undefined, 'alley', 'alley']);
  const k = new Game(JSON.parse(JSON.stringify(h.world)));
  next(k);
  expect(k.world.players[saved].out).toBeUndefined();
  expect(k.world.players[saved].cash).toBe(90 + loan(4) + chips(4));
  expect(k.world.players.filter((p) => !p.out)).toHaveLength(1);
});

it('does not pay the shark twice or stake the saved player twice', () => {
  const g = allShort(2, 1, [40, 120]), w = g.world;
  const cash = w.players[1].cash;
  expect(g.events.filter((e) => (e.k === 'paid' || e.k === 'dragged') && e.p === 1)).toEqual([]);
  const h = new Game(structuredClone(w), dice(9));
  expect(h.world.players[1].cash).toBe(cash);
  expect(h.world.phase).toBe('night');
  next(h);
  expect(h.world.players[1].cash).toBe(cash + loan(2) + chips(2));
  expect(h.events.filter((e) => e.k === 'paid' || e.k === 'dragged')).toEqual([]);
  const again = h.world.players[1].cash;
  h.world.until = h.world.clock;
  h.step();
  expect(h.world.players[1].cash).toBe(again);
});

it('still throws a lone player out when they fall short', () => {
  const g = started(9, 1);
  g.world.players[0].cash = 10;
  close(g);
  expect(g.world.players[0]).toMatchObject({ cash: 0, out: 'alley' });
});

it('brings both players back for a two-player final duel', () => {
  const g = started(2, 2), w = g.world;
  w.day = DAYS;
  w.players[0].cash = debt(DAYS) + 400;
  w.players[1].cash = 20;
  close(g);
  expect(w.phase).toBe('final');
  expect(w.players.map((p) => p.out)).toEqual([undefined, undefined]);
  expect(w.players[1].cash).toBe(200);
  expect(standings(w).filter((s) => !s.out)).toHaveLength(2);
});

/** The last evening of so many friends who still hold these purses, with everybody else thrown out. */
function finale(purses: number[], people = purses.length) {
  const g = started(3, people), w = g.world;
  w.day = DAYS;
  w.players.forEach((p, i) => { p.cash = i < purses.length ? debt(DAYS) + purses[i] : 0; });
  close(g);
  expect(w.phase).toBe('final');
  expect(w.players.slice(0, purses.length).map((p) => p.cash)).toEqual(purses);
  return g;
}
const spun = (g: Game, luck = 0) => { const h = new Game(structuredClone(g.world), () => luck); next(h); return h.world; };

it('pays a winning stake like the largest one on the wheel', () => {
  const g = finale([2000, 500, 90]);
  g.act(0, { k: 'final', pick: 1, amt: 1000 });
  g.act(1, { k: 'final', pick: 1, amt: 500 });
  g.act(2, { k: 'final', pick: 0, amt: 45 });
  const w = spun(g);
  expect(w.final?.result).toBe(0);
  expect(w.players.map((p) => p.cash)).toEqual([1000, 0, 90 + 2 * 1000 - 45]);
});

it('always stops the last wheel on a colour with money on it', () => {
  const g = finale([2000, 500, 90]);
  for (const id of [0, 1, 2]) g.act(id, { k: 'final', pick: id && 3, amt: [1000, 250, 45][id] });
  const stops = new Set(Array.from({ length: 40 }, (_, i) => MONEY_WHEEL[spun(g, i / 40).final!.result!]));
  expect([...stops].sort()).toEqual([0, 3]);
});

it('keeps the colours of the last two apart and stakes half for whoever chose nothing', () => {
  const g = finale([2000, 500], 4);
  g.act(1, { k: 'final', pick: 0, amt: 500 });
  g.act(0, { k: 'final', pick: 0, amt: 1000 });
  expect(g.world.final!.bets[0]).toBeUndefined();
  for (let i = 0; i < 20; i++) {
    const { bets } = spun(g, i / 20).final!;
    expect(bets[0].amt).toBe(1000);
    expect(bets[0].pick).not.toBe(0);
  }
  // Changing your mind frees the colour.
  g.act(1, { k: 'final', pick: 2, amt: 500 });
  g.act(0, { k: 'final', pick: 0, amt: 1000 });
  expect(g.world.final!.bets[0]).toEqual({ pick: 0, amt: 1000 });
});

it('never doubles a recirculated coin or a transfer between friends', () => {
  for (const kind of ['pusher', 'liars', 'poker', 'cups']) expect(canLight(kind)).toBe(false);
  for (const kind of ['slots', 'wheel', 'hilo', 'plinko']) expect(canLight(kind)).toBe(true);
});

it('lets a guest send the perk, support and final choices, and no broken ones', () => {
  expect(RULES.valid!({ k: 'perk', perk: 'refund' })).toBe(true);
  expect(RULES.valid!({ k: 'support', p: 1 })).toBe(true);
  expect(RULES.valid!({ k: 'final', amt: 50, pick: 0 })).toBe(true);
  expect(RULES.valid!({ k: 'perk', perk: 'toString' as 'refund' })).toBe(false);
  expect(RULES.valid!({ k: 'support', p: 0.5 })).toBe(false);
  expect(RULES.valid!({ k: 'final', amt: NaN, pick: 0 })).toBe(false);
});

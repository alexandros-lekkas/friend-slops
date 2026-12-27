import { expect, it } from 'vitest';
import type { Game } from '../sim/game';
import { roll, whereabouts, type Regular } from '../sim/regulars';
import { MOST, standings } from '../sim/world';
import { PLACES } from '../sim/room';
import { at, goTo, run, started } from './helpers';

const S = at('poker');
const strangers = (g: Game) => g.world.regulars!.filter((r) => r.street);
const there = (g: Game, r: Regular) => r.at === S && whereabouts(r, g.world.clock).there;
/** A night with poker, where only so many house guests are still in. */
function evening(seed: number, day: number, inn: number, people = 1) {
  const g = started(seed, people), w = g.world;
  run(g, 0.3);
  w.day = day;
  w.until = w.clock + 144;
  for (const p of w.players) p.cash = 6000;
  w.regulars!.forEach((r, i) => Object.assign(r, i < inn ? { cash: 6000 } : { cash: 0, at: -1, out: 'house' }));
  return g;
}
/** Sits down, asks for cards and says how long they took. */
function dealt(g: Game): number {
  goTo(g, 0, S);
  g.act(0, { k: 'again' });
  const from = g.world.clock;
  while (g.world.clock - from < 20) {
    g.step();
    if (g.world.tables[S].poker?.hands.some((h) => h.p === 0)) return g.world.clock - from;
  }
  return Infinity;
}

it('deals a lone player in within three seconds, whoever is left of the house', () => {
  for (const day of [4, 5]) for (let inn = 0; inn <= 5; inn++) for (let seed = 1; seed <= 10; seed++) {
    const g = evening(seed * 97 + inn, day, inn);
    run(g, 3.5 + seed);
    expect(dealt(g), `night ${day}, ${inn} guests, seed ${seed}`).toBeLessThanOrEqual(3);
    expect(strangers(g).length).toBeLessThanOrEqual(Math.max(0, 2 - inn));
  }
});

it('lets strangers in one at a time, through the front door, and never two alike', () => {
  const g = evening(3, 4, 0), w = g.world;
  let most = 0;
  for (let i = 0; i < 60 * 20; i++) {
    const before = strangers(g);
    g.step();
    for (const r of strangers(g)) if (!before.includes(r)) expect(r.way.slice(0, 2)).toEqual([0, 14.2]);
    most = Math.max(most, strangers(g).filter((r) => r.at === S && !there(g, r)).length);
  }
  expect(most).toBe(1);
  expect(strangers(g)).toHaveLength(2);
  expect(strangers(g).every((r) => there(g, r) && r.cash === roll(4))).toBe(true);
  expect(new Set([w.players[0].look, ...w.regulars!.map((r) => r.look)]).size).toBe(1 + w.regulars!.length);
});

it('needs no strangers before poker opens, with enough guests or friends, or in a full room', () => {
  for (const [day, inn, people] of [[3, 0, 1], [4, 2, 1], [4, 0, 3], [5, 0, MOST]]) {
    const g = evening(5, day, inn, people);
    run(g, 8);
    expect(strangers(g), `night ${day}, ${inn} guests, ${people} people`).toHaveLength(0);
  }
  // My friends play elsewhere: whoever asks for cards alone still gets company, up to a full room.
  for (const people of [3, 7]) {
    const g = evening(5, 4, 0, people);
    run(g, 1);
    expect(dealt(g)).toBeLessThan(9);
    run(g, 10);
    expect(strangers(g)).toHaveLength(Math.min(2, MOST - people - g.world.regulars!.filter((r) => !r.street).length));
  }
});

it('sends a stranger home when they are broke or in the way, and somebody else comes', () => {
  const g = evening(8, 5, 0), w = g.world;
  run(g, 16);
  const [first] = strangers(g);
  first.cash = 0;
  run(g, 16);
  expect(w.regulars).not.toContain(first);
  expect(strangers(g).filter((r) => there(g, r))).toHaveLength(2);
  // The house has enough again.
  w.regulars!.filter((r) => !r.street).slice(0, 2).forEach((r) => { delete r.out; r.cash = 6000; });
  run(g, 12);
  expect(strangers(g)).toHaveLength(0);
});

it('keeps strangers out of the ranking, the shark’s book and the last spin', () => {
  const g = evening(4, 5, 1), w = g.world;
  run(g, 10);
  const [one] = strangers(g), { cash } = one;
  expect(cash).toBe(roll(5));
  // Knocked over they keep their money.
  const p = w.players[0], q = PLACES[S].seats[one.seat];
  Object.assign(p, { x: q.x - Math.sin(q.yaw), z: q.z - Math.cos(q.yaw), yaw: q.yaw });
  g.act(0, { k: 'shove' });
  expect(one.down).toBeGreaterThan(w.clock);
  expect(w.chips).toHaveLength(0);
  expect(standings(w).some((s) => s.p === -1 - one.look)).toBe(false);
  w.until = w.clock;
  while (w.phase !== 'over') {
    if (w.final) expect(Object.keys(w.final.bets)).not.toContain(String(-1 - one.look));
    g.step();
  }
  expect(one.cash).toBe(cash);
  expect(w.receipt!.some((s) => s.p === -1 - one.look)).toBe(false);
  g.act(0, { k: 'start' });
  run(g, 0.3);
  expect(strangers(g)).toHaveLength(0);
});

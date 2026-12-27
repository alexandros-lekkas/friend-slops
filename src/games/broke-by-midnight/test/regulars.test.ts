import { describe, expect, it } from 'vitest';
import { Game } from '../sim/game';
import { PLACES, SHARK } from '../sim/room';
import { RAIL, REGULARS, inside, route, whereabouts } from '../sim/regulars';
import { TICK } from '../sim/move';
import { standings } from '../sim/world';
import { ANTE } from '../games/liars/rules';
import { at, goTo, run, started } from './helpers';

const solo = PLACES.flatMap((p, s) => (p.seats.length === 1 ? [s] : []));

describe('guests of the house', () => {
  it('are the people nobody picked, and make room for friends', () => {
    const g = started(1, 1), w = g.world;
    run(g, 1);
    expect(w.regulars).toHaveLength(REGULARS);
    for (let i = 1; i < 8; i++) {
      g.join(`P${i}`, i);
      run(g, 0.4);
      const worn = w.players.map((p) => p.look);
      expect(w.regulars!.length).toBe(Math.max(0, Math.min(REGULARS, 5 - i)));
      expect(w.regulars!.some((r) => worn.includes(r.look))).toBe(false);
    }
  });
  it('find a way to every seat without walking through furniture', () => {
    const hit: string[] = [];
    for (const p of PLACES) for (const seat of p.seats) {
      const way = route({ x: 0, z: 11.8 }, seat);
      expect(way.length, p.name).toBeGreaterThan(3);
      expect(way.slice(-2)).toEqual([seat.x, seat.z]);
      const r = { look: 0, way, since: 0, at: -1, seat: 0, until: 0, down: 0, turns: 0, cash: 0, owes: 0, spilt: 0 };
      for (let t = 0; ; t += 0.1) {
        const q = whereabouts(r, t);
        if (q.there) break;
        if (inside(q.x, q.z, 0)) hit.push(`${p.name} ${q.x.toFixed(1)} ${q.z.toFixed(1)}`);
      }
    }
    expect(hit).toEqual([]);
  });
  it('play all over the room, never two at one place, and always leave a machine of each kind', () => {
    const g = started(3, 1), w = g.world, seen = new Set<string>();
    Object.assign(w.players[0], { x: SHARK.x, z: SHARK.z + 2 });
    w.day = 4;
    w.until = 240;
    let spins = 0;
    run(g, 0.4);
    for (let t = 0; t < 230; t += TICK) {
      g.step();
      const there = w.regulars!.filter((r) => r.at >= 0 && whereabouts(r, w.clock).there && PLACES[r.at].kind !== 'bar').map((r) => r.at);
      there.forEach((s) => seen.add(PLACES[s].kind));
      const shared = there.filter((s) => PLACES[s].kind !== 'poker');
      expect(new Set(shared).size).toBe(shared.length);
      expect(there.filter((s) => PLACES[s].kind === 'poker').length).toBeLessThanOrEqual(3);
      for (const kind of ['slots', 'mines']) expect(solo.some((s) => PLACES[s].kind === kind && !there.includes(s))).toBe(true);
      spins += w.tables.filter((q, s) => PLACES[s].kind === 'slots' && q.phase === 'run' && q.since === w.clock).length;
    }
    expect(seen.size).toBeGreaterThan(4);
    expect(spins).toBeGreaterThan(0);
  }, 20_000);
  it('get up when a player comes to the machine, and the player can sit down at once', () => {
    const g = started(1, 1), w = g.world, s = at('slots');
    run(g, 1);
    Object.assign(w.regulars![0], { way: [PLACES[s].seats[0].x, PLACES[s].seats[0].z], at: s, seat: 0, since: w.clock, until: w.clock + 60 });
    run(g, 0.5);
    expect(w.regulars![0].at).toBe(s);
    goTo(g, 0, s);
    expect(w.regulars![0].at).not.toBe(s);
    run(g, 0.3);
    expect(w.regulars![0].at).not.toBe(s);
    run(g, 3);
    const { cash } = w.players[0];
    g.act(0, { k: 'bet', amt: 5, pick: 0 });
    expect(w.players[0].cash).toBe(cash - 5);
  });
  it('play with their own money and never with ours', () => {
    const g = started(4, 1), w = g.world, { cash } = w.players[0];
    run(g, 120);
    expect(w.players[0].cash).toBe(cash);
    expect(new Set(w.regulars!.map((r) => r.cash)).size).toBeGreaterThan(1);
    expect(w.regulars!.every((r) => r.cash >= 0)).toBe(true);
    expect(standings(w)).toHaveLength(1 + REGULARS);
  });
  it('fall over when shoved and get up again', () => {
    const g = started(1, 1), w = g.world, p = w.players[0];
    run(g, 0.4);
    const r = w.regulars![0], q = whereabouts(r, w.clock);
    Object.assign(p, { x: q.x, z: q.z - 1, yaw: 0 });
    g.act(0, { k: 'shove' });
    expect(r.down).toBeGreaterThan(w.clock);
    expect(w.chips.length).toBeGreaterThan(0);
    run(g, 6);
    expect(r.turns).toBeGreaterThan(0);
  });
  it('survive a change of host', () => {
    const g = started(2, 2);
    run(g, 20);
    const next = new Game(JSON.parse(JSON.stringify(g.world)));
    run(next, 20);
    expect(next.world.regulars).toHaveLength(Math.min(REGULARS, 6 - 2));
  });
});

it('keeps a house guest and their purse until the hand ends when a friend joins in their look', () => {
  const g = started(4), w = g.world, s = at('poker'), t = w.tables[s];
  w.day = 4;
  w.players[0].cash = 2500;
  goTo(g, 0, s);
  g.act(0, { k: 'again' });
  for (let i = 0; i < 60 * 20 && !t.poker?.hands.length; i++) g.step();
  const hand = t.poker!.hands.find((h) => h.p < 0)!;
  const guest = w.regulars!.find((r) => r.look === -1 - hand.p)!;
  expect(guest).toBeDefined();
  g.join('Late', guest.look);
  run(g, 0.3);
  expect(w.regulars).toContain(guest);
  for (let i = 0; i < 60 * 90 && hand.won === undefined; i++) g.step();
  expect(hand.won).toBeDefined();
  run(g, 0.3);
  expect(w.regulars).not.toContain(guest);
});

const posted = (g: Game, s: number) => g.world.regulars!.filter((r) => r.at === s && whereabouts(r, g.world.clock).there);

it('keeps company at poker, and a lone player is dealt in within two seconds', () => {
  const times: number[] = [];
  for (const seed of [1, 2, 3, 5, 8, 13, 21]) {
    const g = started(seed, 1), w = g.world, s = at('poker'), t = w.tables[s];
    w.day = 4;
    w.until = w.clock + 200;
    w.players[0].cash = 2500;
    run(g, 8);
    expect(posted(g, s).length, `seed ${seed} before sitting`).toBeGreaterThanOrEqual(2);
    expect(posted(g, s).length).toBeLessThanOrEqual(3);
    goTo(g, 0, s);
    g.act(0, { k: 'again' });
    const sat = w.clock;
    let dealt = -1;
    for (let i = 0; i < 60 * 2 && dealt < 0; i++) {
      g.step();
      if (t.poker?.hands.length) dealt = w.clock - sat;
    }
    expect(dealt, `seed ${seed} deal`).toBeGreaterThan(0);
    expect(dealt).toBeLessThanOrEqual(2);
    expect(posted(g, s).length).toBeGreaterThanOrEqual(2);
    expect(t.poker!.hands.some((h) => h.p === 0)).toBe(true);
    times.push(dealt);
  }
  expect(times).toHaveLength(7);
});

it('never lets a house guest keep a stool a person wants, even in a full room', () => {
  const g = started(2, 8), w = g.world, s = at('poker');
  w.day = 4;
  run(g, 1);
  expect(w.regulars ?? []).toHaveLength(0);
  for (let i = 0; i < 8; i++) {
    goTo(g, i, s);
    expect(w.players[i].at).toBe(s);
  }
  expect(new Set(w.players.map((p) => p.seat)).size).toBe(8);
  expect((w.regulars ?? []).some((r) => r.at === s)).toBe(false);

  const one = started(4, 1), poker = at('poker');
  one.world.day = 4;
  one.world.players[0].cash = 2500;
  run(one, 8);
  const guest = posted(one, poker)[0];
  expect(guest).toBeDefined();
  const seat = guest.seat;
  Object.assign(one.world.regulars!.find((r) => r.look === guest.look)!, { seat });
  goTo(one, 0, poker);
  expect(one.world.players[0].at).toBe(poker);
  if (one.world.players[0].seat === seat) expect(posted(one, poker).some((r) => r.seat === seat)).toBe(false);
});

it('still fills liar\'s dice with house guests while poker keeps its company', () => {
  const g = started(6, 1), w = g.world, poker = at('poker'), dice = at('liars');
  w.day = 4;
  w.until = w.clock + 200;
  w.players[0].cash = 2500;
  run(g, 8);
  expect(posted(g, poker).length).toBeGreaterThanOrEqual(2);
  goTo(g, 0, dice);
  g.act(0, { k: 'bet', amt: ANTE, pick: 0 });
  run(g, 1.4);
  expect(w.tables[dice].liars!.hands.filter((h) => h.p < 0).length).toBeGreaterThanOrEqual(1);
  expect(w.tables[dice].liars!.hands).toHaveLength(6);
});

it('lets the guests watch the wheel, the dice, the cards and the horses from the rail', () => {
  const g = started(1, 1), w = g.world, seen = new Set<number>();
  w.day = 3;
  for (const { x, z } of RAIL) expect(route({ x: 0, z: 10.1 }, { x, z }, w).length, `${x} ${z}`).toBeGreaterThan(3);
  w.until = w.clock + 1e4;
  for (let i = 0; i < 2400; i++) {
    run(g, 0.2);
    for (const r of w.regulars!) {
      const now = whereabouts(r, w.clock), at = RAIL.findIndex((s) => r.at < 0 && s.x === now.x && s.z === now.z);
      if (at < 0 || !now.there) continue;
      seen.add(at);
      const { to } = RAIL[at], far = Math.hypot(to.x - now.x, to.z - now.z);
      expect((Math.sin(now.yaw) * (to.x - now.x) + Math.cos(now.yaw) * (to.z - now.z)) / far).toBeCloseTo(1);
    }
  }
  expect(seen.size).toBeGreaterThan(2);
});

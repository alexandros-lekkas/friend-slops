import { describe, expect, it } from 'vitest';
import { FINAL, REVEAL } from '../sim/evening';
import { Game, RULES } from '../sim/game';
import { move } from '../sim/move';
import { BOXES, PLACES, SHARK } from '../sim/room';
import { DROPS, SPOTS } from '../sim/tonight';
import { DAY, DAYS, DOWN, DRAG, GUESTS, LIMITS, NO_LIMIT, PARCEL, PARCEL_GAP, PILE, RECOVER, SPILL, SPILT, SPOT, debt, leader, limit, loan, most, plateWorth, share, standings, worth, type World } from '../sim/world';
import { BLACK, RED } from '../games/roulette/rules';
import { idleInput } from '../../party/types';
import { at, dice, goTo, run, started } from './helpers';

/** A game at the start of a given night. */
function night(day: number, people = 1, luck = dice(1)) {
  const g = started(1, people);
  g.world.day = day - 1;
  Object.assign(g.world, { phase: 'night', until: 0 });
  const h = new Game(g.world, luck);
  h.step();
  expect(h.world).toMatchObject({ phase: 'day', day });
  h.events = [];
  return h;
}
function sitAt(g: Game, id: number, kind: string, seat: number) {
  g.world.day = 3;
  const s = at(kind), { x, z } = PLACES[s].seats[seat];
  g.act(id, { k: 'leave' });
  Object.assign(g.world.players[id], { x, z });
  g.act(id, { k: 'sit', s });
}

describe('settling a round', () => {
  it('gives each player one net result for all their bets', () => {
    const g = started(1, 2);
    const s = at('roulette');
    goTo(g, 0, s);
    g.act(0, { k: 'bet', amt: 20, pick: RED });
    g.act(0, { k: 'bet', amt: 30, pick: BLACK });
    run(g, 20);
    const results = g.events.filter((e) => e.k === 'result');
    const nets = g.events.filter((e) => e.k === 'net');
    expect(results).toHaveLength(2);
    expect(nets).toEqual([{ k: 'net', p: 0, s, stake: 50, pay: results.reduce((n, e) => n + e.pay, 0) }]);
    expect(g.events.indexOf(nets[0])).toBeGreaterThan(g.events.indexOf(results[1]));
  });

  it('pays everybody from their own bets only, and the light doubles what was won', () => {
    const g = started(1, 3), w = g.world, s = at('roulette');
    w.day = 2;
    for (const p of w.players) p.cash = 0;
    const spin = (n: number) => {
      w.tables[s] = { phase: 'run', since: 0, until: 0, result: [n], bets: [{ p: 0, amt: 100, pick: RED }, { p: 1, amt: 40, pick: BLACK }] };
      const before = w.players.map((p) => p.cash);
      g.step();
      return w.players.map((p, i) => p.cash - before[i]);
    };
    expect(spin(1)).toEqual([200, 0, 0]);
    w.tonight.spot = s;
    expect(spin(1)).toEqual([300, 0, 0]);
    expect(spin(2)).toEqual([0, 120, 0]);
    w.tonight.spot = -1;
    w.golden = 1e9;
    expect(spin(2)).toEqual([0, 120, 0]);
  });
  it('nobody wins in the light by betting on both sides', () => {
    const g = started(1, 1), w = g.world, s = at('roulette'), [p] = w.players;
    w.tonight.spot = s;
    for (let n = 0; n <= 36; n++) {
      p.cash = 0;
      w.tables[s] = { phase: 'run', since: 0, until: 0, result: [n], bets: [{ p: 0, amt: 50, pick: RED }, { p: 0, amt: 50, pick: BLACK }] };
      g.step();
      expect(p.cash).toBeLessThanOrEqual(100);
    }
  });
  it('loses no dollar to rounding', () => {
    const g = started();
    const w = g.world, s = at('slots');
    w.tables[s].bets = [{ p: 0, amt: 100, pick: 0 }];
    g.settle(s, w.tables[s].bets[0], 1.15);
    expect(w.tables[s].bets[0].pay).toBe(115);
  });
});

describe('waiting for friends', () => {
  it('stops when the only one who has not bet stands up', () => {
    const g = started(1, 2);
    const t = g.world.tables[at('roulette')];
    sitAt(g, 0, 'roulette', 0);
    sitAt(g, 1, 'roulette', 1);
    g.act(0, { k: 'bet', amt: 10, pick: RED });
    expect(t.until - g.world.clock).toBeCloseTo(9);
    g.act(1, { k: 'leave' });
    expect(t.until - g.world.clock).toBeCloseTo(4);
  });
});

describe('golden hour', () => {
  const count = (g: Game) => g.events.filter((e) => e.k === 'golden').length;
  it.each([[30, 1], [60, 1], [90, 0], [130, 0]])('comes once when the host changes after %i seconds', (when, after) => {
    // This host has it at 72 seconds.
    const g = night(2, 1, () => 0.5);
    run(g, when);
    expect(count(g)).toBe(1 - after);
    const h = new Game(structuredClone(g.world), () => 0.9);
    run(h, DAY - when - 1);
    expect(count(h)).toBe(after);
  });
});

describe('knocked over', () => {
  function pair() {
    const g = started(1, 2);
    const [a, b] = g.world.players;
    const face = () => Object.assign(b, { x: a.x + 1, z: a.z, y: 0, yaw: -Math.PI / 2 });
    Object.assign(a, { x: 0, z: 2, y: 0 });
    face();
    return { g, a, b, face };
  }
  it('nobody can be knocked over again until a moment after they are up', () => {
    const { g, a, face } = pair();
    g.act(1, { k: 'shove' });
    const { down } = a;
    expect(down).toBeGreaterThan(g.world.clock);
    for (let t = 0; t < DOWN + RECOVER - 0.1; t += 0.5) { run(g, 0.5); if (g.world.clock < down + RECOVER) { face(); g.act(1, { k: 'shove' }); expect(a.down).toBe(down); } }
    run(g, 1);
    face();
    g.act(1, { k: 'shove' });
    expect(a.down).toBeGreaterThan(down);
  });
  it('a shoe knocks you over when it arrives', () => {
    const { g, a, b } = pair();
    Object.assign(b, { x: a.x + 7 });
    g.act(1, { k: 'throw' });
    const e = g.events.at(-1)!;
    expect(e).toMatchObject({ k: 'throw', hit: 0 });
    expect(a.down).toBe(0);
    run(g, 0.55);
    expect(a.down).toBeGreaterThan(g.world.clock);
  });
  it('a rope sends the shover flying instead, once', () => {
    const { g, a, b } = pair();
    a.rope = 1;
    b.glove = 1;
    g.act(1, { k: 'shove' });
    expect(a.down).toBe(0);
    expect(b).toMatchObject({ glove: 0 });
    expect(b.down).toBeGreaterThan(0);
    expect(b.vx).toBeGreaterThan(20);
    expect(a.rope).toBe(0);
    expect(g.events.at(-1)).toEqual({ k: 'bounce', p: 0, hit: 1 });
  });
  it('a glove throws people much farther than a hand', () => {
    const far = [0, 1].map((glove) => {
      const { g, a, b } = pair();
      // Measure on the open aisle behind the pit, clear of the slot cabinets.
      Object.assign(a, { x: 0, z: -6.5 });
      Object.assign(b, { x: 1, z: -6.5, glove });
      g.act(1, { k: 'shove' });
      for (let i = 0; i < 90; i++) { g.step(); move(a, idleInput(), true, 1); }
      return Math.abs(a.x);
    });
    expect(far[1]).toBeGreaterThan(far[0] * 1.8);
  });
  it('Rocket and Mines pay someone shoved off what they had', () => {
    for (const kind of ['rocket', 'mines']) {
      const { g, a, b } = pair();
      const s = at(kind);
      sitAt(g, 0, kind, 0);
      g.world.tables[s] = { phase: 'run', since: g.world.clock - 3, until: g.world.clock + 60, result: [], bets: [{ p: 0, amt: 100, pick: 0, cards: [1, 2, 3] }] };
      const before = a.cash;
      Object.assign(b, { x: a.x + 1, z: a.z, yaw: -Math.PI / 2 });
      g.act(1, { k: 'shove' });
      expect(a.at).toBe(-1);
      run(g, 0.05);
      expect(a.cash, kind).toBeGreaterThan(before + 100);
    }
  });
});

describe('a stake', () => {
  it('above the limit is refused, never cut', () => {
    const g = started(1, 2), w = g.world, s = at('roulette'), [p] = w.players;
    p.cash = 1000;
    goTo(g, 0, s);
    expect(limit(w)).toBe(LIMITS[w.day - 1]);
    g.act(0, { k: 'bet', amt: LIMITS[w.day - 1] + 1, pick: RED });
    expect([p.cash, w.tables[s].bets.length]).toEqual([1000, 0]);
    g.act(0, { k: 'bet', amt: LIMITS[w.day - 1] - 10, pick: RED });
    expect(most(w, s, 0)).toBe(10);
    g.act(0, { k: 'bet', amt: 20, pick: BLACK });
    expect(p.cash).toBe(1000 - LIMITS[w.day - 1] + 10);
    // What a friend has on the table is no concern of mine.
    expect(most(w, s, 1)).toBe(LIMITS[w.day - 1]);
  });
  it('has no limit in the last minute, and everybody hears it once', () => {
    const g = started(1, 1), w = g.world, s = at('roulette');
    run(g, DAY - NO_LIMIT - 1);
    expect(g.events.some((e) => e.k === 'nolimit')).toBe(false);
    run(g, 2);
    w.players[0].cash = 5000;
    goTo(g, 0, s);
    g.act(0, { k: 'bet', amt: 5000, pick: RED });
    expect(w.players[0].cash).toBe(0);
    expect(g.events.filter((e) => e.k === 'nolimit')).toHaveLength(1);
  });
});

describe('money on the floor', () => {
  function knock() {
    const g = started(1, 3), w = g.world, [a, b, c] = w.players;
    Object.assign(a, { x: 0, z: 2, y: 0, cash: 200 });
    Object.assign(b, { x: 1, z: 2, y: 0, yaw: -Math.PI / 2, cash: 100 });
    Object.assign(c, { x: 10, z: 10 });
    w.regulars = [];
    g.act(1, { k: 'shove' });
    return { g, w, a, b, c };
  }
  it('a shove shakes out a tenth, and whoever walks over it has it', () => {
    const { g, w, a, b } = knock();
    const lost = 200 * SPILL;
    expect(a.cash).toBe(200 - lost);
    expect(w.chips.reduce((n, c) => n + c.amt, 0)).toBe(lost);
    expect(b.cash).toBe(100);
    for (const c of [...w.chips]) { Object.assign(b, { x: c.x, z: c.z }); g.step(); }
    expect(b.cash).toBe(100 + lost);
    expect(w.chips).toEqual([]);
    expect(g.events.filter((e) => e.k === 'pick').every((e) => e.p === 1 && e.of === 0)).toBe(true);
  });
  it('not again for a while, and never what is on a table', () => {
    const { g, w, a, b } = knock();
    const { cash } = a, again = () => { Object.assign(b, { x: a.x + 1, z: a.z, y: 0, yaw: -Math.PI / 2 }); g.act(1, { k: 'shove' }); };
    w.chips = [];
    run(g, DOWN + RECOVER + 0.2);
    again();
    expect(a.down).toBeGreaterThan(w.clock);
    expect(a.cash).toBe(cash);
    run(g, SPILT);
    goTo(g, 0, at('roulette'));
    g.act(0, { k: 'bet', amt: 100, pick: RED });
    const left = a.cash;
    again();
    expect(a.cash).toBe(left - Math.floor(left * SPILL));
    expect(w.tables[at('roulette')].bets[0].amt).toBe(100);
  });
  it('goes back to its owner at midnight, and no money is ever made or lost by it', () => {
    const { g, w, a } = knock();
    a.x = -12;
    const all = w.players.reduce((n, p) => n + p.cash, 0) + w.chips.reduce((n, c) => n + c.amt, 0);
    for (const c of w.chips) Object.assign(c, { x: 0, z: -13 });
    run(g, DAY + 1);
    expect(w.chips).toEqual([]);
    expect(all).toBe(300 + loan(1));
    expect(g.events.reduce((n, e) => n + (e.k === 'paid' || e.k === 'dragged' ? e.amt : 0), 0)
      + w.players.reduce((n, p) => n + (p.saved ? p.cash : 0), 0)).toBe(all);
  });
});

describe('people on foot', () => {
  /** Somebody walks straight at a friend who stands there. */
  const meet = (go: (g: Game) => void) => {
    const g = started(1, 2), w = g.world, [a, b] = w.players;
    w.regulars = [];
    Object.assign(a, { x: 0, z: 2, y: 0 });
    Object.assign(b, { x: 0.05, z: 4, y: 0 });
    let near = 9;
    for (let i = 0; i < 90; i++) { go(g); w.clock += 1 / 60; near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); }
    return { near, a };
  };
  const ahead = { ...idleInput(), yaw: 0, mz: 1 };
  it('go round each other and never through, for the host and in my own browser alike', () => {
    const host = meet((g) => g.drive(0, ahead)), mine = meet((g) => RULES.predict!(g.world.players[0], g.world.players[0], ahead, g.world.clock, g.world));
    expect(host.near).toBeGreaterThan(0.35);
    expect([mine.a.x, mine.a.z]).toEqual([host.a.x, host.a.z]);
  });
  it('are never stuck, not even two on the same spot', () => {
    const g = started(1, 2), [a, b] = g.world.players;
    Object.assign(a, { x: 0, z: 2 }); Object.assign(b, { x: 0, z: 2 });
    for (let i = 0; i < 60; i++) for (const p of [a, b]) g.drive(p.id, idleInput());
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5);
  });
});

describe('the ranking', () => {
  it('is money less debt, and what is on a table still counts', () => {
    const g = started(1, 3), w = g.world, [a, b, c] = w.players;
    [a.cash, b.cash, c.cash] = [300, 280, 250];
    c.owes = 0;
    expect(standings(w).map((s) => s.p)).toEqual([2, 0, 1]);
    expect(leader(w)).toBe(2);
    goTo(g, 1, at('roulette'));
    g.act(1, { k: 'bet', amt: 100, pick: RED });
    expect(standings(w).map((s) => s.worth)).toEqual([250, 300 - debt(1), 280 - debt(1)]);
  });
  it('has the guests in it when I am alone', () => {
    const g = started(1, 1);
    run(g, 1);
    expect(standings(g.world).filter((s) => s.p < 0).every((s) => GUESTS.includes(s.name))).toBe(true);
    g.join('B', 1);
    expect(standings(g.world)).toHaveLength(2);
  });
  it('gives a newcomer as much as the last one has, never nothing', () => {
    const g = started(1, 3), w = g.world;
    [150, 700, 90].forEach((cash, i) => { w.players[i].cash = cash; });
    const p = w.players[g.join('Late', 4)];
    expect([p.cash, p.owes]).toEqual([90, debt(1)]);
  });
  it('ends after the last night, and a new game starts even', () => {
    const g = night(DAYS, 2), w = g.world;
    w.players[1].cash = 90000;
    run(g, DAY + DRAG + FINAL + REVEAL + 3);
    expect(w.phase).toBe('over');
    expect(leader(w)).toBe(standings(w)[0].p);
    w.players[0].down = w.clock + DOWN; // The host can still be down from the collection.
    g.act(0, { k: 'start' });
    expect(w.players[0].down).toBe(0);
    expect(w).toMatchObject({ phase: 'day', day: 1 });
    expect(new Set(w.players.map(worth))).toEqual(new Set([loan(1) - debt(1)]));
  });
});

describe('a new host', () => {
  it.each([DAY - 15, DAY + 1.5])('goes on where the old one stopped, %i seconds in', (when) => {
    const g = started(1, 3);
    g.world.players[1].cash = 10;
    run(g, when);
    expect(g.world.shark).toBeDefined();
    const h = new Game(JSON.parse(JSON.stringify(g.world)));
    run(h, DAY - when + 6);
    expect(h.world).toMatchObject({ phase: 'night', dragging: false });
    expect(h.world.players.map((p) => [p.short, p.owes > 0, !!p.saved])).toEqual([[false, false, true], [true, false, false], [true, false, false]]);
  });
});

describe('the night', () => {
  it('goes on when everybody is ready', () => {
    const g = started(1, 3);
    run(g, DAY + 6);
    expect(g.world.phase).toBe('night');
    g.act(0, { k: 'ready' });
    g.act(1, { k: 'ready' });
    g.step();
    expect(g.world.phase).toBe('night');
    g.leave(2);
    g.step();
    expect(g.world).toMatchObject({ phase: 'day', day: 2 });
    expect(g.world.players.some((p) => p.ready)).toBe(false);
  });
  it('washing up alone is not enough to get rich', () => {
    expect(PILE * plateWorth(1)).toBeLessThanOrEqual(debt(1) * 0.25);
    expect(share(3, PARCEL) * Math.ceil(DAY / PARCEL_GAP)).toBeLessThan(debt(3) * 0.5);
  });
  it('the light moves between big tables and pays extra there', () => {
    const g = night(2);
    const w = g.world, seen = new Set<number>();
    g.step();
    const s = w.tonight.spot;
    w.tables[s].bets = [{ p: 0, amt: 100, pick: 0 }];
    const { cash } = w.players[0];
    g.settle(s, w.tables[s].bets[0], 2);
    run(g, 0.05);
    expect(w.players[0].cash).toBe(cash + 300);
    w.tables[s].bets = [];
    for (let t = 0; t < DAY - 5; t += SPOT) { run(g, SPOT); seen.add(w.tonight.spot); }
    expect([...seen].every((x) => SPOTS.includes(x))).toBe(true);
    expect(seen.size).toBeGreaterThan(2);
  });
  it('an envelope is carried, dropped by a shove and paid for at the shark', () => {
    const g = night(3, 2);
    const w: World = g.world, [a, b] = w.players;
    run(g, 20);
    const it = w.tonight.parcel!;
    expect(it.by).toBe(-1);
    Object.assign(a, { x: it.x, z: it.z });
    g.step();
    expect(it.by).toBe(0);
    Object.assign(a, { x: 0, z: 2 });
    Object.assign(b, { x: 1, z: 2, yaw: -Math.PI / 2 });
    g.act(1, { k: 'shove' });
    expect(it.by).toBe(-1);
    Object.assign(b, { x: it.x, z: it.z });
    g.step();
    expect(it.by).toBe(1);
    const { cash } = b;
    Object.assign(b, { x: SHARK.x, z: SHARK.z + 2 });
    g.step();
    expect(b.cash).toBe(cash + share(3, PARCEL));
    expect(w.tonight.parcel).toBeUndefined();
  });
  it('envelopes never land inside furniture', () => {
    expect(DROPS.length).toBeGreaterThan(5);
    for (const { x, z } of DROPS) expect(BOXES.some((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2), `${x} ${z}`).toBe(false);
  });
});

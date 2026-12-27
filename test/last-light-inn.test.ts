import { describe, expect, it } from 'vitest';
import { bodySeen, haunt, inn, ground, inMirror, LAMPS, movePlayer, seen, type World } from '../src/games/last-light-inn/rules';
import { HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

function start(look = 1, humans = 2) {
  const g = inn.create();
  for (let i = 0; i < humans; i++) g.join(`Guest ${i}`, look + i);
  inn.start!(g);
  // The ghost is drawn by lot. Here it is always the one the test asks for.
  haunt(g.world, look % g.world.players.length);
  return g;
}
function at(w: World, id: number, x: number, z: number) { Object.assign(w.players[id], { x, z, y: ground(z), vx: 0, vy: 0, vz: 0 }); }

describe('Last Light Inn', () => {
  it('hosts one to eight humans with fixed seats and bots', () => {
    for (let n = 1; n <= 8; n++) { const g = start(0, n); expect(g.world.players.length).toBe(Math.max(4, n)); expect(g.world.state.ghost).toBe(0); expect(g.join('Late', 2)).toBe(-1); }
    expect(inn.valid!({ k: 'teleport' } as never)).toBe(false);
    expect(inn.valid!(null as never)).toBe(false);
  });
  it('lights, snuffs with a cooldown, and requires five uninterrupted seconds', () => {
    const g = start(), w = g.world; w.players.forEach((p) => { p.bot = false; });
    at(w, 0, LAMPS[1].x, LAMPS[1].z); g.act(0, { k: 'lamp' }); expect(w.state.lit[1]).toBe(true);
    at(w, 1, LAMPS[1].x, LAMPS[1].z); g.act(1, { k: 'lamp' }); expect(w.state.lit[1]).toBe(false);
    w.state.lit[1] = true; g.act(1, { k: 'lamp' }); expect(w.state.lit[1]).toBe(true);
    w.state.lit.fill(true); for (let i = 0; i < 240; i++) g.step(); expect(w.state.winner).toBe('');
    w.state.lit[0] = false; g.step(); expect(w.state.hold).toBe(0);
    w.state.lit[0] = true; for (let i = 0; i < 301; i++) g.step(); expect(w.state.winner).toBe('friends');
  });
  it('boo drops lanterns, pickup grants a grace period, and abandoned lamps recover', () => {
    const g = start(), w = g.world; w.players.forEach((p) => { p.bot = false; });
    at(w, 0, 0, 0); at(w, 1, 1, 0); g.act(1, { k: 'boo' }); expect(w.state.lanterns[0].held).toBe(false);
    g.act(0, { k: 'lamp' }); expect(w.state.lanterns[0].held).toBe(false);
    for (let i = 0; i < 61; i++) g.step(); g.act(0, { k: 'lamp' }); expect(w.state.lanterns[0].held).toBe(true);
    w.state.ready[1][1] = 0; g.act(1, { k: 'boo' }); expect(w.state.lanterns[0].held).toBe(true);
    w.state.lanterns[0].safe = 0; g.act(1, { k: 'boo' }); at(w, 0, -6, 0);
    for (let i = 0; i < 481; i++) g.step(); expect(w.state.lanterns[0].held).toBe(true);
  });
  it('doors block friends briefly while the ghost slips through', () => {
    const g = start(), w = g.world; at(w, 1, 0, 0); g.act(1, { k: 'door' }); expect(w.state.doors[0]).toBe(3.5);
    at(w, 0, -.6, 0); for (let i = 0; i < 30; i++) movePlayer(w.players[0], { ...idleInput(), mx: 1 }, w); expect(w.players[0].x).toBeLessThan(-.48);
    at(w, 1, -.6, 0); for (let i = 0; i < 30; i++) movePlayer(w.players[1], { ...idleInput(), mx: 1 }, w); expect(w.players[1].x).toBeGreaterThan(0);
    w.clock = 4; for (let i = 0; i < 30; i++) movePlayer(w.players[0], { ...idleInput(), mx: 1 }, w); expect(w.players[0].x).toBeGreaterThan(0);
  });
  it('a falling door throws whoever stands under it aside, but never the ghost', () => {
    const g = start(), w = g.world; at(w, 1, 1, 0); at(w, 0, -.6, 0); g.act(1, { k: 'door' });
    for (let i = 0; i < 20; i++) { w.clock += 1 / 60; movePlayer(w.players[0], idleInput(), w); movePlayer(w.players[1], idleInput(), w); }
    expect(w.players[0].x).toBeLessThan(-.95); expect(w.players[1].x).toBeCloseTo(1);
  });
  it('a boo shows the ghost to everybody close by for a moment, and its event does not say where it is', () => {
    const g = start(), w = g.world; w.players.forEach((p) => { p.bot = false; }); w.state.lit.fill(false); w.clock = 20;
    at(w, 1, 0, 0); at(w, 0, 2.9, 0); at(w, 2, -6, 0); at(w, 3, 0, -12); w.state.lanterns.forEach((l, i) => { if (i) l.held = false; });
    g.act(1, { k: 'boo' }); expect(g.events).toEqual([{ k: 'boo', id: 0 }]);
    expect([0, 2, 3].map((i) => bodySeen(w, i))).toEqual([true, true, false]);
    w.clock += 1.4; expect(bodySeen(w, 0)).toBe(false);
  });
  it('uses identical predicted movement up stairs and prevents crossing their open middle', () => {
    const g = start(), w = g.world; at(w, 0, 8.6, -3); const predicted = structuredClone(w.players[0]);
    for (let n = 0; n < 100; n++) { const keys = { ...idleInput(), mz: -1 }; g.drive(0, keys); inn.predict(predicted, w.players[0], keys, w.clock, w); }
    expect(predicted).toEqual(w.players[0]); expect(predicted.y).toBeCloseTo(3.6);
    at(w, 0, 0, -3); for (let n = 0; n < 100; n++) g.drive(0, { ...idleInput(), mz: -1 }); expect(w.players[0].z).toBeGreaterThanOrEqual(-4);
  });
  it('reveals the ghost only to its seat, nearby lamplight observers, or a shared mirror', () => {
    const g = start(), w = g.world; w.state.lit.fill(false); at(w, 1, 0, -12); at(w, 0, 0, 0);
    expect(seen(w, 0)).toBe(false); expect(seen(w, 1)).toBe(true);
    at(w, 1, -5.8, -13.8); at(w, 0, 0, -12); w.state.lit[6] = true; expect(seen(w, 0)).toBe(true);
    w.state.lit.fill(false); at(w, 1, -9, -12); at(w, 0, -4, -12); expect(inMirror(w, 0, 2)).toBe(true); expect(seen(w, 0)).toBe(true);
    at(w, 0, 4, -12); expect(seen(w, 0)).toBe(false);
  });
  it('never puts a hidden ghost coordinate into a movement or world snapshot', () => {
    const g = start(), w = g.world; w.players.forEach((p) => { p.bot = false; }); w.state.lit.fill(false);
    at(w, 1, 1.234, -23.456); at(w, 0, 0, 0);
    const snaps: Snap[] = []; const host = new HostSession(inn, 0, (_peer, s) => snaps.push(s), g); host.add('friend', 0);
    for (let n = 0; n < 3; n++) host.tick(idleInput());
    expect(snaps[0].f[1]).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]); expect(JSON.stringify(snaps[0])).not.toContain('23.456');
    at(w, 1, 0, -1); for (let n = 0; n < 3; n++) host.tick(idleInput()); expect(snaps.at(-1)!.f[1][3]).toBe(-1);
    at(w, 1, 0, -24); for (let n = 0; n < 3; n++) host.tick(idleInput()); expect(snaps.at(-1)!.f[1][3]).toBe(0);
  });
  it('preserves a complete handover, substitutes a bot on departure and sends the ghost back to the attic if nobody knows where it was', () => {
    const g = start(); g.world.clock = 37; g.world.state.lit[3] = true;
    const next = inn.load!(structuredClone(g.world), inn.save!(g)); expect(next.world).toEqual(g.world);
    next.leave(1); expect(next.world.players[1].bot).toBe(true); expect(next.back(1)).toBe(true); expect(next.world.players[1].bot).toBe(false);
    at(g.world, 0, 0, 0);
    const shown = structuredClone(inn.visible!({ ...g.world, state: { ...g.world.state, lit: g.world.state.lit.map(() => false) } }, 'players', 0)) as World['players'];
    expect(shown[1].here).toBe(false);
    const lost = inn.load!({ ...structuredClone(g.world), players: shown }, undefined);
    expect(lost.world.state.winner).toBe(''); expect(lost.world.players[1]).toMatchObject({ here: true, x: -4.4, z: -23 }); expect(lost.world.state.lit[3]).toBe(true);
  });
  it('gives the bedsheet to another friend from round to round', () => {
    const ghosts = new Set(Array.from({ length: 20 }, () => { const g = inn.create(); for (let i = 0; i < 4; i++) g.join('P', i); inn.start!(g); return g.world.state.ghost; }));
    expect(ghosts.size).toBe(4);
  });
  it('a lamp just put out smokes, so nobody lights it again on the spot', () => {
    const g = start(), w = g.world; w.players.forEach((p) => { p.bot = false; }); w.state.lit.fill(true); w.state.hold = 4;
    at(w, 0, LAMPS[1].x, LAMPS[1].z); at(w, 1, LAMPS[1].x, LAMPS[1].z);
    g.act(1, { k: 'lamp' }); g.act(0, { k: 'lamp' }); expect(w.state.lit[1]).toBe(false); expect(w.state.hold).toBe(0);
    for (let i = 0; i < 95; i++) g.step(); g.act(0, { k: 'lamp' }); expect(w.state.lit[1]).toBe(true);
  });
  it('bots visit every floor and finish deterministic complete rounds', () => {
    for (let look = 0; look < 4; look++) {
      const g = start(look, 1); g.world.players.forEach((p) => { p.bot = true; });
      const floors = new Set<number>();
      for (let i = 0; i < 9100 && !inn.over(g.world); i++) {
        const before = [...g.world.state.lit]; g.step(); g.events = [];
        g.world.state.lit.forEach((lit, n) => { if (lit !== before[n]) floors.add(Math.floor(n / 4)); });
      }
      expect([...floors].sort()).toEqual([0, 1, 2]);
      expect(inn.over(g.world)).toBe(true); expect(g.world.state.points.reduce((a, b) => a + b, 0)).toBeGreaterThan(12);
      expect(g.world.clock).toBeLessThan(151);
    }
  });
});

import { beforeEach, expect, it } from 'vitest';
import { HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { DARK, inView, market, searches, type Market } from '../src/games/sold-as-seen/rules';
import { sameLuck } from './play';

beforeEach(() => sameLuck());

function round(count: number) {
  const sim = market.create();
  for (let i = 0; i < count; i++) sim.join(String(i), i);
  market.start!(sim);
  return sim;
}
const people = (w: Market) => w.players.filter((p) => !searches(w.state, p.id)).map((p) => p.id);
const stand = (w: Market, seat: number, lot: { x: number; z: number }) => {
  Object.assign(w.players[seat], { x: lot.x, z: lot.z - 0.7 });
  w.state.look[seat] = 0;
};
/** Everything one browser was ever sent, put together as it does itself. */
function told(snaps: Snap[]): Market[] {
  let w = {} as Record<string, unknown>;
  return snaps.map((s) => (w = { ...w, ...(s.w ?? s.d ? JSON.parse((s.w ?? s.d)!) : {}) }, structuredClone(w) as unknown as Market));
}

it('tells a searcher nothing about who hides as what', () => {
  const sim = round(8), w = sim.world, s = w.state, { guard } = s;
  const [mover, other] = people(w), packets: Record<string, Snap[]> = { guard: [], other: [], mover: [] };
  const host = new HostSession(market, mover, (peer, snap) => packets[peer].push(snap), sim);
  host.add('guard', guard);
  host.add('other', other);
  const tick = (seconds: number, mx = 0) => { for (let i = 0; i < seconds * 60; i++) host.tick({ ...idleInput(), mx }); };
  tick(1);
  host.act({ do: 'use' });
  tick(1.5, 1);
  // In the dark even the things themselves stay a secret, or one could see which of them walks.
  for (const { state } of told(packets.guard)) expect(state.lots).toEqual([]);
  expect(told(packets.other).at(-1)!.state.lots).toHaveLength(s.lots.length);
  tick(DARK - 2);
  // He turns his back on them.
  const lot = s.lots[s.owners[mover]];
  Object.assign(w.players[guard], { x: -lot.x, z: lot.z > 0 ? -5 : 5 });
  s.look[guard] = Math.atan2(w.players[guard].x - lot.x, w.players[guard].z - lot.z);
  expect(inView(w.players[guard], s.look[guard], lot)).toBe(false);
  s.itch.fill(99);
  tick(0.1);
  const from = lot.x, before = packets.guard.length;
  tick(1, from > 0 ? -1 : 1);
  host.act({ do: 'use' });
  tick(0.5);
  expect(Math.abs(lot.x - from)).toBeGreaterThan(0.5);
  expect(packets.guard.flatMap((p) => p.e ?? [])).toContain('sneeze');
  for (const { state } of told(packets.guard).slice(before)) {
    expect(state.lots[s.owners[mover]].x).toBe(from);
    for (const e of state.sneezes) expect(e).toMatchObject({ lot: -1, x: Math.floor(lot.x / 4) * 4 + 2 });
  }
  for (const [peer, seat] of [['guard', guard], ['other', other]] as const) {
    for (const { state, players } of told(packets[peer])) {
      expect(state.owners).toEqual(s.owners.map((n, id) => id === seat ? n : -1));
      for (const list of [state.itch, state.ready, state.points]) {
        for (const id of people(w)) if (id !== seat) expect(list[id]).toBe(0);
      }
      expect([state.seen, state.hunch]).toEqual([[], []]);
      for (const id of people(w)) expect(players[id]).toMatchObject({ speed: 0, grounded: true, jumpHeld: false });
    }
    for (const { f } of packets[peer]) for (const body of f) if (!searches(s, body[0])) expect(body.slice(1)).toEqual([0, -40, 0, 0, 0, 0, 0, 0]);
  }
  // Once he looks, he may see where it stands.
  s.look[guard] += Math.PI;
  tick(0.1);
  expect(told(packets.guard).at(-1)!.state.lots[s.owners[mover]].x).toBe(lot.x);
});

it('makes a wrong guess cost time and a right one a second searcher', () => {
  const sim = round(5), w = sim.world, s = w.state, { guard } = s;
  w.clock = DARK + 1;
  const plain = s.lots.findIndex((_, i) => !s.owners.includes(i)), end = s.end;
  stand(w, guard, s.lots[plain]);
  sim.act(guard, { do: 'use' });
  sim.act(guard, { do: 'use' });
  expect(s.lots[plain]).toMatchObject({ by: guard, who: -1 });
  expect(end - s.end).toBe(4);
  w.clock += 2;
  const [seat] = people(w), lot = s.lots[s.owners[seat]];
  stand(w, guard, lot);
  sim.act(guard, { do: 'use' });
  expect(lot).toMatchObject({ by: guard, who: seat });
  expect([s.left, s.owners[seat], s.points[guard], searches(s, seat)]).toEqual([3, -1, 3, true]);
  expect(w.players[seat]).toMatchObject({ x: lot.x, z: lot.z });
});

it('pays a sneeze by the danger, and one that bursts out nothing', () => {
  const sim = round(5), w = sim.world, s = w.state, [seat] = people(w), lot = s.lots[s.owners[seat]];
  s.itch.fill(99);
  w.clock = DARK + 1;
  stand(w, s.guard, lot);
  sim.act(seat, { do: 'use' });
  sim.act(seat, { do: 'use' });
  expect(s.points[seat]).toBe(3);
  s.itch[seat] = w.clock;
  sim.step();
  expect(sim.events).toEqual(['sneeze', 'burst']);
  expect(s.points[seat]).toBe(3);
  expect(s.itch[seat]).toBeGreaterThan(w.clock + 10);
});

it('hides you as what you like, but only in the dark, and searchers wait', () => {
  const sim = round(4), w = sim.world, s = w.state, [seat] = people(w), lot = s.lots[s.owners[seat]], { kind } = lot;
  sim.act(seat, { do: 'use' });
  expect(lot.kind).not.toBe(kind);
  const { x, z } = w.players[s.guard];
  sim.drive(s.guard, { ...idleInput(1), mx: 1 });
  sim.act(s.guard, { do: 'use' });
  expect(w.players[s.guard]).toMatchObject({ x, z });
  expect(s.lots.every((l) => l.by < 0)).toBe(true);
});

it('plays to the end with bots, on both sides, and pays whoever got away', () => {
  let caught = 0, all = 0;
  for (let n = 0; n < 24; n++) {
    const sim = round(1), w = sim.world, s = w.state;
    if (s.guard === 0) w.players[0].bot = true;
    while (!market.over(w)) sim.step();
    expect(w.clock).toBeLessThan(DARK + 81);
    all += 3;
    caught += 3 - s.left;
    s.owners.forEach((lot, id) => { if (lot >= 0) expect(s.points[id]).toBeGreaterThanOrEqual(5); });
    for (const p of w.players) if (searches(s, p.id)) expect(Math.abs(p.x)).toBeLessThan(8.5);
  }
  // Neither hopeless nor a sure thing.
  expect(caught / all).toBeGreaterThan(0.3);
  expect(caught / all).toBeLessThan(0.85);
});

it('goes on when the host leaves or vanishes', () => {
  const sim = round(6), w = sim.world, s = w.state;
  for (let i = 0; i < 60 * 12; i++) sim.step();
  expect(market.load!(structuredClone(w), null).world.state).toEqual(s);
  for (const seat of [s.guard, people(w)[0]]) {
    for (const clock of [4, 20]) {
      const lone = structuredClone({ ...w, clock });
      const state = structuredClone(market.visible!(lone, 'state', seat)) as typeof s;
      const next = market.load!({ ...lone, state }, undefined).world;
      const taken = next.state.owners.filter((n) => n >= 0);
      expect(new Set(taken).size).toBe(next.state.left);
      expect(taken).toHaveLength(people(next).length);
      if (seat !== s.guard) expect(next.state.owners[seat]).toBe(s.owners[seat]);
      const on = market.create(next);
      while (!market.over(next)) on.step();
    }
  }
});

it('lets a bot sit in for a friend who drops out, and gives the seat back', () => {
  const sim = round(6), w = sim.world, [seat] = people(w), item = w.state.owners[seat];
  sim.leave(seat);
  sim.step();
  expect(w.players[seat]).toMatchObject({ here: true, bot: true });
  expect(sim.join('Back again', 2, seat)).toBe(seat);
  expect(w.players[seat]).toMatchObject({ x: 0, y: -40, z: 0 });
  expect(w.state.owners[seat]).toBe(item);
});

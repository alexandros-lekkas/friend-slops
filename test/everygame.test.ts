/** Every game behind a gate, from the list in load.ts, plays whole rounds here without drawing. A new game needs no line. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { broken, draw, luck, play, rolls, seat, type AnyGame, type Plan } from './everygame';
import { LONG } from './play';
import { best, report } from './everygame-long';

const { made } = vi.hoisted(() => {
  // An entrance paints a sign or two as it is loaded. This is a page on which everything works and nothing shows.
  const page: any = new Proxy(function () {}, {
    get: (_, key) => key === 'then' ? undefined : key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? function* () {} : page,
    set: () => true, apply: () => page, construct: () => page,
  });
  for (const name of ['document', 'matchMedia', 'addEventListener']) vi.stubGlobal(name, page);
  return { made: [] as unknown[] };
});
// What an entrance hands to game() is all of it that can be played without a page.
vi.mock('../src/games/game', () => ({ game: (spec: unknown) => Object.assign(() => (made.push(spec), {}), { spec }) }));
import { GATES } from '../src/games/load';

/** These run on code of their own and not on game(), with tests of their own. */
const OTHERS = ['hungry-totem', 'broke-by-midnight', 'athens-racing'];
const names = GATES.map((g) => g.game).filter((name) => !OTHERS.includes(name));
const games = new Map<string, AnyGame>();
beforeAll(async () => {
  Math.random = draw;
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((list) => {
    const all = list as unknown as Uint32Array;
    for (let i = 0; i < all.length; i++) all[i] = Math.floor(draw() * 2 ** (8 * all.BYTES_PER_ELEMENT));
    return list;
  });
  for (const gate of GATES) {
    if (!names.includes(gate.game)) continue;
    const open: any = (await gate.load!()).default;
    if (!open.spec) open((globalThis as any).document);
    games.set(gate.game, open.spec ?? made.at(-1));
  }
});
/** The same careless keys for everybody, from the same seed. */
function mash(g: AnyGame, sim: ReturnType<typeof seat>['sim'], seconds: number, seed: number, after?: () => void): void {
  const rng = rolls(seed), keys = idleInput();
  for (let i = 0; i < seconds * 60 && !g.rules.over(sim.world); i++) {
    for (const p of sim.world.players) {
      if (rng() < 0.1) { const way = rng() * 6.28; Object.assign(keys, { mx: Math.sin(way), mz: Math.cos(way), yaw: way, jump: rng() < 0.2 }); }
      const action = g.buttons?.[Math.floor(rng() * g.buttons.length)].action;
      if (p.here && !p.bot) {
        if (rng() < 0.05 && action && g.rules.valid?.(action)) sim.act(p.id, action);
        sim.drive(p.id, keys);
      }
    }
    sim.step();
    sim.events = [];
    after?.();
  }
}

/** Where two worlds differ. Loose furniture may be a hair off, as its physics start anew in the other browser. */
function apart(a: any, b: any, path = 'world'): string | undefined {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.05 ? undefined : `${path}: ${a}, not ${b}`;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a === b ? undefined : `${path}: ${a}, not ${b}`;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const found = apart(a[key], b[key], `${path}.${key}`);
    if (found) return found;
  }
  return undefined;
}

describe.each(names)('%s', (name) => {
  const ROUNDS: Plan[] = [
    { seats: 1, how: 'mash', seed: 1 }, { seats: 2, how: 'crash', seed: 2 }, { seats: 4, how: 'host', seed: 3 }, { seats: 8, how: 'leave', seed: 4 }, { seats: 4, how: 'still', seed: 5 },
  ];
  it('comes to an end whoever plays, stands still, leaves or hosts', () => {
    const g = games.get(name)!;
    for (const plan of ROUNDS) {
      const { faults, seconds } = play(g, plan);
      expect(faults, JSON.stringify(plan)).toEqual([]);
      expect(seconds, JSON.stringify(plan)).toBeGreaterThan(5);
    }
  });
  it('plays the same round from the same luck, and no seat always wins', () => {
    const g = games.get(name)!, one = (seed: number) => play(g, { seats: 4, how: 'bots', seed }), rounds = [one(7)];
    // A crew wins or loses together, so one round says it.
    if (best(rounds[0]) >= 0) rounds.push(one(8), one(9));
    const again = () => play(g, { seats: 3, how: 'mash', seed: 6, until: 12 }).world;
    expect(again()).toBe(again());
    for (const r of rounds) {
      expect(r.faults).toEqual([]);
      expect(r.seconds).toBeGreaterThan(20);
    }
    const winners = rounds.map(best);
    if (winners[0] >= 0) expect(new Set(winners).size, `always seat ${winners[0]}`).toBeGreaterThan(1);
  });
  it('goes on in another browser as if nothing had happened', () => {
    const g = games.get(name)!, { sim } = seat(g, { seats: 3, how: 'mash', seed: 10 });
    mash(g, sim, 9, 1);
    const packed = JSON.stringify({ world: sim.world, more: g.rules.save?.(sim) ?? null }), at = luck.n;
    mash(g, sim, 4, 2);
    const { world, more } = JSON.parse(packed);
    luck.n = at;
    const next = g.rules.load?.(world, more) ?? g.rules.create(world);
    mash(g, next, 4, 2);
    expect(apart(next.world, sim.world)).toBeUndefined();
  });
  it('shows a guest what the host decided, and no more', () => {
    const g = games.get(name)!, { sim } = seat(g, { seats: 2, how: 'mash', seed: 11 }), sent: Snap[] = [];
    const host = new HostSession(g.rules, 0, (_peer, snap) => sent.push(structuredClone(snap)), sim);
    host.add('friend', 1);
    let guest: GuestSession<any, unknown, unknown> | undefined;
    for (let i = 0; i < 6 * 60; i++) {
      if (i % 40 === 0 && g.buttons) host.act(g.buttons[(i / 40) % g.buttons.length].action);
      host.tick({ ...idleInput(), mx: Math.sin(i / 50), mz: Math.cos(i / 50) });
      for (const snap of sent.splice(0)) guest ? expect(guest.receive(snap)).toBe(true) : guest = new GuestSession(g.rules, 1, snap, () => {});
      if (!guest || host.world.clock !== sim.world.clock || i % 60 !== 59 || (i + 1) % 3) continue;
      expect(broken(guest.world)).toBeUndefined();
      const seen = JSON.parse(JSON.stringify(g.rules.visible?.(host.world, 'state', 1) ?? host.world.state ?? null));
      expect(guest.world.state ?? null).toEqual(seen);
    }
  });
});

describe.runIf(LONG)('many rounds', () => {
  it.each(names)('of %s', (name) => {
    const lines = report(name, games.get(name)!, Number(import.meta.env.VITE_ROUNDS ?? 20));
    console.log(lines.join('\n'));
    expect(lines.filter((line) => /FAULTS|DIFFERS/.test(line))).toEqual([]);
  });
});

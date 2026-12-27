import { expect, it } from 'vitest';
import { around, chase, emote, flee, goTo, grudge, imperfect, keepIn, personality, reacted, wander } from '../src/games/party/bots';
import { walking } from '../src/games/party/walking';
import { stride, TICK, walker } from '../src/sim/stride';
import { idleInput } from '../src/games/party/types';

const bounds = { left: -8, right: 8, near: -8, far: 8 };
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

it('steers toward goals, leads a chase, flees and turns back from edges', () => {
  expect(goTo({ x: 0, z: 0 }, { x: 3, z: 4 })).toEqual({ mx: 0.6, mz: 0.8 });
  expect(goTo({ x: 3, z: 4 }, { x: 3, z: 4 })).toEqual({ mx: 0, mz: 0 });
  expect(chase({ x: 0, z: 0 }, { x: 0, z: 2, vx: 2 }, 1).mx).toBeGreaterThan(0);
  expect(flee({ x: 0, z: 0 }, { x: 1, z: 0 }).mx).toBe(-1);
  expect(flee({ x: 0, z: 0 }, { x: 0, z: 0 })).toEqual({ mx: 1, mz: 0 });
  expect(keepIn({ x: 7.9, z: 0 }, { mx: 1, mz: 0 }, bounds).mx).toBeLessThan(0);
  expect(keepIn({ x: 0, z: -7.9 }, { mx: 0, mz: -1 }, bounds).mz).toBeGreaterThan(0);
});

it('walks around a circular obstacle instead of getting stuck on it', () => {
  const p = walker(-5, 0), obstacle = { x: 0, z: 0, radius: 1 }, goal = { x: 5, z: 0 };
  let closest = Infinity;
  for (let i = 0; i < 360; i++) {
    stride(p, { ...idleInput(), ...around(p, goal, [obstacle], 0.6) });
    closest = Math.min(closest, distance(p, obstacle));
  }
  expect(closest).toBeGreaterThan(1);
  expect(distance(p, goal)).toBeLessThan(0.5);
});

it('makes repeatable choices, reacts later, remembers a slight and emits a single timely cue', () => {
  const easy = personality(17, 'easy'), hard = personality(17, 'hard');
  expect(personality(17, 'easy')).toEqual(easy);
  expect(easy.reaction).toBeGreaterThan(hard.reaction);
  expect(easy.mistake).toBeGreaterThan(hard.mistake);
  expect(reacted(2, 2, easy)).toBe(false);
  expect(reacted(2 + easy.reaction, 2, easy)).toBe(true);
  expect(grudge(2, 4, 2, easy)).toBe(4);
  expect(grudge(2 + easy.grudge, 4, 2, easy)).toBeUndefined();
  const when = 2 + easy.reaction;
  expect(emote('hit', 2, when - TICK, when, easy)).toBe('surprise');
  expect(emote('hit', 2, when, when + TICK, easy)).toBeUndefined();
  expect(emote('won', 2, when - TICK, when, easy)).toBe('cheer');
  expect(emote('scored', 2, when - TICK, when, { ...easy, taunt: 1 })).toBe('taunt');
  expect(emote('scored', 2, when - TICK, when, { ...easy, taunt: 0 })).toBeUndefined();
  const path = (seed: number) => Array.from({ length: 100 }, (_, i) => ({
    way: wander({ x: 0, z: 0 }, [{ x: -3, z: 0 }, { x: 3, z: 0 }], i / 5, seed),
    keys: imperfect({ mx: 1, mz: 0, jump: true }, i / 5, personality(seed, 'easy')),
  }));
  expect(path(17)).toEqual(path(17));
  expect(path(17)).not.toEqual(path(18));
  expect(path(17).some(({ keys }) => keys.mx === 0 && keys.mz === 0)).toBe(true);
  expect(path(17).some(({ keys }) => keys.mz === 1)).toBe(true);
});

// Two small games use exactly the public walking API. No browser or wall clock is involved.
const tag = walking({
  create: () => ({ it: 0, taggedAt: -1, tags: 0 }),
  spawn: (p) => { p.x = (p.id % 4 - 1.5) * 3; p.z = p.id < 4 ? -3 : 3; },
  bots: 8,
  bot: (p, { players, state, clock }) => {
    const who = personality(p.id, 'hard'), it = players[state.it];
    if (!reacted(clock, state.taggedAt, who)) return {};
    const target = players.filter((q) => q.id !== p.id).sort((a, b) => distance(p, a) - distance(p, b))[0];
    return imperfect(keepIn(p, p.id === state.it ? chase(p, target) : flee(p, it), bounds), clock, who);
  },
  step({ players, state, clock }) {
    if (clock - state.taggedAt < 1) return;
    const tagged = players.find((p) => p.id !== state.it && distance(p, players[state.it]) < 0.8);
    if (tagged) { state.it = tagged.id; state.taggedAt = clock; state.tags++; }
  },
  over: ({ clock }) => clock >= 30,
});

const hill = walking({
  create: () => ({ score: [0, 0], contested: 0 }),
  spawn: (p) => { p.x = (Math.floor(p.id / 2) - 1.5) * 1.5; p.z = p.id % 2 ? 6 : -3; },
  bots: 8,
  bot: (p, { clock }) => imperfect(goTo(p, { x: 0, z: 0 }, 1), clock, personality(p.id, 'medium')),
  step({ players, state }) {
    const teams = new Set(players.filter((p) => distance(p, { x: 0, z: 0 }) < 2).map((p) => p.id % 2));
    if (teams.size === 1) state.score[[...teams][0]] += TICK;
    if (teams.size === 2) state.contested++;
  },
  over: ({ clock }) => clock >= 12,
});

function allBots<W extends { players: { bot?: boolean }[] }>(rules: { create(): { world: W; join(name: string, look: number): number; step(): void }; start?: (game: any) => void }) {
  const game = rules.create();
  game.join('Player', 0);
  rules.start!(game);
  game.world.players[0].bot = true;
  return game;
}

it('plays tag with eight bots and resumes exactly from a saved world', () => {
  const first = allBots(tag);
  for (let i = 0; i < 450; i++) first.step();
  const second = tag.load!(structuredClone(first.world), null);
  for (let i = 0; i < 900; i++) { first.step(); second.step(); }
  expect(first.world).toEqual(second.world);
  expect(first.world.state.tags).toBeGreaterThan(2);
  expect(first.world.players.every((p) => Math.abs(p.x) < 8.5 && Math.abs(p.z) < 8.5)).toBe(true);
});

it('plays king of the hill: one team scores until the other contests it', () => {
  const game = allBots(hill);
  for (let i = 0; i < 720; i++) {
    const before = [...game.world.state.score], contested = game.world.state.contested;
    game.step();
    if (game.world.state.contested > contested) expect(game.world.state.score).toEqual(before);
    expect(game.world.state.score.filter((score, team) => score > before[team]).length).toBeLessThanOrEqual(1);
  }
  expect(game.world.state.score[0]).toBeGreaterThan(0);
  expect(game.world.state.contested).toBeGreaterThan(60);
  expect(game.world.players.every((p) => distance(p, { x: 0, z: 0 }) < 2)).toBe(true);
});

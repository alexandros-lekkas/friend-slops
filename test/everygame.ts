/** Plays whole rounds of any gate game without drawing, for `everygame.test.ts` (every game, quick) and `npm run test:long` (many rounds, a table). */
import type { Game } from '../src/games/game';
import type { Input, PartyWorld, Rules, Sim } from '../src/games/party/types';
import type { Runner } from '../src/games/party/walking';

export type World = PartyWorld & { players: Runner[]; state?: unknown };
export type AnyGame = Pick<Game<World, unknown, unknown>, 'title' | 'players' | 'winner' | 'scores' | 'buttons'> & { rules: Rules<World, unknown, unknown> };
export type How = 'bots' | 'still' | 'mash' | 'leave' | 'host' | 'crash';
/** What a gesture of a game without `buttons` sends. Only such a game needs a line here. */
const GESTURES: Record<string, (w: any, seat: number, rng: () => number) => unknown> = {
  'Bumper Putt': (w, seat, rng) => ({ x: rng() * 2 - 1, z: rng() * 2 - 1, hole: w.state.hole, strokes: w.state.balls[seat].strokes }),
};
/** A round nobody can end by playing well or badly is over by now. */
export const LONGEST = 5 * 60;
const TICK = 1 / 60;

/** Always the same numbers from the same seed. Also what `Math.random` and `crypto` give a round. */
export const luck = { n: 1 };
export function draw(): number {
  let t = (luck.n = (luck.n + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function rolls(seed: number): () => number {
  let n = Math.imul(seed + 1, 0x9e3779b9);
  return () => {
    const before = luck.n;
    luck.n = n;
    const value = draw();
    n = luck.n;
    luck.n = before;
    return value;
  };
}

/** The first number that is none, anywhere in the world. */
export function broken(value: unknown, path = 'world'): string | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? undefined : `${path} is ${value}`;
  if (!value || typeof value !== 'object') return undefined;
  for (const [key, inner] of Object.entries(value)) {
    const found = broken(inner, `${path}.${key}`);
    if (found) return found;
  }
  return undefined;
}

export interface Played {
  seconds: number; ended: boolean; winner: number | string; scores: number[]; world: string; faults: string[];
  /** Everything that happened, by name. */
  events: Record<string, number>;
}
/** `trick`: seat 0 does only this, against bots. */
export interface Plan { seats: number; how: How; seed: number; /** Stop after so many seconds. */ until?: number; trick?: { mx: number; mz: number; act: number; every: number; jump?: boolean } }

export function seat(g: AnyGame, plan: Plan): { sim: Sim<World, unknown, unknown>; rng: () => number } {
  luck.n = plan.seed * 7919 + plan.seats * 101 + 17;
  const rng = rolls(plan.seed * 10 + plan.seats), sim = g.rules.create();
  const looks = Array.from({ length: 12 }, (_, i) => i).sort((a, b) => ((a * 7 + plan.seed * 5) % 12) - ((b * 7 + plan.seed * 5) % 12));
  for (let i = 0; i < plan.seats; i++) sim.join('P' + i, looks[i]);
  g.rules.start?.(sim);
  // People never start from quite the same spot.
  for (const p of sim.world.players) { p.x += (rng() - 0.5) * 0.2; p.z += (rng() - 0.5) * 0.2; }
  return { sim, rng };
}

export function play(g: AnyGame, plan: Plan): Played {
  const { seats, how, seed, trick } = plan;
  let { sim, rng } = seat(g, plan);
  const { rules } = g, faults: string[] = [], events: Record<string, number> = {};
  const fault = (text: string) => { if (faults.length < 5 && !faults.includes(text)) faults.push(text); };
  const human = Array.from({ length: seats }, (_, i) => i);
  if (how === 'bots') for (const id of human.slice(trick ? 1 : 0)) sim.world.players[id].bot = true;
  const keys: Input[] = human.map(() => ({ mx: 0, mz: 0, yaw: 0, pitch: 0, jump: false, sprint: false }));
  // Between the fifth second and the fortieth somebody leaves, if they do.
  const parting = 5 + rng() * 35, leaver = Math.floor(rng() * seats);
  let away = false;
  const press = (id: number, action: unknown) => { if (rules.valid?.(action)) sim.act(id, action); };
  const options = g.buttons?.map((b) => b.action) ?? [];
  const gesture = GESTURES[g.title];

  let ticks = 0;
  for (; ticks < (plan.until ?? LONGEST) * 60 && !rules.over(sim.world); ticks++) {
    if (!away && ticks * TICK >= parting) {
      away = true;
      if (how === 'leave' && seats > 1) {
        // Every other time all but one go.
        for (const id of human) if (id === leaver || (seed % 2 && id !== (leaver + 1) % seats)) sim.leave(id);
      } else if (how === 'host') {
        const packed = JSON.stringify({ world: sim.world, more: rules.save?.(sim) ?? null });
        const { world, more } = JSON.parse(packed);
        const next = rules.load?.(world, more) ?? rules.create(world);
        if (JSON.stringify(next.world) !== JSON.stringify(sim.world)) fault('changed by a handover');
        sim = next;
        sim.leave(0);
      } else if (how === 'crash' && seats > 1) {
        // Seat 1 goes on from what they were shown.
        const w = sim.world;
        const seen = Object.fromEntries(Object.entries(w).map(([key, value]) => [key, rules.visible?.(w, key, 1) ?? value]));
        const world = JSON.parse(JSON.stringify(seen));
        sim = rules.load?.(world, undefined) ?? rules.create(world);
        sim.leave(0);
      }
    }
    for (const id of human) {
      const p = sim.world.players[id];
      if (!p?.here || p.bot) continue;
      const k = keys[id];
      if (trick && id === 0) {
        Object.assign(k, { mx: trick.mx, mz: trick.mz, jump: !!trick.jump, sprint: true, yaw: Math.atan2(trick.mx, trick.mz) });
        if (trick.act >= 0 && ticks % trick.every === 0) press(id, options[trick.act]);
      } else if (how !== 'still') {
        if (rng() < 0.06) {
          const way = rng() * Math.PI * 2, push = rng() < 0.15 ? 0 : 1;
          Object.assign(k, { mx: Math.sin(way) * push, mz: Math.cos(way) * push, yaw: way, pitch: rng() - 0.5, sprint: rng() < 0.7 });
        }
        k.jump = rng() < 0.05;
        if (rng() < 0.12) press(id, options.length ? options[Math.floor(rng() * options.length)] : gesture?.(sim.world, id, rng));
      }
      sim.drive(id, k);
    }
    if (rules.over(sim.world)) break;
    sim.step();
    for (const e of sim.events) {
      const name = typeof e === 'string' ? e : String((e as any).k ?? (e as any).kind ?? (e as any).sound ?? 'event');
      events[name] = (events[name] ?? 0) + 1;
    }
    sim.events = [];
    if (ticks % 60 === 0) {
      const bad = broken(sim.world);
      if (bad) { fault(`${bad} after ${Math.round(ticks * TICK)} s`); break; }
      for (const p of sim.world.players) if (Math.hypot(p.x, p.z) > 200 || Math.abs(p.y) > 200) fault(`seat ${p.id} left the place`);
    }
  }
  const { world } = sim, ended = rules.over(world);
  if (!ended && !plan.until) fault('never ended');
  const winner = g.winner(world);
  if (typeof winner === 'number' && !world.players[winner]) fault(`no such winner: ${winner}`);
  if (typeof winner === 'string' && !winner) fault('no words for the result');
  const scores = g.scores?.(world) ?? [];
  if (scores.some((n) => !Number.isFinite(n))) fault('scores are not numbers');
  return { seconds: ticks * TICK, ended, winner, scores, world: JSON.stringify(world), faults, events };
}

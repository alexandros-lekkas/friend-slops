/** Small, deterministic pieces for a walking game's `bot` and `step` functions.
 * Times are simulation seconds; there is no hidden state or random number generator. */
import { hypot } from '../../sim/exact';
import type { Input } from './types';

export interface Point { x: number; z: number }
export interface Circle extends Point { radius: number }
export interface Bounds { left: number; right: number; near: number; far: number }
export type Strength = 'easy' | 'medium' | 'hard';
export interface Personality {
  seed: number;
  reaction: number;
  mistake: number;
  hesitation: number;
  taunt: number;
  grudge: number;
}
type Direction = Pick<Input, 'mx' | 'mz'>;

// A keyed sample, independent of call order and safe to reconstruct on a new host.
function sample(seed: number, key: number): number {
  let n = (seed | 0) ^ Math.imul(key | 0, 0x9e3779b9);
  n = Math.imul(n ^ n >>> 16, 0x21f0aaad);
  n = Math.imul(n ^ n >>> 15, 0x735a2d97);
  return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

/** Give each seat a stable character. Strength changes reaction and error, never walking speed. */
export function personality(seed: number, strength: Strength = 'medium'): Personality {
  const level = { easy: [0.65, 0.22, 0.22], medium: [0.36, 0.1, 0.1], hard: [0.16, 0.03, 0.03] }[strength];
  return { seed, reaction: level[0] * (0.8 + sample(seed, 1) * 0.4), mistake: level[1],
    hesitation: level[2], taunt: sample(seed, 2), grudge: 2 + sample(seed, 3) * 6 };
}

function direction(x: number, z: number): Direction {
  const length = hypot(x, z);
  return length > 0.00001 ? { mx: x / length, mz: z / length } : { mx: 0, mz: 0 };
}

/** Stop within `radius` of a goal. */
export function goTo(from: Point, goal: Point, radius = 0): Direction {
  const x = goal.x - from.x, z = goal.z - from.z;
  return hypot(x, z) <= radius ? { mx: 0, mz: 0 } : direction(x, z);
}

/** Chase a moving target, optionally leading its current velocity by seconds. */
export function chase(from: Point, target: Point & { vx?: number; vz?: number }, lead = 0, radius = 0): Direction {
  return goTo(from, { x: target.x + (target.vx ?? 0) * lead, z: target.z + (target.vz ?? 0) * lead }, radius);
}

/** Run away; if both occupy the same point, use a stable direction. */
export function flee(from: Point, threat: Point): Direction {
  const x = from.x - threat.x, z = from.z - threat.z;
  return x || z ? direction(x, z) : { mx: 1, mz: 0 };
}

/** Steer back from the edge of a rectangular field. `margin` is the distance at which to begin. */
export function keepIn(from: Point, desired: Direction, bounds: Bounds, margin = 2): Direction {
  if (margin <= 0) return desired;
  const push = (distance: number) => Math.max(0, Math.min(1, (margin - distance) / margin));
  const x = push(from.x - bounds.left) - push(bounds.right - from.x);
  const z = push(from.z - bounds.near) - push(bounds.far - from.z);
  // Edge avoidance wins even over a full-speed wish to walk out.
  return direction(desired.mx + x * 2, desired.mz + z * 2);
}

/** A local detour around the first circle crossing the direct path. Circles include the player's radius.
 * Keep `side` stable for a trip. For a maze, give the bot waypoints instead. */
export function around(from: Point, goal: Point, obstacles: readonly Circle[], clearance = 0.5, side: 1 | -1 = 1): Direction {
  const dx = goal.x - from.x, dz = goal.z - from.z, length = hypot(dx, dz);
  if (length < 0.00001) return { mx: 0, mz: 0 };
  const ux = dx / length, uz = dz / length;
  let first: Circle | undefined, firstAlong = Infinity;
  for (const obstacle of obstacles) {
    const ox = obstacle.x - from.x, oz = obstacle.z - from.z;
    const along = ox * ux + oz * uz, across = ox * uz - oz * ux;
    if (along > 0 && along < length && Math.abs(across) < obstacle.radius + clearance && along < firstAlong) {
      first = obstacle; firstAlong = along;
    }
  }
  if (!first) return goTo(from, goal);
  const distance = first.radius + clearance;
  return goTo(from, { x: first.x + uz * distance * side, z: first.z - ux * distance * side });
}

/** Visit supplied useful places, changing the destination only every `seconds`. */
export function wander(from: Point, places: readonly Point[], clock: number, seed: number, seconds = 4): Direction {
  if (!places.length || seconds <= 0) return { mx: 0, mz: 0 };
  const index = Math.floor(sample(seed, Math.floor(clock / seconds)) * places.length);
  return goTo(from, places[index], 0.5);
}

/** An event becomes actionable after a human-sized reaction time. */
export function reacted(clock: number, eventAt: number, who: Personality): boolean {
  return clock >= eventAt + who.reaction;
}

/** Remember who wronged this bot until its own grudge expires. */
export function grudge(clock: number, offender: number, eventAt: number, who: Personality): number | undefined {
  return clock >= eventAt && clock < eventAt + who.grudge ? offender : undefined;
}

/** Occasional consistent errors and short hesitations, held for half a second rather than flickering each tick. */
export function imperfect(keys: Partial<Input>, clock: number, who: Personality): Partial<Input> {
  const moment = Math.floor(clock * 2), roll = sample(who.seed, moment + 100);
  if (roll < who.hesitation) return { ...keys, mx: 0, mz: 0, jump: false, sprint: false };
  if (roll < who.hesitation + who.mistake) return { ...keys, mx: -(keys.mz ?? 0), mz: keys.mx ?? 0, jump: false };
  return keys;
}

export type Feeling = 'scored' | 'won' | 'hit';
/** A one-tick cue after an event. The game maps it to its own emote event. */
export function emote(feeling: Feeling, eventAt: number, previous: number, clock: number, who: Personality): 'taunt' | 'cheer' | 'surprise' | undefined {
  const when = eventAt + who.reaction;
  if (previous >= when || clock < when) return undefined;
  if (feeling === 'won') return 'cheer';
  if (feeling === 'hit') return 'surprise';
  return who.taunt >= 0.5 ? 'taunt' : undefined;
}

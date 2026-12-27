import { expect } from 'vitest';
import { OPENS, areaOf } from '../sim/evening';
import { Game } from '../sim/game';
import { PLACES } from '../sim/room';
import { TICK } from '../sim/move';

/** The same luck every time. */
export function dice(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
export const at = (kind: string) => PLACES.findIndex((p) => p.kind === kind);
/** Without the light, so a table's own payouts are all that changes anybody's cash. */
export function started(seed = 1, people = 1) {
  const g = new Game(undefined, dice(seed));
  for (let i = 0; i < people; i++) g.join(`P${i}`, i);
  g.act(0, { k: 'start' });
  g.world.tonight.spotUntil = 1e9;
  for (const p of g.world.players) p.welcomed = true;
  g.world.demo = true;
  return g;
}
export function goTo(g: Game, id: number, s: number) {
  const p = g.world.players[id];
  g.act(id, { k: 'leave' });
  Object.assign(p, { x: PLACES[s].seats[0].x, z: PLACES[s].seats[0].z });
  // Unit tests use the same purse and limits at every table. Open its door just for seating.
  const day = g.world.day;
  g.world.day = Math.max(day, OPENS[areaOf(PLACES[s].kind)]);
  g.act(id, { k: 'sit', s });
  // Hold'em is a full-table fixture. Guests have to cross the same open door on later ticks.
  if (PLACES[s].kind !== 'poker') g.world.day = day;
  expect(p.at).toBe(s);
}
export const run = (g: Game, seconds: number) => { for (let t = 0; t < seconds; t += TICK) g.step(); };

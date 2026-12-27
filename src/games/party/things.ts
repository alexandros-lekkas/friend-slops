/** Level ground, in metres. Only the host's copy decides who has what. */
import { cos, hypot, sin } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import type { Body } from './types';
import type { Field, Runner } from './walking';

export interface Thing {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  radius: number;
  need: 1 | 2;
  by: number[];
}
export type ThingAction = { k: 'grab' | 'throw' | 'shove' };
export interface Move { k: 'take' | 'put' | 'throw' | 'shove' | 'catch'; at: number }
export interface Things { things: Thing[]; moves: Record<number, Move> }
export const thing = (x: number, z: number, need: 1 | 2 = 1, radius = 0.23): Thing =>
  ({ x, y: radius, z, vx: 0, vy: 0, vz: 0, radius, need, by: [] });
export const things = (...items: Thing[]): Things => ({ things: items, moves: {} });
export const validThing = (a: unknown): a is ThingAction =>
  !!a && typeof a === 'object' && !Array.isArray(a) && 'k' in a && (a.k === 'grab' || a.k === 'throw' || a.k === 'shove');
export const held = (state: Things, id: number) => state.things.find(t => t.by.includes(id));

/** Use the drawn bodies here too, so a load never trails behind a running guest. */
export function grip(t: Thing, players: Body[]) {
  const [a, b] = t.by.map(id => players[id]);
  const reach = 0.25 + t.radius;
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 0.85, z: (a.z + b.z) / 2 }
    : { x: a.x + sin(a.yaw) * reach, y: a.y + 0.85, z: a.z + cos(a.yaw) * reach };
}

function distance(p: Runner, q: Runner | Thing) {
  const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z);
  if (x * sin(p.yaw) + z * cos(p.yaw) < -0.12 * d || Math.abs(p.y - ('radius' in q ? q.y - 0.85 : q.y)) > 1.05) return Infinity;
  return d;
}

function take(w: Field<Things>, p: Runner, flying = false) {
  let best: Thing | undefined, near = 1.35;
  for (const t of w.state.things) {
    if (t.by.length === t.need || (flying && (t.need === 2 || t.y <= t.radius))) continue;
    const d = distance(p, t);
    if (d < near) { best = t; near = d; }
  }
  if (!best) return false;
  best.by.push(p.id);
  best.vx = best.vy = best.vz = 0;
  if (best.by.length === best.need) Object.assign(best, grip(best, w.players));
  w.state.moves[p.id] = { k: 'take', at: w.clock };
  return true;
}

/** Grab again to put down. With empty hands, reach for an incoming throw for a short time. */
export function actThing(w: Field<Things>, id: number, a: ThingAction) {
  const { players, state, clock } = w, p = players[id], last = state.moves[id];
  if (!p?.here || !validThing(a) || (last && clock - last.at < (last.k === 'shove' ? 0.45 : 0.18))) return;
  const load = held(state, id);
  const x = sin(p.yaw), z = cos(p.yaw);
  if (a.k === 'grab' && !load) {
    if (!take(w, p)) state.moves[id] = { k: 'catch', at: clock };
  } else if (a.k === 'shove') {
    if (load) return;
    let target: Runner | Thing | undefined, near = 1.5;
    for (const q of [...players, ...state.things]) {
      if ('by' in q ? q.by.length : q === p || !q.here) continue;
      const d = distance(p, q);
      if (d < near) { target = q; near = d; }
    }
    if (!target) return;
    const speed = 'need' in target ? 7 / target.need : 10;
    target.vx = x * speed;
    target.vz = z * speed;
    if ('here' in target) target.down = clock + 0.3;
    state.moves[id] = { k: 'shove', at: clock };
  } else {
    if (!load || (a.k === 'throw' && load.need === 2)) return;
    load.by = [];
    if (a.k === 'throw') {
      load.vx = x * 9;
      load.vz = z * 9;
      load.vy = 4.8;
    }
    state.moves[id] = { k: a.k === 'throw' ? 'throw' : 'put', at: clock };
  }
}

export function fly(t: Thing, dt: number) {
  t.x += t.vx * dt;
  t.z += t.vz * dt;
  t.y = Math.max(t.radius, t.y + (t.vy - 9 * dt) * dt);
  t.vy -= 18 * dt;
  if (t.y > t.radius) return;
  t.vy = 0;
  const brake = Math.max(0, 1 - 14 * dt / (hypot(t.vx, t.vz) || 1));
  t.vx = t.vx * brake || 0;
  t.vz = t.vz * brake || 0;
}

export function stepThings(w: Field<Things>) {
  const { players, state, clock } = w;
  for (const t of state.things) {
    if (t.by.some(id => !players[id]?.here || hypot(players[id].x - t.x, players[id].z - t.z) > 1.55 ||
      Math.abs(players[id].y - t.y + 0.85) > 1.25)) t.by = [];
    if (t.by.length === t.need) Object.assign(t, grip(t, players));
    else if (!t.by.length) fly(t, TICK);
  }
  for (const p of players) {
    const move = state.moves[p.id];
    if (p.here && move?.k === 'catch' && clock - move.at < 0.42 && !held(state, p.id)) take(w, p, true);
  }
}

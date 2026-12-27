import { sin } from '../../sim/exact';
import { around, goTo, imperfect, personality } from '../party/bots';
import type { Runner } from '../party/walking';
import { bases, distance, FIRE, team, type Move, type Point, type Rink } from './rules';

/** Two thieves, a guard and whoever helps a friend. */
export function steer(p: Runner, w: Rink) {
  const { hats, coats, walls } = w.state, t = team(p.id);
  // Kinder to people when none of them is on their side.
  const people = w.players.filter(q => q.here && !q.bot), kind = people.length > 0 && people.every(q => team(q.id) !== t);
  const who = personality(p.id >> 1, kind ? 'easy' : 'medium');
  const own = hats[t], theirs = hats[1 - t], carrying = theirs.by === p.id;
  const friend = w.players.find(q => q.here && team(q.id) === t && coats[q.id].ice);
  if (coats[p.id].ice) return goTo(p, FIRE, 1.6);
  const guard = p.id >= 4 && !carrying, thief = own.by >= 0 ? w.players[own.by] : own.until ? own : undefined;
  let goal: Point = carrying ? bases[t] : coats[p.id].hits === 2 && p.id >> 1 ? FIRE
    : thief && (guard || p.id % 4 < 2) ? thief : friend ?? (guard ? { x: 4 * sin(w.clock) * (t ? -1 : 1), z: bases[t].z * 0.68 } : theirs.until ? theirs : bases[1 - t]);
  // Out to one side first, or everybody meets at the fire.
  if (goal === bases[t] || goal === bases[1 - t]) goal = { x: (p.id % 4 < 2 === !t ? -1 : 1) * Math.min(5, Math.abs(goal.z - p.z) * 0.45), z: goal.z };
  const blocks = [{ ...FIRE, radius: 1.3 }, ...walls.map(b => ({ ...b, radius: 1 }))];
  const keys = around(p, goal, blocks, 0.25, p.id % 4 < 2 ? 1 : -1);
  return imperfect({ ...keys, sprint: !kind && (carrying || goal === thief), jump: p.speed < 0.7 && p.grounded }, w.clock, who);
}

export function choose({ clock, players, state: { walls, coats } }: Rink, p: Runner): Move | undefined {
  const t = team(p.id), move = Math.floor(clock + (p.id >> 1) * 4), within = (q: Runner) => q.here && distance(q, p) < 11;
  const close = players.some(q => within(q) && team(q.id) !== t && !coats[q.id].ice);
  if (walls.some(b => b.z * bases[t].z < 0 && distance(b, p) < 1.15) && p.speed < 1) return 'roll';
  if (p.id >= 4 && move % 11 === 0) return 'wall';
  if (close && coats[p.id].roll <= clock && move % 3 === 0) return 'roll';
  if (close || players.some(q => q !== p && within(q) && team(q.id) === t && coats[q.id].ice)) return 'throw';
}

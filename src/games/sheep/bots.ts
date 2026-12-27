/** The other shepherds. They fetch, carry home, and remember who robbed them. */
import { around, goTo, imperfect, personality } from '../party/bots';
import type { Runner } from '../party/walking';
import { call, distance, HEARS, mouth, PEN, pen, scores, shove, target, type Cue, type Spot, type World } from './rules';

const led = (w: World, id: number) => w.state.flock.reduce((n, s) => n + Number(s.lead === id), 0);
const sound = (p: Runner) => personality(p.id + 11, 'medium');

/** They let a newcomer bring home a first train. */
const spared = (w: World, id: number) => w.clock < 20 && id >= 0 && !w.players[id].bot;

/** Somebody standing at my open gate, or leading my old sheep away. */
function thief(p: Runner, w: World) {
  const home = pen(p.id, w.players.length), full = w.state.flock.some(s => s.owner === p.id);
  return w.players.find(q => q !== p && q.here && !spared(w, q.id) && ((full && distance(q, home) < PEN + 1.6)
    || (led(w, q.id) > 0 && (w.state.by[p.id] === q.id ? distance(p, q) < 7 : distance(p, q) < 3.4))));
}

function wish(p: Runner, w: World): Spot {
  const home = pen(p.id, w.players.length), mine = led(w, p.id);
  const more = w.state.flock.some(s => s.lead < 0 && s.owner < 0 && !s.sitting && distance(s, p) < 4.5);
  if (mine > 2 || (mine && !more)) return home;
  const rival = w.clock > w.state.shoves[p.id] + 5 && thief(p, w);
  if (rival) return rival;
  const points = scores(w);
  let goal: Spot = home, best = Infinity;
  for (const [i, s] of w.state.flock.entries()) {
    if (s.owner === p.id || s.lead === p.id || spared(w, s.owner) || spared(w, s.lead)) continue;
    // Free sheep first, then the fullest pen, or that of whoever robbed them.
    const cost = distance(p, s) + (s.owner >= 0 ? (w.state.by[p.id] === s.owner ? 3 : 6) - points[s.owner] * .4 : 0) + (i ? 0 : 2) + (s.sitting ? 4 : 0);
    if (cost < best) { goal = s; best = cost; }
  }
  return goal;
}

export function bot(p: Runner, w: World) {
  const n = w.players.length;
  let goal = wish(p, w);
  const inside = w.players.find(q => distance(p, pen(q.id, n)) < PEN + .1);
  const into = w.players.find(q => distance(goal, pen(q.id, n)) < PEN + .1);
  // In and out by the gate, round every other fence.
  if (inside && inside !== into) goal = mouth(inside.id, n);
  else if (into && inside !== into && distance(p, mouth(into.id, n)) > .5) goal = mouth(into.id, n);
  if (inside) return goTo(p, goal, .15);
  const fences = w.players.map(q => ({ ...pen(q.id, n), radius: PEN + .25 }));
  return imperfect({ ...around(p, goal, fences, .45, p.id % 2 ? 1 : -1), sprint: led(w, p.id) > 0 && w.clock % 9 > 5 }, w.clock, sound(p));
}

/** Whistle and shove, with a moment to think in between. */
export function decide(p: Runner, w: World, events: Cue[]) {
  const { state, clock } = w, turn = Math.floor(clock * 60) % 12 === p.id;
  if (!turn || clock < 1 + p.id * .35) return;
  const near = target(w, p);
  if (near && !spared(w, near.id) && clock > state.shoves[p.id] + 5 && (led(w, near.id) || state.by[p.id] === near.id)) return shove(w, p.id, events);
  const free = state.flock.filter((s, i) => !spared(w, s.lead) && !spared(w, s.owner) && s.lead !== p.id && s.owner !== p.id && !s.sitting && (i || clock >= state.charge)
    && (s.owner < 0 || state.gates[s.owner]) && distance(s, p) < (s.owner >= 0 ? 3.1 : HEARS - 2)).length;
  if (free && clock > state.calls[p.id] + 3.2 && (led(w, p.id) < 2 || free > 2)) call(w, p.id, events);
}

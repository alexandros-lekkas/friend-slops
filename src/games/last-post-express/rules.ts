import { atan2, hypot } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { chance, walking, type Field, type Runner } from '../party/walking';

export interface ParcelState {
  holder: number; deadline: number; safeUntil: number; fuse: number;
  /** Who gets the parcel when nobody passed it on, another one every round. */
  turn: number;
  out: number[]; winner: number; started: boolean; passes: number;
  burst: { x: number; z: number; at: number };
}
export type Train = Field<ParcelState>;
export type ParcelEvent = { kind: 'pass' | 'burst' | 'tick'; seat: number };
export interface Obstacle { x: number; z: number; w: number; d: number; kind: 'seat' | 'case' | 'wall' }
export const obstacles: Obstacle[] = [
  ...[-12, -8, -2, 2, 8, 12].flatMap((z) => [-1, 1].map((side) => ({ x: side * 2.8, z, w: 1.8, d: 1.05, kind: 'seat' as const }))),
  ...[-5, 5].flatMap((z) => [-1, 1].map((side) => ({ x: side * 2.7, z, w: 2.6, d: .28, kind: 'wall' as const }))),
  { x: -.6, z: -10, w: 1.05, d: .8, kind: 'case' },
  { x: .6, z: 10, w: 1.05, d: .8, kind: 'case' },
];
const R = .3;
export function clear(x: number, z: number, pad = R): boolean {
  return Math.abs(x) <= 4 - pad && Math.abs(z) <= 15 - pad && !obstacles.some((o) => Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad);
}
function sight(x: number, z: number, xx: number, zz: number, pad = R): boolean {
  const n = Math.ceil(hypot(xx - x, zz - z) / .18);
  for (let i = 1; i <= n; i++) if (!clear(x + (xx - x) * i / n, z + (zz - z) * i / n, pad)) return false;
  return true;
}
export function fence(p: Runner, w: Train) {
  if (p.id === w.state.holder && !w.state.out.includes(p.id) && w.state.started) {
    p.x += p.vx * TICK * .18; p.z += p.vz * TICK * .18;
  }
  p.x = Math.max(-4 + R, Math.min(4 - R, p.x));
  p.z = Math.max(-15 + R, Math.min(15 - R, p.z));
  for (const o of obstacles) {
    const dx = p.x - o.x, dz = p.z - o.z, ox = o.w / 2 + R - Math.abs(dx), oz = o.d / 2 + R - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) { p.x += (dx >= 0 ? 1 : -1) * ox; p.vx = 0; }
    else { p.z += (dz >= 0 ? 1 : -1) * oz; p.vz = 0; }
  }
}

// A fixed navigation graph: no hidden bot memory to lose when the host leaves.
const nodes: { x: number; z: number }[] = [];
for (let z = -14; z <= 14; z++) for (let x = -3; x <= 3; x++) if (clear(x, z, .38)) nodes.push({ x, z });
const edges = nodes.map((a) => nodes.flatMap((b, i) => hypot(a.x - b.x, a.z - b.z) <= 1.42 && sight(a.x, a.z, b.x, b.z, .35) ? [i] : []));
const routes = nodes.map((_, goal) => {
  const next = Array<number>(nodes.length).fill(-1), queue = [goal]; next[goal] = goal;
  for (let j = 0; j < queue.length; j++) for (const near of edges[queue[j]]) if (next[near] < 0) { next[near] = queue[j]; queue.push(near); }
  return next;
});
function nearest(p: { x: number; z: number }) {
  // Nearly always one of the few around you. Looking along a line is slow, so the others are asked only then.
  for (const reach of [1.5, Infinity]) {
    let best = -1, score = reach;
    nodes.forEach((n, i) => { const d = hypot(n.x - p.x, n.z - p.z); if (d < score && sight(p.x, p.z, n.x, n.z, .3)) { score = d; best = i; } });
    if (best >= 0) return best;
  }
  return 0;
}
function bot(p: Runner, w: Train) {
  if (!w.state.started || w.state.out.includes(p.id) || w.state.winner !== -1) return {};
  const live = w.players.filter((q) => q.here && !w.state.out.includes(q.id) && q.id !== p.id);
  const holder = w.players[w.state.holder];
  if (!live.length || !holder) return {};
  let target: { x: number; z: number };
  if (p.id === holder.id) target = live.reduce((a, b) => hypot(a.x - p.x, a.z - p.z) < hypot(b.x - p.x, b.z - p.z) ? a : b);
  else {
    let best = -Infinity;
    target = p;
    for (const n of nodes) {
      const score = hypot(n.x - holder.x, n.z - holder.z) - .23 * hypot(n.x - p.x, n.z - p.z);
      if (score >= best) { best = score; target = n; }
    }
  }
  if (!sight(p.x, p.z, target.x, target.z)) {
    const from = nearest(p), to = nearest(target), next = routes[to][from];
    target = next >= 0 && sight(p.x, p.z, nodes[next].x, nodes[next].z) ? nodes[next] : nodes[from];
  }
  const dx = target.x - p.x, dz = target.z - p.z, d = hypot(dx, dz);
  return { mx: d > .12 ? dx / d : 0, mz: d > .12 ? dz / d : 0, yaw: atan2(dx, dz), sprint: true };
}

export const parcel = walking<ParcelState, never, ParcelEvent>({
  create: () => ({ holder: -1, deadline: 0, safeUntil: 0, fuse: 20, turn: chance(840), out: [], winner: -1, started: false, passes: 0, burst: { x: 0, z: 0, at: -10 } }),
  bots: 4,
  spawn(p) { p.x = (p.id % 2 ? 1 : -1) * .7; p.z = (Math.floor(p.id / 2) - 1) * 3; },
  fence, bot,
  over: (w) => w.state.winner !== -1,
  step(w, events) {
    const s = w.state;
    if (s.winner !== -1 || w.clock < 3) return;
    const live = w.players.filter((p) => p.here && !s.out.includes(p.id));
    if (live.length < 2) { s.winner = live[0]?.id ?? -2; return; }
    const next = (list: Runner[]) => list[(s.turn + s.out.length) % list.length].id;
    if (!s.started) {
      s.started = true; s.fuse = Math.max(12, 60 / (live.length - 1));
      s.holder = next(live); s.deadline = w.clock + s.fuse; s.safeUntil = w.clock + 1;
    }
    if (!live.some((p) => p.id === s.holder)) { s.holder = next(live); s.safeUntil = w.clock + .8; }
    const holder = w.players[s.holder];
    // Expiry wins a tie with a touch on the same simulation tick.
    if (w.clock >= s.deadline) {
      s.out.push(holder.id); s.burst = { x: holder.x, z: holder.z, at: w.clock };
      events.push({ kind: 'burst', seat: holder.id });
      const left = live.filter((p) => p.id !== holder.id);
      if (left.length === 1) { s.winner = left[0].id; s.holder = -1; return; }
      s.holder = next(left); s.deadline = w.clock + s.fuse; s.safeUntil = w.clock + 1.5;
      return;
    }
    if (w.clock >= s.safeUntil) {
      const hit = live.find((p) => p.id !== holder.id && hypot(p.x - holder.x, p.z - holder.z) < .92 && Math.abs(p.y - holder.y) < 1.1 && sight(p.x, p.z, holder.x, holder.z, .05));
      if (hit) { s.holder = hit.id; s.safeUntil = w.clock + 1.05; s.passes++; events.push({ kind: 'pass', seat: hit.id }); }
    }
    const interval = s.deadline - w.clock < 5 ? .25 : 1;
    if (Math.floor(w.clock / interval) !== Math.floor((w.clock - TICK) / interval)) events.push({ kind: 'tick', seat: s.holder });
  },
});
// Prediction receives a body without its seat; the speed bonus uses the same identity as the host.
const predict = parcel.predict;
parcel.predict = (body, me, input, clock, world) => predict(Object.assign(body, { id: me.id }), me, input, clock, world);
parcel.returnAfter = 12;

import { atan2, hypot, sin } from '../../sim/exact';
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
export type ParcelEvent = { kind: 'pass' | 'burst' | 'tick' | 'curve' | 'whistle'; seat: number };
export interface Obstacle { x: number; z: number; w: number; d: number; kind: 'seat' | 'wall' }
/** Half as long as the carriage. */
export const END = 10.6;
export const obstacles: Obstacle[] = [
  ...[-8.4, -2, 2, 8.4].flatMap((z) => [-1, 1].map((side) => ({ x: side * 2.8, z, w: 1.8, d: 1.05, kind: 'seat' as const }))),
  ...[-5, 5].flatMap((z) => [-1, 1].map((side) => ({ x: side * 2.7, z, w: 2.6, d: .28, kind: 'wall' as const }))),
];
const R = .3;
/** How long the last bang is watched before the round is over. */
export const FINALE = 2.4;
/** A tunnel this often, and a whistle before it. */
export const WHISTLE = 26;

/** Every so often the line bends, first one way and then the other. When and which way first is another in every round. */
const EVERY = 11, BEND = 2.6;
function bend(clock: number, turn: number) {
  const c = clock + turn % 7 * .6;
  return { t: Math.max(0, c % EVERY - (EVERY - BEND)) / BEND, side: (Math.floor(c / EVERY) + turn) % 2 ? 1 : -1 };
}
/** -1 to 1, and 0 on the straight. */
export function curve(clock: number, turn: number): number {
  const { t, side } = bend(clock, turn);
  return t ? sin(t * Math.PI) * side : 0;
}
/** Mail trolleys roll across the aisle with each bend and stay where it left them. */
export const TROLLEY = .5;
export const trolleys = (clock: number, turn: number) => {
  const { t, side } = bend(clock, turn), k = Math.min(1, t * 1.5);
  const x = (k * k * (3 - 2 * k) * 2 - 1) * side * .85;
  return [{ x, z: -7.7 }, { x, z: 7.7 }];
};
export function clear(x: number, z: number, pad = R): boolean {
  return Math.abs(x) <= 4 - pad && Math.abs(z) <= END - pad && !obstacles.some((o) => Math.abs(x - o.x) < o.w / 2 + pad && Math.abs(z - o.z) < o.d / 2 + pad);
}
function sight(x: number, z: number, xx: number, zz: number, pad = R): boolean {
  const n = Math.ceil(hypot(xx - x, zz - z) / .18);
  for (let i = 1; i <= n; i++) if (!clear(x + (xx - x) * i / n, z + (zz - z) * i / n, pad)) return false;
  return true;
}
function apart(p: Runner, q: { x: number; z: number }, near: number, give: number) {
  const dx = p.x - q.x, dz = p.z - q.z, d = hypot(dx, dz);
  if (d >= near || d < .001) return;
  p.x += dx / d * (near - d) * give; p.z += dz / d * (near - d) * give;
}
export function fence(p: Runner, w: Train) {
  if (p.id === w.state.holder && !w.state.out.includes(p.id) && w.state.started) {
    p.x += p.vx * TICK * .18; p.z += p.vz * TICK * .18;
  }
  if (w.state.started && p.grounded) p.x += curve(w.clock, w.state.turn) * TICK * .9;
  // Nobody walks through a friend. Each gives way by half.
  for (const q of w.players) if (q.id !== p.id && q.here && Math.abs(q.y - p.y) < 1.2) apart(p, q, .7, .5);
  for (const t of trolleys(w.clock, w.state.turn)) if (p.y < .7) apart(p, t, TROLLEY + R, 1);
  p.x = Math.max(-4 + R, Math.min(4 - R, p.x));
  p.z = Math.max(-END + R, Math.min(END - R, p.z));
  for (const o of obstacles) {
    const dx = p.x - o.x, dz = p.z - o.z, ox = o.w / 2 + R - Math.abs(dx), oz = o.d / 2 + R - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) { p.x += (dx >= 0 ? 1 : -1) * ox; p.vx = 0; }
    else { p.z += (dz >= 0 ? 1 : -1) * oz; p.vz = 0; }
  }
}

// A fixed navigation graph: no hidden bot memory to lose when the host leaves.
const nodes: { x: number; z: number }[] = [];
for (let z = -10; z <= 10; z++) for (let x = -3; x <= 3; x++) if (clear(x, z, .38)) nodes.push({ x, z });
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
    // Where they like to hide is another place in every round, or the same seat would always win.
    for (const [i, n] of nodes.entries()) {
      const score = hypot(n.x - holder.x, n.z - holder.z) - .23 * hypot(n.x - p.x, n.z - p.z) + sin(i * 7.3 + p.id * 2.1 + w.state.turn * 1.7) * 1.1;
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
  over: (w) => w.state.winner !== -1 && w.clock >= w.state.burst.at + FINALE,
  step(w, events) {
    const s = w.state;
    if (Math.floor((w.clock - 3) / WHISTLE) !== Math.floor((w.clock - TICK - 3) / WHISTLE)) events.push({ kind: 'whistle', seat: -1 });
    if (curve(w.clock, s.turn) && !curve(w.clock - TICK, s.turn)) events.push({ kind: 'curve', seat: -1 });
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
      // Up to the ceiling with whoever held it. Everybody near is blown off their feet.
      for (const p of w.players) {
        const dx = p.x - holder.x, dz = p.z - holder.z, d = hypot(dx, dz) || 1, near = p === holder ? 0 : 1 - d / 4.5;
        if (!p.here || near < 0) continue;
        if (p !== holder) { p.vx += dx / d * 9 * near; p.vz += dz / d * 9 * near; }
        p.vy = p === holder ? 9.4 : 5.5 * near; p.grounded = false;
      }
      const left = live.filter((p) => p.id !== holder.id);
      if (left.length === 1) { s.winner = left[0].id; s.holder = -1; return; }
      s.holder = next(left); s.deadline = w.clock + s.fuse; s.safeUntil = w.clock + 1.5;
      return;
    }
    if (w.clock >= s.safeUntil) {
      const hit = live.find((p) => p.id !== holder.id && hypot(p.x - holder.x, p.z - holder.z) < .92 && Math.abs(p.y - holder.y) < 1.1 && sight(p.x, p.z, holder.x, holder.z, .05));
      if (hit) {
        // They bounce off each other: the one who has it now staggers back.
        const dx = hit.x - holder.x, dz = hit.z - holder.z, d = hypot(dx, dz) || 1;
        hit.vx = dx / d * 5; hit.vz = dz / d * 5; holder.vx = -dx / d * 4; holder.vz = -dz / d * 4;
        s.holder = hit.id; s.safeUntil = w.clock + 1.05; s.passes++; events.push({ kind: 'pass', seat: hit.id });
      }
    }
    const left = s.deadline - w.clock, interval = left < 2.5 ? .125 : left < 6 ? .25 : left < 11 ? .5 : 1;
    if (Math.floor(w.clock / interval) !== Math.floor((w.clock - TICK) / interval)) events.push({ kind: 'tick', seat: s.holder });
  },
});
// Prediction receives a body without its seat; the speed bonus uses the same identity as the host.
const predict = parcel.predict;
parcel.predict = (body, me, input, clock, world) => predict(Object.assign(body, { id: me.id }), me, input, clock, world);
parcel.returnAfter = 12;

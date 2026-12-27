import { walking, type Field, type Runner } from '../party/walking';

export const SIDE = 11, SIZE = 2.5, EDGE = SIDE * SIZE / 2;
export const FUSE = 106, COOLDOWN = 270, LAST = 64 * 60;
export const LAND = 72, FLIGHT = 36, RELOAD = 210;
const row = () => Array<number>(8).fill(0);
function create() {
  return {
    tick: 0, breaks: Array<number>(SIDE * SIDE).fill(0),
    owners: Array<number>(SIDE * SIDE).fill(-1), fell: row(), stomp: row(), aim: row(), thrown: row(), target: row(), goal: row().fill(-1),
    winner: -1, end: 0,
  };
}
export type World = Field<ReturnType<typeof create>>;
type Sound = { id: number; kind: 'stomp' | 'fall' | 'crack' | 'tick' | 'snap' | 'leaves' | 'splat' | 'toss' };
export const xOf = (i: number) => (i % SIDE + 0.5) * SIZE - EDGE;
export const zOf = (i: number) => (Math.floor(i / SIDE) + 0.5) * SIZE - EDGE;
export const pane = (p: { x: number; z: number }) =>
  Math.floor((p.x + EDGE) / SIZE) + SIDE * Math.floor((p.z + EDGE) / SIZE);
const distance = (p: Runner, q: Runner) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;

export function nearest(w: World, id: number) {
  const p = w.players[id];
  let best: Runner | undefined;
  for (const q of w.players) {
    if (q.here && !w.state.fell[q.id] && (!best || distance(p, q) < distance(p, best))) best = q;
  }
  return best;
}

function act(w: World, id: number, events: Sound[]) {
  const { state: s } = w;
  if (!s.fell[id]) return stomp(w, id, events);
  if (!w.players[id]?.here || s.end || s.tick - s.fell[id] < LAND ||
      (s.thrown[id] && s.tick - s.thrown[id] < RELOAD)) return;
  const q = nearest(w, id);
  if (!q) return;
  s.thrown[id] = s.tick;
  s.target[id] = pane(q);
  events.push({ id, kind: 'toss' });
}

function stomp({ players, state: s }: World, id: number, events: Sound[]) {
  const p = players[id];
  if (!p?.here || !p.grounded || s.fell[id] || s.end || s.tick < 90 || s.stomp[id] > s.tick) return;
  let near = 5 ** 2, target = -1;
  for (const q of players) {
    if (q === p || !q.here || s.fell[q.id] || !q.grounded) continue;
    const d = distance(p, q);
    if (d <= near) { near = d; target = pane(q); }
  }
  if (target < 0) return;
  s.stomp[id] = s.tick + COOLDOWN;
  s.aim[id] = target;
  s.owners[target] = id;
  s.breaks[target] = Math.min(s.breaks[target] || Infinity, s.tick + 25);
  events.push({ id, kind: 'stomp' });
}

// Pick one neighbour and commit to the crossing. Leave early if somebody stomps.
function bot(p: Runner, { state: s, players }: World) {
  const { id, x, z } = p, here = pane(p);
  if (s.fell[id] || s.end || s.tick < 90) return {};
  let goal = s.goal[id];
  if (goal < 0 || (goal !== here && s.breaks[goal]) || Math.hypot(xOf(goal) - x, zOf(goal) - z) < 0.25) {
    if (s.breaks[here] - s.tick > 50 + id * 4) return {};
    let best = -Infinity;
    goal = here;
    for (const d of [-1, 1, SIDE, -SIDE]) {
      const i = here + d;
      if (i < 0 || i >= SIDE * SIDE || Math.abs(xOf(i) - xOf(here)) > SIZE || s.breaks[i]) continue;
      const busy = players.some((q) => q !== p && q.here && !s.fell[q.id] && (pane(q) === i || s.goal[q.id] === i));
      const score = (s.tick * 17 + i * 53 + id * 31) % 97 - (busy ? 100 : 0);
      if (score > best) { goal = i; best = score; }
    }
    s.goal[id] = goal;
  }
  const dx = xOf(goal) - x, dz = zOf(goal) - z, length = Math.max(1, Math.hypot(dx, dz));
  return { mx: dx / length, mz: dz / length, sprint: true };
}

export const floor = walking<ReturnType<typeof create>, { k: 'stomp' }, Sound>({
  create, bots: 5, bot,
  spawn(p) {
    const i = [93, 27, 57, 63, 60, 24, 30, 96][p.id];
    p.x = xOf(i);
    p.z = zOf(i);
  },
  fence(p, { state }) {
    if (state.fell[p.id]) {
      p.x -= p.vx / 60;
      p.z -= p.vz / 60;
      p.y = -4.8 * Math.min(1, (state.tick - state.fell[p.id]) / LAND) ** 1.65;
      p.grounded = false;
      p.vx = p.vz = p.vy = 0;
      return;
    }
    const edge = EDGE - 0.12;
    p.x = Math.max(-edge, Math.min(edge, p.x));
    p.z = Math.max(-edge, Math.min(edge, p.z));
  },
  valid: (a) => a?.k === 'stomp',
  act: (w, id, _, events) => act(w, id, events),
  step(w, events) {
    const { players, state: s } = w;
    const now = ++s.tick;
    if (now < 90) return;
    for (let i = 0; i < s.breaks.length; i++) {
      const ring = Math.min(i % SIDE, SIDE - 1 - i % SIDE, Math.floor(i / SIDE), SIDE - 1 - Math.floor(i / SIDE));
      if (!s.breaks[i] && now === LAST + ring * 600) {
        s.breaks[i] = now + FUSE;
        s.owners[i] = -1;
      }
      const at = s.breaks[i];
      if (s.owners[i] >= 0 && (at - now === 70 || at - now === 35))
        events.push({ id: s.owners[i], kind: at - now === 70 ? 'snap' : 'crack' });
      if (at && now < LAST && now - at >= 300) s.breaks[i] = 0;
    }
    let left = 0, last = -1;
    for (const p of players) {
      const { id } = p;
      if (!p.here) continue;
      if (!s.fell[id] && !s.end && p.grounded) {
        const i = pane(p);
        if (!s.breaks[i]) {
          s.breaks[i] = now + FUSE;
          s.owners[i] = id;
          events.push({ id, kind: 'tick' });
        } else if (s.breaks[i] <= now) {
          s.fell[id] = now;
          p.at = id;
          events.push({ id, kind: 'fall' });
        }
        if (p.bot && now > 1800 && (now + 73 * id) % 257 === 0) stomp(w, id, events);
      }
      if (s.fell[id]) {
        const age = now - s.fell[id], descent = Math.min(1, age / LAND);
        p.y = -4.8 * descent ** 1.65;
        if (age === LAND) events.push({ id, kind: 'leaves' });
        if (s.thrown[id] && now - s.thrown[id] === FLIGHT) {
          const target = s.target[id];
          s.breaks[target] = Math.min(s.breaks[target] || Infinity, now + 25);
          events.push({ id, kind: 'splat' });
        }
        p.grounded = false;
        p.vx = p.vz = p.vy = 0;
      } else { left++; last = id; }
    }
    if (!s.end && (left <= 1 || now >= 180 * 60)) {
      s.winner = left === 1 ? last : -1;
      s.end = now + LAND + 65;
    }
  },
  over: ({ state: s }) => !!s.end && s.tick >= s.end,
});

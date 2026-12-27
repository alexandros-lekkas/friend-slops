import { walking, type Field, type Runner } from '../party/walking';

export const SIDE = 11, SIZE = 2.5, EDGE = SIDE * SIZE / 2;
export const FUSE = 106, SMASH = 30, COOLDOWN = 270, LAST = 64 * 60, RING = 600;
/** Ticks: falling, on your back, a tomato in the air, the next tomato, a beanstalk. */
export const LAND = 54, DAZED = 26, FLIGHT = 32, RELOAD = 130, CLIMB = 70;
/** The last beanstalk grows before this. After it the roof only empties. */
export const WITHER = LAST + 2 * RING;
export const BED = -5.36, FINISH = 190;
const REACH = 7;
const row = () => Array<number>(8).fill(0);
const panes = () => Array<number>(SIDE * SIDE).fill(-1);
function create() {
  return {
    tick: 0, breaks: Array<number>(SIDE * SIDE).fill(0),
    /** Who smashed this pane on purpose. */
    owners: panes(),
    /** When you fell, 0 on the roof, and through whose doing. */
    fell: row(), by: row().fill(-1),
    stomp: row(), aim: row(), thrown: row(), target: row(), goal: row().fill(-1),
    /** When your beanstalk began and the hole it goes through. */
    up: row(), to: row(),
    drops: row(), winner: -1, end: 0,
  };
}
export type World = Field<ReturnType<typeof create>>;
export type Sound = { id: number; kind: 'stomp' | 'fall' | 'crack' | 'tick' | 'snap' | 'leaves' | 'splat' | 'toss' | 'climb' | 'back' | 'win' | 'ring'; by?: number };
export const xOf = (i: number) => (i % SIDE + 0.5) * SIZE - EDGE;
export const zOf = (i: number) => (Math.floor(i / SIDE) + 0.5) * SIZE - EDGE;
const cell = (v: number) => Math.max(0, Math.min(SIDE - 1, Math.floor((v + EDGE) / SIZE)));
export const pane = (p: { x: number; z: number }) => cell(p.x) + SIDE * cell(p.z);
const ringOf = (i: number) => Math.min(i % SIDE, SIDE - 1 - i % SIDE, Math.floor(i / SIDE), SIDE - 1 - Math.floor(i / SIDE));
const distance = (p: { x: number; z: number }, q: { x: number; z: number }) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2;

/** The nearest friend still on the roof. */
export function nearest({ players, state: s }: World, id: number) {
  const p = players[id];
  let best: Runner | undefined;
  for (const q of players) {
    if (q !== p && q.here && !s.fell[q.id] && (!best || distance(p, q) < distance(p, best))) best = q;
  }
  return best;
}
/** Ready to do something on the roof or under it. */
export function ready({ players, state: s }: World, id: number) {
  const p = players[id];
  if (!p?.here || s.end || s.tick < 90) return false;
  if (!s.fell[id]) return p.grounded && s.stomp[id] <= s.tick;
  return !s.up[id] && s.tick - s.fell[id] >= LAND + DAZED && (!s.thrown[id] || s.tick - s.thrown[id] >= RELOAD);
}
/** The pane the button would hit now, or -1. A tomato leads a runner, or goes up in front of you. */
export function aimed(w: World, id: number) {
  const p = w.players[id], q = nearest(w, id), down = !!w.state.fell[id];
  if (!down) return q?.grounded && distance(p, q) <= 25 ? pane(q) : -1;
  if (q && distance(p, q) <= REACH ** 2) {
    const lead = (FLIGHT + 6) / 60;
    return pane({ x: q.x + q.vx * lead, z: q.z + q.vz * lead });
  }
  return pane({ x: p.x + Math.sin(p.yaw) * 3, z: p.z + Math.cos(p.yaw) * 3 });
}

function act(w: World, id: number, events: Sound[]) {
  const { state: s } = w;
  if (!ready(w, id)) return;
  const target = aimed(w, id);
  if (target < 0) return;
  if (s.fell[id]) {
    s.thrown[id] = s.tick;
    s.target[id] = target;
    events.push({ id, kind: 'toss' });
  } else {
    s.stomp[id] = s.tick + COOLDOWN;
    s.aim[id] = target;
    smash(w, target, id, SMASH);
    events.push({ id, kind: 'stomp' });
  }
}
function smash({ state: s }: World, i: number, id: number, fuse: number) {
  if (s.breaks[i] && s.breaks[i] <= s.tick) return;
  s.owners[i] = id;
  s.breaks[i] = Math.min(s.breaks[i] || Infinity, s.tick + fuse);
}

/** Whoever drops a friend from below goes up through the nearest hole. */
function grow(w: World, id: number, events: Sound[]) {
  const { state: s, players } = w, p = players[id];
  if (!p?.here || !s.fell[id] || s.up[id] || s.tick >= WITHER || s.tick - s.fell[id] < LAND) return;
  let best = -1, near = Infinity;
  for (let i = 0; i < s.breaks.length; i++) {
    if (s.tick > LAST && ringOf(i) <= (s.tick - LAST) / RING + 1) continue;
    if (s.up.some((at, q) => at && s.to[q] === i) || players.some((q) => q.here && !s.fell[q.id] && pane(q) === i)) continue;
    const open = s.breaks[i] && s.breaks[i] <= s.tick;
    const d = Math.sqrt(distance(p, { x: xOf(i), z: zOf(i) })) + (open ? 0 : 4);
    if (d < near) { near = d; best = i; }
  }
  if (best < 0) return;
  s.up[id] = s.tick;
  s.to[id] = best;
  events.push({ id, kind: 'climb' });
}

// Pick one neighbour and commit to the crossing. Leave early if somebody stomps.
export function bot(p: Runner, w: World) {
  const { state: s, players } = w;
  const { id, x, z } = p, here = pane(p);
  if (s.end || s.tick < 90) return {};
  if (s.fell[id]) {
    const q = nearest(w, id);
    if (!q || distance(p, q) < 6) return {};
    const far = Math.sqrt(distance(p, q));
    return { mx: (q.x - x) / far, mz: (q.z - z) / far, sprint: far > 5 };
  }
  // Most of the time they see a tomato coming.
  const danger = (i: number) => s.thrown.some((at, q) => at && s.target[q] === i && s.tick - at > 9 && s.tick - at < FLIGHT + 2 && (at * 7 + id * 3) % 10 < 7);
  let goal = s.goal[id];
  if (danger(here) && goal === here || goal >= 0 && danger(goal)) goal = -1;
  if (goal < 0 || (goal !== here && s.breaks[goal]) || Math.hypot(xOf(goal) - x, zOf(goal) - z) < 0.25) {
    if (s.breaks[here] - s.tick > 50 + id * 4 && !danger(here)) return {};
    let best = -Infinity;
    goal = here;
    for (const d of [-1, 1, SIDE, -SIDE]) {
      const i = here + d;
      if (i < 0 || i >= SIDE * SIDE || Math.abs(xOf(i) - xOf(here)) > SIZE || s.breaks[i] || danger(i)) continue;
      const busy = players.some((q) => q !== p && q.here && !s.fell[q.id] && (pane(q) === i || s.goal[q.id] === i));
      const free = [-1, 1, SIDE, -SIDE].filter((e) => i + e >= 0 && i + e < SIDE * SIDE && Math.abs(xOf(i + e) - xOf(i)) <= SIZE && !s.breaks[i + e]).length;
      const score = free * 40 + (s.tick * 17 + i * 53 + id * 31) % 97 - (busy ? 100 : 0);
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
  fence(p, { state: s }) {
    const fell = s.fell[p.id];
    if (fell) {
      const age = s.tick - fell, up = s.up[p.id];
      p.grounded = true;
      p.vy = 0;
      if (up || age < LAND + DAZED) {
        p.x -= p.vx / 60;
        p.z -= p.vz / 60;
        p.vx = p.vz = 0;
        p.y = BED * Math.min(1, age / LAND) ** 1.7;
        if (!up) return;
        const t = Math.min(1, (s.tick - up) / CLIMB), i = s.to[p.id];
        p.x += (xOf(i) - p.x) * 0.12;
        p.z += (zOf(i) - p.z) * 0.12;
        p.y = BED * (1 - t * t * (3 - 2 * t));
        return;
      }
      p.y = BED;
      const wide = EDGE - 1;
      p.x = Math.max(-wide, Math.min(wide, p.x));
      p.z = Math.max(-wide, p.z);
      // Room for the camera between you and the wall.
      if (p.z > EDGE - 5.4) p.z = Math.max(EDGE - 5.4, p.z - 0.13);
      return;
    }
    if (s.end && s.winner === p.id) {
      p.x -= p.vx / 60;
      p.z -= p.vz / 60;
      p.vx = p.vz = 0;
      p.yaw = 0;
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
    if (now < 90 || s.end) return;
    for (let i = 0; i < s.breaks.length; i++) {
      if (!s.breaks[i] && now === LAST + ringOf(i) * RING) s.breaks[i] = now + FUSE;
      if (s.breaks[i] && now < LAST && now - s.breaks[i] >= 300) {
        s.breaks[i] = 0;
        s.owners[i] = -1;
      }
    }
    if (now >= LAST && now < LAST + RING * 5 && (now - LAST) % RING === 0) events.push({ id: -1, kind: 'ring' });
    let left = 0, last = -1;
    for (const p of players) {
      const { id } = p;
      if (!p.here) continue;
      if (!s.fell[id] && p.grounded) {
        const i = pane(p), rest = s.breaks[i] - now;
        if (!s.breaks[i]) {
          s.breaks[i] = now + FUSE;
          events.push({ id, kind: 'tick' });
        } else if (rest <= 0) {
          const by = s.owners[i];
          s.fell[id] = now;
          s.up[id] = 0;
          s.by[id] = by !== id ? by : -1;
          events.push({ id, kind: 'fall', by: s.by[id] });
          if (s.by[id] >= 0) {
            s.drops[by]++;
            grow(w, by, events);
          }
        } else if (rest === 70 || rest === 35) events.push({ id, kind: rest === 70 ? 'snap' : 'crack' });
      }
      if (s.thrown[id] && now - s.thrown[id] === FLIGHT) {
        smash(w, s.target[id], id, 8);
        events.push({ id, kind: 'splat' });
      }
      if (s.fell[id] && now - s.fell[id] === LAND) events.push({ id, kind: 'leaves' });
      if (s.up[id]) {
        // Whatever was left of the pane goes when a beanstalk comes.
        s.breaks[s.to[id]] = now - 1;
        if (now - s.up[id] >= CLIMB) {
          s.breaks[s.to[id]] = s.fell[id] = s.up[id] = s.thrown[id] = 0;
          s.owners[s.to[id]] = s.by[id] = s.goal[id] = -1;
          p.y = 0;
          events.push({ id, kind: 'back' });
        }
      }
      // Bots take their time, each their own.
      if (p.bot && now > 600 && (now + 73 * id) % (s.fell[id] ? 263 : 211) === 0 && (s.fell[id] || aimed(w, id) >= 0)) act(w, id, events);
    }
    for (const p of players) if (p.here && (!s.fell[p.id] || s.up[p.id])) { left++; last = p.id; }
    if (left > 1 && now < 180 * 60 || left === 1 && s.up[last]) return;
    // The last one to fall was the last one standing.
    if (!left) {
      const late = Math.max(...players.map((p) => p.here ? s.fell[p.id] : 0)), tied = players.filter((p) => p.here && s.fell[p.id] === late);
      last = tied.length === 1 ? tied[0].id : -1;
    }
    s.winner = left > 1 ? -1 : last;
    // Nobody wins on thin air.
    if (left && s.winner >= 0) s.breaks[pane(players[s.winner])] = 0;
    s.end = now + FINISH;
    events.push({ id: s.winner, kind: 'win' });
  },
  over: ({ state: s }) => !!s.end && s.tick >= s.end,
});

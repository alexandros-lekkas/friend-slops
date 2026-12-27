import { clamp, cos, hypot, sin } from '../../sim/exact';
import { slide, TICK } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

export const duration = 90;
export const bases = [{ x: 0, z: 11 }, { x: 0, z: -11 }];
export const team = (id: number) => id % 2;
type Point = { x: number; z: number };
type Wall = Point & { hp: number; until: number };
type Shot = Point & { dx: number; dz: number; owner: number; roll: boolean; travel: number; height: number };
type Coat = { hits: number; ready: number; shield: number; ice?: Point };
type State = {
  score: number[]; owner: number[]; coats: Coat[]; walls: Wall[]; shots: Shot[];
  powder: (Point & { time: number; big: boolean })[];
};
export type Rink = Field<State>;
type Move = 'throw' | 'roll' | 'wall';
type Action = { k: Move };
type Sound = 'throw' | 'hit' | 'free' | 'steal' | 'score' | 'pack';
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z);
export const radius = (s: Shot) => s.roll ? Math.min(0.87, 0.3 + s.travel * 0.053) : 0.18;
export const height = (s: Shot) => s.roll ? radius(s) : 1 + 0.003 * s.travel * (14 - s.travel) + s.height * Math.max(0, 1 - s.travel / 10);

function burst(w: Rink, at: Point, big = true) {
  w.state.powder.push({ x: at.x, z: at.z, time: w.clock, big });
}

function free(w: Rink, p: Runner, events: Sound[]) {
  Object.assign(w.state.coats[p.id], { hits: 0, ice: undefined, shield: w.clock + 2 });
  burst(w, p);
  events.push('free');
}

// A frozen friend is a target too. Throwing favours the direction of travel.
function aim(w: Rink, p: Runner) {
  let dx = sin(p.yaw), dz = cos(p.yaw), best = Infinity;
  const facingX = dx, facingZ = dz;
  for (const q of w.players) {
    const rescue = team(q.id) === team(p.id);
    if (!q.here || rescue !== !!w.state.coats[q.id].ice) continue;
    const d = distance(q, p);
    if (d > 19) continue;
    const dot = ((q.x - p.x) * facingX + (q.z - p.z) * facingZ) / (d || 1);
    if (!p.bot && d > 2.5 && dot < 0.22) continue;
    const cost = d + (1 - dot) * 4 - (rescue ? 6 : 0);
    if (cost >= best) continue;
    best = cost;
    const x = q.x - p.x + q.vx * d / 21, z = q.z - p.z + q.vz * d / 21;
    const length = hypot(x, z);
    if (length) { dx = x / length; dz = z / length; }
  }
  return { dx, dz };
}

function act(w: Rink, id: number, action: Move, events: Sound[]) {
  const p = w.players[id], { walls, shots, coats } = w.state, coat = coats[id];
  if (!p?.here || coat.ice || coat.ready > w.clock) return;
  if (action === 'wall') {
    const dx = sin(p.yaw), dz = cos(p.yaw);
    for (const side of [-1, 0, 1]) {
      const at = { x: p.x + dx * 1.8 + dz * side, z: p.z + dz * 1.8 - dx * side };
      if (Math.abs(at.x) > 9 || Math.abs(at.z) > 13 || bases.some(b => distance(b, at) < 2.6)
        || w.players.some(q => q.here && distance(q, at) < 1.1)) continue;
      const old = walls.find(b => distance(b, at) < 0.89);
      if (old) Object.assign(old, { hp: 3, until: w.clock + 12 });
      else walls.push({ ...at, hp: 3, until: w.clock + 12 });
      burst(w, at, false);
    }
    if (walls.length > 48) walls.splice(0, walls.length - 48);
    events.push('pack');
    coat.ready = w.clock + 1.25;
  } else {
    const roll = action === 'roll';
    shots.push({ x: p.x, z: p.z, ...aim(w, p), owner: id, travel: 0, roll, height: p.y });
    coat.ready = w.clock + (roll ? 1.7 : 0.55) + (p.bot ? 0.75 : 0);
    events.push('throw');
  }
}

function advance(w: Rink, s: Shot, events: Sound[]) {
  const { coats, walls, owner } = w.state;
  const step = (s.roll ? 9 : 18) * TICK;
  s.x += s.dx * step;
  s.z += s.dz * step;
  s.travel += step;
  const r = radius(s);
  if (Math.abs(s.x) > 10 || Math.abs(s.z) > 14 || s.travel > (s.roll ? 26 : 22)) return false;
  for (const b of walls) {
    if (!b.hp || distance(s, b) > r + 0.63 || height(s) - r > 0.6 * b.hp) continue;
    b.hp = Math.max(0, b.hp - (s.roll ? 3 : 1));
    events.push('pack');
    return false;
  }
  for (const q of w.players) {
    const c = coats[q.id];
    if (!q.here || distance(s, q) > r + 0.47 || q.y > height(s) + r || height(s) - r > q.y + 1.7) continue;
    if (team(q.id) === team(s.owner)) {
      if (!c.ice || q.id === s.owner) continue;
      free(w, q, events);
    } else {
      if (c.ice || c.shield > w.clock) continue;
      c.hits++;
      c.shield = w.clock + 0.32;
      events.push('hit');
      if (c.hits === 3) {
        c.ice = { x: q.x, z: q.z };
        q.vx = q.vy = q.vz = q.y = 0;
        if (owner[team(s.owner)] === q.id) owner[team(s.owner)] = -1;
      } else {
        q.vx += s.dx * (s.roll ? 13 : 4);
        q.vz += s.dz * (s.roll ? 13 : 4);
      }
    }
    return false;
  }
  return true;
}

export const snow = walking<State, Action, Sound>({
  create: () => ({ coats: [], walls: [], shots: [], powder: [], score: [0, 0], owner: [-1, -1] }),
  bots: 6,
  spawn(p, w) {
    const t = team(p.id);
    p.z = bases[t].z * 0.75;
    p.x = [-2, 2, 0, 4][Math.floor(p.id / 2)];
    p.yaw = t ? 0 : Math.PI;
    w.state.coats[p.id] = { hits: 0, ready: 0, shield: 0 };
  },
  valid: a => a?.k === 'roll' || a?.k === 'throw' || a?.k === 'wall',
  act: (w, id, a, events) => act(w, id, a.k, events),
  fence(p, { state }) {
    const ice = state.coats[p.id].ice;
    if (ice) {
      Object.assign(p, ice, { vx: 0, vy: 0, vz: 0, y: 0, grounded: true });
      return;
    }
    for (const b of state.walls) {
      const d = distance(b, p);
      if (d >= 1 || !d || p.y > b.hp * 0.57) continue;
      const nx = (p.x - b.x) / d, nz = (p.z - b.z) / d;
      p.x = b.x + nx; p.z = b.z + nz;
      slide(p, nx, nz);
    }
    p.x = clamp(p.x, -9.6, 9.6);
    p.z = clamp(p.z, -13.6, 13.6);
  },
  bot(p, w) {
    const { owner, coats } = w.state, t = team(p.id), lane = p.id < 2 ? -1 : 1;
    const friend = w.players.find(q => q.here && team(q.id) === t && coats[q.id].ice);
    const carrying = owner[1 - t] === p.id;
    const guard = p.id >= 4 && !carrying;
    const goal = carrying ? bases[t] : friend ?? w.players[owner[t]] ?? (guard ? { x: 4 * sin(w.clock), z: bases[t].z * 0.65 } : bases[1 - t]);
    const x = goal.x - p.x + (guard || friend ? 0 : lane * Math.min(5, Math.abs(goal.z - p.z) * 0.48));
    const z = goal.z - p.z, d = hypot(x, z) || 1;
    return { mx: x / d, mz: z / d, jump: p.speed < 0.7 && p.grounded };
  },
  step(w, events) {
    const { state, clock, players } = w, { coats, owner, score } = state;
    state.powder = state.powder.filter(b => clock - b.time < 0.55);
    state.walls = state.walls.filter(b => b.until > clock);
    for (const [t, seat] of owner.entries()) if (!players[seat]?.here) owner[t] = -1;
    for (const p of players) {
      const t = team(p.id), c = coats[p.id];
      if (!p.here) continue;
      if (c.ice) {
        // A wipe would leave nobody to rescue the team. The first to thaw can free the rest.
        if (players.some(q => q.here && team(q.id) === t && !coats[q.id].ice && distance(q, p) < 1.35)
          || (clock > c.shield + 3 && !players.some(q => q.here && team(q.id) === t && !coats[q.id].ice))) free(w, p, events);
        continue;
      }
      if (p.bot && c.ready <= clock) {
        const move = Math.floor(clock + p.id * 2);
        if (state.walls.some(b => distance(b, p) < 1.2)) act(w, p.id, 'roll', events);
        else if (p.id >= 4 && move % 9 === 0) act(w, p.id, 'wall', events);
        else if (players.some(q => q.here && team(q.id) !== t && distance(q, p) < 13)
          || players.some(q => team(q.id) === t && coats[q.id].ice)) act(w, p.id, move % 4 ? 'throw' : 'roll', events);
      }
      if (owner[1 - t] < 0 && distance(p, bases[1 - t]) < 1.75) {
        owner[1 - t] = p.id;
        events.push('steal');
      } else if (owner[1 - t] === p.id && distance(p, bases[t]) < 1.75) {
        owner[1 - t] = -1;
        score[t]++;
        burst(w, p);
        events.push('score');
      }
    }
    state.shots = state.shots.filter(s => {
      if (advance(w, s, events)) return true;
      burst(w, s, s.roll);
      return false;
    });
    state.walls = state.walls.filter(b => b.hp > 0);
  },
  over: w => w.clock >= duration,
});

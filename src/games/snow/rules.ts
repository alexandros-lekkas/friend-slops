import { clamp, cos, hypot, sin } from '../../sim/exact';
import { JUMP, slide } from '../../sim/stride';
import { around, goTo, imperfect, personality } from '../party/bots';
import { walking, type Field, type Runner } from '../party/walking';

export const duration = 90;
export const bases = [{ x: 0, z: 11 }, { x: 0, z: -11 }];
export const FIRE = { x: 0, z: 0, radius: 1.15, warm: 2.6 };
export const PONDS = [{ x: 6.1, z: 3.1 }, { x: -6.1, z: -3.1 }];
/** Half as wide and half as long as the ice is. */
export const POND = [2.7, 3.5];
export const team = (id: number) => id % 2;
type Point = { x: number; z: number };
type Wall = Point & { hp: number; made: number; until: number };
/** Where it started, which way and when. Everything else follows from the clock, for host and guest alike. */
export type Shot = Point & { id: number; dx: number; dz: number; owner: number; roll: boolean; born: number; lift: number };
/** `ice`: since when they are a snowman. `ride`: the ball they are stuck in. 0 is neither. */
export type Coat = { hits: number; ready: number; roll: number; shield: number; threw: number; ice: number; ride: number };
/** On its snowman while `until` is 0 and nobody has it. Otherwise it lies in the snow until then. */
type Hat = Point & { by: number; until: number };
type State = { score: number[]; hats: Hat[]; coats: Coat[]; walls: Wall[]; shots: Shot[]; next: number };
export type Rink = Field<State>;
type Move = 'throw' | 'roll' | 'wall';
type Action = { k: Move };
export type Happening = 'throw' | 'roll' | 'hit' | 'freeze' | 'free' | 'scoop' | 'burst' | 'puff' | 'melt' | 'drop' | 'back' | 'steal' | 'score' | 'pack';
export type News = Point & { k: Happening; id: number; y?: number };

const ROLL = 9, THROW = 18, HOP = 2, LOOSE = 7, THAW = 8;
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z);
export const travel = (s: Shot, clock: number) => Math.max(0, clock - s.born) * (s.roll ? ROLL : THROW);
export const radius = (s: Shot, clock: number) => s.roll ? Math.min(0.98, 0.32 + travel(s, clock) * 0.075) : 0.18;
export const height = (s: Shot, clock: number) => {
  if (s.roll) return radius(s, clock);
  const far = travel(s, clock);
  return 1 + 0.003 * far * (14 - far) + s.lift * Math.max(0, 1 - far / 10);
};
export const spot = (s: Shot, clock: number): Point => {
  const far = travel(s, clock);
  return { x: s.x + s.dx * far, z: s.z + s.dz * far };
};
export const onPond = (p: Point) => PONDS.some(o => ((p.x - o.x) / POND[0]) ** 2 + ((p.z - o.z) / POND[1]) ** 2 < 1);

function tell(events: News[], k: Happening, at: Point, id = -1, y?: number) {
  events.push({ k, x: at.x, z: at.z, id, ...(y !== undefined && { y }) });
}

/** Two broken arcs of snow before each snowman, and a stub on each side of the field. */
function forts(): Wall[] {
  return [1, -1].flatMap(end => [[-4.1, 6.6], [-3.1, 6.1], [-2.1, 5.9], [2.1, 5.9], [3.1, 6.1], [4.1, 6.6], [-7.7, 4.4], [-6.7, 4.4]]
    .map(([x, z]) => ({ x: x * end, z: z * end, hp: 3, made: -1, until: 999 })));
}

function lose(w: Rink, p: Runner, events: News[]) {
  for (const hat of w.state.hats) if (hat.by === p.id) {
    Object.assign(hat, { by: -1, x: clamp(p.x, -9.2, 9.2), z: clamp(p.z, -13.2, 13.2), until: w.clock + LOOSE });
    tell(events, 'drop', p, p.id);
  }
}

function freeze(w: Rink, p: Runner, events: News[]) {
  Object.assign(w.state.coats[p.id], { hits: 3, ice: w.clock });
  lose(w, p, events);
  tell(events, 'freeze', p, p.id);
}

function free(w: Rink, p: Runner, events: News[]) {
  Object.assign(w.state.coats[p.id], { hits: 0, ice: 0, shield: w.clock + 1.6 });
  tell(events, 'free', p, p.id);
}

/** Throwing favours whoever is ahead: a snowman of your own to break out, or somebody of theirs. A rolling ball mostly goes where you look. */
function aim(w: Rink, p: Runner, roll: boolean) {
  const facingX = sin(p.yaw), facingZ = cos(p.yaw), cone = roll ? 0.8 : 0.3;
  let dx = facingX, dz = facingZ, best = Infinity;
  for (const q of w.players) {
    const coat = w.state.coats[q.id], rescue = team(q.id) === team(p.id);
    if (!q.here || q === p || coat.ride || rescue !== !!coat.ice) continue;
    const d = distance(q, p);
    if (d > 19) continue;
    const dot = ((q.x - p.x) * facingX + (q.z - p.z) * facingZ) / (d || 1);
    if (!p.bot && (d > 2.5 || roll) && dot < cone) continue;
    const cost = d + (1 - dot) * 9 - (rescue ? 4 : 0);
    if (cost >= best) continue;
    best = cost;
    const late = d / (roll ? ROLL : THROW);
    const x = q.x - p.x + q.vx * late, z = q.z - p.z + q.vz * late, length = hypot(x, z);
    if (length) { dx = x / length; dz = z / length; }
  }
  // Bots miss like people do.
  const off = p.bot ? 0.17 * sin(w.clock * 5.3 + p.id * 9) : 0;
  return { dx: dx * cos(off) + dz * sin(off), dz: dz * cos(off) - dx * sin(off) };
}

function act(w: Rink, id: number, action: Move, events: News[]) {
  const p = w.players[id], { walls, shots, coats } = w.state, coat = coats[id];
  if (!p?.here || coat.ice || coat.ride || coat.ready > w.clock || (action === 'roll' && coat.roll > w.clock)) return;
  if (action === 'wall') {
    const dx = sin(p.yaw), dz = cos(p.yaw);
    for (const side of [-1, 0, 1]) {
      const at = { x: p.x + dx * 1.8 + dz * side, z: p.z + dz * 1.8 - dx * side };
      if (Math.abs(at.x) > 9 || Math.abs(at.z) > 13 || distance(at, FIRE) < 2.4 || bases.some(b => distance(b, at) < 2.6)
        || w.players.some(q => q.here && distance(q, at) < 1.1)) continue;
      const old = walls.find(b => distance(b, at) < 0.89);
      if (old) old.hp = 3;
      else walls.push({ ...at, hp: 3, made: w.clock, until: w.clock + 14 });
      tell(events, 'pack', at, id);
    }
    if (walls.length > 48) walls.splice(16, walls.length - 48);
    coat.ready = w.clock + 1.1;
    return;
  }
  const roll = action === 'roll', { dx, dz } = aim(w, p, roll), ahead = roll ? 0.75 : 0.35;
  shots.push({ id: w.state.next++, x: p.x + dx * ahead, z: p.z + dz * ahead, dx, dz, owner: id, roll, born: w.clock, lift: p.y });
  coat.ready = w.clock + (roll ? 0.8 : 0.5) + (p.bot ? 0.9 : 0);
  if (roll) coat.roll = w.clock + (p.bot ? 8 : 3.5);
  coat.threw = w.clock;
  tell(events, roll ? 'roll' : 'throw', p, id);
}

/** Everybody inside flies out: friends quite well, the others as snowmen. */
function burst(w: Rink, s: Shot, at: Point, events: News[], melted = false) {
  tell(events, melted ? 'melt' : s.roll ? 'burst' : 'puff', at, s.owner, height(s, w.clock));
  for (const q of w.players) {
    const c = w.state.coats[q.id];
    if (!s.roll || c.ride !== s.id) continue;
    c.ride = 0;
    Object.assign(q, { x: clamp(at.x, -9.4, 9.4), z: clamp(at.z, -13.4, 13.4), vx: s.dx * -2, vz: s.dz * -2, y: 0.05, vy: JUMP - 1, grounded: false });
    if (melted || team(q.id) === team(s.owner)) free(w, q, events);
    else freeze(w, q, events);
  }
}

/** False once it is gone. */
function advance(w: Rink, s: Shot, events: News[]) {
  const { coats, walls } = w.state, { clock } = w;
  const at = spot(s, clock), r = radius(s, clock), high = height(s, clock), far = travel(s, clock);
  const end = (melted = false) => { burst(w, s, at, events, melted); return false; };
  if (distance(at, FIRE) < 0.8 + r * 0.6) return end(true);
  if (Math.abs(at.x) > 10.1 - r || Math.abs(at.z) > 14.1 - r || far > (s.roll ? 27 : 22)) return end();
  if (s.roll && far > 1 && bases.some(b => distance(b, at) < 0.7 + r)) return end();
  for (const b of walls) {
    if (!b.hp || distance(at, b) > r + (s.roll ? 0.4 : 0.55) || high - r > 0.5 * b.hp) continue;
    b.hp = Math.max(0, b.hp - (s.roll ? 3 : 1));
    tell(events, 'pack', b, s.owner);
    // A big one goes on through.
    if (!s.roll || r < 0.55) return end();
  }
  for (const q of w.players) {
    const c = coats[q.id], ours = team(q.id) === team(s.owner);
    if (!q.here || q.id === s.owner || c.ride || distance(at, q) > r + 0.42 || q.y > high + r || high - r > q.y + 1.7) continue;
    if (s.roll) {
      if (c.shield > clock) continue;
      c.ride = s.id;
      if (!ours) lose(w, q, events);
      tell(events, 'scoop', q, q.id);
      continue;
    }
    if (ours) {
      if (!c.ice) continue;
      free(w, q, events);
      return end();
    }
    if (c.ice || c.shield > clock) continue;
    c.hits++;
    c.shield = clock + 0.32;
    tell(events, 'hit', q, q.id, high);
    q.vx += s.dx * 4.5;
    q.vz += s.dz * 4.5;
    if (c.hits === 3) freeze(w, q, events);
    return end();
  }
  return true;
}

function push(p: Runner, o: Point, reach: number) {
  const d = distance(o, p);
  if (d >= reach || !d) return;
  const nx = (p.x - o.x) / d, nz = (p.z - o.z) / d;
  p.x = o.x + nx * reach;
  p.z = o.z + nz * reach;
  slide(p, nx, nz);
}

export const snow = walking<State, Action, News>({
  create: () => ({ coats: [], walls: forts(), shots: [], score: [0, 0], next: 1, hats: bases.map(b => ({ ...b, by: -1, until: 0 })) }),
  bots: 6,
  spawn(p, w) {
    const t = team(p.id);
    p.z = bases[t].z * 0.75;
    p.x = [-2, 2, 0, 4][Math.floor(p.id / 2)];
    p.yaw = t ? 0 : Math.PI;
    w.state.coats[p.id] = { hits: 0, ready: 0, roll: 0, shield: 0, threw: -9, ice: 0, ride: 0 };
  },
  valid: a => a?.k === 'roll' || a?.k === 'throw' || a?.k === 'wall',
  act: (w, id, a, events) => act(w, id, a.k, events),
  fence(p, { state, clock }) {
    const coat = state.coats[p.id], ball = coat.ride ? state.shots.find(s => s.id === coat.ride) : undefined;
    if (ball) {
      Object.assign(p, spot(ball, clock), { vx: ball.dx * ROLL, vy: 0, vz: ball.dz * ROLL, y: 0, grounded: true });
      return;
    }
    const speed = hypot(p.vx, p.vz);
    if (coat.ice && p.grounded && speed > HOP) {
      p.vx *= HOP / speed;
      p.vz *= HOP / speed;
    } else if (!coat.ice && p.y < 0.05 && speed > 2.5 && speed < 9 && onPond(p)) {
      // Feet pull half a metre a second in every tick. This gives most of it back, whichever way one was going.
      p.vx *= 1 + 0.5 / speed;
      p.vz *= 1 + 0.5 / speed;
    }
    push(p, FIRE, FIRE.radius);
    for (const b of bases) push(p, b, 0.85);
    for (const b of state.walls) if (p.y <= b.hp * 0.47) push(p, b, 1);
    p.x = clamp(p.x, -9.6, 9.6);
    p.z = clamp(p.z, -13.6, 13.6);
  },
  bot(p, w) {
    const { hats, coats, walls } = w.state, t = team(p.id), who = personality(p.id, 'medium');
    const own = hats[t], theirs = hats[1 - t], carrying = theirs.by === p.id;
    const friend = w.players.find(q => q.here && team(q.id) === t && coats[q.id].ice);
    if (coats[p.id].ice) return goTo(p, FIRE, 1.6);
    const guard = p.id >= 4 && !carrying, thief = own.by >= 0 ? w.players[own.by] : own.until ? own : undefined;
    let goal: Point = carrying ? bases[t] : coats[p.id].hits === 2 && p.id % 3 ? FIRE
      : thief && (guard || p.id % 4 < 2) ? thief : friend ?? (guard ? { x: 4 * sin(w.clock), z: bases[t].z * 0.68 } : theirs.until ? theirs : bases[1 - t]);
    // Out to one side first, or everybody meets at the fire.
    if (goal === bases[t] || goal === bases[1 - t]) goal = { x: (p.id % 4 < 2 ? -1 : 1) * Math.min(5, Math.abs(goal.z - p.z) * 0.45), z: goal.z };
    const blocks = [{ ...FIRE, radius: 1.3 }, ...walls.map(b => ({ ...b, radius: 1 }))];
    const keys = around(p, goal, blocks, 0.25, p.id % 4 < 2 ? 1 : -1);
    return imperfect({ ...keys, sprint: carrying || goal === thief, jump: p.speed < 0.7 && p.grounded }, w.clock, who);
  },
  step(w, events) {
    const { state, clock, players } = w, { coats, hats, score } = state;
    state.walls = state.walls.filter(b => b.until > clock);
    state.shots = state.shots.filter(s => advance(w, s, events));
    state.walls = state.walls.filter(b => b.hp > 0);
    for (const [t, hat] of hats.entries()) {
      if ((hat.by >= 0 && !players[hat.by]?.here) || (hat.by < 0 && hat.until && hat.until <= clock)) {
        Object.assign(hat, { ...bases[t], by: -1, until: 0 });
        tell(events, 'back', bases[t]);
      }
    }
    for (const p of players) {
      const t = team(p.id), c = coats[p.id];
      if (!p.here || c.ride) continue;
      if (c.ice) {
        if (clock > c.ice + THAW || distance(p, FIRE) < FIRE.warm
          || (clock > c.ice + 0.5 && players.some(q => q !== p && q.here && team(q.id) === t && !coats[q.id].ice && !coats[q.id].ride && distance(q, p) < 1.3))) free(w, p, events);
        continue;
      }
      if (c.hits && distance(p, FIRE) < FIRE.warm) {
        c.hits = 0;
        tell(events, 'melt', p, p.id);
      }
      if (p.bot && c.ready <= clock) {
        const move = Math.floor(clock + p.id * 2), close = players.some(q => q.here && team(q.id) !== t && !coats[q.id].ice && distance(q, p) < 11);
        if (state.walls.some(b => distance(b, p) < 1.15) && p.speed < 1) act(w, p.id, 'roll', events);
        else if (p.id >= 4 && move % 11 === 0) act(w, p.id, 'wall', events);
        else if (close || players.some(q => q !== p && q.here && team(q.id) === t && coats[q.id].ice && distance(q, p) < 11)) act(w, p.id, close && c.roll <= clock && move % 3 === 0 ? 'roll' : 'throw', events);
      }
      const own = hats[t], theirs = hats[1 - t];
      if (own.by < 0 && own.until && distance(p, own) < 1.1) {
        Object.assign(own, { ...bases[t], until: 0 });
        tell(events, 'back', p, p.id);
      }
      if (theirs.by < 0 && distance(p, theirs) < (theirs.until ? 1.1 : 1.75)) {
        Object.assign(theirs, { by: p.id, until: 0 });
        tell(events, 'steal', p, p.id);
      } else if (theirs.by === p.id && distance(p, bases[t]) < 1.75) {
        Object.assign(theirs, { ...bases[1 - t], by: -1, until: 0 });
        score[t]++;
        tell(events, 'score', bases[t], p.id);
      }
    }
  },
  over: w => w.clock >= duration,
});

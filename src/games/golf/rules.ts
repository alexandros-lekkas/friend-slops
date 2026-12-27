import { clamp, cos, hypot, sin } from '../../sim/exact';
import { TICK, walker } from '../../sim/stride';
import type { Input } from '../party/types';
import { chance, walking, type Field, type Runner } from '../party/walking';

export const WIDTH = 5, LENGTH = 7.5, RADIUS = 0.25, CUP = 0.46, DRAG = 3.8, POWER = 12, LIMIT = 42;
/** Once every friend is in, the bots have this long to finish. */
const HURRY = 7;
/** Where one stands to putt, from the ball. */
const STANCE = [-0.6, 0.95];
/** Round, and only solid while it has a radius: what hangs high enough lets a ball pass below. */
export interface Bumper { x: number; z: number; r: number }
interface Hole { x: number; z: number; bumpers(time: number): Bumper[] }
const post = (x: number, z: number, r: number): Bumper => ({ x, z, r });

/** How each silly thing moves. The rules and the picture both ask here, so what you see is what the ball hits. */
export const WHEEL = { z: -1, hub: 3, reach: 2.45, cars: 6, turn: (t: number) => t * 0.9 };
export const MILL = { z: -1.3, front: 0.15, hub: 2.2, reach: 1.95, turn: (t: number) => t * 1.2 };
export const WHALE = { z: -0.7, x: (t: number) => sin(t * 0.95) * 2.75 };
export const CUPS = { z: -0.9, reach: 2.35, size: 0.88, turn: (t: number) => t * 0.85 };
export const DRAGON = { z: -4, reach: 2.1, gap: 0.5, sizes: [0.7, 0.62, 0.6, 0.55, 0.48, 0.4, 0.3], turn: (t: number) => t * 0.75 };
const around = (n: number) => Array.from({ length: n }, (_, i) => i);
/** What sweeps past the ground at the foot of something that turns upright. */
const low = (angle: number, reach: number, z: number, r: number, from: number): Bumper => post(sin(angle) * reach, z, cos(angle) > from ? r : 0);
export const holes: Hole[] = [
  { x: 0, z: -5.7, bumpers: (t) => [...around(WHEEL.cars).map((i) => low(WHEEL.turn(t) + i * Math.PI * 2 / WHEEL.cars, WHEEL.reach, WHEEL.z, 0.5, 0.86)),
    post(-2.3, WHEEL.z, 0.24), post(2.3, WHEEL.z, 0.24)] },
  { x: 0, z: -5.5, bumpers: (t) => [...around(4).map((i) => low(MILL.turn(t) + i * Math.PI / 2, MILL.reach, MILL.front, 0.34, 0.8)),
    post(-1.22, MILL.z, 0.72), post(1.22, MILL.z, 0.72), post(-3.7, 1.7, 0.5), post(3.7, 1.7, 0.5)] },
  { x: -2.4, z: -5.5, bumpers: (t) => [-1.1, 0, 1.1].map((x) => post(WHALE.x(t) + x, WHALE.z, x ? 0.85 : 1.05)) },
  { x: 2.3, z: -5.6, bumpers: (t) => [post(0, CUPS.z, 0.66), ...around(3).map((i) => {
    const a = CUPS.turn(t) + i * Math.PI * 2 / 3;
    return post(sin(a) * CUPS.reach, CUPS.z + cos(a) * CUPS.reach, CUPS.size);
  })] },
  { x: 0, z: DRAGON.z, bumpers: (t) => DRAGON.sizes.map((r, i) => {
    const a = DRAGON.turn(t) - i * DRAGON.gap;
    return post(sin(a) * DRAGON.reach, DRAGON.z + cos(a) * DRAGON.reach, r);
  }) },
];
export interface Shot { x: number; z: number; hole: number; strokes: number }
interface Ball {
  x: number; z: number; vx: number; vz: number;
  points: number; strokes: number; sunk: boolean; wait: number;
}
/** `luck` makes the bots miss elsewhere in every round. */
interface State { hole: number; start: number; balls: Ball[]; next: number; luck: number }
export type Course = Field<State>;
/** What happened and where, for sounds and sparks. `v` is how hard, in m/s, and `id` whose ball or who. */
export type News =
  | { k: 'putt' | 'clack' | 'bonk'; id: number; x: number; y: number; z: number; v: number }
  | { k: 'wall' | 'thing'; x: number; y: number; z: number; v: number }
  | { k: 'sunk'; id: number; x: number; y: number; z: number; points: number }
  | { k: 'next' };
export const rolling = (b: Ball) => !!(b.vx || b.vz);
/** The places in the middle are the best and the first to putt, so everybody moves on by one at every hole. */
function tee(place: number, points = 0): Ball {
  return { x: (place % 2 ? 1 : -1) * (0.55 + Math.floor(place / 2) * 1.1), z: 5,
    vx: 0, vz: 0, points, strokes: 0, sunk: false, wait: 1 + place * 0.49 };
}
function spawn(p: Runner, { state }: Course) {
  const b = state.balls[p.id] ??= tee(p.id);
  // Behind it and to the side: nobody hides their own ball, or keeps the friend next to them from hitting it.
  Object.assign(p, walker(b.x + STANCE[0], b.z + STANCE[1]));
}
function putt(w: Course, seat: number, a: Shot, events: News[]) {
  const b = w.state.balls[seat], power = hypot(a.x, a.z);
  if (!w.players[seat]?.here || w.state.next || !b || rolling(b) || b.sunk || power < 0.04 ||
      a.hole !== w.state.hole || a.strokes !== b.strokes) return;
  const scale = POWER / Math.max(1, power);
  b.vx = a.x * scale;
  b.vz = a.z * scale;
  b.strokes++;
  b.wait = 1.6 + 0.5 * sin(seat * 2.3 + b.strokes * 1.9 + w.state.luck * 3);
  events.push({ k: 'putt', id: seat, x: b.x, y: 0, z: b.z, v: power * scale });
}

/** Reflect only the closing velocity: a thing on its way hands some of it over. Returns how hard they met. */
function hit(b: Ball, x: number, z: number, radius: number, vx = 0, vz = 0, bounce = 0.68): number {
  const dx = b.x - x, dz = b.z - z, d = hypot(dx, dz);
  if (d >= radius) return 0;
  const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
  b.x = x + nx * radius;
  b.z = z + nz * radius;
  const approach = (b.vx - vx) * nx + (b.vz - vz) * nz;
  if (approach >= 0) return 0;
  b.vx -= (1 + bounce) * approach * nx;
  b.vz -= (1 + bounce) * approach * nz;
  return -approach;
}

/** Bumper balls: the one that is hit leaves faster than the other came, which nearly stops. */
function clack(b: Ball, other: Ball): number {
  const dx = other.x - b.x, dz = other.z - b.z, d = hypot(dx, dz);
  if (d >= RADIUS * 2) return 0;
  const nx = d ? dx / d : 1, nz = d ? dz / d : 0, apart = (RADIUS * 2 - d) / 2;
  b.x -= nx * apart;
  b.z -= nz * apart;
  other.x += nx * apart;
  other.z += nz * apart;
  const closing = (b.vx - other.vx) * nx + (b.vz - other.vz) * nz;
  if (closing <= 0) return 0;
  other.vx += nx * closing * 1.2;
  other.vz += nz * closing * 1.2;
  b.vx -= nx * closing * 0.85;
  b.vz -= nz * closing * 0.85;
  return closing;
}

function roll(w: Course, id: number, b: Ball, now: Bumper[], before: Bumper[], events: News[]) {
  const hole = holes[w.state.hole];
  let wall = 0, thing = 0;
  // Two half steps keep even a full swing below one radius per sample.
  for (let i = 0; i < 2; i++) {
    const dt = TICK / 2, v = hypot(b.vx, b.vz);
    if (v <= DRAG * dt) { b.vx = b.vz = 0; break; }
    const k = (v - DRAG * dt) / v;
    b.x += b.vx * dt * (1 + k) / 2;
    b.z += b.vz * dt * (1 + k) / 2;
    b.vx *= k;
    b.vz *= k;
    if (hypot(b.x - hole.x, b.z - hole.z) < CUP && v < 6.2) {
      const points = 7 - clamp(b.strokes, 1, 6), p = w.players[id];
      b.sunk = true;
      b.vx = b.vz = 0;
      b.points += points;
      // Whoever it belongs to jumps for joy, wherever they are.
      if (p.grounded) { p.vy = 6; p.grounded = false; }
      events.push({ k: 'sunk', id, x: hole.x, y: 0, z: hole.z, points });
      return;
    }
    now.forEach((pin, n) => {
      if (pin.r) thing = Math.max(thing, hit(b, pin.x, pin.z, pin.r + RADIUS, (pin.x - before[n].x) / TICK, (pin.z - before[n].z) / TICK, 0.85));
    });
    for (const p of w.players) {
      const other = w.state.balls[p.id];
      if (p.id === id || !p.here) continue;
      if (!other.sunk) {
        const v = clack(b, other);
        if (v > 0.6) events.push({ k: 'clack', id: p.id, x: (b.x + other.x) / 2, y: RADIUS, z: (b.z + other.z) / 2, v });
      }
      if (p.y < 0.36) {
        const v = hit(b, p.x, p.z, 0.4 + RADIUS, p.vx * 0.62, p.vz * 0.62);
        if (v > 4 && p.grounded) { p.vy = 4.4; p.grounded = false; }
        if (v > 2) events.push({ k: 'bonk', id: p.id, x: b.x, y: 0, z: b.z, v });
      }
    }
    if (Math.abs(b.x) > WIDTH - RADIUS) {
      b.x = Math.sign(b.x) * (WIDTH - RADIUS);
      if (b.x * b.vx > 0) { wall = Math.max(wall, Math.abs(b.vx)); b.vx *= -0.76; }
    }
    if (Math.abs(b.z) > LENGTH - RADIUS) {
      b.z = Math.sign(b.z) * (LENGTH - RADIUS);
      if (b.z * b.vz > 0) { wall = Math.max(wall, Math.abs(b.vz)); b.vz *= -0.76; }
    }
    const cap = Math.max(1, hypot(b.vx, b.vz) / POWER);
    b.vx /= cap;
    b.vz /= cap;
  }
  if (thing > 1) events.push({ k: 'thing', x: b.x, y: 0, z: b.z, v: thing });
  else if (wall > 1.5) events.push({ k: 'wall', x: b.x, y: 0, z: b.z, v: wall });
}

/** Where a bot putts: at the cup, and now and then at a friend's ball that lies nearer. */
function aim(w: Course, id: number, b: Ball): { x: number; z: number; cup: boolean } {
  const { hole, balls, luck } = w.state, cup = holes[hole], far = hypot(cup.x - b.x, cup.z - b.z);
  if (sin(id * 5 + b.strokes * 3 + hole * 2 + luck * 1.7) > 0.45) {
    let near = Math.min(4.5, far), prey: Ball | undefined;
    for (const p of w.players) {
      const o = balls[p.id], d = hypot(o.x - b.x, o.z - b.z);
      if (p.id !== id && p.here && !o.sunk && !rolling(o) && d < near) { near = d; prey = o; }
    }
    if (prey) return { x: prey.x, z: prey.z, cup: false };
  }
  return { ...cup, cup: true };
}

export const golf = walking<State, Shot, News>({
  create: () => ({ balls: [], hole: 0, start: 0, next: 0, luck: chance(628) / 100 }),
  bots: 4, spawn,
  valid: a => !!a && Number.isInteger(a.hole) && Number.isInteger(a.strokes) &&
    Number.isFinite(a.x) && Number.isFinite(a.z) && Math.abs(a.x) <= 1 && Math.abs(a.z) <= 1,
  act: putt,
  bot(p, { state, clock }) {
    const own = state.balls[p.id], cup = holes[state.hole], turn = Math.floor(clock / 2.6 + p.id * 0.37) * 2.4 + p.id * 1.7 + state.luck;
    // Beside their ball while they play. Once in, they stroll about where the others have to come through.
    const x = own.sunk ? cup.x + sin(turn) * 3.2 : own.x + own.vx * 0.35 + STANCE[0], z = own.sunk ? cup.z + 3.4 + cos(turn) * 2.6 : own.z + own.vz * 0.35 + STANCE[1];
    const dx = x - p.x, dz = z - p.z, d = hypot(dx, dz);
    return d < 0.3 ? {} : { mx: dx / Math.max(1, d), mz: dz / Math.max(1, d) };
  },
  fence(p, w) {
    for (const pin of holes[w.state.hole].bumpers(w.clock)) {
      const dx = p.x - pin.x, dz = p.z - pin.z, d = hypot(dx, dz), r = pin.r + 0.25;
      if (!pin.r || d >= r) continue;
      p.x = pin.x + (d ? dx / d : 1) * r;
      p.z = pin.z + (d ? dz / d : 0) * r;
    }
    p.x = clamp(p.x, -WIDTH + 0.25, WIDTH - 0.25);
    p.z = clamp(p.z, -LENGTH + 0.25, LENGTH - 0.25);
  },
  step(w, events) {
    const { state: s, clock, players } = w;
    if (s.next) {
      if (clock >= s.next && s.hole < holes.length - 1) {
        s.next = 0;
        s.start = clock;
        s.hole++;
        s.balls = s.balls.map((b, i) => tee((i + s.hole + Math.floor(s.luck * 100)) % s.balls.length, b.points));
        for (const p of players) spawn(p, w);
        events.push({ k: 'next' });
      }
      return;
    }
    const now = holes[s.hole].bumpers(clock), before = holes[s.hole].bumpers(clock - TICK);
    for (const p of players) {
      const b = s.balls[p.id];
      if (!p.here || b.sunk) continue;
      if (rolling(b)) roll(w, p.id, b, now, before, events);
      else if (p.bot && (b.wait -= TICK) <= 0) {
        const to = aim(w, p.id, b), dx = to.x - b.x, dz = to.z - b.z, d = hypot(dx, dz) || 1;
        const miss = sin(p.id * 7 + b.strokes * 4 + s.hole + s.luck) * Math.min(0.58, d * 0.055);
        const k = to.cup ? Math.sqrt(2 * DRAG * d + 2) / POWER / d : 0.8 / d;
        putt(w, p.id, { x: (dx + dz * miss) * k, z: (dz - dx * miss) * k, hole: s.hole, strokes: b.strokes }, events);
      }
    }
    const friends = players.filter((p) => p.here && !p.bot);
    if (friends.length && friends.every((p) => s.balls[p.id].sunk)) s.start = Math.min(s.start, clock - LIMIT + HURRY);
    if (clock - s.start >= LIMIT || players.every(p => !p.here || s.balls[p.id].sunk)) s.next = clock + 1.7;
  },
  over: ({ clock, state }) => state.hole === holes.length - 1 && !!state.next && clock >= state.next,
});

/** Whoever does not steer strolls after their own ball, so golfers and balls stay together. Host and guest both do it. */
function follow(p: Runner, input: Input, { state }: Course): Input {
  const b = state.balls[p.id];
  if (!b || b.sunk || state.next || input.mx || input.mz || input.jump) return input;
  const dx = b.x + STANCE[0] - p.x, dz = b.z + STANCE[1] - p.z, d = hypot(dx, dz);
  return d < (hypot(p.vx, p.vz) > 1 ? 0.25 : 1) ? input : { ...input, mx: dx / d, mz: dz / d, sprint: d > 4 };
}
const { create, predict } = golf;
golf.create = (world) => {
  const sim = create(world), { drive } = sim;
  sim.drive = (id, input) => drive(id, follow(sim.world.players[id], input, sim.world));
  return sim;
};
golf.predict = (body, me, input, clock, w) => predict(body, me, follow({ ...me, ...body }, input, w), clock, w);

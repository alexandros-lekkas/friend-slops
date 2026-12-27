import { clamp, hypot, sin } from '../../sim/exact';
import { TICK, walker } from '../../sim/stride';
import { chance, walking, type Field, type Runner } from '../party/walking';

export const WIDTH = 5, LENGTH = 7.5, RADIUS = 0.19, DRAG = 3.8, POWER = 12, LIMIT = 42;
type Bumper = [x: number, z: number, radius: number, travel?: number];
interface Hole { x: number; z: number; pins: Bumper[] }
export const holes: Hole[] = [
  { x: 0, z: -5.7, pins: [[-2.45, -1, 1], [2.45, -1, 1]] },
  { x: 3, z: -5.4, pins: [[1.4, -0.5, 1.65], [-3, -3, 0.82]] },
  { x: -2.7, z: -5.8, pins: [[0, 1.5, 0.94, 3.3], [-1.9, -2.6, 1.2]] },
  { x: 0, z: -5.5, pins: [[-2.5, 2, 1.42], [0, -1.8, 1.6], [2.5, 2, 1.42]] },
  { x: 2.4, z: -5.6, pins: [[0, 2.1, 0.86, 3.6], [0, -2, 0.92, -3.4], [-3.6, -4.7, 0.9]] },
];
export const pinX = ([x,,, travel = 0]: Bumper, time: number) => x + travel * sin(time * 1.45);
export interface Shot { x: number; z: number; hole: number; strokes: number }
interface Ball {
  x: number; z: number; vx: number; vz: number;
  points: number; strokes: number; sunk: boolean; wait: number;
}
/** `luck` makes the bots miss elsewhere in every round. */
interface State { hole: number; start: number; balls: Ball[]; next: number; luck: number }
export type Course = Field<State>;
type Sound = 'knock' | 'chime' | 'bell';
export const rolling = (b: Ball) => !!(b.vx || b.vz);
/** The places in the middle are the best and the first to putt, so everybody moves on by one at every hole. */
function tee(place: number, points = 0): Ball {
  return { x: (place % 2 ? 1 : -1) * (0.55 + Math.floor(place / 2) * 1.1), z: 5,
    vx: 0, vz: 0, points, strokes: 0, sunk: false, wait: 1 + place * 0.49 };
}
function spawn(p: Runner, { state }: Course) {
  const b = state.balls[p.id] ??= tee(p.id);
  Object.assign(p, walker(b.x, 6.25));
}
function putt(w: Course, seat: number, a: Shot, events: Sound[]) {
  const b = w.state.balls[seat], power = hypot(a.x, a.z);
  if (!w.players[seat]?.here || w.state.next || !b || rolling(b) || b.sunk || power < 0.04 ||
      a.hole !== w.state.hole || a.strokes !== b.strokes) return;
  const scale = POWER / Math.max(1, power);
  b.vx = a.x * scale;
  b.vz = a.z * scale;
  b.strokes++;
  b.wait = 1.1 + seat * 0.2;
  events.push('knock');
}

// Reflect only the closing velocity. A moving foot transfers part of its momentum.
function hit(b: Ball, x: number, z: number, radius: number, vx = 0, vz = 0) {
  const dx = b.x - x, dz = b.z - z, d = hypot(dx, dz);
  if (d >= radius) return false;
  const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
  b.x = x + nx * radius;
  b.z = z + nz * radius;
  const approach = (b.vx - vx) * nx + (b.vz - vz) * nz;
  if (approach >= 0) return false;
  b.vx -= 1.68 * approach * nx;
  b.vz -= 1.68 * approach * nz;
  return approach < -2;
}

function roll(w: Course, id: number, b: Ball, events: Sound[]) {
  const hole = holes[w.state.hole];
  let knock = false;
  // Two half steps keep even a full swing below one radius per sample.
  for (let i = 0; i < 2; i++) {
    const dt = TICK / 2, v = hypot(b.vx, b.vz);
    if (v <= DRAG * dt) { b.vx = b.vz = 0; break; }
    const k = (v - DRAG * dt) / v;
    b.x += b.vx * dt * (1 + k) / 2;
    b.z += b.vz * dt * (1 + k) / 2;
    b.vx *= k;
    b.vz *= k;
    const distance = hypot(b.x - hole.x, b.z - hole.z);
    if (distance < 0.46 && v < 6.2) {
      b.sunk = true;
      b.vx = b.vz = 0;
      b.points += Math.max(1, 7 - b.strokes);
      events.push('chime');
      return;
    }
    for (const pin of hole.pins) {
      const x = pinX(pin, w.clock);
      if (hit(b, x, pin[1], pin[2] + RADIUS, (x - pinX(pin, w.clock - TICK)) / TICK)) knock = true;
    }
    for (const p of w.players) {
      if (p.id !== id && p.here && p.y < 0.36 && hit(b, p.x, p.z, 0.59, p.vx * 0.62, p.vz * 0.62)) knock = true;
    }
    if (Math.abs(b.x) > WIDTH - RADIUS) {
      b.x = Math.sign(b.x) * (WIDTH - RADIUS);
      if (b.x * b.vx > 0) { knock ||= Math.abs(b.vx) > 2; b.vx *= -0.76; }
    }
    if (Math.abs(b.z) > LENGTH - RADIUS) {
      b.z = Math.sign(b.z) * (LENGTH - RADIUS);
      if (b.z * b.vz > 0) { knock ||= Math.abs(b.vz) > 2; b.vz *= -0.76; }
    }
    const cap = Math.max(1, hypot(b.vx, b.vz) / POWER);
    b.vx /= cap;
    b.vz /= cap;
  }
  if (knock) events.push('knock');
}

export const golf = walking<State, Shot, Sound>({
  create: () => ({ balls: [], hole: 0, start: 0, next: 0, luck: chance(628) / 100 }),
  bots: 4, spawn,
  valid: a => !!a && Number.isInteger(a.hole) && Number.isInteger(a.strokes) &&
    Number.isFinite(a.x) && Number.isFinite(a.z) && Math.abs(a.x) <= 1 && Math.abs(a.z) <= 1,
  act: putt,
  bot(p, { state }) {
    const own = state.balls[p.id];
    // Done, they get in the way of whichever ball rolls past, not always the same friend's.
    const near = (b: Ball) => hypot(b.x - p.x, b.z - p.z);
    const target = own.sunk ? state.balls.filter(rolling).reduce((a, b) => a === own || near(b) < near(a) ? b : a, own) : own;
    const dx = target.x + target.vx * 0.35 - p.x, dz = target.z + target.vz * 0.35 + (target === own ? 1 : 0) - p.z;
    const d = Math.max(1, hypot(dx, dz));
    return { mx: dx / d, mz: dz / d };
  },
  fence(p, w) {
    for (const pin of holes[w.state.hole].pins) {
      const x = pinX(pin, w.clock), dx = p.x - x, dz = p.z - pin[1], d = hypot(dx, dz);
      if (d < pin[2] + 0.25) {
        p.x = x + (d ? dx / d : 1) * (pin[2] + 0.25);
        p.z = pin[1] + (d ? dz / d : 0) * (pin[2] + 0.25);
      }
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
        s.balls = s.balls.map((b, i) => tee((i + s.hole) % s.balls.length, b.points));
        for (const p of players) spawn(p, w);
        events.push('bell');
      }
      return;
    }
    const hole = holes[s.hole];
    for (const p of players) {
      const b = s.balls[p.id];
      if (!p.here || b.sunk) continue;
      if (rolling(b)) roll(w, p.id, b, events);
      else if (p.bot && (b.wait -= TICK) <= 0) {
        const dx = hole.x - b.x, dz = hole.z - b.z, d = hypot(dx, dz) || 1;
        const miss = sin(p.id * 7 + b.strokes * 4 + s.hole + s.luck) * Math.min(0.58, d * 0.055);
        const k = Math.sqrt(2 * DRAG * d + 2) / POWER / d;
        putt(w, p.id, { x: (dx + dz * miss) * k, z: (dz - dx * miss) * k, hole: s.hole, strokes: b.strokes }, events);
      }
    }
    if (clock - s.start >= LIMIT || players.every(p => !p.here || s.balls[p.id].sunk)) s.next = clock + 1.7;
  },
  over: ({ clock, state }) => state.hole === holes.length - 1 && !!state.next && clock >= state.next,
});

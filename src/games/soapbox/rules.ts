import { PEOPLE } from '../../people';
import { atan2, clamp, cos, sin } from '../../sim/exact';
import { TICK, type Walker } from '../../sim/stride';
import type { Body, Input, Person, Rules } from '../party/types';

export const FINISH = 1160, CANAL = 810, START = 3;
export const street = (d: number) => 8 * sin(d / 24) - 4 * sin(d / 12) + 9 * sin(d / 58);
export const grade = (d: number) => -0.16 * Math.min(d, FINISH);
export const stairs = (d: number) => d >= 240 && d < 300 || d >= 940 && d < 980;
export function lift(d: number) {
  const t = (d - CANAL) / 22;
  if (t >= 0 && t < 1) return 13 * t * (1 - t);
  return stairs(d) ? 0.18 * Math.abs(sin(d * Math.PI / 2)) : 0;
}
export const crates = Array.from({ length: 30 }, (_, i) => ({
  d: 48 + 36 * i, lane: [0, -3, 4, 2, -5, 0, 4, -2][i % 8],
})).filter(({ d }) => Math.abs(d - CANAL - 10) > 30);

interface Rider extends Person, Walker { name: string; look: number; bot?: boolean }
interface Crew {
  steer: number; lean: number; brake: boolean; toss: boolean;
  ready: number; tangled: number; hit: number;
}
interface Sheet { from: number; to: number; sent: number; lane: number; d: number }
export interface Race { clock: number; players: Rider[]; crews: Crew[]; sheets: Sheet[]; order: number[] }
export type Noise = { team: number; sound: 'knock' | 'jump' | 'land' };
export const team = (id: number) => id >> 1;
const driver = (w: Race, i: number) => w.players[2 * i];
const lane = (p: Body) => p.x - street(-p.z);
const fresh = (): Crew => ({ steer: 0, lean: 0, brake: false, toss: false, ready: 0, tangled: 0, hit: 0 });
function keys(c: Crew, id: number, input: Input) {
  // The stick is in camera space. Keep cart controls the same when a guest looks around.
  const side = -cos(input.yaw) * input.mx + sin(input.yaw) * input.mz;
  const back = -(sin(input.yaw) * input.mx + cos(input.yaw) * input.mz);
  if (id % 2) {
    c.lean = side;
    c.brake = back > 0.45;
    c.toss ||= input.jump;
  } else c.steer = side;
}

// One integration per cart per tick, even when the two seats send at different rates.
// Both riders carry the axle pose so either can predict independently from a snapshot.
function roll(p: Body, c: Crew, w: Race) {
  const d = -p.z;
  if (w.clock < START || d >= FINISH) return;
  const gap = Math.max(0, ...w.players.map(other => p.z - other.z));
  const speed = 14.4 + clamp(gap / 14, 0, 2.4) - (c.brake ? 6 : 0) - (c.tangled > w.clock ? 5 : 0);
  const air = d >= CANAL && d < CANAL + 22;
  p.vz += (-speed - p.vz) * (c.brake ? 0.09 : 0.027);
  const next = Math.min(FINISH, d - p.vz * TICK);
  const bend = street(next) - street(d);
  p.vx += (c.steer * 7.4 + c.lean * 3.3 - p.vx) * (air ? 0.014 : c.brake ? 0.21 : 0.085);
  p.x += p.vx * TICK + bend * (c.brake ? 0.8 : 0.28);
  p.z = -next;
  p.y = grade(next) + lift(next);
  p.yaw = Math.PI - atan2(p.vx, -p.vz);
  const side = lane(p);
  const obstacle = crates.find(o => d < o.d && next >= o.d && Math.abs(side - o.lane) < 1.43);
  if (Math.abs(side) > 6 || obstacle) {
    const sign = obstacle ? (side >= obstacle.lane ? 1 : -1) : -Math.sign(side);
    p.x = street(next) + clamp(side, -5.95, 5.95);
    p.vx = sign * 5;
    if (w.clock >= c.hit) { p.vz *= 0.52; c.hit = w.clock + 0.65; }
  }
}

function pilot(w: Race, i: number) {
  const p = driver(w, i), c = w.crews[i], d = -p.z;
  const bend = street(d + 8) - street(d);
  const box = crates.find(o => o.d > d && o.d < d + 14);
  let aim = (i - 1.5) * 2.65 + sin(d / 14 + i * 7) * 1.8;
  if (box && Math.abs(aim - box.lane) < 1.9) aim = box.lane + (aim > box.lane ? 2 : -2);
  if (p.bot || !p.here) c.steer = clamp((aim - lane(p) + bend * 0.53) / 3.6, -1, 1);
  const mate = w.players[p.id + 1];
  if (mate.bot || !mate.here) {
    c.lean = clamp(bend / 5, -1, 1);
    c.brake = Math.abs(lane(p)) > 5 && lane(p) * bend < 0;
    c.toss = w.clock > 6 + i * 0.65 && (w.clock + i * 2) % 7 < 0.5;
  }
}

function laundry(w: Race, events: Noise[]) {
  w.crews.forEach((c, i) => {
    const p = driver(w, i);
    if (c.toss && w.clock >= c.ready && !w.order.includes(i)) {
      let to = -1, best = 33;
      w.crews.forEach((_, j) => {
        const q = driver(w, j), distance = Math.abs(q.z - p.z) + Math.abs(lane(q) - lane(p));
        if (i !== j && distance < best && !w.order.includes(j)) { best = distance; to = j; }
      });
      if (to >= 0) {
        w.sheets.push({ from: i, to, sent: w.clock, lane: lane(driver(w, to)), d: -p.z });
        c.ready = w.clock + 5;
        events.push({ team: i, sound: 'jump' });
      }
    }
    c.toss = false;
  });
  w.sheets = w.sheets.filter(s => {
    if (w.clock - s.sent < 0.65) return true;
    if (Math.abs(lane(driver(w, s.to)) - s.lane) < 2.25) {
      w.crews[s.to].tangled = w.clock + 1.65;
      events.push({ team: s.to, sound: 'knock' });
    }
    return false;
  });
}

export const race: Rules<Race, never, Noise> = {
  start({ world, join }) {
    while (world.players.length < 8) {
      const n = world.players.length;
      let look = (n * 5 + 3) % PEOPLE.length;
      while (world.players.some(p => p.look === look)) look = (look + 1) % PEOPLE.length;
      world.players[join(['Pip', 'Finn', 'Dot', 'Bert', 'May', 'Nell', 'Sol'][n - 1], look)].bot = true;
    }
  },
  open: w => w.clock ? [] : undefined,
  over: w => w.order.length === 4 || w.clock >= 105,
  predict(body, me, input, _clock, w) {
    const c = { ...w.crews[team(me.id)] };
    keys(c, me.id, input);
    if (me.id % 2) { body.x -= 0.9; body.z -= 0.35; }
    roll(body, c, w);
    if (me.id % 2) { body.x += 0.9; body.z += 0.35; }
  },
  create(world = { clock: 0, players: [], crews: Array.from({ length: 4 }, fresh), order: [], sheets: [] } as Race) {
    return {
      world, events: [],
      join(name, look, slot) {
        const id = slot ?? world.players.length, old = world.players.at(id);
        if (id < 0 || id >= 8 || id > world.players.length || (old?.here && !old.bot) || (world.clock && !old)) return -1;
        const i = team(id);
        world.players[id] = { x: (i - 1.5) * 3.3 + (id % 2 ? 0.9 : 0), z: id % 2 ? 0.35 : 0, y: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, pitch: 0, speed: 0, grounded: true,
          ...old, id, name, look, bot: false, here: true };
        return id;
      },
      leave(id) { world.players[id].here = false; },
      back(id) {
        const p = world.players[id];
        if (!p || p.here) return false;
        return p.here = true;
      },
      act() {},
      drive(id, input) { keys(world.crews[team(id)], id, input); },
      step() {
        const w = world;
        if (w.clock >= START) {
          w.crews.forEach((c, i) => {
            pilot(w, i);
            const p = driver(w, i), hit = c.hit, d = -p.z;
            roll(p, c, w);
            if (hit !== c.hit) this.events.push({ team: i, sound: 'knock' });
            if (d < CANAL && -p.z >= CANAL) this.events.push({ team: i, sound: 'jump' });
            if (d < CANAL + 22 && -p.z >= CANAL + 22) this.events.push({ team: i, sound: 'land' });
            if (-p.z >= FINISH && !w.order.includes(i)) w.order.push(i);
            for (let j = 0; j < i; j++) {
              const q = driver(w, j);
              if (Math.abs(q.z - p.z) < 2 && Math.abs(q.x - p.x) < 1.65) {
                const kick = p.x >= q.x ? 4 : -4;
                p.vx = kick;
                q.vx = -kick;
              }
            }
          });
          laundry(w, this.events);
          w.crews.forEach((_, i) => {
            const { x, y, z, vx, vz, yaw } = driver(w, i);
            Object.assign(w.players[i * 2 + 1], { x: x + 0.9, y, z: z + 0.35, vx, vz, yaw });
          });
        }
        w.clock += TICK;
      },
    };
  },
};

export function ranking(w: Race) {
  return [...w.order, ...w.crews.map((_, i) => i).filter(i => !w.order.includes(i))
    .sort((a, b) => driver(w, a).z - driver(w, b).z)];
}

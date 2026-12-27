import { PEOPLE } from '../../people';
import { TICK, walker } from '../../sim/stride';
import type { Input, Rules } from '../party/types';
import type { Field, Runner } from '../party/walking';
import { height, ITEMS, ROUTE, START, VAN, type Spot } from './course';
import { makePhysics } from './physics';

export const LIMIT = 120;
export interface State extends Spot {
  item: number; delivered: number; yaw: number; vx: number; vz: number; spin: number;
  broken: number; scuffs: number; lastKnock: number; route: number; next: number;
  /** When each seat last threw its weight in. */
  heaves: number[];
}
export interface Heave { k: 'heave' }
export type World = Field<State>;
export type ItemEvent = 'break' | 'knock' | 'piano' | 'loaded' | 'heave' | 'together';
type Physics = NonNullable<ReturnType<typeof makePhysics>>;
const spawn = { ...START, vx: 0, vz: 0, yaw: Math.PI / 2, spin: 0 };

/** A heave lasts HEAVE seconds, and another one within CALL counts as the same one, also over a slow line. */
const PULL = 7.4;
export const HEAVE = 0.38, CALL = 0.6, REST = 0.95;
const together = (s: State, id: number, clock: number) => clock - (s.heaves[id] ?? -9) < CALL;

export const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
export const heading = (x: number, z: number) => Math.atan2(x, z);

export function grip(s: State, id: number, count: number, pad = 0): Spot {
  const { width, depth } = ITEMS[s.item];
  const positions = count < 4 ? [[-1, 0], [1, 0], [0, 1]]
    : [[-1, -0.55], [1, 0.55], [-1, 0.55], [1, -0.55], [-0.3, -1], [0.3, 1], [0.3, -1], [-0.3, 1]];
  const [a, b] = positions[id];
  const side = Math.abs(b) === 1;
  const x = a * (width / 2 + (side ? 0 : pad)), z = b * (depth / 2 + (side ? pad : 0));
  const c = Math.cos(s.yaw), sin = Math.sin(s.yaw);
  return { x: s.x + x * c + z * sin, z: s.z - x * sin + z * c };
}

function hold(p: Runner, s: State, count: number, still: boolean): void {
  const { x, z } = grip(s, p.id, count, 0.36);
  p.vx = still ? 0 : (x - p.x) / TICK;
  p.vz = still ? 0 : (z - p.z) / TICK;
  p.y = height(x, z);
  p.x = x;
  p.z = z;
  p.yaw = heading(s.x - x, s.z - z);
}

function toward(from: Spot, to: Spot): Spot {
  const x = to.x - from.x, z = to.z - from.z, length = Math.hypot(x, z);
  return length ? { x: x / length, z: z / length } : { x: 0, z: 0 };
}

/** The spot so many metres further along the way, round the corners. */
export function along(s: State, far: number): Spot {
  let from: Spot = s;
  for (let i = s.route; i < ROUTE.length; i++) {
    const to = ROUTE[i], long = Math.hypot(to.x - from.x, to.z - from.z);
    if (far < long) return { x: from.x + (to.x - from.x) * far / long, z: from.z + (to.z - from.z) * far / long };
    far -= long;
    from = to;
  }
  return from;
}
export const target = (s: State): Spot => ROUTE[s.route];
export const done = (w: World) => w.clock >= LIMIT || w.state.delivered === ITEMS.length;

// A visit can host one match at a time. Worlds are allocated here on the first
// host tick and rebuilt entirely from the public snapshot on host migration.
let active: Physics | undefined;
export function closePhysics(): void {
  active?.free();
  active = undefined;
}

export const rules: Rules<World, Heave, ItemEvent> = {
  over: done,
  valid: (a) => a?.k === 'heave',
  open: (w) => w.clock ? [] : undefined,
  start(sim) {
    const { players, state } = sim.world;
    if (players.length === 1) players[sim.join('Mack', (players[0].look + 1) % PEOPLE.length)].bot = true;
    for (const p of players) hold(p, state, players.length, true);
  },
  // Feet and furniture are a single host-owned assembly. Predicting the runner
  // on its own would detach them from what they are carrying.
  predict() {},
  create(world = { clock: 0, players: [], state: {
    ...spawn, item: 0, delivered: 0, broken: 0, scuffs: 0, lastKnock: -1, route: 1, next: 0, heaves: [],
  } }) {
    const { state: s, players } = world;
    const directions: ({ x: number; z: number; at: number } | undefined)[] = [];
    let physics: Physics | undefined;
    const reset = () => {
      closePhysics();
      physics = active = makePhysics(s);
    };
    return {
      world, events: [],
      join(name, look, seat) {
        const id = seat ?? players.length;
        if (id > players.length || id >= 8 || (players[id]?.here && !players[id].bot)) return -1;
        const p = { ...walker(), id, name, look, here: true, pitch: 0 };
        players[id] = p;
        hold(p, s, Math.max(2, players.length), true);
        return id;
      },
      back(id) {
        if (!players[id] || players[id].here) return false;
        return players[id].here = true;
      },
      leave(id) { players[id].here = false; directions[id] = undefined; },
      drive(id, input: Input) {
        const { mx, mz } = input;
        const size = Math.max(1, Math.hypot(mx, mz));
        directions[id] = { x: mx / size, z: mz / size, at: world.clock };
      },
      act(id) {
        if (done(world) || s.next || !players[id]?.here || world.clock < (s.heaves[id] ?? -9) + REST) return;
        for (const p of players) s.heaves[p.id] ??= -9;
        s.heaves[id] = world.clock;
        // The helper knows the call. With friends you have to find the moment together.
        const humans = players.filter((p) => p.here && !p.bot);
        if (humans.length === 1) for (const p of players) if (p.bot || !p.here) s.heaves[p.id] = world.clock;
        this.events.push(players.some((p) => p.id !== id && together(s, p.id, world.clock)) ? 'together' : 'heave');
      },
      step() {
        if (done(world)) return;
        world.clock = Math.min(LIMIT, world.clock + TICK);
        if (s.next) {
          if (done(world)) { closePhysics(); return; }
          if (world.clock < s.next) return;
          Object.assign(s, spawn, { item: s.delivered, route: 1, next: 0 });
          reset();
          for (const p of players) hold(p, s, players.length, true);
          return;
        }
        if (!physics || physics !== active) reset();
        if (!physics) return;

        const to = target(s), way = toward(s, to);
        const humans = players.filter((p) => p.here && !p.bot);
        const lone = humans.length === 1;
        const assistant = lone ? players.find((p) => p.bot || !p.here) : undefined;
        let push = 0;
        for (const p of players) {
          const helper = p.bot || !p.here;
          if (helper && p !== assistant) continue;
          const latest = directions[helper ? humans[0].id : p.id];
          const input = latest && world.clock - latest.at < 0.35 ? latest : undefined;
          const effort = Math.hypot(input?.x ?? 0, input?.z ?? 0);
          const going = helper ? Math.max(0, (input?.x ?? 0) * way.x + (input?.z ?? 0) * way.z) : 1;
          const x = helper ? way.x * effort * going : input?.x ?? 0;
          const z = helper ? way.z * effort * going : input?.z ?? 0;
          const at = grip(s, p.id, players.length);
          const heaving = world.clock - (s.heaves[p.id] ?? -9) < HEAVE;
          const crew = heaving && players.some((q) => q.id !== p.id && together(s, q.id, world.clock));
          const force = PULL * (heaving ? crew ? 2.6 : 1.8 : 1) * TICK / Math.max(1, lone ? 2 : humans.length);
          physics.body.applyImpulseAtPoint({ x: x * force, y: 0, z: z * force }, { x: at.x, y: 0, z: at.z }, true);
          push += effort * going;
        }

        // A helper swings the long end round for you. A crew does that by pulling
        // at both ends, and gets only a nudge so that a doorway is no puzzle.
        if (push) {
          const before = ROUTE[s.route - 1];
          const line = toward(before, to);
          const desired = heading(-line.z, line.x);
          const error = wrap((desired - s.yaw) * 2) / 2;
          physics.body.applyTorqueImpulse({ x: 0, y: (error * (lone ? 13 : 5) - s.spin * 1.4) * TICK, z: 0 }, true);
        }
        // Resolve gravity along the floor into the host's planar rigid body.
        // Let go on a flight and the load slides downhill; flat landings stay still.
        const mass = ITEMS[s.item].mass, sample = 0.12;
        const slopeX = (height(s.x + sample, s.z) - height(s.x - sample, s.z)) / (2 * sample);
        const slopeZ = (height(s.x, s.z + sample) - height(s.x, s.z - sample)) / (2 * sample);
        physics.body.applyImpulse({ x: -slopeX * 3.2 * mass * TICK, y: 0, z: -slopeZ * 3.2 * mass * TICK }, true);
        const contact = physics.step();
        const position = physics.body.translation(), velocity = physics.body.linvel(), rotation = physics.body.rotation();
        Object.assign(s, {
          x: position.x, z: position.z, vx: velocity.x, vz: velocity.z,
          yaw: wrap(2 * Math.atan2(rotation.y, rotation.w)), spin: physics.body.angvel().y,
        });
        for (const id of contact.broken) {
          s.broken |= 1 << id;
          this.events.push(s.item === 1 ? 'piano' : 'break');
        }
        if (contact.knocked && world.clock > s.lastKnock + 0.65) {
          s.lastKnock = world.clock;
          s.scuffs++;
          this.events.push(s.item === 1 ? 'piano' : 'knock');
        }
        if (s.route < ROUTE.length - 1 && Math.hypot(s.x - to.x, s.z - to.z) < 0.93) s.route++;
        if (s.route === ROUTE.length - 1 && Math.abs(s.x - VAN.x) < 1.9 && s.z < VAN.z + 0.25) {
          s.delivered++;
          s.next = world.clock + 1.35;
          s.vx = s.vz = s.spin = 0;
          this.events.push('loaded');
        }
        for (const p of players) hold(p, s, players.length, !!s.next);
        if (done(world)) closePhysics();
      },
    };
  },
};

export function broken(s: State): number {
  return s.broken.toString(2).replaceAll('0', '').length;
}

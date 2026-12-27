/** Last Light Inn. All decisions and hidden positions belong to the host. */
import { atan2 } from '../../sim/exact';
import { stride, TICK, walker } from '../../sim/stride';
import { imperfect, personality } from '../party/bots';
import { idleInput, type Body, type Input, type Rules, type Sim } from '../party/types';
import { chance, type Runner } from '../party/walking';

export const LENGTH = 150;
export const LAMPS = Array.from({ length: 12 }, (_, i) => ({ x: i % 2 ? 5.8 : -5.8, z: -Math.floor(i / 4) * 12 + (i % 4 < 2 ? 1.8 : -1.8), floor: Math.floor(i / 4) }));
export const MIRRORS = Array.from({ length: 6 }, (_, i) => ({ x: i % 2 ? 9.7 : -9.7, z: -Math.floor(i / 2) * 12, floor: Math.floor(i / 2) }));
export const floorAt = (z: number) => Math.max(0, Math.min(2, Math.round(-z / 12)));
export function ground(z: number): number { const d = -z; return d <= 4 ? 0 : d < 8 ? (d - 4) * .9 : d <= 16 ? 3.6 : d < 20 ? 3.6 + (d - 16) * .9 : 7.2; }
const distance = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
export interface Lantern { held: boolean; x: number; z: number; until: number; safe: number }
export interface World { players: Runner[]; clock: number; state: {
  ghost: number; lit: boolean[]; /** A wick just put out smokes until then and takes no light. */ smoke: number[]; doors: number[]; lanterns: Lantern[]; ready: number[][]; points: number[];
  /** Another temper for the bots every round. */ luck: number; winner: '' | 'friends' | 'ghost' | 'draw'; hold: number; started: boolean;
  /** When the ghost last said boo. For a moment everybody close by sees who it was. */ boo: number;
} }
export type Act = { k: 'lamp' | 'boo' | 'door' };
/** Everybody hears these, so none says where the ghost is: a boo names the friend who jumped. */
export type Event = { k: 'light' | 'snuff'; lamp: number } | { k: 'boo' | 'pick'; id: number } | { k: 'door'; floor: number };
/** How long a door stays shut, how long its swing still throws people aside, and how long a boo shows the ghost. */
export const SHUT = 3.5, SWING = .3, SHOW = 1.3;
const booing = (w: World, viewer: number) => {
  const p = w.players[w.state.ghost], q = w.players[viewer];
  return w.clock < w.state.boo + SHOW && floorAt(p.z) === floorAt(q.z) && distance(p, q) < 9;
};
export const litHere = (w: World, p: { x: number; z: number }) => LAMPS.some((l, i) => w.state.lit[i] && floorAt(p.z) === l.floor && distance(p, l) < 3.6)
  || w.players.some((q) => q.id !== w.state.ghost && q.here && w.state.lanterns[q.id]?.held && floorAt(q.z) === floorAt(p.z) && distance(p, q) < 2.8);
export function inMirror(w: World, viewer: number, mirror: number): boolean {
  const p = w.players[w.state.ghost], q = w.players[viewer], m = MIRRORS[mirror];
  return !!p?.here && !!q?.here && floorAt(p.z) === m.floor && floorAt(q.z) === m.floor && distance(p, m) < 3.8 && distance(q, m) < 7;
}
export function seen(w: World, viewer: number): boolean {
  if (!w.state.started || viewer === w.state.ghost || w.state.winner) return true;
  const p = w.players[w.state.ghost], q = w.players[viewer];
  return !!p?.here && !!q?.here && (booing(w, viewer) || litHere(w, p) && distance(p, q) < 18 && Math.abs(ground(p.z) - ground(q.z)) < 1 || MIRRORS.some((_, i) => inMirror(w, viewer, i)));
}
export function bodySeen(w: World, viewer: number): boolean {
  const p = w.players[w.state.ghost];
  return !!p?.here && (viewer === w.state.ghost || !!w.state.winner || seen(w, viewer) && (litHere(w, p) || booing(w, viewer)));
}

/** Identical movement in authority and local prediction, including stairs and doors. */
export function movePlayer(body: Body, input: Input, w: World): void {
  const p = body as Runner, x = p.x, z = p.z, y = ground(z);
  p.y = Math.max(0, p.y - y);
  stride(p, input, TICK, () => {
    p.x = Math.max(-10, Math.min(10, p.x)); p.z = Math.max(-27.7, Math.min(3.7, p.z));
    const gap = -p.z > 4 && -p.z < 8 || -p.z > 16 && -p.z < 20;
    if (gap && Math.abs(p.x) < 7.4) { p.x = x; p.z = z; p.vx = p.vz = 0; }
    if (p.id !== w.state.ghost) for (let f = 0; f < 3; f++) {
      const shut = w.state.doors[f] > w.clock && Math.abs(p.z + f * 12) < 2.2;
      // Whoever stands under it as it comes down is knocked aside.
      if (shut && w.state.doors[f] - w.clock > SHUT - SWING && Math.abs(p.x) < 1.3) p.x += (p.x < 0 ? -5 : 5) * TICK;
      if (shut && Math.abs(p.x) < .48 && (Math.sign(p.x) !== Math.sign(x) || Math.abs(x) >= .48)) {
        p.x = x < 0 ? -.49 : .49; p.vx = 0;
      }
    }
  });
  p.y += ground(p.z); p.pitch = input.pitch;
}
/** The lamp this seat could light, or put out, where it stands. */
export const lampAt = (w: World, id: number): number => {
  const p = w.players[id], s = w.state, ghost = id === s.ghost;
  return LAMPS.findIndex((l, n) => floorAt(p.z) === l.floor && distance(p, l) < 2 && s.lit[n] === ghost && (ghost || s.smoke[n] <= w.clock));
};
/** Somebody with a lantern is close enough to be frightened. */
export const scares = (w: World, id: number, q: Runner): boolean => {
  const p = w.players[id], lamp = w.state.lanterns[q.id];
  return q.id !== id && q.here && lamp.held && lamp.safe <= w.clock && floorAt(q.z) === floorAt(p.z) && distance(q, p) <= 3;
};
export const byDoor = (p: Runner): boolean => Math.abs(p.x) < 4 && Math.abs(p.z + floorAt(p.z) * 12) < 3;
const SMOKE = 1.5;
/** The ghost tires towards morning: early on nobody can hold every lamp for five seconds, at the end a good crew can. */
const breath = (clock: number) => 3.5 + clock / 40;
function action(w: World, id: number, a: Act, events: Event[]): void {
  const p = w.players[id], s = w.state;
  if (!p?.here || !s.started || s.winner) return;
  const ghost = id === s.ghost, lane = a.k === 'lamp' ? 0 : a.k === 'boo' ? 1 : 2;
  if (s.ready[id][lane] > w.clock) return;
  const held = s.lanterns[id];
  if (a.k === 'lamp') {
    if (!ghost && !held.held) {
      if (distance(p, held) < 1.7 && w.clock >= held.until - 7) { held.held = true; held.safe = w.clock + 3; events.push({ k: 'pick', id }); }
      return;
    }
    const i = lampAt(w, id);
    if (i < 0) return;
    s.lit[i] = !ghost; s.points[id]++; s.ready[id][0] = w.clock + (ghost ? breath(w.clock) : .6);
    // Counted here: a friend with a later seat may light it again within the same tick.
    if (ghost) { s.smoke[i] = w.clock + SMOKE; s.hold = 0; }
    events.push({ k: ghost ? 'snuff' : 'light', lamp: i });
  } else if (ghost && a.k === 'boo') {
    let hit = -1;
    for (const q of w.players) {
      const lamp = s.lanterns[q.id];
      if (!scares(w, id, q)) continue;
      Object.assign(lamp, { held: false, x: q.x, z: q.z, until: w.clock + 8 }); if (hit < 0) hit = q.id; s.points[id]++;
    }
    if (hit >= 0) { s.ready[id][1] = w.clock + 7; s.boo = w.clock; events.push({ k: 'boo', id: hit }); }
  } else if (ghost && a.k === 'door' && byDoor(p)) {
    s.doors[floorAt(p.z)] = w.clock + SHUT; s.ready[id][2] = w.clock + 8; events.push({ k: 'door', floor: floorAt(p.z) });
  }
}
/** The ghost begins in the attic, far from the first guests. */
export function haunt(w: World, ghost: number): void {
  w.state.ghost = ghost;
  Object.assign(w.players[ghost], walker(-4.4, -23), { y: ground(-23), here: true });
}
function botInput(w: World, p: Runner): Input {
  const s = w.state, ghost = p.id === s.ghost, held = s.lanterns[p.id];
  let target: { x: number; z: number } = p;
  if (!ghost && !held.held) target = held;
  else {
    const choices = LAMPS.map((l, i) => ({ ...l, i })).filter((l) => s.lit[l.i] === ghost);
    // Different guests start their search at different lamps rather than moving as one herd.
    choices.sort((a, b) => (distance(p, a) + ((a.i + p.id * 3) % 12) * .7) - (distance(p, b) + ((b.i + p.id * 3) % 12) * .7));
    if (choices[0]) target = choices[0];
    else if (ghost) target = w.players.find((q) => q.id !== p.id && q.here) ?? p;
  }
  let x = target.x, z = target.z;
  const f = floorAt(p.z), to = floorAt(z), inGap = Math.abs(p.z + f * 12) > 4;
  if (f !== to || inGap) {
    const side = p.x < 0 ? -8.6 : 8.6;
    x = side;
    z = Math.abs(p.x - side) > .6 && !inGap ? -f * 12 : -to * 12;
  }
  if (s.doors[f] > w.clock && !ghost && Math.sign(p.x) !== Math.sign(x) && Math.abs(p.z + f * 12) < 2.65) { z = -f * 12 + 3; x = p.x; }
  const d = Math.hypot(x - p.x, z - p.z);
  return { ...idleInput(), mx: d > .3 ? (x - p.x) / d : 0, mz: d > .3 ? (z - p.z) / d : 0, yaw: atan2(x - p.x, z - p.z), sprint: false };
}
const fresh = (): World => ({ players: [], clock: 0, state: { ghost: -1, lit: LAMPS.map((_, i) => i % 4 === 0), smoke: LAMPS.map(() => 0), doors: [0, 0, 0], lanterns: [], ready: [], points: [], luck: chance(1e6), winner: '', hold: 0, started: false, boo: -9 } });
export const inn: Rules<World, Act, Event> = {
  over: (w) => !!w.state.winner,
  open: (w) => w.state.started ? [] : undefined,
  valid: (a) => !!a && typeof a === 'object' && ['lamp', 'boo', 'door'].includes(a.k),
  start(game) {
    while (game.world.players.length < 4) { const id = game.join(['Mabel', 'Ralph', 'Dot', 'Cecil'][game.world.players.length], (game.world.players[0].look + game.world.players.length + 1) % 12); game.world.players[id].bot = true; }
    const w = game.world; w.state.started = true;
    haunt(w, chance(w.players.length));
  },
  visible(w, key, seat) {
    if (key !== 'players' || seen(w, seat)) return;
    return w.players.map((p) => p.id === w.state.ghost ? { ...p, here: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, speed: 0, grounded: true } : p);
  },
  predict: (body, me, input, _clock, w) => { Object.assign(body, { id: me.id }); movePlayer(body, input, w); },
  save: () => ({ whole: true }),
  load(w, more) {
    // A guest is never told where a hidden ghost was. It begins again in the attic, and the lamps stay as they are.
    if (more === undefined && w.state.started && !w.state.winner && !w.players[w.state.ghost].here) haunt(w, w.state.ghost);
    return inn.create(w);
  },
  create(world = fresh()): Sim<World, Act, Event> {
    return {
      world, events: [],
      join(name, look, seat) {
        const id = seat ?? world.players.length;
        if (id < 0 || id >= 8 || id > world.players.length || world.state.started && seat === undefined || world.players[id]?.here && !world.players[id].bot) return -1;
        world.players[id] = { ...walker((id % 2 ? 1 : -1) * (4.4 + Math.floor(id / 2) * .55), 2.6 - Math.floor(id / 4) * 1.2), id, name, look, here: true, pitch: 0 };
        world.state.lanterns[id] = { held: true, x: 0, z: 0, until: 0, safe: 0 }; world.state.ready[id] = [0, 0, 0]; world.state.points[id] = 0;
        return id;
      },
      back(id) { const p = world.players[id]; if (!p || p.here && !p.bot) return false; p.here = true; p.bot = false; return true; },
      leave(id) { const p = world.players[id]; if (p) p.bot = true; },
      drive(id, input) { if (world.players[id]?.here && !world.state.winner) movePlayer(world.players[id], input, world); },
      act(id, a) { if (inn.valid!(a)) action(world, id, a, this.events); },
      step() {
        if (!world.state.started || world.state.winner) return;
        world.clock += TICK;
        for (const p of world.players) {
          const l = world.state.lanterns[p.id];
          if (!l.held && world.clock >= l.until) { l.held = true; l.safe = world.clock + 3; }
          if (p.bot && p.here) {
            movePlayer(p, { ...idleInput(), ...imperfect(botInput(world, p), world.clock, personality(world.state.luck + p.id)) }, world);
            // A bot needs a moment to press a button, like anybody.
            if ((Math.round(world.clock * 60) + p.id * 11) % 30 === 0) for (const k of ['lamp', 'boo', 'door'] as const) action(world, p.id, { k }, this.events);
          }
        }
        world.state.hold = world.state.lit.every(Boolean) ? world.state.hold + TICK : 0;
        if (world.state.hold >= 5) world.state.winner = 'friends';
        else if (world.clock >= LENGTH) world.state.winner = 'ghost';
      },
    };
  },
};

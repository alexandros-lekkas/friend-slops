import { atan2, cos, sin } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

export const LENGTH = 180;
/** Dinners for each cook. More than six get in each other's way. */
export const EACH = 8;
/** Bots help, but dinner needs you: two of them alone fall short. */
const PAUSE = 1.6;
export const goal = (w: { players: unknown[] }) => EACH * Math.min(6, w.players.length);
export type Kind = 'tomato' | 'fish';
export interface Action { type: 'work' | 'throw' }
export type Event = 'chop' | 'splat' | 'serve' | 'pan';
export interface Food {
  id: number; kind: Kind; stage: number; holder: number; stuck: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  flight: number; from: number; cook: number; born: number;
}
export interface State {
  food: Food[]; next: number; delivered: number; orders: Kind[]; sequence: number;
  cooldown: number[]; splats: number[]; cooked: number[];
}
export type World = Field<State>;
export const STATIONS = {
  tomato: { x: -4.7, z: 2.4 }, fish: { x: 4.7, z: 2.4 },
  chop: { x: -4.7, z: -1.3 }, cook: { x: 4.7, z: -1.3 }, serve: { x: 0, z: -4.7 },
};
export const wave = (w: World) => Math.min(3, 1 + Math.floor(w.clock / 60));
export const roll = (clock: number) => sin(clock * 1.45) * (0.35 + Math.min(2, Math.floor(clock / 60)) * 0.22);
export const panAt = (clock: number, i: number) => ({ x: sin(clock * 0.8 + i * 2.4) * 3.2, z: 0.4 - i * 2.3 });
const near = (a: { x: number; z: number }, b: { x: number; z: number }, radius = 1.55) => Math.hypot(a.x - b.x, a.z - b.z) < radius;
export const held = (w: World, seat: number) => w.state.food.find((f) => f.holder === seat && !f.stuck);
const attached = (w: World, seat: number) => w.state.food.find((f) => f.holder === seat && f.stuck);
const order = (n: number): Kind => n % 5 === 0 || n % 5 === 3 ? 'fish' : 'tomato';
function remove(w: World, f: Food) { w.state.food.splice(w.state.food.indexOf(f), 1); }
function pickup(f: Food, p: Runner) { f.holder = p.id; f.stuck = false; f.cook = 0; f.vx = f.vy = f.vz = f.flight = 0; }
function work(w: World, p: Runner, events: Event[]) {
  const f = held(w, p.id);
  if (f) {
    if (f.stage < 3 && near(p, STATIONS.chop)) { f.stage++; events.push('chop'); return; }
    if (f.stage === 3 && near(p, STATIONS.cook)) {
      const pots = w.state.food.filter((other) => other.cook > 0);
      if (pots.length >= 2) {
        // No pot is free: change it for one that is done. Otherwise a crew with full hands would wait for ever.
        const done = pots.find((other) => other.stage === 4);
        if (!done) return;
        Object.assign(f, { holder: -1, cook: w.clock + 4, x: done.x, y: done.y, z: done.z });
        pickup(done, p);
        return;
      }
      f.holder = -1; f.cook = w.clock + 4; f.x = 4.7; f.z = -1.3 + (pots.some((other) => other.z < -1.3) ? 0.48 : -0.48); f.y = 1.1;
      return;
    }
    if (f.stage === 4 && near(p, STATIONS.serve)) {
      const ticket = w.state.orders.indexOf(f.kind);
      if (ticket < 0) return;
      w.state.orders[ticket] = order(w.state.sequence++);
      w.state.delivered++; w.state.cooked[p.id] = (w.state.cooked[p.id] ?? 0) + 1;
      remove(w, f); events.push('serve'); return;
    }
    // Set something down for a friend without launching it.
    f.holder = -1; f.x = p.x + sin(p.yaw) * 0.55; f.z = p.z + cos(p.yaw) * 0.55; f.y = 0.2;
    return;
  }
  const stuck = attached(w, p.id);
  if (stuck) { pickup(stuck, p); return; }
  const loose = w.state.food.filter((food) => food.holder < 0 && !food.flight && (!food.cook || food.stage === 4) && near(p, food, 1.65))
    .sort((a, b) => Number(b.stage === 4) - Number(a.stage === 4) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (loose) { pickup(loose, p); return; }
  for (const kind of ['tomato', 'fish'] as const) if (near(p, STATIONS[kind]) && w.state.food.length < 32) {
    w.state.food.push({ id: w.state.next++, kind, stage: 0, holder: p.id, stuck: false,
      x: p.x, y: 1, z: p.z, vx: 0, vy: 0, vz: 0, flight: 0, from: p.id, cook: 0, born: w.clock });
    return;
  }
}
function act(w: World, seat: number, action: Action, events: Event[]) {
  const p = w.players[seat];
  if (!p?.here || w.clock >= LENGTH || (w.state.cooldown[seat] ?? 0) > w.clock) return;
  w.state.cooldown[seat] = w.clock + 0.24;
  if (action.type === 'work') { work(w, p, events); return; }
  const f = held(w, seat) ?? attached(w, seat);
  if (!f) return;
  f.holder = -1; f.stuck = false; f.x = p.x; f.z = p.z; f.y = p.y + 1.2;
  f.vx = sin(p.yaw) * 9; f.vz = cos(p.yaw) * 9; f.vy = 2.5; f.flight = 1.1; f.from = seat;
}
function destination(p: Runner, w: World) {
  const f = held(w, p.id);
  if (f) return f.stage < 3 ? STATIONS.chop : f.stage === 3 ? STATIONS.cook : STATIONS.serve;
  const ready = w.state.food.find((food) => food.holder < 0 && food.stage === 4);
  if (ready) return ready;
  if (w.state.food.some((food) => food.cook && food.from === p.id)) return STATIONS.cook;
  return STATIONS[w.state.orders[p.id % 3]];
}
export const galley = walking<State, Action, Event>({
  create: () => ({ food: [], next: 0, delivered: 0, orders: ['tomato', 'fish', 'tomato'], sequence: 3, cooldown: Array(8).fill(0), splats: Array(8).fill(0), cooked: Array(8).fill(0) }),
  bots: 3,
  spawn(p) { p.x = (p.id % 4 - 1.5) * 1.1; p.z = 1 + Math.floor(p.id / 4); },
  fence(p, w) {
    p.x = Math.max(-4.05, Math.min(4.05, p.x + roll(w.clock) * TICK * (p.y > 0.05 ? 0 : 1)));
    p.z = Math.max(-4.05, Math.min(4.05, p.z));
  },
  bot(p, w) {
    if (!p.here || w.clock >= LENGTH) return {};
    const dest = destination(p, w), dx = dest.x - p.x, dz = dest.z - p.z, distance = Math.hypot(dx, dz);
    return { mx: distance > 1.25 ? dx / distance : 0, mz: distance > 1.25 ? dz / distance : 0, yaw: atan2(dx, dz) };
  },
  valid: (a) => !!a && typeof a === 'object' && (a.type === 'work' || a.type === 'throw'), act,
  step(w, events) {
    if (w.clock >= LENGTH) return;
    for (const p of w.players) {
      if (p.bot && p.here && near(p, destination(p, w), 1.45)) {
        const f = held(w, p.id);
        // Leave a full stove alone until a space opens; do not drop the ingredient.
        if (!(f?.stage === 3 && w.state.food.filter((food) => food.cook && food.stage < 4).length >= 2) && w.clock >= (w.state.cooldown[p.id] ?? 0) + PAUSE) act(w, p.id, { type: 'work' }, events);
      }
      if (!p.here) for (const f of w.state.food.filter((food) => food.holder === p.id)) {
        f.holder = -1; f.stuck = false; f.x = p.x; f.z = p.z; f.y = 0.2;
      }
      if (!p.here || p.y > 0.4) continue;
      for (let i = 0; i < wave(w); i++) if (near(p, panAt(w.clock, i), 0.49) && (w.state.splats[p.id] ?? 0) < w.clock) {
        w.state.splats[p.id] = w.clock + 1.5;
        const f = held(w, p.id);
        if (f) { act(w, p.id, { type: 'throw' }, events); events.push('pan'); }
      }
    }
    for (const f of [...w.state.food]) {
      if (f.holder >= 0) continue;
      if (f.cook) {
        if (w.clock >= f.cook) f.stage = 4;
        continue;
      }
      if (f.flight > 0) {
        f.flight -= TICK; f.vy -= 7 * TICK;
        f.x += f.vx * TICK; f.z += f.vz * TICK; f.y += f.vy * TICK;
        const target = w.players.find((p) => p.here && p.id !== f.from && near(p, f, 0.6) && Math.abs(f.y - (p.y + 1.1)) < 0.9);
        if (target && w.state.food.filter((food) => food.holder === target.id && food.stuck).length < 3) {
          f.holder = target.id; f.stuck = true; f.flight = 0; events.push('splat');
        } else if (f.y <= 0.2 || Math.abs(f.x) > 4.2 || Math.abs(f.z) > 4.2 || f.flight <= 0) {
          f.flight = 0; f.y = 0.2; f.x = Math.max(-4, Math.min(4, f.x)); f.z = Math.max(-4, Math.min(4, f.z));
        }
      } else { f.x = Math.max(-4, Math.min(4, f.x + roll(w.clock) * TICK * 1.6)); }
      if (w.clock - f.born > 45 && !f.flight) remove(w, f);
    }
  },
  over: (w) => w.clock >= LENGTH,
});
export function instruction(w: World, seat: number): string {
  const p = w.players[seat], f = held(w, seat);
  if (!p) return '';
  if (!f && attached(w, seat)) return 'Work · peel it off!';
  if (f) return f.stage < 3 ? `Chop ${f.stage}/3 · board` : f.stage === 3 ? 'Cook · stove' : 'Serve · hatch';
  return 'Grab → chop → cook → hatch';
}

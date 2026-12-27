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
/** Who and where, for sounds, crumbs and splashes. `way` is the side a big wave throws everybody to. */
export interface Event { k: 'grab' | 'chop' | 'cook' | 'ready' | 'throw' | 'splat' | 'peel' | 'serve' | 'no' | 'pan' | 'fall' | 'warn' | 'wave'; seat: number; x: number; y: number; z: number; kind?: Kind; way?: number }
export interface Food {
  id: number; kind: Kind; stage: number; holder: number; stuck: boolean;
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  flight: number; from: number; cook: number; born: number;
}
export interface State {
  food: Food[]; next: number; delivered: number; orders: Kind[]; sequence: number;
  cooldown: number[]; splats: number[]; cooked: number[];
  /** When each cook last lost their footing, and when each gull last swallowed a dinner. */
  fell: number[]; gulps: number[];
}
export type World = Field<State>;
export const STATIONS = {
  tomato: { x: -4.7, z: 2.4 }, fish: { x: 4.7, z: 2.4 },
  chop: { x: -4.7, z: -1.3 }, cook: { x: 4.7, z: -1.3 }, serve: { x: 0, z: -4.7 },
};
/** Where the three hungry gulls sit on the sill. */
export const GULLS = [-1.55, 0, 1.55];
export const wave = (w: World) => Math.min(3, 1 + Math.floor(w.clock / 60));
/** How fast the deck carries whoever stands on it, in metres a second. Towards +x when that side is low. */
export const roll = (clock: number) => sin(clock * 1.45) * (0.35 + Math.min(2, Math.floor(clock / 60)) * 0.22);

/** When the big waves hit. The ship leans the wrong way first, then goes over. */
export const WAVES = [11, 26, 40, 53, 66, 78, 90, 101, 112, 123, 134, 145, 156, 167];
export const WARN = 1.5, FALL = 1.1;
/** The big wave that is near now: which one, how long since it hit and the side it throws everybody to. */
export function surge(clock: number): { n: number; t: number; way: number } | undefined {
  for (let n = 0; n < WAVES.length; n++) {
    const t = clock - WAVES[n];
    if (t >= -WARN && t < 2.4) return { n, t, way: n % 2 ? -1 : 1 };
  }
  return undefined;
}
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** The angle of the ship in radians. Positive: +x is low. */
export function heel(clock: number): number {
  const big = surge(clock);
  if (!big) return roll(clock) * 0.19;
  const { t, way } = big, lean = t < 0 ? -0.4 * smooth((t + WARN) / 1.1) : t < 0.4 ? -0.4 + 1.4 * smooth(t / 0.4) : 1 - smooth((t - 1.1) / 1.3);
  return roll(clock) * 0.19 * (1 - Math.abs(lean) * 0.7) + way * lean * 0.36;
}
/** How fast a big wave sweeps the deck. Over before a good jump is. */
export function sweep(clock: number): number {
  const big = surge(clock);
  return big && big.t > 0.12 && big.t < 0.92 ? big.way * 8.6 * sin((big.t - 0.12) / 0.8 * Math.PI) : 0;
}
/** Beside a counter there is something to hold on to. */
export const braced = (p: { x: number; z: number }) => Math.abs(p.x) > 3.05 || p.z < -3.05;
export const down = (w: World, seat: number) => w.clock - (w.state.fell[seat] ?? -9) < FALL;
/** Pans go where the deck goes, a little late. */
export const panAt = (clock: number, i: number) => ({ x: -sin(clock * 1.45 * (i === 1 ? 0.5 : 1) + 0.9 + i * 1.7) * 2.9, z: 1.7 - i * 2 });
const near = (a: { x: number; z: number }, b: { x: number; z: number }, radius = 1.55) => Math.hypot(a.x - b.x, a.z - b.z) < radius;
export const held = (w: World, seat: number) => w.state.food.find((f) => f.holder === seat && !f.stuck);
const attached = (w: World, seat: number) => w.state.food.find((f) => f.holder === seat && f.stuck);
const order = (n: number): Kind => n % 5 === 0 || n % 5 === 3 ? 'fish' : 'tomato';
function remove(w: World, f: Food) { w.state.food.splice(w.state.food.indexOf(f), 1); }
const say = (events: Event[], k: Event['k'], p: { id?: number; x: number; y?: number; z: number }, more: Partial<Event> = {}) =>
  events.push({ k, seat: p.id ?? -1, x: p.x, y: p.y ?? 0, z: p.z, ...more });
/** What the gulls at the hatch swallow. False when none of them asked for it. */
function serve(w: World, f: Food, seat: number, events: Event[]): boolean {
  const s = w.state, bird = s.orders.indexOf(f.kind);
  if (bird < 0) return false;
  s.orders[bird] = order(s.sequence++);
  s.gulps[bird] = w.clock;
  s.delivered++; s.cooked[seat] = (s.cooked[seat] ?? 0) + 1;
  remove(w, f);
  say(events, 'serve', { id: seat, x: GULLS[bird], y: 1.5, z: -5.2 }, { kind: f.kind });
  return true;
}
/** Feet away, and dinner goes on without them. */
function fall(w: World, p: Runner, k: 'fall' | 'pan', way: number, events: Event[]) {
  w.state.fell[p.id] = w.clock;
  w.state.cooldown[p.id] = w.clock + FALL * 0.8;
  const f = held(w, p.id);
  if (f) toss(f, p, way * 7, sin(p.yaw) * 2, 4.4);
  say(events, k, p, { way });
}
function toss(f: Food, p: Runner, vx: number, vz: number, vy: number) {
  Object.assign(f, { holder: -1, stuck: false, x: p.x, y: p.y + 1.4, z: p.z, vx, vy, vz, flight: 1.1, from: p.id });
}
function pickup(f: Food, p: Runner) { f.holder = p.id; f.stuck = false; f.cook = 0; f.vx = f.vy = f.vz = f.flight = 0; }
function work(w: World, p: Runner, events: Event[]) {
  const f = held(w, p.id);
  if (f) {
    if (f.stage < 3 && near(p, STATIONS.chop)) { f.stage++; say(events, 'chop', p, { kind: f.kind }); return; }
    if (f.stage === 3 && near(p, STATIONS.cook)) {
      const pots = w.state.food.filter((other) => other.cook > 0);
      if (pots.length >= 2) {
        // No pot is free: change it for one that is done. Otherwise a crew with full hands would wait for ever.
        const done = pots.find((other) => other.stage === 4);
        if (!done) return;
        Object.assign(f, { holder: -1, cook: w.clock + 4, x: done.x, y: done.y, z: done.z });
        pickup(done, p);
        say(events, 'cook', p);
        return;
      }
      f.holder = -1; f.cook = w.clock + 4; f.x = 4.7; f.z = -1.3 + (pots.some((other) => other.z < -1.3) ? 0.48 : -0.48); f.y = 1.1;
      say(events, 'cook', p);
      return;
    }
    if (f.stage === 4 && near(p, STATIONS.serve)) {
      if (!serve(w, f, p.id, events)) say(events, 'no', p);
      return;
    }
    // Set something down for a friend without launching it.
    f.holder = -1; f.x = p.x + sin(p.yaw) * 0.55; f.z = p.z + cos(p.yaw) * 0.55; f.y = 0.2;
    return;
  }
  const stuck = attached(w, p.id);
  if (stuck) { pickup(stuck, p); say(events, 'peel', p); return; }
  const loose = w.state.food.filter((food) => food.holder < 0 && !food.flight && (!food.cook || food.stage === 4) && near(p, food, 1.65))
    .sort((a, b) => Number(b.stage === 4) - Number(a.stage === 4) || Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (loose) { pickup(loose, p); say(events, 'grab', p); return; }
  for (const kind of ['tomato', 'fish'] as const) if (near(p, STATIONS[kind]) && w.state.food.length < 32) {
    w.state.food.push({ id: w.state.next++, kind, stage: 0, holder: p.id, stuck: false,
      x: p.x, y: 1, z: p.z, vx: 0, vy: 0, vz: 0, flight: 0, from: p.id, cook: 0, born: w.clock });
    say(events, 'grab', p);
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
  toss(f, p, sin(p.yaw) * 9, cos(p.yaw) * 9, 2.5);
  say(events, 'throw', p);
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
  create: () => ({ food: [], next: 0, delivered: 0, orders: ['tomato', 'fish', 'tomato'], sequence: 3, cooldown: Array(8).fill(0), splats: Array(8).fill(0), cooked: Array(8).fill(0), fell: Array(8).fill(-9), gulps: [-9, -9, -9] }),
  bots: 3,
  spawn(p) { p.x = (p.id % 4 - 1.5) * 1.1; p.z = 3.1 + Math.floor(p.id / 4) * 0.9; },
  fence(p, w) {
    // On the seat of their trousers nobody gets far by running.
    if (down(w, p.id)) { p.x -= p.vx * TICK * 0.85; p.z -= p.vz * TICK * 0.85; }
    const carried = p.y > 0.05 ? 0 : roll(w.clock) + (braced(p) ? 0 : sweep(w.clock));
    p.x = Math.max(-4.05, Math.min(4.05, p.x + carried * TICK));
    p.z = Math.max(-4.05, Math.min(4.05, p.z));
  },
  bot(p, w) {
    if (!p.here || w.clock >= LENGTH) return {};
    const dest = destination(p, w), dx = dest.x - p.x, dz = dest.z - p.z, distance = Math.hypot(dx, dz);
    const big = surge(w.clock);
    // One in three sees it coming.
    const jump = !!big && big.t > 0.1 && big.t < 0.2 && (p.id + big.n) % 3 === 0;
    return { jump, mx: distance > 1.25 ? dx / distance : 0, mz: distance > 1.25 ? dz / distance : 0, yaw: atan2(dx, dz) };
  },
  valid: (a) => !!a && typeof a === 'object' && (a.type === 'work' || a.type === 'throw'), act,
  step(w, events) {
    if (w.clock >= LENGTH) return;
    const big = surge(w.clock), at = (t: number) => !!big && big.t >= t && big.t - TICK < t;
    if (at(-WARN)) say(events, 'warn', { x: 0, z: 0 }, { way: big!.way });
    if (at(0.2)) {
      say(events, 'wave', { x: big!.way * -5.5, y: 1.8, z: 0 }, { way: big!.way });
      for (const p of w.players) if (p.here && p.y <= 0.05 && !braced(p)) fall(w, p, 'fall', big!.way, events);
    }
    for (const p of w.players) {
      if (p.bot && p.here && near(p, destination(p, w), 1.45)) {
        const f = held(w, p.id);
        // Leave a full stove alone until a space opens; do not drop the ingredient.
        if (!(f?.stage === 3 && w.state.food.filter((food) => food.cook && food.stage < 4).length >= 2) && w.clock >= (w.state.cooldown[p.id] ?? 0) + PAUSE) act(w, p.id, { type: 'work' }, events);
      }
      if (!p.here) for (const f of w.state.food.filter((food) => food.holder === p.id)) {
        f.holder = -1; f.stuck = false; f.x = p.x; f.z = p.z; f.y = 0.2;
      }
      // Nobody is tripped before they have looked round.
      if (!p.here || p.y > 0.4 || w.clock < 5) continue;
      for (let i = 0; i < wave(w); i++) if (near(p, panAt(w.clock, i), 0.49) && (w.state.splats[p.id] ?? 0) < w.clock) {
        w.state.splats[p.id] = w.clock + 1.5;
        fall(w, p, 'pan', panAt(w.clock + 0.05, i).x > panAt(w.clock, i).x ? 1 : -1, events);
      }
    }
    for (const f of [...w.state.food]) {
      if (f.holder >= 0) continue;
      if (f.cook) {
        if (w.clock >= f.cook && f.stage < 4) { f.stage = 4; say(events, 'ready', f); }
        continue;
      }
      if (f.flight > 0) {
        f.flight -= TICK; f.vy -= 7 * TICK;
        f.x += f.vx * TICK; f.z += f.vz * TICK; f.y += f.vy * TICK;
        if (f.stage === 4 && f.z < -3.9 && Math.abs(f.x) < 2.5 && serve(w, f, f.from, events)) continue;
        const target = w.players.find((p) => p.here && p.id !== f.from && near(p, f, 0.6) && Math.abs(f.y - (p.y + 1.1)) < 0.9);
        if (target && w.state.food.filter((food) => food.holder === target.id && food.stuck).length < 3) {
          f.holder = target.id; f.stuck = true; f.flight = 0; say(events, 'splat', target, { kind: f.kind });
        } else if (f.y <= 0.2 || Math.abs(f.x) > 4.2 || Math.abs(f.z) > 4.2 || f.flight <= 0) {
          f.flight = 0; f.y = 0.2; f.x = Math.max(-4, Math.min(4, f.x)); f.z = Math.max(-4, Math.min(4, f.z));
        }
      } else { f.x = Math.max(-4, Math.min(4, f.x + (roll(w.clock) * 1.6 + sweep(w.clock)) * TICK)); }
      if (w.clock - f.born > 45 && !f.flight) remove(w, f);
    }
  },
  over: (w) => w.clock >= LENGTH,
});
/** What the hands would do here and now, for the button. Nothing: no button. */
export function chore(w: World, seat: number): string {
  const p = w.players[seat], f = held(w, seat);
  if (!p) return '';
  if (f) {
    if (f.stage < 3 && near(p, STATIONS.chop)) return 'Chop';
    if (f.stage === 3 && near(p, STATIONS.cook)) return 'Cook';
    return f.stage === 4 && near(p, STATIONS.serve) ? 'Serve' : 'Drop';
  }
  if (attached(w, seat)) return 'Peel off';
  return near(p, STATIONS.tomato) || near(p, STATIONS.fish) || w.state.food.some((food) => food.holder < 0 && !food.flight && (!food.cook || food.stage === 4) && near(p, food, 1.65)) ? 'Grab' : '';
}
/** Where to go next with what is in your hands. */
export function next(w: World, seat: number): { x: number; z: number } | undefined {
  const p = w.players[seat];
  if (!p || (!held(w, seat) && attached(w, seat))) return undefined;
  const f = held(w, seat);
  if (f) return f.stage < 3 ? STATIONS.chop : f.stage === 3 ? STATIONS.cook : STATIONS.serve;
  return w.state.food.find((food) => food.holder < 0 && food.stage === 4) ?? w.state.food.find((food) => food.holder < 0 && !food.cook && !food.flight) ?? STATIONS[w.state.orders[seat % 3]];
}

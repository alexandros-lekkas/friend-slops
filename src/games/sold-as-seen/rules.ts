import { atan2, cos, hypot, sin } from '../../sim/exact';
import { angleBetween, TICK } from '../../sim/stride';
import { goTo } from '../party/bots';
import { idleInput, type Input } from '../party/types';
import { walking, type Field, type Runner } from '../party/walking';

export const titles = ['lamp', 'vase', 'chair', 'box', 'radio', 'plant', 'umbrella stand'];
/** `by` is the seat that picked it up, `who` the friend who was inside, or -1. */
export interface Lot { x: number; z: number; kind: number; turn: number; by: number; who: number; at: number }
export interface Sneeze { x: number; z: number; lot: number; at: number; big: boolean }
interface State {
  lots: Lot[]; guard: number;
  /** Which thing each seat is, or -1. Only your own reaches you before the end. */
  owners: number[];
  /** Found friends search too. */
  found: boolean[];
  points: number[]; left: number; end: number; missAt: number;
  /** When the nose cannot be held any longer, and when it may be let go again. */
  itch: number[]; ready: number[];
  /** Where each searcher looks. */
  look: number[];
  sneezes: Sneeze[];
  /** Where each searcher last saw every thing. Never sent. */
  seen: [x: number, z: number, turn: number][][];
  /** What a bot thinks is somebody. Never sent. */
  hunch: number[];
}
export type Market = Field<State>;
type Act = { do: 'use' };
export type Bell = 'sneeze' | 'burst' | 'sold' | 'miss' | 'swap' | 'lights';

/** Everybody finds a place while the searcher's head is in a bag. */
export const DARK = 9;
export const AGAIN = 4;
const ROUND = 80, HOLD = 13, MISS = 4;
export const HALF = { x: 8.4, z: 5.8 };
/** The two carts in the middle, which one can hide behind. */
export const CARTS = [{ x: -3.7, z: -0.4 }, { x: 3.7, z: 0.4 }];
const CART = { x: 1.45, z: 0.8 };
const STOCK = 30;
/** Things stay this much nearer to the middle, with room behind them to look out from. */
const EDGE = 0.7;

const round = (n: number) => Math.round(n * 1000) / 1000;
const luck = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const take = (pool: number[]) => pool.splice(Math.floor(luck() * pool.length), 1)[0];
export const searches = (s: State, seat: number) => seat === s.guard || !!s.found[seat];
const spots = (lots: Lot[]) => lots.map((l): [number, number, number] => [l.x, l.z, l.turn]);
export const dark = (w: Market) => w.state.guard >= 0 && w.clock < DARK;

/** Keeps a round thing out of the carts and inside the street. */
function keep(p: { x: number; z: number }, r: number, edge = 0) {
  for (const c of CARTS) {
    const dx = p.x - c.x, dz = p.z - c.z, ox = CART.x + r - Math.abs(dx), oz = CART.z + r - Math.abs(dz);
    if (ox <= 0 || oz <= 0) continue;
    if (ox < oz) p.x = c.x + (CART.x + r) * (dx < 0 ? -1 : 1);
    else p.z = c.z + (CART.z + r) * (dz < 0 ? -1 : 1);
  }
  p.x = Math.max(edge - HALF.x, Math.min(HALF.x - edge, p.x));
  p.z = Math.max(edge - HALF.z, Math.min(HALF.z - edge, p.z));
}
function apart(p: { x: number; z: number }, lots: Lot[], room: number, self = -1) {
  lots.forEach((lot, i) => {
    if (i === self || lot.by >= 0) return;
    const dx = p.x - lot.x, dz = p.z - lot.z, d = hypot(dx, dz);
    if (d >= room || d < 0.001) return;
    p.x = lot.x + dx / d * room;
    p.z = lot.z + dz / d * room;
  });
}

/** Another street every round, so nobody can tell afterwards what has moved. */
function stock(): Lot[] {
  const lots: Lot[] = [];
  for (let tries = 0; lots.length < STOCK && tries < 4000; tries++) {
    const at = { x: round((luck() * 2 - 1) * (HALF.x - EDGE)), z: round((luck() * 2 - 1) * (HALF.z - EDGE)) };
    const was = { ...at };
    keep(at, 0.5, EDGE);
    if (at.x !== was.x || at.z !== was.z || hypot(at.x, at.z - 4.6) < 1.4) continue;
    if (lots.some((l) => hypot(l.x - at.x, l.z - at.z) < 1.15)) continue;
    lots.push({ ...at, kind: lots.length % titles.length, turn: round(luck() * 6.28), by: -1, who: -1, at: 0 });
  }
  return lots;
}

/** What a searcher has in the picture, and a little more for whoever turns fast. */
export function inView(p: { x: number; z: number }, look: number, lot: { x: number; z: number }) {
  const dx = lot.x - p.x, dz = lot.z - p.z, d = hypot(dx, dz);
  return d < 4.5 || dx * sin(look) + dz * cos(look) > 0.25 * d;
}

/** The thing right before you. */
export function nearest(w: Market, seat: number) {
  const p = w.players[seat], look = w.state.look[seat] ?? p.yaw;
  let best = 1.5, found = -1;
  w.state.lots.forEach((lot, i) => {
    if (lot.by >= 0) return;
    const dx = lot.x - p.x, dz = lot.z - p.z, d = hypot(dx, dz);
    if (d > 1.9) return;
    const far = d - 0.7 * (dx * sin(look) + dz * cos(look)) / Math.max(d, 0.01);
    if (far < best) { best = far; found = i; }
  });
  return found;
}
export function closest(w: Market, lot: { x: number; z: number }) {
  let d = 99;
  for (const p of w.players) if (p.here && searches(w.state, p.id)) d = Math.min(d, hypot(p.x - lot.x, p.z - lot.z));
  return d;
}
/** A sneeze right behind the searcher pays best. */
export const worth = (w: Market, seat: number) => {
  const lot = w.state.lots[w.state.owners[seat]], d = lot ? closest(w, lot) : 99;
  return d < 2.6 ? 3 : d < 5 ? 2 : 1;
};

function assign(w: Market, mend = false) {
  const s = w.state;
  if (!s.lots.length) s.lots = stock();
  const pool = s.lots.flatMap((lot, i) => lot.by >= 0 || s.owners.includes(i) ? [] : [i]);
  s.owners = w.players.map((p, id) => {
    if (searches(s, id) || (!p.here && !p.bot)) return -1;
    const mine = s.owners[id] ?? -1;
    return mine >= 0 ? mine : take(pool);
  });
  s.left = s.owners.filter((n) => n >= 0).length;
  s.found = w.players.map((_, id) => !!s.found[id]);
  s.points = w.players.map((_, id) => s.points[id] ?? 0);
  s.itch = w.players.map(() => Math.max(w.clock, DARK) + 6 + luck() * 8);
  s.ready = w.players.map((_, id) => mend ? s.ready[id] ?? 0 : 0);
  s.look = w.players.map((p) => p.yaw);
  s.seen = w.players.map(() => spots(s.lots));
  s.hunch = w.players.map(() => -1);
}

function over(w: Market) {
  return w.state.guard >= 0 && w.clock >= DARK && (w.clock >= w.state.end || w.state.left === 0);
}

function sneeze(w: Market, seat: number, big: boolean, events: Bell[]) {
  const s = w.state, lot = s.lots[s.owners[seat]];
  if (!big) s.points[seat] += worth(w, seat);
  s.itch[seat] = w.clock + HOLD + luck() * 3;
  s.ready[seat] = w.clock + AGAIN;
  s.sneezes.push({ x: lot.x, z: lot.z, lot: s.owners[seat], at: w.clock, big });
  for (const p of w.players) {
    if (!p.bot || !searches(s, p.id)) continue;
    // They hear about where. Only who watches knows which.
    const near = s.lots.flatMap((l, i) => l.by < 0 && hypot(l.x - lot.x, l.z - lot.z) < (big ? 2 : 3.2) ? [i] : []);
    if (s.hunch[p.id] < 0) s.hunch[p.id] = inView(p, p.yaw, lot) && hypot(p.x - lot.x, p.z - lot.z) < 6 && luck() < 0.3 ? s.owners[seat] : take(near);
  }
  events.push(big ? 'burst' : 'sneeze');
}

function check(w: Market, seat: number, events: Bell[]) {
  const s = w.state, item = nearest(w, seat);
  if (item < 0 || w.clock < s.ready[seat]) return;
  s.ready[seat] = w.clock + 0.9;
  const who = s.owners.indexOf(item), lot = s.lots[item];
  Object.assign(lot, { by: seat, who, at: w.clock });
  if (who < 0) {
    s.end = Math.max(w.clock, s.end - MISS);
    s.missAt = w.clock;
    events.push('miss');
    return;
  }
  s.owners[who] = -1;
  s.found[who] = true;
  s.left--;
  s.points[seat] += 3;
  s.ready[who] = w.clock + 2;
  s.seen[who] = spots(s.lots);
  // Out they jump.
  Object.assign(w.players[who], { x: lot.x, y: 0.4, z: lot.z, vx: 0, vz: 0, vy: 6.5, yaw: w.players[seat].yaw + Math.PI, grounded: false, jumpHeld: false, buffer: 0 });
  events.push('sold');
}

function use(w: Market, seat: number, events: Bell[]) {
  const s = w.state;
  if (s.guard < 0 || !w.players[seat]?.here || over(w)) return;
  if (searches(s, seat)) { if (!dark(w)) check(w, seat, events); return; }
  const lot = s.lots[s.owners[seat]];
  if (!lot) return;
  if (dark(w)) lot.kind = (lot.kind + 1) % titles.length;
  else if (w.clock >= s.ready[seat]) sneeze(w, seat, false, events);
}

/** On tiptoe, and quicker while nobody can look. */
function sneak(w: Market, seat: number, mx: number, mz: number) {
  const s = w.state, id = s.owners[seat], lot = s.lots[id];
  if (!lot || !Number.isFinite(mx + mz) || hypot(mx, mz) < 0.1) return;
  const step = TICK * (dark(w) ? 3.4 : 1.5) / Math.max(1, hypot(mx, mz));
  const at = { x: lot.x + mx * step, z: lot.z + mz * step };
  apart(at, s.lots, 0.85, id);
  keep(at, 0.45, EDGE);
  lot.x = round(at.x);
  lot.z = round(at.z);
  lot.turn = round(lot.turn + angleBetween(lot.turn, atan2(mx, mz)) * 0.12);
  for (const p of w.players) {
    if (!p.bot || dark(w) || !searches(s, p.id)) continue;
    const d = hypot(p.x - lot.x, p.z - lot.z);
    if (d < 6 && inView(p, p.yaw, lot) && luck() < 0.008) s.hunch[p.id] = id;
  }
}

/** A bot walks to what it suspects, or looks round. */
function search(p: Runner, w: Market): Partial<Input> {
  const s = w.state;
  if (w.clock < s.ready[p.id] + 0.6) return {};
  const n = s.lots.length, stroll = (Math.floor(w.clock / 5) * 11 + p.id * 7) % n;
  const lot = s.lots[s.hunch[p.id]] ?? s.lots[stroll];
  const { mx, mz } = goTo(p, lot, 0.95);
  const pace = s.hunch[p.id] >= 0 ? 0.5 : 0.4;
  return { mx: mx * pace, mz: mz * pace };
}

/** Friends dressed as things have no body anybody could be sent. */
const hidden = (p: Runner): Runner => ({
  ...p, x: 0, y: -40, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, speed: 0, grounded: true, buffer: 0, jumpHeld: false,
});

function fence(p: Runner, w: Market) {
  if (!searches(w.state, p.id)) return;
  apart(p, w.state.lots, 0.62);
  keep(p, 0.3);
}

const walk = walking<State, Act, Bell>({
  create: () => ({ lots: [], guard: -1, owners: [], found: [], points: [], left: 0, end: DARK + ROUND, missAt: -9,
    itch: [], ready: [], look: [], sneezes: [], seen: [], hunch: [] }),
  bots: 4,
  bot: (p, w) => searches(w.state, p.id) && !dark(w) ? search(p, w) : {},
  fence,
  valid: (a) => a?.do === 'use',
  act: (w, seat, _a, events) => use(w, seat, events),
  step(w, events) {
    const s = w.state;
    if (s.guard < 0) return;
    if (w.clock >= DARK && w.clock - TICK < DARK) {
      // The street they see first is the one to remember, not the one before.
      s.seen = w.players.map(() => spots(s.lots));
      events.push('lights');
    }
    s.sneezes = s.sneezes.filter((e) => w.clock - e.at < 2);
    for (const p of w.players) {
      if (!p.here) continue;
      if (searches(s, p.id)) {
        if (p.bot) {
          s.look[p.id] = round(p.yaw);
          const lot = s.lots[s.hunch[p.id]];
          if (lot?.by === -1) {
            if (hypot(p.x - lot.x, p.z - lot.z) < 1.15 && w.clock >= s.ready[p.id] + 0.7 && !dark(w)) {
              use(w, p.id, events);
              s.hunch[p.id] = -1;
            }
          } else s.hunch[p.id] = -1;
        }
        s.lots.forEach((l, i) => {
          if (!dark(w) && (l.by >= 0 || inView(p, s.look[p.id], l))) s.seen[p.id][i] = [l.x, l.z, l.turn];
        });
        continue;
      }
      const lot = s.lots[s.owners[p.id]];
      if (!lot || over(w)) continue;
      if (p.bot) {
        const phase = (w.clock + p.id * 3.7) % 11, turn = p.id * 2.4 + Math.floor((w.clock + p.id * 3.7) / 11) * 1.9;
        const watched = w.players.some((q) => q.here && searches(s, q.id) && inView(q, s.look[q.id], lot));
        if (dark(w) ? w.clock > 1 && w.clock < 5 + p.id * 0.4 : phase < 2 && !watched) sneak(w, p.id, sin(turn), cos(turn));
        if (!dark(w) && w.clock > s.itch[p.id] - 3 && !watched) use(w, p.id, events);
      }
      if (!dark(w) && w.clock >= s.itch[p.id]) sneeze(w, p.id, true, events);
    }
    if (over(w)) s.owners.forEach((n, seat) => { if (n >= 0) s.points[seat] += 5; });
  },
  over,
  visible(w, seat) {
    const s = w.state;
    if (s.guard < 0 || over(w)) return { ...s, seen: [], hunch: [] };
    const own = <T>(list: T[], none: T) => list.map((n, i) => i === seat ? n : none);
    const base = { ...s, owners: own(s.owners, -1), itch: own(s.itch, 0), ready: own(s.ready, 0),
      points: s.points.map((n, i) => i === seat || searches(s, i) ? n : 0),
      look: s.look.map((n, i) => searches(s, i) ? n : 0), seen: [], hunch: [] };
    if (!searches(s, seat)) return base;
    if (dark(w)) return { ...base, lots: [] };
    const p = w.players[seat], seen = s.seen[seat];
    return { ...base,
      lots: seen ? s.lots.map((l, i) => ({ ...l, x: seen[i][0], z: seen[i][1], turn: seen[i][2] })) : s.lots,
      // Heard, not seen: from roughly over there.
      sneezes: s.sneezes.map((e) => e.lot >= 0 && inView(p, s.look[seat], e) ? e
        : { ...e, lot: -1, x: Math.floor(e.x / 4) * 4 + 2, z: Math.floor(e.z / 4) * 4 + 2 }) };
  },
});

export const market: typeof walk = {
  ...walk,
  visible(w, key, seat) {
    if (key === 'players' && w.state.guard >= 0 && !over(w)) return w.players.map((p) => searches(w.state, p.id) ? p : hidden(p));
    return walk.visible!(w, key, seat);
  },
  start(sim) {
    walk.start!(sim);
    const w = sim.world;
    w.state.guard = take(w.players.map((p) => p.id));
    assign(w);
    for (const p of w.players) Object.assign(p, p.id === w.state.guard ? { x: 0, z: 4.6 } : hidden(p), { yaw: Math.PI });
    w.state.look[w.state.guard] = Math.PI;
  },
  create(world) {
    const sim = walk.create(world), w = sim.world, { drive, join, leave, back } = sim;
    sim.drive = (id: number, input: Input) => {
      const s = w.state;
      if (s.guard < 0) drive(id, input);
      else if (searches(s, id)) {
        if (Number.isFinite(input.yaw)) s.look[id] = round(input.yaw);
        drive(id, dark(w) ? idleInput(input.yaw) : input);
      } else if (w.players[id]?.here) sneak(w, id, input.mx, input.mz);
    };
    sim.join = (name, look, seat) => {
      const old = seat === undefined ? undefined : w.players[seat];
      const id = join(name, look, seat);
      if (id >= 0 && old && w.state.guard >= 0) {
        const { x, y, z, yaw } = old;
        Object.assign(w.players[id], { x, y, z, yaw });
      }
      return id;
    };
    // Whoever leaves in the middle is played on, so an empty chair gives nobody away.
    sim.leave = (id) => {
      if (w.state.guard >= 0 && !over(w)) w.players[id].bot = true;
      else leave(id);
    };
    sim.back = (id) => {
      if (w.players[id]?.bot) { w.players[id].bot = false; return true; }
      return back(id);
    };
    return sim;
  },
  predict(body, me, input, clock, w) {
    if (searches(w.state, me.id) || w.state.guard < 0) walk.predict(body, me, dark(w) ? idleInput(input.yaw) : input, clock, w);
  },
  load(w, more) {
    if (more === undefined && w.state.guard >= 0 && !over(w)) assign(w, true);
    return market.create(w);
  },
};

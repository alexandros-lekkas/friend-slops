import { TICK } from '../../sim/stride';
import { walking, type Field } from '../party/walking';
import type { Input } from '../party/types';

export const titles = ['lamp', 'vase', 'chair', 'box', 'radio', 'plant', 'umbrella stand'];
export interface Lot { x: number; z: number; kind: number; turn: number; sold: boolean; found?: boolean; checkedAt?: number }
interface State {
  lots: Lot[]; guard: number; owners: number[]; points: number[]; ready: number[];
  paid: boolean; end: number; left: number; soundLot: number; soundUntil: number; missUntil: number; nextCheck: number;
}
export type Market = Field<State>;
type Act = { do: 'use' };
type Bell = 'rattle' | 'sold' | 'miss';

const rounded = (n: number) => Math.round(n * 1000) / 1000;

// The western loading gallery rises in eight shallow steps.
export function marketFloor(x: number, z: number) {
  return x <= -4.8 ? Math.min(8, Math.max(0, Math.floor((z + 3.6) / .4) + 1)) * .16 : 0;
}

function stock(): Lot[] {
  return Array.from({ length: 32 }, (_, i) => ({
    x: rounded(((i % 8) - 3.5) * 1.77 + Math.sin(i * 7) * 0.36),
    z: rounded((Math.floor(i / 8) - 1.5) * 2.3 + Math.cos(i * 3) * 0.51),
    kind: (i + Math.floor(i / 8)) % titles.length, turn: rounded(Math.sin(i * 31) * 1.1), sold: false,
  }));
}

function draw(pool: number[]) {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length;
  return pool.splice(n, 1)[0];
}

function assign(w: Market, mend = false) {
  const s = w.state;
  const pool = s.lots.flatMap((lot, i) => lot.sold ? [] : [i]);
  const seats = w.players.filter(p => p.id !== s.guard && p.here).map(p => p.id);
  // A vanished host takes the secret seating chart with them. Re-deal only the surviving places.
  const left = mend ? Math.min(s.left, seats.length) : seats.length;
  const owners = w.players.map(() => -1);
  let assigned = 0;
  if (mend) {
    for (const [id, item] of s.owners.entries()) {
      if (item < 0 || !seats.includes(id) || !pool.includes(item)) continue;
      owners[id] = item;
      seats.splice(seats.indexOf(id), 1);
      pool.splice(pool.indexOf(item), 1);
      assigned++;
    }
  }
  for (let i = assigned; i < left; i++) owners[draw(seats)] = draw(pool);
  s.owners = owners;
  s.left = left;
  if (!mend) {
    s.points = w.players.map(() => 0);
    s.ready = w.players.map(() => w.clock + 3);
  }
}

export function nearest(w: Market) {
  const p = w.players[w.state.guard];
  let found = -1, best = 1.55;
  w.state.lots.forEach((lot, i) => {
    const distance = Math.hypot(lot.x - p.x, lot.z - p.z);
    if (!lot.sold && distance < best) { best = distance; found = i; }
  });
  return found;
}

function paySurvivors(w: Market) {
  const s = w.state;
  if (w.clock < s.end || s.paid) return;
  s.owners.forEach((lot, seat) => { if (lot >= 0) s.points[seat] += 4; });
  s.paid = true;
}

function use(w: Market, seat: number, events: Bell[]) {
  const s = w.state;
  if (!w.players[seat]?.here || w.clock >= s.end || !s.left) return;
  if (seat !== s.guard) {
    const item = s.owners[seat];
    if (item < 0 || w.clock < s.ready[seat]) return;
    s.points[seat] += 1;
    s.ready[seat] = w.clock + 8;
    s.soundLot = item;
    s.soundUntil = w.clock + 1.65;
    events.push('rattle');
    return;
  }
  const item = nearest(w);
  if (item < 0 || w.clock < s.nextCheck) return;
  s.nextCheck = w.clock + 1;
  const who = s.owners.indexOf(item);
  Object.assign(s.lots[item], { sold: true, found: who >= 0, checkedAt: w.clock });
  if (who >= 0) {
    s.owners[who] = -1;
    s.left--;
    s.points[seat] += 4;
    events.push('sold');
  } else {
    s.end -= 5;
    s.missUntil = w.clock + 1.5;
    paySurvivors(w);
    events.push('miss');
  }
}

function shuffle(w: Market, seat: number, mx: number, mz: number) {
  const item = w.state.lots[w.state.owners[seat]];
  if (!item || !Number.isFinite(mx + mz)) return;
  const step = TICK * 1.45 / Math.max(1, Math.hypot(mx, mz));
  item.x = Math.max(-7, Math.min(7, rounded(item.x + mx * step)));
  item.z = Math.max(-4.8, Math.min(4.8, rounded(item.z + mz * step)));
}

function patrol(w: Market) {
  const s = w.state, p = w.players[s.guard];
  const target = s.soundUntil > w.clock ? s.soundLot : (Math.floor(w.clock / 4) * 11 + 6) % s.lots.length;
  const lot = s.lots[target], dx = lot.x - p.x, dz = lot.z - p.z;
  const dist = Math.max(1, Math.hypot(dx, dz));
  return { mx: dx / dist * 0.68, mz: dz / dist * 0.68 };
}

function over(w: Market) {
  return w.state.guard >= 0 && (w.clock >= w.state.end || w.state.left === 0);
}

const walk = walking<State, Act, Bell>({
  create: () => ({ lots: stock(), guard: -1, owners: [], points: [], ready: [], paid: false, end: 95, left: 0,
    soundLot: -1, soundUntil: 0, missUntil: 0, nextCheck: 0 }),
  bots: 4,
  bot: (p, w) => p.id === w.state.guard ? patrol(w) : {},
  fence(p, w) {
    p.x = Math.max(-7.5, Math.min(7.5, p.x));
    p.z = Math.max(-5.5, Math.min(5.5, p.z));
    if (p.id !== w.state.guard) return;
    let floor = marketFloor(p.x,p.z);
    if (floor > p.y + .19) { p.x = -4.799; floor = 0; }
    if (p.y <= floor) { p.y = floor; p.vy = 0; p.grounded = true; }
    else p.grounded = false;
  },
  valid: a => a?.do === 'use', act: (w, seat, _a, events) => use(w, seat, events),
  step(w, events) {
    const s = w.state;
    if (s.guard < 0) return;
    paySurvivors(w);
    for (const p of w.players) {
      if (!p.here || !p.bot) continue;
      if (p.id === s.guard) {
        if (s.soundUntil > w.clock || Math.floor(w.clock * 60) % 265 === 0) use(w, p.id, events);
      } else if (s.owners[p.id] >= 0) {
        const item = s.owners[p.id];
        const phase = (w.clock + item * 3.1) % 14;
        const lot = s.lots[item], guard = w.players[s.guard];
        const dx = lot.x - guard.x, dz = lot.z - guard.z;
        const lit = Math.hypot(dx, dz) < 8 && dx * Math.sin(guard.yaw) + dz * Math.cos(guard.yaw) > .88 * Math.hypot(dx, dz);
        if (!lit && phase < 2.4) shuffle(w, p.id, Math.sin(w.clock * .4 + item), Math.cos(w.clock * .4 + item));
        if (phase < TICK) use(w, p.id, events);
      }
    }
  },
  over,
  visible(w, seat) {
    const s = w.state;
    return { ...s, owners: s.owners.map((n, i) => i === seat ? n : -1),
      points: s.points.map((n, i) => i === seat || i === s.guard || over(w) ? n : 0),
      ready: s.ready.map((n, i) => i === seat ? n : 0) };
  },
});

export const market: typeof walk = {
  ...walk,
  visible(w, key, seat) {
    if (key === 'players' && w.state.guard >= 0) {
      return w.players.map(p => p.id === w.state.guard ? p : {
        ...p, x: 0, y: -40, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0,
        speed: 0, grounded: true, buffer: 0, jumpHeld: false,
      });
    }
    return walk.visible!(w, key, seat);
  },
  start(sim) {
    walk.start!(sim);
    const w = sim.world;
    w.state.guard = draw(w.players.map(p => p.id));
    assign(w);
    for (const p of w.players) {
      p.x = 0; p.z = p.id === w.state.guard ? 4.8 : 0;
      p.y = p.id === w.state.guard ? 0 : -40;
    }
  },
  create(world) {
    const sim = walk.create(world), w = sim.world, drive = sim.drive, leave = sim.leave;
    sim.drive = (id: number, input: Input) => {
      if (id === w.state.guard) drive(id, input);
      else if (w.players[id]?.here) shuffle(w, id, input.mx, input.mz);
    };
    const join = sim.join;
    sim.join = (name, look, seat) => {
      const old = seat === undefined ? undefined : w.players[seat];
      const id = join(name, look, seat);
      if (id >= 0 && old && w.state.guard >= 0) {
        Object.assign(w.players[id], { x: old.x, y: old.y, z: old.z, yaw: old.yaw });
      }
      return id;
    };
    sim.leave = id => {
      if (w.state.guard >= 0 && !over(w)) w.players[id].bot = true;
      else leave(id);
    };
    const back = sim.back;
    sim.back = id => {
      if (w.players[id]?.bot) { w.players[id].bot = false; return true; }
      return back(id);
    };
    return sim;
  },
  predict(body, me, input, clock, w) {
    if (me.id === w.state.guard) walk.predict(body, me, input, clock, w);
  },
  load(w, more) {
    if (more === undefined && w.state.guard >= 0) assign(w, true);
    return market.create(w);
  },
};

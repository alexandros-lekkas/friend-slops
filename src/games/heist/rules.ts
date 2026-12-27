import { atan2, clamp, cos, hypot, sin } from '../../sim/exact';
import { angleBetween, slide, TICK } from '../../sim/stride';
import { chance, walking, type Field, type Runner } from '../party/walking';

export const closing = 90;
export const displays = [-3, -9, -15].flatMap((z, row) =>
  [-8, -3, 3, 8].map(x => ({ x, z, value: row + 1 })));
export const lasers = [-6, -12];
export const beamOn = (t: number, i: number) => (t + 2 * i) % 5 < 3.2;
export const goose = { x: 0, z: -16 };
const door = { x: 0, z: 6 };
/** How far a torch reaches, and the cosine of half its width. The picture draws just this. */
export const TORCH = 4.8, WIDE = 0.87;
/** Seconds on show under glass, and seconds of shaking after a beam. */
export const SHOW = 2.6, ZAP = 0.7;
/** So long in the light, and he is sure. */
export const DOUBT = 0.4;
/** The goose cries out this often while it is carried. */
export const HONK = 3.4;
type Spot = typeof door;
const distance = (p: Spot, q: Spot) => hypot(p.x - q.x, p.z - q.z);
const outside = (p: Spot) => Math.abs(p.x) <= 2 && p.z >= 4;
const create = () => ({
  /** `things` is what they carry, by the stand it came from, the last on top. `box` is until when they are on show, at x and z. */
  bags: Array.from({ length: 8 }, () => ({ things: [] as number[], safe: 0, ready: 0, immune: 0, box: 0, zap: 0, seen: 0, x: 0, z: 0, note: '', until: 0 })),
  refill: displays.map(() => 0),
  lift: [] as number[], returned: 0, honk: 0,
  /** Which bot does what, another one every round. */
  luck: chance(1e6),
  guards: [-5, -11].map(z => ({ x: 0, z, yaw: 0, alert: 0, target: -1, asleep: false })),
});
export type Hall = Field<ReturnType<typeof create>>;
export type Bag = Hall['state']['bags'][number];
export type Cue = { k: 'grab' | 'steal' | 'robbed' | 'lift' | 'drop' | 'honk' | 'show' | 'free' | 'zap' | 'squeak' | 'bank' | 'goose'; id: number; things?: number[] };
export const loot = (b: Bag) => b.things.reduce((sum, i) => sum + displays[i].value, 0);
/** The upper half of the pile, or the one thing there is. */
const half = (b: Bag) => b.things.splice(Math.floor(b.things.length / 2));
/** Under glass or shaking: they stay where they are. */
export const stuck = (w: Hall, id: number) => w.clock < Math.max(w.state.bags[id].box, w.state.bags[id].zap);
function tell(w: Hall, id: number, note: string) { Object.assign(w.state.bags[id], { note, until: w.clock + 1.5 }); }

/** The bot that goes for the goose now. They take turns, so no seat is worth more than another. */
function gooseBot({ clock, players, state }: Hall, p: Runner) {
  const bots = players.filter(q => q.here && q.bot);
  return bots[(Math.floor(state.luck / 12) + Math.floor(clock / 24)) % bots.length] === p;
}

export function target(w: Hall, p: Runner) {
  const { lift, returned, refill, bags } = w.state;
  if (lift.includes(p.id)) return { label: 'Let go' };
  if (w.clock >= returned && lift.length < 2 && distance(p, goose) < 2.4) return { label: 'Lift' };
  const index = displays.findIndex((d, i) => refill[i] <= w.clock && distance(p, d) < 1.6);
  if (index >= 0) return { label: 'Grab', index };
  const victim = w.players.filter(q => q.here && q !== p && bags[q.id].things.length && bags[q.id].immune <= w.clock && !outside(q) && distance(p, q) < 1.65)
    .sort((a, b) => distance(p, a) - distance(p, b) || a.id - b.id)[0];
  if (victim) return { label: 'Steal', victim };
}

function take(w: Hall, p: Runner, events: Cue[]) {
  const { clock, state: { bags, lift, refill } } = w, bag = bags[p.id];
  if (!p.here || clock >= closing || clock < bag.ready || stuck(w, p.id) || outside(p)) return;
  const aim = target(w, p);
  if (!aim) return;
  bag.ready = clock + 0.55;
  if (aim.index !== undefined) {
    refill[aim.index] = clock + 12;
    bag.things.push(aim.index);
    events.push({ k: 'grab', id: p.id });
  } else if (aim.victim) {
    const q = aim.victim, other = bags[q.id];
    bag.things.push(...half(other));
    other.immune = clock + 2.5;
    tell(w, q.id, p.name + ' robbed you!');
    events.push({ k: 'robbed', id: q.id }, { k: 'steal', id: p.id });
  } else if (lift.includes(p.id)) {
    drop(w, events);
  } else {
    lift.push(p.id);
    if (lift.length === 2) w.state.honk = clock + 0.4;
    events.push({ k: 'lift', id: p.id });
  }
}

/** Out of their arms it waddles home by itself. */
function drop(w: Hall, events: Cue[]) {
  if (w.state.lift.length === 2) {
    w.state.returned = w.clock + 2;
    events.push({ k: 'drop', id: w.state.lift[0] });
  }
  w.state.lift.length = 0;
}

function patrol(w: Hall) {
  w.state.guards.forEach((g, i) => {
    const t = w.clock + 6 * i, q = w.players[g.target];
    g.x = 7 * sin(t * 0.33);
    g.asleep = g.alert <= w.clock && t % 13 > 9;
    const yaw = g.alert > w.clock && q?.here ? atan2(q.x - g.x, q.z - g.z) :
      (cos(t * 0.33) > 0 ? 1 : -1) * 1.57 + 0.95 * sin(t * 1.4);
    g.yaw += clamp(angleBetween(g.yaw, yaw), -4.5 * TICK, 4.5 * TICK);
  });
}

/** Whether a torch falls on that spot, or passes that much beside it. */
const lit = (w: Hall, p: Spot, spare = 0) => w.state.guards.find(g => !g.asleep && distance(g, p) < TORCH + spare &&
  (p.x - g.x) * sin(g.yaw) + (p.z - g.z) * cos(g.yaw) > distance(g, p) * (WIDE - spare * 0.2));

function security(w: Hall, p: Runner, events: Cue[]) {
  const { clock, state: { bags, guards, lift, refill } } = w, b = bags[p.id];
  if (clock < b.immune) { b.seen = 0; return; }
  const light = lit(w, p);
  b.seen = light ? b.seen + TICK : 0;
  const guard = b.seen > DOUBT ? light : undefined;
  const laser = !guard && lasers.some((z, i) => beamOn(clock, i) && Math.abs(z - p.z) < 0.18 && Math.abs(p.x) < 6 && p.y < 0.5);
  if (guard || laser) {
    if (lift.includes(p.id)) drop(w, events);
    const things = half(b);
    // What falls is soon back where it belongs.
    for (const i of things) refill[i] = Math.min(refill[i], clock + 2);
    if (guard) {
      // Whoever is caught becomes part of the collection, right there.
      Object.assign(b, { box: clock + SHOW, x: p.x, z: p.z });
      Object.assign(guard, { alert: clock + 1, target: p.id });
    } else Object.assign(b, { zap: clock + ZAP, x: p.x, z: p.z });
    b.immune = clock + (guard ? SHOW : ZAP) + 2;
    p.y = p.vx = p.vy = p.vz = 0;
    p.grounded = true;
    events.push({ k: guard ? 'show' : 'zap', id: p.id, things });
  } else if (Math.abs(p.x) > 6 && p.grounded && p.speed > 1) {
    lasers.forEach((z, i) => {
      const g = guards[i];
      if (Math.abs(z - p.z) < 1.2 && g.alert <= clock) {
        g.alert = clock + 2.5;
        g.target = p.id;
        events.push({ k: 'squeak', id: p.id });
      }
    });
  }
}

function destination(w: Hall, p: Runner): Spot {
  const { bags, lift, returned, refill } = w.state;
  if (lift.includes(p.id)) {
    if (lift.length === 1) return goose;
    const partner = w.players[lift.find(id => id !== p.id)!];
    if (!partner.bot) return { x: partner.x + (partner.x > 0 ? -1 : 1), z: partner.z + 0.5 };
    return { x: lift[0] === p.id ? -0.6 : 0.6, z: 6 };
  }
  if (loot(bags[p.id]) >= 4 || w.clock > closing - 6) return door;
  if (lift.length === 1 || (w.clock > 12 && w.clock >= returned && gooseBot(w, p))) return goose;
  let best = Infinity, goal: Spot = door;
  displays.forEach((d, i) => {
    const cost = distance(p, d) + (i % 3 === (p.id + w.state.luck) % 3 ? 0 : 5);
    if (refill[i] <= w.clock && cost < best) { goal = d; best = cost; }
  });
  return goal;
}

export const heist = walking<ReturnType<typeof create>, { k: 'take' }, Cue>({
  create, bots: 4,
  spawn(p, w) {
    // By lot, never by who joined first.
    const n = p.id - p.id % 4 + (p.id + w.state.luck) % 4;
    p.x = (n % 2 ? 1 : -1) * (Math.floor(n / 2) + 0.5) * 1.3;
    p.z = 1.5;
  },
  valid: a => a?.k === 'take',
  act(w, id, _, events) { if (w.players[id]) take(w, w.players[id], events); },
  fence(p, w) {
    const { bags, lift } = w.state, bag = bags[p.id];
    if (stuck(w, p.id)) {
      Object.assign(p, { x: bag.x, y: 0, z: bag.z, vx: 0, vy: 0, vz: 0, grounded: true });
      return;
    }
    if (lift.length === 2 && lift.includes(p.id)) {
      // A goose is heavy, and it is only as long as it is.
      const pal = w.players[lift[0] === p.id ? lift[1] : lift[0]], d = distance(p, pal), v = hypot(p.vx, p.vz);
      if (v > 4) { p.vx *= 4 / v; p.vz *= 4 / v; }
      if (d > 1.5) slide(p, (pal.x - p.x) / d, (pal.z - p.z) / d);
    }
    for (const q of w.players) if (q !== p && w.clock < bags[q.id].box) {
      const b = bags[q.id], r = distance(p, b);
      if (r < 0.95) {
        p.x = b.x + (r ? (p.x - b.x) / r : 1) * 0.95;
        p.z = b.z + (r ? (p.z - b.z) / r : 0) * 0.95;
      }
    }
    p.x = clamp(p.x, -10, 10);
    p.z = clamp(p.z, -18, 6);
    for (const d of displays) {
      const r = distance(p, d);
      if (r < 0.72 && p.y < 0.9) {
        p.x = d.x + (r ? (p.x - d.x) / r : 1) * 0.72;
        p.z = d.z + (r ? (p.z - d.z) / r : 0) * 0.72;
      }
    }
    const r = distance(p, goose);
    if (r < 1.15 && p.y < 0.9) {
      p.x = goose.x + (r ? (p.x - goose.x) / r : 1) * 1.15;
      p.z = goose.z + (r ? (p.z - goose.z) / r : 0) * 1.15;
    }
  },
  bot(p, w) {
    const q = destination(w, p), r = Math.max(1, distance(p, q));
    // Most of the time they see a torch coming, and wait for it to pass.
    const next = { x: p.x + (q.x - p.x) / r * 1.3, z: p.z + (q.z - p.z) / r * 1.3 };
    const wary = (p.id * 3 + Math.floor(w.state.luck / 100) + Math.floor(w.clock / 3)) % 4 && w.clock > w.state.bags[p.id].immune - 0.4;
    const light = w.state.bags[p.id].seen > 0.15 && lit(w, p);
    if (wary && light) {
      // Out of it, to the side they are on already.
      const s = sin(light.yaw), c = cos(light.yaw), side = (p.x - light.x) * c - (p.z - light.z) * s < 0 ? -1 : 1;
      return { mx: c * side, mz: -s * side, sprint: true };
    }
    if (wary && !lit(w, p, 0.4) && lit(w, next, 0.9)) return { mx: 0, mz: 0 };
    const jump = lasers.some(z => Math.abs(z - p.z) < 1.35 && (z - p.z) * (q.z - p.z) > 0);
    return { mx: (q.x - p.x) / r, mz: (q.z - p.z) / r, jump: jump || (p.speed < 0.5 && r > 2) };
  },
  step(w, events) {
    const { players, clock, state: { bags, lift } } = w;
    if (clock >= closing) return;
    patrol(w);
    // Another one is first every time.
    const first = w.state.luck + Math.round(clock * 60);
    for (let i = 0; i < players.length; i++) {
      const p = players[(first + i) % players.length];
      if (!p.here) continue;
      const b = bags[p.id];
      security(w, p, events);
      if (p.bot && !lift.includes(p.id) && !outside(p)) {
        const aim = target(w, p);
        if (aim && (aim.label !== 'Lift' || destination(w, p) === goose) &&
            (!aim.victim || ((p.id + w.state.luck) % 4 === 3 && !b.things.length))) take(w, p, events);
      }
      if (b.box && clock >= b.box) {
        b.box = 0;
        events.push({ k: 'free', id: p.id });
      }
      if (outside(p) && b.things.length) {
        b.safe += loot(b);
        b.things = [];
        events.push({ k: 'bank', id: p.id });
      }
    }
    const [a, b] = lift.map(id => players[id]);
    if (a && (!a.here || (b ? !b.here || distance(a, b) > 3.8 : distance(a, goose) > 2))) {
      drop(w, events);
    } else if (b && outside(a) && outside(b)) {
      for (const id of lift) {
        bags[id].safe += 10;
        events.push({ k: 'goose', id });
      }
      lift.length = 0;
      w.state.returned = clock + 20;
    } else if (b && clock >= w.state.honk) {
      // It tells everybody who has it.
      w.state.honk = clock + HONK;
      events.push({ k: 'honk', id: a.id });
      const g = w.state.guards.reduce((n, q) => distance(q, a) < distance(n, a) ? q : n);
      if (distance(g, a) < 9 && g.alert <= clock) Object.assign(g, { alert: clock + 1.1, target: a.id });
    }
  },
  over: w => w.clock >= closing,
});

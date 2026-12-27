import { atan2, clamp, cos, hypot, sin } from '../../sim/exact';
import { chance, walking, type Field, type Runner } from '../party/walking';

export const closing = 90;
export const displays = [-3, -9, -15].flatMap((z, row) =>
  [-8, -3, 3, 8].map(x => ({ x, z, value: row + 1 })));
export const lasers = [-6, -12];
export const beamOn = (t: number, i: number) => (t + 2 * i) % 5 < 3.2;
export const goose = { x: 0, z: -16 };
const door = { x: 0, z: 6 };
type Spot = typeof door;
const distance = (p: Spot, q: Spot) => hypot(p.x - q.x, p.z - q.z);
const outside = (p: Spot) => Math.abs(p.x) <= 2 && p.z >= 4;
const create = () => ({
  bags: Array.from({ length: 8 }, () => ({ loot: 0, safe: 0, ready: 0, immune: 0, note: '', until: 0 })),
  refill: displays.map(() => 0),
  lift: [] as number[], returned: 0,
  /** Which bot does what, another one every round. */
  luck: chance(840),
  guards: [-5, -11].map(z => ({ x: 0, z, yaw: 0, alert: 0, target: -1, asleep: false })),
});
export type Hall = Field<ReturnType<typeof create>>;
type Cue = { id: number; sound: string };
function tell(w: Hall, events: Cue[], id: number, note: string, sound: string) {
  Object.assign(w.state.bags[id], { note, until: w.clock + 1.5 });
  events.push({ id, sound });
}

/** The bot that goes for the goose now. They take turns, so no seat is worth more than another. */
function gooseBot({ clock, players, state }: Hall, p: Runner) {
  const bots = players.filter(q => q.here && q.bot);
  return bots[(state.luck + Math.floor(clock / 24)) % bots.length] === p;
}

export function target(w: Hall, p: Runner) {
  const { lift, returned, refill, bags } = w.state;
  if (lift.includes(p.id)) return { label: 'Let go' };
  if (w.clock >= returned && lift.length < 2 && distance(p, goose) < 2.4) return { label: 'Lift' };
  const index = displays.findIndex((d, i) => refill[i] <= w.clock && distance(p, d) < 1.6);
  if (index >= 0) return { label: 'Grab', index };
  const victim = w.players.find(q => q.here && q !== p && bags[q.id].loot && bags[q.id].immune <= w.clock && !outside(q) && distance(p, q) < 1.65);
  if (victim) return { label: 'Steal', victim };
}

function take(w: Hall, p: Runner, events: Cue[]) {
  const { clock, state: { bags, lift, refill } } = w, bag = bags[p.id];
  if (!p.here || clock >= closing || clock < bag.ready || outside(p)) return;
  const aim = target(w, p);
  if (!aim) return;
  bag.ready = clock + 0.55;
  if (aim.index !== undefined) {
    const value = displays[aim.index].value;
    refill[aim.index] = clock + 16;
    bag.loot += value;
    tell(w, events, p.id, '+' + value, 'pickup');
  } else if (aim.victim) {
    const q = aim.victim, other = bags[q.id];
    const haul = Math.ceil(other.loot / 2);
    other.loot -= haul;
    other.immune = clock + 2.5;
    bag.loot += haul;
    tell(w, events, q.id, p.name + ' stole ' + haul, 'hurt');
    tell(w, events, p.id, 'Stole ' + haul, 'grab');
  } else if (lift.includes(p.id)) {
    lift.length = 0;
  } else {
    lift.push(p.id);
    tell(w, events, p.id, lift.length === 1 ? 'Need a hand!' : 'Go together!', 'pickup');
  }
}

function patrol(w: Hall) {
  w.state.guards.forEach((g, i) => {
    const t = w.clock + 6 * i, q = w.players[g.target];
    g.x = 7 * sin(t * 0.33);
    g.asleep = g.alert <= w.clock && t % 13 > 9;
    g.yaw = g.alert > w.clock && q?.here ? atan2(q.x - g.x, q.z - g.z) :
      (cos(t * 0.33) > 0 ? 1 : -1) * 1.57 + 0.95 * sin(t * 1.4);
  });
}

function security(w: Hall, p: Runner, events: Cue[]) {
  const { clock, state: { bags, guards, lift } } = w, b = bags[p.id];
  if (clock < b.immune) return;
  const laser = lasers.some((z, i) => beamOn(clock, i) && Math.abs(z - p.z) < 0.18 && Math.abs(p.x) < 6 && p.y < 0.5);
  const spotted = guards.some(g => !g.asleep && distance(g, p) < 4.8 &&
    (p.x - g.x) * sin(g.yaw) + (p.z - g.z) * cos(g.yaw) > distance(g, p) * 0.87);
  if (laser || spotted) {
    if (lift.includes(p.id)) lift.length = 0;
    const loss = Math.ceil(b.loot / 2);
    b.loot -= loss;
    b.immune = clock + 2;
    tell(w, events, p.id, (laser ? 'Laser!' : 'Caught!') + (loss ? ' −' + loss : ''), 'hurt');
  } else if (Math.abs(p.x) > 6 && p.grounded && p.speed > 1) {
    lasers.forEach((z, i) => {
      const g = guards[i];
      if (Math.abs(z - p.z) < 1.2 && g.alert <= clock) {
        g.alert = clock + 2.5;
        g.target = p.id;
        tell(w, events, p.id, 'Squeak!', 'shoe-squeak');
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
  if (bags[p.id].loot >= 4 || w.clock > closing - 6) return door;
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
  valid: a => a?.k === 'take',
  act(w, id, _, events) { if (w.players[id]) take(w, w.players[id], events); },
  fence(p) {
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
    const jump = lasers.some(z => Math.abs(z - p.z) < 1.35 && (z - p.z) * (q.z - p.z) > 0);
    return { mx: (q.x - p.x) / r, mz: (q.z - p.z) / r, jump: jump || (p.speed < 0.5 && r > 2) };
  },
  step(w, events) {
    const { players, clock, state: { bags, lift } } = w;
    if (clock >= closing) return;
    patrol(w);
    for (const p of players) {
      if (!p.here) continue;
      const b = bags[p.id];
      security(w, p, events);
      if (p.bot && !lift.includes(p.id) && !outside(p)) {
        const aim = target(w, p);
        if (aim && (aim.label !== 'Lift' || destination(w, p) === goose) &&
            (!aim.victim || ((p.id + w.state.luck) % 4 === 3 && !b.loot))) take(w, p, events);
      }
      if (outside(p) && b.loot) {
        b.safe += b.loot;
        tell(w, events, p.id, 'Banked ' + b.loot, 'chime');
        b.loot = 0;
      }
    }
    const [a, b] = lift.map(id => players[id]);
    if (a && (!a.here || (b ? !b.here || distance(a, b) > 3.8 : distance(a, goose) > 2))) {
      lift.length = 0;
    } else if (b && outside(a) && outside(b)) {
      for (const id of lift) {
        bags[id].safe += 10;
        tell(w, events, id, 'Goose! +10', 'bell');
      }
      lift.length = 0;
      w.state.returned = clock + 20;
    }
  },
  over: w => w.clock >= closing,
});

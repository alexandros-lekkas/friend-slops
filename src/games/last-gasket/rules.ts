import { clamp, hypot } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

export const WIDTH = 4.85, BOW = -8.4, STERN = 8.2;
export const stations = [
  { name: 'Helm', x: -2.5, z: -6.1 },
  { name: 'Scope', x: 2.5, z: -6.1 },
  { name: 'Pump', x: -2.9, z: 4.4 },
  { name: 'Breaker', x: 2.9, z: 4.4 },
  { name: 'Red pipe', x: -3.4, z: -2.4 },
  { name: 'Yellow pipe', x: 3.4, z: -2.4 },
  { name: 'Blue pipe', x: -3.4, z: 1.15 },
  { name: 'Green pipe', x: 3.4, z: 1.15 },
] as const;
export const PIPE_COLORS = [0xc04736, 0xd2a646, 0x428eae, 0x6f9560];
export const COURSE = ['Port', 'Straight', 'Starboard'] as const;
export type Turn = -1 | 0 | 1;
type Control = 'use' | 'port' | 'starboard';
export type Action = { control: Control };
export type Event = 'burst' | 'switch' | 'pump' | 'squid' | 'metal' | 'dark';
type Incident = { at: number; part: number };
type Plan = { changes: Incident[]; turns: Turn[]; next: number };
interface State {
  water: number;
  distance: number;
  wheel: Turn;
  pumpUntil: number;
  lamp: boolean;
  squid: number;
  leaks: number;
  fixing: number[];
  ready: number[];
  plan?: Plan;
  report?: string;
  call?: Turn;
}
export type World = Field<State>;

const LENGTH = 90, DEADLINE = 162, LEG = 14, REACH = 1.65;
export const waterline = (water: number) => water * 2.55;
const leg = (time: number) => Math.floor(time / LEG);

function plan(random: () => number, now = 0, wheel: Turn = 0): Plan {
  const turns: Turn[] = [wheel];
  for (let i = 1; i < Math.ceil(DEADLINE / LEG) + 1; i++) {
    const last = turns[i - 1];
    turns.push((((last + 1 + (random() < 0.5 ? 1 : 2)) % 3) - 1) as Turn);
  }
  turns[leg(now)] = wheel;
  const changes: Incident[] = [];
  let parts: number[] = [];
  let last = -1;
  for (let at = now + 9; at < DEADLINE; at += 7.3 + random() * 3.4) {
    if (!parts.length) parts = [0, 1, 2, 3, 4, 5];
    const choices = parts.length > 1 ? parts.filter((part) => part !== last) : parts;
    const part = choices[Math.floor(random() * choices.length)];
    parts.splice(parts.indexOf(part), 1);
    changes.push({ at, part });
    last = part;
  }
  return { turns, changes, next: 0 };
}

const reach = (p: Runner, id: number) => hypot(p.x - stations[id].x, p.z - stations[id].z);
export function nearby(p: Runner) {
  return stations.findIndex((_, id) => reach(p, id) <= REACH && p.y < 1.1);
}

// Bots cover missing equipment, including stations a disconnected crew member left empty.
function job(p: Runner, w: World) {
  const { state: s, players, clock } = w;
  const covered = (id: number) => players[id]?.here && !players[id]?.bot;
  if (p.id === 1) {
    if (!covered(0)) return 0;
    return 1;
  }
  if (p.id === 2) {
    if (!covered(2) && s.pumpUntil - clock < 2.5) return 2;
    if (!covered(1) && s.squid && !players[1]?.bot) return 1;
  }
  if (p.id === 3 && !covered(3) && !s.lamp) return 3;
  if (p.id > 3 && s.leaks & (1 << (p.id - 4))) return p.id;
  if (p.id === 2 || p.id === 3) {
    for (let n = 0; n < 4; n++) {
      const i = p.id === 2 ? n : 3 - n;
      if ((s.leaks & (1 << i)) && !players[i + 4]?.here) return i + 4;
    }
  }
  return p.id;
}

function use(w: World, id: number, action: Control, events: Event[]) {
  const p = w.players[id], { state: s, clock } = w;
  if (!p?.here || over(w)) return;
  const at = nearby(p);
  if (at < 0 || clock < s.ready[at]) return;
  if (at === 0) {
    s.wheel = action === 'port' ? -1 : action === 'starboard' ? 1 : 0;
    s.ready[at] = clock + 0.2;
    events.push('metal');
  } else if (action !== 'use') {
    return;
  } else if (at === 1 && s.squid) {
    s.squid--;
    s.ready[at] = clock + 1.25;
    events.push('squid');
  } else if (at === 2 && s.pumpUntil - clock < 1.6) {
    s.pumpUntil = clock + 6;
    events.push('pump');
  } else if (at === 3 && !s.lamp) {
    s.lamp = true;
    events.push('switch');
  } else if (at >= 4 && (s.leaks & (1 << (at - 4))) && !s.fixing[at - 4]) {
    s.fixing[at - 4] = clock + 1.8;
    events.push('metal');
  }
}

const over = ({ clock, state: s }: World) => s.distance >= LENGTH || s.water >= 1 || clock >= DEADLINE;
export const docked = ({ state }: World) => state.distance >= LENGTH;
export const voyage = ({ state }: World) => Math.min(100, Math.floor(state.distance / LENGTH * 100));
const bearing = (w: World) => w.state.plan?.turns[leg(w.clock)];
const atName = (turn: Turn) => COURSE[turn + 1];
export function report(w: World, seat: number) {
  const { state: s, clock } = w;
  const itinerary = s.plan;
  if (!itinerary) return s.report ?? '';
  const next = itinerary.turns[leg(clock) + 1];
  const seconds = Math.ceil(LEG - (clock % LEG));
  const course = bearing(w)!;
  if (seat === 1) return s.squid ? 'Scope · CLEAR THE GLASS' : seconds <= 5 ? `Scope · Call ${atName(next)} in ${seconds}s` : `Scope · Call ${atName(course)} now`;
  if (seat === 0) return `Helm · Wheel ${atName(s.wheel).toLowerCase()}`;
  const part = itinerary.changes[itinerary.next];
  const mine = seat === 2 ? part && part.part < 4 : seat === 3 ? part?.part === 4 : part?.part === seat - 4;
  if (mine && part && part.at - clock <= 5) {
    const name = part.part < 4 ? stations[part.part + 4].name : 'Breaker';
    return `${name} · Pressure spike in ${Math.ceil(part.at - clock)}s`.replace('Breaker · Pressure spike', 'Breaker · Brownout');
  }
  if (seat === 2) return s.pumpUntil > clock ? `Pump · ${Math.ceil(s.pumpUntil - clock)}s of suction` : 'Pump · Suction empty';
  if (seat === 3) return s.lamp ? 'Breaker · Power steady' : 'Breaker · RESET POWER';
  return stationVerb(w, seat);
}

export function stationVerb({ state: s, clock }: World, id: number) {
  if (id === 0) return 'Steer';
  if (id === 1) return s.squid ? `Knock squid off · ${s.squid}` : 'Clear glass';
  if (id === 2) return s.pumpUntil > clock + 1.6 ? 'Pumping' : 'Prime pump';
  if (id === 3) return s.lamp ? 'Power on' : 'Reset breaker';
  if (s.fixing[id - 4]) return 'Gasket sealing…';
  return (s.leaks & (1 << (id - 4))) ? `Plug ${stations[id].name.toLowerCase()}` : stations[id].name;
}

export function makeRules(random: () => number = Math.random) {
  return walking<State, Action, Event>({
    bots: 4,
    create: () => ({
      water: 0.07, distance: 0, wheel: 0, pumpUntil: 0, lamp: true, squid: 0, leaks: 0,
      fixing: [0, 0, 0, 0], ready: stations.map(() => 0), plan: plan(random),
    }),
    spawn(p) {
      const { x, z } = stations[p.id];
      p.x = x;
      p.yaw = Math.PI;
      p.z = z + (p.id < 2 ? 0.95 : 0);
    },
    fence(p, { state: { water } }) {
      const drag = Math.min(0.76, water * 0.84);
      p.x -= p.vx * TICK * drag;
      p.z -= p.vz * TICK * drag;
      p.x = clamp(p.x, -WIDTH + 0.7, WIDTH - 0.7);
      p.z = clamp(p.z, BOW + 0.75, STERN - 0.75);
      // The submarine has overhead pipework. There is little clearance above head height.
      if (p.y > 0.6) {
        p.y = 0.6;
        p.vy = Math.min(0, p.vy);
      }
    },
    bot(p, w) {
      if (!p.here || over(w)) return {};
      const at = job(p, w), { x, z } = stations[at], d = reach(p, at);
      if (d < 0.95) return {};
      return { mx: (x - p.x) / d, mz: (z - p.z) / d, sprint: true };
    },
    valid: ({ control }) => control === 'use' || control === 'port' || control === 'starboard',
    act: (w, id, { control }, events) => use(w, id, control, events),
    step(w, events) {
      const { state: s, clock, players } = w;
      if (over(w) || !s.plan) return;
      const incident = s.plan.changes[s.plan.next];
      if (incident && clock >= incident.at) {
        const { part } = incident;
        s.plan.next++;
        if (part < 4) {
          s.leaks |= 1 << part;
          s.fixing[part] = 0;
          events.push('burst');
        } else if (part === 4) {
          s.lamp = false;
          events.push('dark');
        } else {
          s.squid = 3;
          events.push('squid');
        }
      }
      for (let i = 0; i < s.fixing.length; i++) {
        if (!s.fixing[i] || clock < s.fixing[i]) continue;
        s.fixing[i] = 0;
        s.leaks &= ~(1 << i);
        events.push('switch');
      }
      const target = bearing(w)!;
      const scope = players[1];
      s.call = (!scope?.here || scope.bot) && !s.squid ? target : undefined;
      for (const p of players) {
        if (!p.here || !p.bot) continue;
        const at = nearby(p);
        if (at < 0 || at !== job(p, w)) continue;
        if (at === 0) {
          if (s.wheel !== target && !s.squid) use(w, p.id, target === -1 ? 'port' : target === 1 ? 'starboard' : 'use', events);
        } else {
          use(w, p.id, 'use', events);
        }
      }
      const offCourse = s.wheel !== target;
      const pumping = s.pumpUntil > clock && s.lamp;
      let leaking = 0;
      for (let i = 0; i < 4; i++) leaking += (s.leaks >> i) & 1;
      s.water = clamp(s.water + TICK * (0.0024 + leaking * 0.018 + (offCourse ? 0.006 : 0) - (pumping ? 0.019 : 0)), 0.035, 1);
      s.distance += TICK * (offCourse ? 0.45 : 1.05) * (s.squid ? 0.65 : 1) * (1 - s.water * 0.45);
    },
    over,
    visible(w, seat) {
      const { plan: _, ...shared } = w.state;
      return { ...shared, report: report(w, seat) };
    },
    mend(w) {
      w.state.plan = plan(random, w.clock, w.state.wheel);
      w.state.report = undefined;
    },
  });
}

export const rules = makeRules();

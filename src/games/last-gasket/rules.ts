import { clamp, hypot } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

/** Half the breadth of the hull, and where its ends are. */
export const WIDTH = 4.85, BOW = -8.4, STERN = 8.2;
/** Where one stands to do something: helm, scope, pump, breaker, then the red, yellow, blue and green pipe. */
export const stations = [
  { x: -2.5, z: -6.1 }, { x: 2.5, z: -6.1 }, { x: -2.9, z: 4.4 }, { x: 2.9, z: 4.4 },
  { x: -3.4, z: -2.4 }, { x: 3.4, z: -2.4 }, { x: -3.4, z: 1.15 }, { x: 3.4, z: 1.15 },
] as const;
export const HELM = 0, SCOPE = 1, PUMP = 2, BREAKER = 3, PIPES = 4;
/** Port, straight or starboard. Also the open one of the three lanes of a reef. */
export type Turn = -1 | 0 | 1;
export type Action = { control: 'use' | 'port' | 'starboard' };
export type Event = {
  k: 'burst' | 'sealed' | 'tight' | 'hiss' | 'dark' | 'light' | 'squid' | 'knock' | 'ring' | 'wheel' | 'stroke' | 'crash' | 'pass' | 'sunk' | 'home';
  /** Which pipe, turn, seat or the like. */
  i?: number;
};
/** Pipes 0 to 3, 4 is the power, 5 the squid. */
interface Trouble { at: number; part: number }
interface Plan { reefs: Turn[]; troubles: Trouble[]; next: number; /** Runs faster with a larger crew. */ now: number }
export interface Reef { turn: Turn; at: number }
interface State {
  water: number;
  /** How far the boat has come, and how many reefs are behind it. */
  along: number;
  passed: number;
  wheel: Turn;
  /** The telegraph from the scope to the helm. */
  call?: Turn;
  called: number;
  lamp: boolean;
  squid: number;
  leaks: number;
  fixing: number[];
  fixer: number[];
  ready: number[];
  /** Who pumped last, and when. Two who take turns pump far more than one. */
  stroke: { by: number; at: number; good: boolean };
  /** A pipe that shakes, for everybody to see. The helm knows it earlier. */
  shaking: number;
  bumps: number;
  hit: number;
  fate?: 'home' | 'sunk';
  end: number;
  /** Only the host has it. */
  plan?: Plan;
  /** Only for whoever stands at the scope or the helm. */
  ahead?: Reef[];
  strain?: { pipe: number; left: number };
}
export type World = Field<State>;

export const LEG = 11.5, REEFS = 8, LENGTH = LEG * (REEFS + 0.6), SIGHT = 10;
/** How fast it comes in: by itself, through each burst pipe, and at once when the bow hits rock. */
const SEEP = 0.0048, JET = 0.0165, CRASH = 0.12;
const REACH = 1.65, STRAIN = 5.5, SHAKE = 2.2, FINALE = 3.6, SEAL = 1.7;
export const waterline = (water: number) => water * 2.75;
export const pipeSide = (i: number) => i % 2 ? 1 : -1;

function plan(random: () => number, from = 0): Plan {
  const reefs: Turn[] = [];
  for (let i = 0; i < REEFS; i++) {
    const last = i ? reefs[i - 1] : 0;
    reefs.push((((last + 1 + (random() < 0.5 ? 1 : 2)) % 3) - 1) as Turn);
  }
  const troubles: Trouble[] = [];
  let bag: number[] = [], last = -1;
  for (let at = 8; at < 400; at += Math.max(3.6, 7.4 - at * 0.026) + random() * 2) {
    if (!bag.length) bag = [0, 1, 2, 3, 0, 1, 2, 3, 4, 5];
    // The first two are pipes. Whoever has seen those has understood it.
    const choices = bag.filter((part) => part !== last && (troubles.length > 1 || part < 4));
    const part = choices.length ? choices[Math.floor(random() * choices.length)] : bag[0];
    bag.splice(bag.indexOf(part), 1);
    if (at > from) troubles.push({ at, part });
    last = part;
  }
  return { reefs, troubles, next: 0, now: from };
}

const reach = (p: { x: number; z: number }, id: number) => hypot(p.x - stations[id].x, p.z - stations[id].z);
export function nearby(p: { x: number; y: number; z: number }): number {
  return stations.findIndex((_, id) => reach(p, id) <= REACH && p.y < 1.1);
}
const pace = (w: World) => 0.86 + 0.07 * Math.max(0, w.players.filter((p) => p.here).length - 2);

/** What is seen through the scope. Nobody else gets it, not even over the line. */
export function ahead(w: World, seat: number): Reef[] | undefined {
  const { state: s, players } = w;
  if (nearby(players[seat]) !== SCOPE) return undefined;
  return s.plan ? s.plan.reefs.map((turn, i) => ({ turn, at: (i + 1) * LEG })).filter(({ at }, i) => i >= s.passed - 1 && at - s.along < SIGHT) : s.ahead;
}
/** The lamps on the helm: which pipe gives way next. */
export function strain(w: World, seat: number): State['strain'] {
  const { state: s, players } = w;
  if (nearby(players[seat]) !== HELM) return undefined;
  if (!s.plan) return s.strain;
  const next = s.plan.troubles[s.plan.next], left = next ? (next.at - s.plan.now) / pace(w) : 99;
  return next && next.part < 4 && left < STRAIN ? { pipe: next.part, left: Math.ceil(left) } : undefined;
}

export const over = ({ clock, state: s }: World) => s.fate !== undefined && clock >= s.end + FINALE;
export const docked = ({ state }: World) => state.fate === 'home';
export const voyage = ({ state }: World) => clamp(state.along / LENGTH, 0, 1);
const leaking = (s: State, i: number) => !!(s.leaks & (1 << i));
/** Whether pressing something here does anything now. */
export function wanted(w: World, at: number): boolean {
  const { state: s, clock } = w;
  if (s.fate) return false;
  if (at === BREAKER) return !s.lamp;
  if (at === PUMP) return s.water > 0.05;
  if (at >= PIPES) return (leaking(s, at - PIPES) && !(s.fixing[at - PIPES] > clock)) || s.shaking === at - PIPES;
  return at >= 0;
}

/** Somebody who is not a bot stands here. */
const manned = (w: World, id: number) => w.players.some((p) => p.here && !p.bot && reach(p, id) < 2.1);

/** One bot looks after the bow, taking the helm or the scope, whichever nobody has. The others run about with the water. */
function job(p: Runner, w: World): number {
  const { state: s, players } = w;
  const bots = players.filter((q) => q.here && q.bot), helm = manned(w, HELM), scope = manned(w, SCOPE);
  let hand = bots.indexOf(p);
  if (!helm || !scope) {
    if (!hand) return helm || (s.squid && !scope) ? SCOPE : HELM;
    hand--;
  }
  const work = [0, 1, 2, 3].filter((i) => leaking(s, i) && !manned(w, i + PIPES)).map((i) => i + PIPES);
  if (!s.lamp && !manned(w, BREAKER)) work.unshift(BREAKER);
  if (work.length > hand) return work[hand];
  return PUMP;
}

function use(w: World, id: number, { control }: Action, events: Event[]) {
  const p = w.players[id], { state: s, clock } = w;
  if (!p?.here || s.fate) return;
  const at = nearby(p);
  if (at < 0 || clock < s.ready[at]) return;
  const turn: Turn = control === 'port' ? -1 : control === 'starboard' ? 1 : 0;
  if (at === HELM) {
    s.wheel = turn;
    s.ready[at] = clock + 0.15;
    events.push({ k: 'wheel', i: turn });
  } else if (at === SCOPE) {
    if (s.squid) {
      s.squid--;
      s.ready[at] = clock + 0.45;
      events.push({ k: 'knock', i: s.squid });
    } else {
      s.call = turn;
      s.called = clock;
      s.ready[at] = clock + 0.15;
      events.push({ k: 'ring', i: turn });
    }
  } else if (at === PUMP) {
    const good = s.stroke.by !== id && clock - s.stroke.at < 0.9 && !!w.players[s.stroke.by]?.here;
    s.water = Math.max(0.03, s.water - (good ? 0.0115 : 0.0058));
    s.stroke = { by: id, at: clock, good };
    s.ready[at] = clock + 0.26;
    events.push({ k: 'stroke', i: id });
  } else if (at === BREAKER) {
    if (s.lamp) return;
    s.lamp = true;
    events.push({ k: 'light' });
  } else {
    const i = at - PIPES, next = s.plan?.troubles[s.plan.next];
    if (leaking(s, i)) {
      if (s.fixing[i] > clock) return;
      s.fixing[i] = clock + SEAL;
      s.fixer[i] = id;
      events.push({ k: 'wheel' });
    } else if (s.plan && next?.part === i && (next.at - s.plan.now) / pace(w) < STRAIN) {
      // In time, as somebody shouted the colour.
      s.plan.next++;
      s.ready[at] = clock + 0.5;
      s.shaking = -1;
      events.push({ k: 'tight', i });
    }
  }
}

/** Everybody is thrown to one side and off their feet. */
function crash(w: World, open: Turn, events: Event[]) {
  const { state: s, clock, players } = w;
  s.water = Math.min(1, s.water + CRASH);
  s.bumps++;
  s.hit = clock;
  const pipe = (s.passed + s.bumps) % 4;
  s.leaks |= 1 << pipe;
  s.fixing[pipe] = 0;
  for (const p of players) {
    if (!p.here) continue;
    p.vx += (open > s.wheel ? -1 : 1) * 6.5;
    p.vz -= 4;
    p.vy = 5.2;
    p.grounded = false;
  }
  events.push({ k: 'crash', i: open }, { k: 'burst', i: pipe });
}

export function makeRules(random: () => number = Math.random) {
  return walking<State, Action, Event>({
    bots: 4,
    create: () => ({
      water: 0.05, along: 0, passed: 0, wheel: 0, called: -9, lamp: true, squid: 0, leaks: 0, fixing: [0, 0, 0, 0], fixer: [-1, -1, -1, -1],
      ready: stations.map(() => 0), stroke: { by: -1, at: -9, good: false }, shaking: -1, bumps: 0, hit: -9, end: 0, plan: plan(random),
    }),
    spawn(p) {
      const { x, z } = stations[p.id];
      p.x = x;
      p.z = z + (p.id < 2 ? 0.6 : 0);
      p.yaw = p.id < 2 ? Math.PI : x > 0 ? Math.PI / 2 : -Math.PI / 2;
    },
    fence(p, { state: s, clock }) {
      const drag = Math.min(0.68, s.water * 0.8);
      p.x -= p.vx * TICK * drag;
      p.z -= p.vz * TICK * drag;
      // A burst pipe blows whoever stands before it across the boat.
      for (let i = 0; i < 4; i++) {
        const { x, z } = stations[i + PIPES], side = pipeSide(i), off = side * (x - p.x);
        if (leaking(s, i) && Math.abs(p.z - z) < 0.75 && off > -1 && off < 4 && p.y < 1.4) p.x -= side * TICK * (s.fixing[i] > clock ? 0.4 : 3.5) * (1 - Math.max(0, off) / 5);
      }
      p.x = clamp(p.x, -WIDTH + 0.7, WIDTH - 0.7);
      p.z = clamp(p.z, BOW + 1.75, STERN - 0.9);
      if (p.y > 0.75) {
        p.y = 0.75;
        p.vy = Math.min(0, p.vy);
      }
    },
    bot(p, w) {
      if (!p.here || w.state.fate) return {};
      const at = job(p, w), { x, z } = stations[at], d = reach(p, at);
      // Two at the pump stand side by side.
      const stop = at === PUMP ? 0.5 + (p.id % 2) * 0.7 : 0.75;
      return d < stop ? {} : { mx: (x - p.x) / d, mz: (z - p.z) / d, sprint: d > 2.5 };
    },
    valid: (a) => !!a && (a.control === 'use' || a.control === 'port' || a.control === 'starboard'),
    act: use,
    step(w, events) {
      const { state: s, clock, players } = w;
      if (s.fate || !s.plan) return;
      s.plan.now += TICK * pace(w);
      const next = s.plan.troubles[s.plan.next], left = next ? (next.at - s.plan.now) / pace(w) : 99;
      s.shaking = next && next.part < 4 && left < SHAKE ? next.part : -1;
      if (left <= 0) {
        s.plan.next++;
        s.shaking = -1;
        if (next.part < 4) {
          s.leaks |= 1 << next.part;
          s.fixing[next.part] = 0;
          events.push({ k: 'burst', i: next.part });
        } else if (next.part === 4) {
          s.lamp = false;
          events.push({ k: 'dark' });
        } else {
          s.squid = 4;
          events.push({ k: 'squid' });
        }
      }
      let leaks = 0;
      for (let i = 0; i < 4; i++) {
        if (!leaking(s, i)) continue;
        leaks++;
        if (!s.fixing[i]) continue;
        const who = players[s.fixer[i]];
        // Whoever lets go starts again.
        if (!who?.here || nearby(who) !== i + PIPES) s.fixing[i] = 0;
        else if (clock >= s.fixing[i]) {
          s.fixing[i] = 0;
          s.leaks &= ~(1 << i);
          leaks--;
          events.push({ k: 'sealed', i });
        }
      }
      if (leaks && Math.floor(clock / 0.5) !== Math.floor((clock - TICK) / 0.5)) events.push({ k: 'hiss', i: leaks });

      const at = (s.passed + 1) * LEG, open = s.plan.reefs[s.passed];
      for (const p of players) {
        // Hands of rubber: each bot does one thing about every 1.3 seconds.
        if (!p.here || !p.bot || Math.round(clock * 60) % 78 !== (p.id * 29) % 78) continue;
        const place = nearby(p);
        if (place < 0 || place !== job(p, w)) continue;
        if (place === HELM) {
          // It does as it is told. With nobody at the scope it looks out of the window, late.
          const to = manned(w, SCOPE) ? s.call : at - s.along < 5 ? open : undefined;
          if (to !== undefined && to !== s.wheel && clock > s.called + 0.4) use(w, p.id, { control: to < 0 ? 'port' : to > 0 ? 'starboard' : 'use' }, events);
        } else if (place === SCOPE) {
          if (s.squid || (s.lamp && open !== undefined && s.call !== open && at - s.along < 7)) use(w, p.id, { control: open < 0 ? 'port' : open > 0 ? 'starboard' : 'use' }, events);
        } else if (wanted(w, place) && (place !== PUMP || s.water > 0.09)) use(w, p.id, { control: 'use' }, events);
      }

      s.water = clamp(s.water + TICK * (SEEP + leaks * JET + Math.max(0, clock - 170) * 0.0004), 0.03, 1);
      if (clock > s.hit + 1.4) s.along += TICK * 1.06 * (1 - s.water * 0.35);
      if (open !== undefined && s.along >= at) {
        if (s.wheel === open) events.push({ k: 'pass' });
        else crash(w, open, events);
        s.passed++;
        s.call = undefined;
      }
      if (s.water >= 1 || s.along >= LENGTH) {
        s.fate = s.water >= 1 ? 'sunk' : 'home';
        s.end = clock;
        s.squid = 0;
        if (s.fate === 'home') { s.leaks = 0; s.lamp = true; } else s.lamp = false;
        events.push({ k: s.fate });
      }
    },
    over,
    visible(w, seat) {
      const { plan: _, ...shared } = w.state;
      return { ...shared, ahead: ahead(w, seat), strain: strain(w, seat) };
    },
    mend(w) {
      const { state: s } = w, known = s.ahead;
      s.plan = plan(random, w.clock * pace(w));
      // The reef before the bow is the one they saw, or else the one they steer for.
      for (let i = s.passed; i < REEFS; i++) {
        const seen = known?.find(({ at }) => at === (i + 1) * LEG);
        if (seen) s.plan.reefs[i] = seen.turn;
        else if (i === s.passed) s.plan.reefs[i] = s.call ?? s.wheel;
      }
      s.ahead = s.strain = undefined;
      s.shaking = -1;
    },
  });
}

export const rules = makeRules();

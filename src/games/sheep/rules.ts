import { atan2, cos, hypot, sin } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { bot, decide } from './bots';
import { walking, type Field, type Runner } from '../party/walking';

/** For the last seconds every gate falls open. */
export const ROUND = 90, LAST = 15, EDGE = 13, PEN = 2.35, HOME = 10, SEATS = 4;
export const HEARS = 5.5, REACH = 2;
export const pen = (id: number, n: number) => {
  const angle = id * 2 * Math.PI / n;
  return { x: HOME * sin(angle), z: HOME * cos(angle), angle };
};

export type Spot = { x: number; z: number };
export const distance = (a: Spot, b: Spot) => hypot(a.x - b.x, a.z - b.z);
interface Sheep extends Spot {
  vx: number; vz: number;
  owner: number; lead: number; until: number; exit: number;
  joy: number; panic: number; sitting: boolean;
}
interface Pasture {
  flock: Sheep[];
  calls: number[];
  shoves: number[];
  /** When somebody was last thrown into the air, and by whom. */
  thrown: number[];
  by: number[];
  gates: boolean[];
  windup: number;
  aim: Spot;
  charge: number;
  rest: number;
}
export type World = Field<Pasture>;
export type Cue = { k: 'call' | 'shove' | 'hit' | 'butt' | 'bell' | 'lost' | 'bleat' | 'gate' | 'last'; id: number };
const round = (v: number) => Math.round(v * 1000) / 1000;
export function scores({ state, players }: World) {
  const points = players.map(() => 0);
  state.flock.forEach(({ owner }, i) => { if (owner >= 0) points[owner] += i ? 1 : 5; });
  return points;
}

export function call(w: World, id: number, events: Cue[]) {
  const { players, state, clock } = w, p = players[id];
  if (!p?.here || clock < state.calls[id] + 2.5) return;
  state.calls[id] = clock;
  events.push({ k: 'call', id });
  // A whistle carries across the field, but into a pen only through its open gate.
  const near = state.flock.filter((s, i) => s.owner !== id && (i || clock >= state.charge)
    // Just called, they are too happy to listen to anybody else.
    && (s.lead < 0 || s.lead === id || clock > s.joy)
    && !s.sitting && (s.owner < 0 || state.gates[s.owner] || distance(p, pen(s.owner, players.length)) < PEN)
    && distance(s, p) < (s.owner >= 0 ? 3.3 : HEARS));
  near.sort((a, b) => distance(a, p) - distance(b, p));
  for (const s of near.slice(0, 4)) {
    if (s.owner >= 0) { events.push({ k: 'lost', id: s.owner }); state.by[s.owner] = id; }
    s.exit = s.owner;
    s.owner = -1;
    s.lead = id;
    s.until = clock + 7;
    s.joy = clock + 1.3;
    events.push({ k: 'bleat', id: state.flock.indexOf(s) });
  }
}

function bound(s: Spot, radius: number) {
  const d = hypot(s.x, s.z);
  if (d > radius) { s.x *= radius / d; s.z *= radius / d; }
}

/** The rails are real: only the inward-facing opening admits a sheep. */
function rails(s: Spot, w: World, clearance = 0) {
  if (clearance > 1.05) return;
  for (const p of w.players) {
    const home = pen(p.id, w.players.length), x = s.x-home.x, z = s.z-home.z;
    const d = hypot(x,z) || .01;
    if (Math.abs(d-PEN) > .23) continue;
    const inward = -(x*sin(home.angle)+z*cos(home.angle))/d;
    if (w.state.gates[p.id] && inward > .89) continue;
    const radius = d < PEN ? PEN-.24 : PEN+.24;
    s.x=home.x+x*radius/d; s.z=home.z+z*radius/d;
  }
}
export const mouth = (id: number, n: number) => {
  const h=pen(id,n);
  return { x:h.x-sin(h.angle)*(PEN+.65), z:h.z-cos(h.angle)*(PEN+.65) };
};
/** Anybody at the opening swings the gate, friend or thief, and so does a train on its way in or out. */
function gates(w: World, events: Cue[]) {
  const { players, state, clock } = w;
  const open = clock >= ROUND - LAST;
  if (open && clock - TICK < ROUND - LAST) events.push({ k: 'last', id: 0 });
  for (const p of players) {
    const door = mouth(p.id, players.length);
    const wide = !p.here || open || players.some(q => q.here && distance(q, door) < 1.7)
      || state.flock.some(s => s.exit === p.id || (s.lead === p.id && distance(s, door) < 2.4));
    if (wide === state.gates[p.id]) continue;
    state.gates[p.id] = wide;
    events.push({ k: 'gate', id: p.id });
  }
}

/** Off your feet, and your train runs everywhere. */
function toss(w: World, p: Runner, x: number, z: number, up: number) {
  p.vx = x; p.vz = z; p.vy = up; p.grounded = false;
  w.state.thrown[p.id] = w.clock;
  for (const s of w.state.flock) {
    if (s.lead !== p.id || s.exit >= 0) continue;
    const dx = s.x - p.x, dz = s.z - p.z, d = hypot(dx, dz) || 1;
    s.lead = -1; s.vx = dx / d * 9; s.vz = dz / d * 9;
    s.panic = w.clock + 1.4; s.joy = w.clock + .5;
  }
}

/** Whoever is in front, or right beside you. */
export function target(w: World, p: Runner) {
  let near: Runner | undefined, best = REACH;
  for (const q of w.players) {
    const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z);
    if (!q.here || q === p || d > best || q.y > 1 || w.clock < w.state.thrown[q.id] + 1.6) continue;
    if (d > .8 && x * sin(p.yaw) + z * cos(p.yaw) < d * .2) continue;
    near = q; best = d;
  }
  return near;
}
export function shove(w: World, id: number, events: Cue[]) {
  const p = w.players[id], s = w.state;
  if (!p?.here || w.clock < s.shoves[id] + .8) return;
  s.shoves[id] = w.clock;
  p.swings = (p.swings ?? 0) + 1;
  events.push({ k: 'shove', id });
  const q = target(w, p);
  if (!q) return;
  const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z) || 1;
  toss(w, q, (d < .1 ? sin(p.yaw) : x / d) * 9, (d < .1 ? cos(p.yaw) : z / d) * 9, 7);
  s.by[q.id] = id;
  events.push({ k: 'hit', id: q.id });
}

function flock(w: World, events: Cue[]) {
  const { players, clock, state } = w;
  const pens = players.map(p => pen(p.id, players.length));
  for (const [i, s] of state.flock.entries()) {
    if (clock >= s.until || !players[s.lead]?.here) s.lead = -1;
    if (!players[s.owner]?.here) s.owner = -1;
    if(s.sitting) {
      const push=players.find(p=>p.here && distance(p,s)<1.05);
      if(!push){s.vx=0;s.vz=0;continue;}
      s.sitting=false;s.joy=clock+1.2;events.push({k:'bleat',id:i});
    }
    const leader = players[s.lead], home = pens[s.owner];
    let dx = 0, dz = 0, count = 0, ax = 0, az = 0;
    // In the gateway they squeeze: no room for manners.
    const door = pens[s.lead >= 0 ? s.lead : s.exit], rush = s.exit >= 0 || (!!leader && !!door && distance(leader, door) < PEN + .6);
    // Sheep match their neighbours' pace, bunch up, but leave room for shoulders.
    for (const t of state.flock) {
      if (t === s) continue;
      const x = t.x - s.x, z = t.z - s.z, d2 = x*x + z*z;
      if (d2 > 14) continue;
      const d = Math.sqrt(d2) || 0.01;
      if (d < 1.4) {
        const push = (1.4 - d) * (rush ? 2.5 : 9) / d;
        dx -= x * push; dz -= z * push;
      }
      if (t.owner < 0) {
        ax += x * 0.65 + t.vx * 0.55;
        az += z * 0.65 + t.vz * 0.55;
        count++;
      }
    }
    if (home || leader) {
      let aim: Spot = home ?? leader, routing=false;
      if(s.exit>=0) {
        if(distance(s,pens[s.exit])>PEN+.5)s.exit=-1;
        else {aim=mouth(s.exit,players.length);routing=true;}
      } else if(leader && distance(leader,pens[leader.id])<PEN && distance(s,pens[leader.id])>PEN+.15) {
        const door=mouth(leader.id,players.length);
        if(distance(s,door)>.8){aim=door;routing=true;}
        s.until=Math.max(s.until,clock+1);
      }
      const d = distance(aim, s) || 0.01;
      const pull = home ? Math.max(0, d - 0.85) * 4 : Math.min(rush ? 8 : i ? 6.2 : 4.6, (d - (routing?0:1.15)) * 5);
      dx += (aim.x - s.x) * pull / d;
      dz += (aim.z - s.z) * pull / d;
    } else {
      const drift = clock * 0.65 + i * 2.4;
      dx += ax / (count || 1) + 0.55 * sin(drift) - s.x * 0.06;
      dz += az / (count || 1) + 0.55 * cos(drift * 1.3) - s.z * 0.06;
    }
    for (const p of players) {
      if (!p.here) continue;
      const d = distance(p, s) || 0.01;
      // The ram takes its shepherd's side: it charges their friends, and guards their pen.
      const mine = p === leader || p.id === s.owner;
      if (!i && !mine && d < (leader ? 3.4 : 2.6) && clock >= state.rest && clock > state.thrown[p.id] + 2) {
        state.windup = clock + .65;
        state.charge = state.windup + .65;
        state.rest = clock + 4.2;
        state.aim={x:(p.x-s.x)*10/d,z:(p.z-s.z)*10/d};
        events.push({k:'bleat',id:0});
      }
      if (!i && clock >= state.windup && clock < state.charge && !mine && d < 1.2 && p.y < 0.75) {
        toss(w, p, s.vx * 1.6, s.vz * 1.6, 12);
        state.charge = clock;
        events.push({ k: 'butt', id: p.id });
      }
      // Nobody disappears in the wool.
      if (!home && !rush && d < 1.05) { dx += (s.x - p.x) * (1.05 - d) * 14 / d; dz += (s.z - p.z) * (1.05 - d) * 14 / d; }
      if (home || p === leader || d > 4) continue;
      if(leader && d<2){s.panic=clock+.75;}
      if(leader && d>=2)continue;
      const fear = Math.max(0, 2.25 + p.speed * 0.24 - d) * 3 / d;
      dx += (s.x - p.x) * fear; dz += (s.z - p.z) * fear;
    }
    if (i || clock >= state.charge) {
      const limit = Math.min(1, (rush ? 8 : leader ? 6.6 : 4.6) / (hypot(dx, dz) || 1));
      s.vx += (dx * limit - s.vx) * 0.13;
      s.vz += (dz * limit - s.vz) * 0.13;
    }
    if(!i && clock < state.charge) {
      const pawing=clock<state.windup;
      s.vx=pawing?0:state.aim.x; s.vz=pawing?0:state.aim.z;
    }
    s.x += s.vx * TICK; s.z += s.vz * TICK;
    rails(s,w);
    bound(s, EDGE - 0.25);
    s.x = round(s.x); s.z = round(s.z); s.vx = round(s.vx); s.vz = round(s.vz);
    if (!home) for (const p of players) {
      if (!p.here || s.exit>=0 || (leader && leader !== p) || distance(s, pens[p.id]) > PEN + .1) continue;
      s.owner = p.id; s.lead = -1;
      events.push({ k: 'bell', id: p.id });
      break;
    }
  }
}

export const sheep = walking<Pasture, { k: 'whistle' | 'shove' }, Cue>({
  bots: SEATS, bot,
  create: () => ({
    calls: Array(8).fill(-10), shoves: Array(8).fill(-10), thrown: Array(8).fill(-10), by: Array(8).fill(-1),
    gates: Array(8).fill(false), windup:0, aim:{x:0,z:0}, charge: 0, rest: 0,
    flock: Array.from({ length: 19 }, (_, i) => ({
      x: sin(i * 2.4) * Math.sqrt(i) * 1.02, z: cos(i * 2.4) * Math.sqrt(i) * 1.02,
      vx: 0, vz: 0, owner: -1, lead: -1, until: 0, exit:-1, joy:0, panic:0, sitting:i===7,
    })),
  }),
  spawn(p, w) {
    for (const other of w.clock ? [p] : w.players) {
      const { x, z } = pen(other.id, w.players.length);
      other.x = x * 0.68; other.z = z * 0.68;
      other.yaw = atan2(-x, -z);
    }
  },
  fence: (p,w) => {bound(p, EDGE);rails(p,w,p.y);},
  valid: a => a?.k === 'whistle' || a?.k === 'shove',
  act: (w, id, a, events) => a.k === 'shove' ? shove(w, id, events) : call(w, id, events),
  step(w, events) {
    for (const p of w.players) if (p.bot && p.here) decide(p, w, events);
    gates(w, events);
    flock(w, events);
  },
  over: w => w.clock >= ROUND,
});

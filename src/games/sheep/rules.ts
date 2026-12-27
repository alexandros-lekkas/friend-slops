import { atan2, cos, hypot, sin } from '../../sim/exact';
import { TICK } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

export const ROUND = 90, EDGE = 13, PEN = 2.35, HOME = 10;
export const pen = (id: number, n: number) => {
  const angle = id * 2 * Math.PI / n;
  return { x: HOME * sin(angle), z: HOME * cos(angle), angle };
};

type Spot = { x: number; z: number };
const distance = (a: Spot, b: Spot) => hypot(a.x - b.x, a.z - b.z);
interface Sheep extends Spot {
  vx: number; vz: number;
  owner: number; lead: number; until: number; exit: number;
  joy: number; panic: number; sitting: boolean;
}
interface Pasture {
  flock: Sheep[];
  calls: number[];
  gates: boolean[];
  windup: number;
  aim: Spot;
  charge: number;
  rest: number;
}
type World = Field<Pasture>;
type Cue = { k: 'call' | 'butt' | 'bell' | 'lost' | 'bleat' | 'gate'; id: number };
const round = (v: number) => Math.round(v * 1000) / 1000;
export function scores({ state, players }: World) {
  const points = players.map(() => 0);
  state.flock.forEach(({ owner }, i) => { if (owner >= 0) points[owner] += i ? 1 : 5; });
  return points;
}

function call(w: World, id: number, events: Cue[]) {
  const { players, state, clock } = w, p = players[id];
  if (!p?.here || clock < state.calls[id] + 2.5) return;
  state.calls[id] = clock;
  events.push({ k: 'call', id });
  // A whistle turns a flock toward the thief, but only an open gate lets it leave.
  const near = state.flock.filter((s, i) => s.owner !== id && (i || clock >= state.charge)
    && !s.sitting && (s.owner < 0 || state.gates[s.owner])
    && distance(s, p) < (s.owner >= 0 ? 3.3 : 5.5));
  near.sort((a, b) => distance(a, p) - distance(b, p));
  for (const s of near.slice(0, 4)) {
    if (s.owner >= 0) events.push({ k: 'lost', id: s.owner });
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
const mouth = (id: number, n: number) => {
  const h=pen(id,n);
  return { x:h.x-sin(h.angle)*(PEN+.65), z:h.z-cos(h.angle)*(PEN+.65) };
};
function gate(w: World, id: number, events: Cue[]) {
  const p=w.players[id]; if(!p?.here) return;
  let closest=-1, best=2.7;
  for(const q of w.players) {
    const d=distance(p,mouth(q.id,w.players.length));
    if(d<best){closest=q.id;best=d;}
  }
  if(closest>=0){w.state.gates[closest]=!w.state.gates[closest];events.push({k:'gate',id});}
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
    // Sheep match their neighbours' pace, bunch up, but leave room for shoulders.
    for (const t of state.flock) {
      if (t === s) continue;
      const x = t.x - s.x, z = t.z - s.z, d2 = x*x + z*z;
      if (d2 > 14) continue;
      const d = Math.sqrt(d2) || 0.01;
      if (d < 1.4) {
        const push = (1.4 - d) * 9 / d;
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
        if(distance(s,door)>.55){aim=door;routing=true;}
      }
      const d = distance(aim, s) || 0.01;
      const pull = home ? Math.max(0, d - 0.85) * 4 : Math.min(i ? 5.7 : 4.3, (d - (routing?0:.75)) * 5);
      dx += (aim.x - s.x) * pull / d;
      dz += (aim.z - s.z) * pull / d;
    } else {
      const drift = clock * 0.65 + i * 2.4;
      dx += ax / (count || 1) + 0.55 * sin(drift) - s.x * 0.06;
      dz += az / (count || 1) + 0.55 * cos(drift * 1.3) - s.z * 0.06;
    }
    if (!home) for (const p of players) {
      if (!p.here) continue;
      const d = distance(p, s) || 0.01;
      if (!i && d < 2.6 && clock >= state.rest) {
        state.windup = clock + .65;
        state.charge = state.windup + .65;
        state.rest = clock + 4.2;
        state.aim={x:(p.x-s.x)*10/d,z:(p.z-s.z)*10/d};
        events.push({k:'bleat',id:0});
      }
      if (!i && clock >= state.windup && clock < state.charge && d < 1.1 && p.y < 0.75) {
        p.vx = s.vx * 1.6; p.vz = s.vz * 1.6;
        p.vy = 12; p.grounded = false;
        state.charge = clock;
        events.push({ k: 'butt', id: p.id });
      }
      if (p === leader || d > 4) continue;
      if(leader && d<2){s.panic=clock+.75;}
      if(leader && d>=2)continue;
      const fear = Math.max(0, 2.25 + p.speed * 0.24 - d) * 3 / d;
      dx += (s.x - p.x) * fear; dz += (s.z - p.z) * fear;
    }
    if (i || clock >= state.charge) {
      const limit = Math.min(1, (leader ? 6 : 4.6) / (hypot(dx, dz) || 1));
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
      if (!p.here || s.exit>=0 || (leader && leader !== p) || distance(s, pens[p.id]) > PEN) continue;
      s.owner = p.id; s.lead = -1;
      events.push({ k: 'bell', id: p.id });
      break;
    }
  }
}

function bot(p: Runner, w: World) {
  const home = pen(p.id, w.players.length);
  let goal: Spot = home;
  if (!w.state.flock.some(s => s.lead === p.id)) {
    let best = Infinity;
    for (const s of w.state.flock) {
      if (s.owner === p.id) continue;
      const cost = distance(p, s) + (s.owner >= 0 ? 2 : 0);
      if (cost < best) { goal = s; best = cost; }
    }
  }
  for(const q of w.players) {
    const h=pen(q.id,w.players.length);
    if(distance(goal,h)<PEN && distance(p,h)>PEN+.2) {
      const door=mouth(q.id,w.players.length);
      if(distance(p,door)>.6)goal=door;
    }
  }
  const d = Math.max(1, distance(p, goal));
  return { mx: (goal.x - p.x) / d, mz: (goal.z - p.z) / d };
}

export const sheep = walking<Pasture, { k: 'whistle' | 'gate' }, Cue>({
  bots: 2, bot,
  create: () => ({
    calls: Array(8).fill(-10), gates: Array(8).fill(true), windup:0, aim:{x:0,z:0}, charge: 0, rest: 0,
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
  valid: a => a?.k === 'whistle' || a?.k === 'gate',
  act: (w, id, a, events) => a.k==='gate'?gate(w,id,events):call(w, id, events),
  step(w, events) {
    for (const p of w.players) if (p.bot && !w.state.flock.some(s => s.lead === p.id)
      && w.state.flock.some(s => s.owner !== p.id && distance(s, p) < 2.9)) call(w, p.id, events);
    for(const p of w.players)if(p.bot) {
      for(const q of w.players)if(distance(p,mouth(q.id,w.players.length))<1.4)w.state.gates[q.id]=true;
      if(distance(p,pen(p.id,w.players.length))<1 && !w.state.flock.some(s=>s.lead===p.id))w.state.gates[p.id]=false;
    }
    flock(w, events);
  },
  over: w => w.clock >= ROUND,
});

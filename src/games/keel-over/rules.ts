import { atan2, clamp, cos, hypot, sin } from '../../sim/exact';
import { TICK, walker } from '../../sim/stride';
import { chase, goTo, imperfect, personality } from '../party/bots';
import type { Input } from '../party/types';
import { walking, type Field, type Runner } from '../party/walking';

export const BEAM = 5.25, LENGTH = 4.5, STRIP = 1.15;
/** Seconds into a round: nobody shoves before GO (the first round has had its 3, 2, 1), nobody climbs back after LAST, the sides break off, and at KEEL it all goes over. */
export const GO = 1.5, LAST = 26, BREAKS = [LAST, 34], KEEL = 42;
export const SEA = -0.86;
const CLIMB = 0.7, GRAB = 1.9;
interface Cask { x: number; z: number; vx: number; vz: number; roll: number; away: boolean }
const cargo = (): Cask[] => [[-3.2, -1.6], [2.6, 0.7], [-1.5, 2.4]].map(([x, z], i) =>
  ({ x, z, vx: 0, vz: 0, roll: i, away: false }));
const seats = (value: number) => Array<number>(8).fill(value);
const fresh = () => ({
  round: 1, since: 0, rest: 0, victor: -1, last: -1, done: false,
  wins: seats(0), wet: Array<boolean>(8).fill(false), climb: seats(0), ready: seats(0),
  wind: seats(-1), strike: seats(-1), thrown: seats(-1), by: seats(-1), hitAt: seats(-9), fell: seats(-9), dunks: seats(0), safe: seats(0),
  surprise: -1, surpriseAt: -9, lane: 0, broken: 0, creak: 0,
  heelX: 0, heelZ: 0, rateX: 0, rateZ: 0, barrels: cargo(),
});
export type Voyage = Field<ReturnType<typeof fresh>>;
type Name = 'heavy-thud' | 'soft-thud' | 'knock' | 'water-plop' | 'splash-big' | 'swish' | 'plaza-creak'
  | 'wood-split' | 'rope-pull' | 'rope-snap' | 'fall-whistle' | 'ref-whistle' | 'bucket-slosh' | 'crowd-cheer';
/** What is heard, by whom or where, and who feels it. */
export interface Noise { name: Name; at?: number | { x: number; z: number }; hit?: number }
const say = (sounds: Noise[], at: Noise['at'], ...names: Name[]) => { for (const name of names) sounds.push({ name, at }); };
export const age = (w: Voyage) => w.clock - w.state.since;
export const deck = (w: Voyage, x: number, z: number) => -w.state.heelX * x - w.state.heelZ * z;
export const beam = (w: Voyage) => BEAM - w.state.broken * STRIP;
/** Who has stayed dry most often. Between equals, the last round decides. */
export const leader = (w: Voyage) => {
  const top = Math.max(...w.state.wins), tied = w.players.filter(p => w.state.wins[p.id] === top);
  return tied.length === 1 ? tied[0].id : w.state.victor;
};
const aboard = (w: Voyage, x: number, z: number) => Math.abs(x) <= beam(w) && Math.abs(z) <= LENGTH;
/** Fresh out of the water, nobody lays a hand on you. */
export const dripping = (w: Voyage, id: number) => w.state.safe[id] > w.clock;
const dry = (w: Voyage) => w.players.filter(p => p.here && !w.state.wet[p.id]);
function berth(p: Runner) {
  const a = [0, 4, 2, 6, 1, 5, 3, 7][p.id] * Math.PI / 4;
  Object.assign(p, walker(2.6 * sin(a), 2.4 * cos(a), atan2(-sin(a), -cos(a))));
}
/** Swimmers are always next to the raft, never under it. */
function beside(w: Voyage, p: { x: number; z: number }) {
  const x = beam(w) + 0.5, z = LENGTH + 0.5;
  if (Math.abs(p.x) >= x || Math.abs(p.z) >= z) return;
  if (x - Math.abs(p.x) < z - Math.abs(p.z)) p.x = p.x < 0 ? -x : x;
  else p.z = p.z < 0 ? -z : z;
}
function closest(w: Voyage, p: Runner, reach = Infinity) {
  let near: Runner | undefined;
  for (const q of dry(w)) {
    const d = hypot(q.x - p.x, q.z - p.z);
    if (p !== q && !dripping(w, q.id) && d < reach) { near = q; reach = d; }
  }
  return near;
}
/** Up and away, head over heels. */
function fling(w: Voyage, p: Runner, x: number, z: number, up: number, by = -1) {
  const s = w.state;
  p.vx += x; p.vz += z; p.vy = up; p.grounded = false;
  s.thrown[p.id] = w.clock + 0.75;
  if (by >= 0) { s.by[p.id] = by; s.hitAt[p.id] = w.clock; }
}
/** Whose ankle a swimmer has hold of, if they pull now. */
export function ankle(w: Voyage, id: number) {
  const q = closest(w, w.players[id], GRAB);
  return q && Math.abs(q.y - deck(w, q.x, q.z)) < 0.5 ? q : undefined;
}
const whistle = (w: Voyage) => w.state.round === 1 ? 0 : GO;
/** From 0 to 1, how far the arms have recovered. */
export const rested = (w: Voyage, id: number) => age(w) < whistle(w) ? 0 : 1 - (w.state.ready[id] - w.clock) / (w.state.wet[id] ? 1.8 : 0.95);
function press(w: Voyage, id: number, sounds: Noise[]) {
  const s = w.state, p = w.players[id];
  if (!p?.here || s.rest || s.done || age(w) < whistle(w) || w.clock < s.ready[id]) return;
  if (!s.wet[id]) {
    s.ready[id] = w.clock + 0.95;
    s.wind[id] = w.clock;
    p.swings = (p.swings ?? 0) + 1;
    return;
  }
  // From the water: an ankle within reach, or else the raft itself.
  const q = ankle(w, id);
  s.ready[id] = w.clock + 1.8;
  s.wind[id] = w.clock;
  if (q) {
    const d = Math.max(0.4, hypot(p.x - q.x, p.z - q.z));
    fling(w, q, (p.x - q.x) / d * 7.5, (p.z - q.z) / d * 7.5, 2.6, id);
    say(sounds, id, 'rope-pull', 'bucket-slosh');
    sounds.push({ name: 'swish', at: q.id, hit: q.id });
    return;
  }
  const d = Math.max(1, hypot(p.x, p.z));
  s.rateX += 0.95 * p.x / d; s.rateZ += 0.95 * p.z / d;
  say(sounds, id, 'bucket-slosh', 'plaza-creak');
}
function strike(w: Voyage, p: Runner, sounds: Noise[]) {
  const s = w.state, dx = sin(p.yaw), dz = cos(p.yaw), run = Math.max(0, p.vx * dx + p.vz * dz);
  const facing = (o: { x: number; z: number }, reach: number) => {
    const x = o.x - p.x, z = o.z - p.z, d = hypot(x, z);
    return d <= reach && x * dx + z * dz >= d * 0.25;
  };
  let hit = false;
  for (const q of w.players) {
    if (q === p || !q.here || dripping(w, q.id) || !facing(q, 2.1)) continue;
    if (s.wet[q.id]) {
      // A foot on the fingers of whoever is climbing up.
      if (!s.climb[q.id]) continue;
      s.climb[q.id] = 0; s.ready[q.id] = w.clock + 1;
      q.x += dx * 1.3; q.z += dz * 1.3;
      say(sounds, q.id, 'splash-big');
    } else {
      // Whoever jumps at the right moment goes over the hands.
      if (Math.abs(p.y - q.y) > 0.85 + Math.abs(deck(w, p.x, p.z) - deck(w, q.x, q.z))) continue;
      const force = 7.4 + run * 0.7;
      fling(w, q, dx * force, dz * force, 4.8 + run * 0.3, p.id);
      sounds.push({ name: run > 5 ? 'fall-whistle' : 'swish', at: q.id, hit: q.id });
    }
    hit = true;
  }
  for (const b of s.barrels) if (!b.away && facing(b, 2)) { b.vx += dx * 9; b.vz += dz * 9; hit = true; }
  if (s.surprise === 2 && facing({ x: -4.1, z: 1 }, 3)) { s.surprise = 4; s.surpriseAt = w.clock; hit = true; }
  if (hit) { s.rateX -= dx * 0.3; s.rateZ -= dz * 0.3; p.vx *= 0.3; p.vz *= 0.3; }
  // Hands that meet nothing pull their owner along.
  else { p.vx += dx * 3.2; p.vz += dz * 3.2; }
  say(sounds, p.id, hit ? 'heavy-thud' : 'swish');
}

/** They pick on everybody in turn, step back from an edge and swim home, but leave a first round's beginning to look around. */
function bot(p: Runner, w: Voyage): Partial<Input> {
  const s = w.state, who = personality(p.id * 7 + s.round, 'easy');
  if (s.rest || s.done) return {};
  if (s.wet[p.id]) {
    const near = age(w) >= LAST ? closest(w, p) : undefined;
    return goTo(p, near ?? { x: p.x * 0.3, z: p.z * 0.3 }, near ? 1.2 : 0);
  }
  const roam = goTo(p, { x: 1.9 * sin(p.id * 2.1 + Math.floor(w.clock / 2.5)), z: 1.9 * cos(p.id * 1.3 + Math.floor(w.clock / 2.5)) }, 0.4);
  if (age(w) < (s.round === 1 ? 6 : GO)) return roam;
  const shy = age(w) >= LAST ? 0.2 : 0.6;
  if (Math.abs(p.x) > beam(w) - shy || Math.abs(p.z) > LENGTH - shy || deck(w, p.x, p.z) < -0.75) return goTo(p, { x: -s.heelX * 3, z: -s.heelZ * 3 });
  // Whoever has been in the least is next.
  const least = Math.min(...dry(w).filter(q => q !== p).map(q => s.dunks[q.id]));
  const others = dry(w).filter(q => q !== p && !dripping(w, q.id) && s.dunks[q.id] <= least + 1), turn = Math.floor(w.clock / 3.7 + p.id * 0.4);
  if (!others.length || (turn + p.id) % 6 === 0) return roam;
  const q = others[(turn * 3 + p.id + (w.players[0]?.look ?? 0)) % others.length];
  // Come at them from the middle, so the shove goes outwards.
  const far = hypot(q.x - p.x, q.z - p.z) > 2.3;
  return imperfect(chase(p, { x: q.x * (far ? 0.8 : 1), z: q.z * (far ? 0.8 : 1) }), w.clock, who);
}
/** Slower hands in the last stand: a beginner then wins one match in four against three of them. */
function botPress(p: Runner, w: Voyage, sounds: Noise[]) {
  const s = w.state, last = age(w) >= LAST;
  if (s.wet[p.id]) {
    if (w.clock > s.ready[p.id] + (last ? 1.8 : 0.6) + p.id % 3 * 0.5 && (last || w.clock - s.fell[p.id] < 1.2)) press(w, p.id, sounds);
    return;
  }
  if (age(w) < (s.round === 1 ? 6 : GO + 0.6) || w.clock < s.ready[p.id] + (last ? 1.05 : 0.25) + p.id * 0.13) return;
  const q = closest(w, p, 1.9);
  if (q && s.dunks[q.id] <= Math.min(...dry(w).map(o => s.dunks[o.id])) + 2 && (q.x - p.x) * sin(p.yaw) + (q.z - p.z) * cos(p.yaw) > 0.5) press(w, p.id, sounds);
}

export const keel = walking<Voyage['state'], { k: 'shove' }, Noise>({
  create: fresh, bots: 4, floor: (w, x, z) => aboard(w, x, z) ? deck(w, x, z) : SEA - 1, spawn: berth, valid: a => a?.k === 'shove',
  act: (w, id, _a, e) => press(w, id, e),
  bot,
  fence(p, w) {
    const s = w.state;
    if (s.rest || s.done) {
      p.x -= p.vx * TICK; p.z -= p.vz * TICK;
      p.vx = p.vy = p.vz = 0; p.grounded = !s.wet[p.id];
      p.y = s.wet[p.id] ? SEA - 1 : deck(w, p.x, p.z);
      return;
    }
    if (s.wet[p.id]) {
      // Slow in the water.
      p.x -= p.vx * 0.35 * TICK; p.z -= p.vz * 0.35 * TICK;
      beside(w, p);
      p.x = clamp(p.x, -BEAM - 2.4, BEAM + 2.4); p.z = clamp(p.z, -LENGTH - 2.4, LENGTH + 1.5);
      p.y = SEA - 1 + s.climb[p.id] * 0.8; p.vy = 0; p.grounded = false;
      return;
    }
    if (p.grounded && aboard(w, p.x, p.z)) {
      // Boots hold on a gentle slope. A steep or a wet one slides.
      const steep = hypot(s.heelX, s.heelZ), slip = age(w) >= KEEL ? 9 : deck(w, p.x, p.z) < SEA + 0.2 ? 7 : steep < 0.2 || dripping(w, p.id) ? 0 : 3.6;
      p.x += s.heelX * slip * TICK; p.z += s.heelZ * slip * TICK;
    }
    if (!aboard(w, p.x, p.z)) { p.grounded = false; return; }
    const floor = deck(w, p.x, p.z);
    if (p.grounded || (p.vy <= 0 && p.y <= floor)) {
      p.y = floor; p.grounded = true; p.vy = 0;
    }
  },
  step(w, sounds) {
    const s = w.state;
    if (s.done) return;
    if (s.rest) {
      if (w.clock < s.rest) {
        // It rights itself under whoever is left.
        s.heelX *= 0.965; s.heelZ *= 0.965; s.rateX = s.rateZ = 0;
        return;
      }
      if (s.round === 4 || s.wins.includes(2)) { s.done = true; return; }
      const { wins, round, victor } = s;
      Object.assign(s, fresh(), { wins, round: round + 1, last: victor, since: w.clock });
      w.players.forEach(berth);
      return;
    }
    const now = age(w);
    if (now >= whistle(w) && now - TICK < whistle(w)) say(sounds, undefined, 'ref-whistle');
    // One surprise before the middle of the round and one after it.
    const k = now >= 17 ? 1 : 0, due = k ? 17 : 9;
    if (now >= due && now - TICK < due) {
      s.surprise = ((w.players[0]?.look ?? 0) + s.round * 2 + k) % 3;
      s.surpriseAt = w.clock;
      const all = dry(w);
      s.lane = all.length ? clamp(all[(s.round + k) % all.length].z, -3.6, 3.6) : 0;
      if (s.surprise === 0) s.rateX += 1.5;
      say(sounds, s.surprise === 1 ? { x: -8, z: s.lane } : { x: -BEAM, z: 0 }, ...([['heavy-thud', 'plaza-creak'], ['water-plop'], ['swish']] as Name[][])[s.surprise]);
    }
    if (s.broken < BREAKS.length && now >= BREAKS[s.broken]) {
      s.broken++;
      s.rateX += s.broken % 2 ? 0.5 : -0.5;
      say(sounds, undefined, 'wood-split', 'rope-snap', 'plaza-creak');
    }
    if (now >= KEEL && now - TICK < KEEL) say(sounds, undefined, 'wood-split', 'plaza-creak');
    for (const p of w.players) {
      const { id } = p;
      if (!p.here) continue;
      if (p.bot) botPress(p, w, sounds);
      if (s.wet[id]) {
        // Swim against the side and you haul yourself up, unless somebody minds or it is too late.
        const x = Math.abs(p.x) - beam(w), z = Math.abs(p.z) - LENGTH, side = x > z;
        const into = side ? -p.vx * Math.sign(p.x) : -p.vz * Math.sign(p.z);
        if (now >= LAST && !s.climb[id] || Math.max(x, z) > 0.75 || into < 1 || w.clock < s.fell[id] + 0.7) { s.climb[id] = Math.max(0, s.climb[id] - 3 * TICK); continue; }
        if (!s.climb[id]) say(sounds, id, 'water-plop');
        s.climb[id] += TICK / CLIMB;
        if (s.climb[id] < 1) continue;
        s.climb[id] = 0; s.wet[id] = false; s.by[id] = -1; s.safe[id] = now < LAST ? w.clock + 2.5 : 0;
        Object.assign(p, { x: clamp(p.x, -beam(w) + 1.5, beam(w) - 1.5), z: clamp(p.z, -LENGTH + 1.5, LENGTH - 1.5), vx: 0, vz: 0, grounded: true });
        p.y = deck(w, p.x, p.z);
        s.ready[id] = w.clock + 0.3;
        say(sounds, id, 'soft-thud');
        continue;
      }
      if (s.wind[id] >= 0 && s.strike[id] < s.wind[id] && w.clock >= s.wind[id] + 0.16) {
        s.strike[id] = w.clock;
        strike(w, p, sounds);
      }
      if (s.surprise === 1) {
        const t = w.clock - s.surpriseAt;
        if (t < 1 && Math.abs(p.x - (t * 16 - 8)) < 0.7 && Math.abs(p.z - s.lane) < 0.8 && s.thrown[id] < w.clock) {
          fling(w, p, 6, 0, 4.6);
          sounds.push({ name: 'knock', at: id, hit: id });
        }
      }
    }
    // Shoulders make room before weighing the deck. Whoever comes flying bowls the next one over.
    for (let i = 0; i < w.players.length; i++) {
      const a = w.players[i];
      if (!a.here) continue;
      for (const b of w.players.slice(i + 1)) {
        if (!b.here || s.wet[a.id] !== s.wet[b.id] || Math.abs(a.y - b.y) > 1) continue;
        const dx = b.x - a.x, dz = b.z - a.z, distance = hypot(dx, dz);
        if (distance >= 0.92) continue;
        const nx = distance ? dx / distance : 1, nz = distance ? dz / distance : 0, overlap = (0.92 - distance) * 0.5;
        a.x -= nx * overlap; a.z -= nz * overlap; b.x += nx * overlap; b.z += nz * overlap;
        for (const [from, to, way] of [[a, b, 1], [b, a, -1]] as const) {
          const speed = (from.vx * nx + from.vz * nz) * way;
          if (s.thrown[from.id] < w.clock || s.thrown[to.id] > w.clock || speed < 3 || s.wet[to.id] || dripping(w, to.id)) continue;
          fling(w, to, nx * way * speed * 0.8, nz * way * speed * 0.8, 3.6, s.by[from.id] === to.id ? from.id : s.by[from.id]);
          from.vx *= 0.5; from.vz *= 0.5;
          sounds.push({ name: 'knock', at: to.id, hit: to.id });
        }
      }
    }
    let x = 0, z = 0, mass = 0;
    for (const p of w.players) {
      if (!p.here || s.wet[p.id] || !p.grounded) continue;
      x += p.x; z += p.z; mass++;
    }
    for (const b of s.barrels) if (!b.away) { x += 0.45 * b.x; z += 0.45 * b.z; mass += 0.45; }
    if (s.surprise === 2 && w.clock - s.surpriseAt > 1) { x -= 7; z += 2; mass += 1.6; }
    const load = Math.max(2, mass), over = Math.max(0, now - KEEL) * 0.35;
    // At the end the whole raft lies down on the side it was leaning to.
    const lean = (v: number, now: number, main: boolean) => clamp(v / load * 0.13, -0.4, 0.4) + (main ? (now < 0 ? -1 : 1) * Math.min(1.1, over) : 0);
    s.rateX += ((lean(x, s.heelX, true) - s.heelX) * 8 - s.rateX * 2.5) * TICK;
    s.rateZ += ((lean(z, s.heelZ, false) - s.heelZ) * 8 - s.rateZ * 2.5) * TICK;
    s.heelX += s.rateX * TICK; s.heelZ += s.rateZ * TICK;
    if (w.clock >= s.creak && hypot(s.rateX, s.rateZ) > 0.24) { say(sounds, undefined, 'plaza-creak'); s.creak = w.clock + 2.2; }
    for (const b of s.barrels) {
      if (b.away) continue;
      b.vx += (s.heelX * 10 - b.vx * 0.35) * TICK;
      b.vz += (s.heelZ * 10 - b.vz * 0.35) * TICK;
      b.x += b.vx * TICK; b.z += b.vz * TICK;
      b.roll += (b.vx + b.vz * 0.6) * TICK / 0.5;
      if (!aboard(w, b.x, b.z)) { b.away = true; say(sounds, { x: b.x, z: b.z }, 'splash-big'); continue; }
      for (const p of w.players) {
        if (!p.here || s.wet[p.id] || p.y - deck(w, p.x, p.z) > 0.7) continue;
        const dx = p.x - b.x, dz = p.z - b.z, d = hypot(dx, dz);
        if (d >= 0.84) continue;
        const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
        const speed = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
        b.x -= nx * (0.84 - d); b.z -= nz * (0.84 - d);
        if (speed <= 0) continue;
        // A gentle one leans on you, a fast one takes your feet away.
        if (speed > 4 && s.thrown[p.id] < w.clock && !dripping(w, p.id)) { fling(w, p, nx * speed * 0.7, nz * speed * 0.7, 4); sounds.push({ name: 'heavy-thud', at: p.id, hit: p.id }); }
        else { p.vx += nx * speed * 0.5; p.vz += nz * speed * 0.5; }
        b.vx -= nx * speed * 0.85; b.vz -= nz * speed * 0.85;
      }
    }
    for (const p of w.players) {
      if (!p.here || s.wet[p.id]) continue;
      const outside = !aboard(w, p.x, p.z);
      if (p.grounded && !outside) p.y = deck(w, p.x, p.z);
      if (p.y > SEA || !(outside || now >= KEEL)) continue;
      s.wet[p.id] = true; s.climb[p.id] = 0; s.fell[p.id] = w.clock; s.dunks[p.id]++; s.ready[p.id] = w.clock + 0.8;
      if (w.clock - s.hitAt[p.id] > 3) s.by[p.id] = -1;
      p.y = SEA - 1; p.grounded = false; p.vx *= 0.3; p.vz *= 0.3;
      say(sounds, p.id, 'splash-big');
    }
    const left = dry(w), climbing = w.players.some(p => p.here && s.climb[p.id]), alone = w.players.filter(p => p.here).length < 2;
    if ((left.length <= 1 && !climbing && now >= LAST) || alone) {
      // If the raft throws the last ones off together, the one who held out furthest up has it.
      s.victor = left.length ? left[0].id : w.players.filter(p => p.here && s.fell[p.id] === w.clock)[0]?.id ?? -1;
      if (s.victor >= 0) {
        const p = w.players[s.victor];
        p.x = clamp(p.x, 0.6 - beam(w), beam(w) - 0.6); p.z = clamp(p.z, 0.6 - LENGTH, LENGTH - 0.6);
        s.wet[s.victor] = false; s.wins[s.victor]++; say(sounds, undefined, 'crowd-cheer');
      }
      for (const p of w.players) if (s.wet[p.id]) beside(w, p);
      s.rest = w.clock + 3;
    }
  },
  over: w => w.state.done,
});

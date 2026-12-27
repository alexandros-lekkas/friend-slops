import { atan2, clamp, cos, hypot, sin } from '../../sim/exact';
import { TICK, walker } from '../../sim/stride';
import { walking, type Field, type Runner } from '../party/walking';

export const BEAM = 5.25, LENGTH = 4.5;
interface Cask { x: number; z: number; vx: number; vz: number; roll: number; away: boolean }
const cargo = (): Cask[] => [[-3.2, -1.6], [2.6, 0.7], [-1.5, 2.4]].map(([x, z], i) =>
  ({ x, z, vx: 0, vz: 0, roll: i, away: false }));
const seats = (value: number) => Array<number>(8).fill(value);
const fresh = () => ({
  round: 1, since: 0, rest: 0, victor: -1, done: false,
  wins: Array<number>(8).fill(0), wet: Array<boolean>(8).fill(false), ready: Array<number>(8).fill(0),
  wind: seats(-1), strike: seats(-1), thrown: seats(-1), grip: seats(-1),
  surprise: -1, surpriseAt: -1, creak: 0,
  heelX: 0, heelZ: 0, rateX: 0, rateZ: 0, barrels: cargo(),
});
export type Voyage = Field<ReturnType<typeof fresh>>;
export type Noise = 'knock' | 'plop' | 'swish' | 'plaza-creak';
export const waterline = (w: Voyage) => -0.86 + Math.max(0, w.clock - w.state.since - 35) * 0.38;
export const deck = (w: Voyage, x: number, z: number) => -w.state.heelX * x - w.state.heelZ * z;
export const beam = (w: Voyage) => w.state.surprise === 3 ? BEAM - 1.5 : BEAM;
const aboard = (w: Voyage, x: number, z: number) => Math.abs(x) <= beam(w) && Math.abs(z) <= LENGTH;
function berth(p: Runner) {
  const a = [0, 4, 2, 6, 1, 5, 3, 7][p.id] * Math.PI / 4;
  Object.assign(p, walker(3 * sin(a), 2.7 * cos(a), atan2(-sin(a), -cos(a))));
}
function closest(w: Voyage, p: Runner) {
  let near: Runner | undefined, distance = Infinity;
  for (const q of w.players) {
    if (!q.here || p === q || w.state.wet[q.id]) continue;
    const d = hypot(q.x - p.x, q.z - p.z);
    if (d < distance) { near = q; distance = d; }
  }
  return near;
}
function shove(w: Voyage, id: number, sounds: Noise[]) {
  const s = w.state, p = w.players[id];
  if (!p?.here || s.rest || s.done || w.clock < s.ready[id]) return;
  if (s.wet[id]) {
    const d = Math.max(1, hypot(p.x, p.z));
    s.rateX += 0.85 * p.x / d; s.rateZ += 0.85 * p.z / d;
    s.ready[id] = w.clock + 3;
    sounds.push('plop', 'plaza-creak');
    return;
  }
  if (s.grip[id] > w.clock) return;
  s.ready[id] = w.clock + 0.95;
  s.wind[id] = w.clock;
  p.swings = (p.swings ?? 0) + 1;
}
function strike(w: Voyage, p: Runner, sounds: Noise[]) {
  const s = w.state, dx = sin(p.yaw), dz = cos(p.yaw);
  let hit = false;
  for (const target of [...w.players.filter(q => q !== p && q.here && !s.wet[q.id] && Math.abs(p.y - q.y) < 1.3), ...s.barrels.filter(b => !b.away)]) {
    const x = target.x - p.x, z = target.z - p.z, d = hypot(x, z);
    if (d > 2.15 || x * dx + z * dz < d * 0.25) continue;
    target.vx += dx * 11;
    target.vz += dz * 11;
    if ('id' in target) {
      target.vy = 8; target.grounded = false;
      s.thrown[target.id] = w.clock + 0.85;
    }
    hit = true;
  }
  if (hit) { s.rateX -= dx * 0.35; s.rateZ -= dz * 0.35; }
  sounds.push(hit ? 'knock' : 'swish');
}
export const keel = walking<Voyage['state'], { k: 'shove' }, Noise>({
  create: fresh, bots: 4, floor: (w, x, z) => aboard(w, x, z) ? deck(w, x, z) : waterline(w) - 1, spawn: berth, valid: a => a?.k === 'shove',
  act: (w, id, _a, e) => shove(w, id, e),
  bot(p, w) {
    const q = closest(w, p);
    if (!q || w.state.wet[p.id] || w.state.rest) return {};
    // Approach from inland. When the other player is close, drive them outward.
    const far = hypot(q.x - p.x, q.z - p.z) > 2.3;
    const x = q.x * (far ? 0.83 : 1) - p.x, z = q.z * (far ? 0.83 : 1) - p.z;
    const d = Math.max(1, hypot(x, z));
    return { mx: x / d, mz: z / d };
  },
  fence(p, w) {
    const s = w.state;
    if (s.wet[p.id] || s.rest || s.done) {
      p.x -= p.vx * TICK; p.z -= p.vz * TICK;
      p.vx = p.vy = p.vz = 0; p.grounded = true;
      p.y = s.wet[p.id] ? waterline(w) - 1 : deck(w, p.x, p.z);
      return;
    }
    if (s.grip[p.id] > w.clock) {
      p.x = clamp(p.x, -beam(w), beam(w)); p.z = clamp(p.z, -LENGTH, LENGTH);
      p.y = deck(w, p.x, p.z) - 1.1;
      p.vx = p.vz = p.vy = 0; p.grounded = false;
      return;
    }
    if (p.grounded && aboard(w, p.x, p.z)) {
      const slip = deck(w, p.x, p.z) < waterline(w) + 0.22 ? 12 : 4;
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
      if (w.clock < s.rest) return;
      if (s.round === 3 || s.wins.includes(2)) { s.done = true; return; }
      const { wins, round } = s;
      Object.assign(s, fresh(), { wins, round: round + 1, since: w.clock });
      w.players.forEach(berth);
      return;
    }
    const age = w.clock - s.since;
    if (s.surprise < 0 && age >= 3) {
      s.surprise = ((w.players[0]?.look ?? 0) + s.round - 1) % 4;
      s.surpriseAt = w.clock;
      if (s.surprise === 0) s.rateX += 1.2;
      sounds.push(s.surprise === 1 ? 'plop' : 'plaza-creak');
    }
    for (const p of w.players) {
      const id = p.id;
      if (!p.here) continue;
      if (s.wet[id]) {
        if (p.bot && w.clock > s.ready[id]) shove(w, id, sounds);
        continue;
      }
      if (s.wind[id] >= 0 && s.strike[id] < s.wind[id] && w.clock >= s.wind[id] + 0.16) {
        s.strike[id] = w.clock;
        strike(w, p, sounds);
      }
      if (s.grip[id] > 0 && s.grip[id] <= w.clock) {
        p.x *= 0.78; p.z *= 0.78; p.y = deck(w, p.x, p.z);
        p.vx = p.vz = p.vy = 0; p.grounded = true; s.grip[id] = 0;
      }
      if (s.surprise === 1) {
        const t = w.clock - s.surpriseAt;
        if (t < 1 && Math.abs(p.x - (t * 16 - 8)) < 0.65 && Math.abs(p.z) < 1 && s.thrown[id] < w.clock) {
          p.vx += 6; p.vy = 5; p.grounded = false; s.thrown[id] = w.clock + 1;
        }
      }
    }
    // Shoulders make room before weighing the deck. A crowd can still push someone over.
    for (let i = 0; i < w.players.length; i++) {
      const a = w.players[i];
      if (!a.here || s.wet[a.id]) continue;
      for (const b of w.players.slice(i + 1)) {
        if (!b.here || s.wet[b.id] || Math.abs(a.y - b.y) > 1) continue;
        const dx = b.x - a.x, dz = b.z - a.z, distance = hypot(dx, dz);
        if (distance >= 0.92) continue;
        const overlap = (0.92 - distance) * 0.5;
        const x = (distance ? dx / distance : 1) * overlap, z = (distance ? dz / distance : 0) * overlap;
        a.x -= x; a.z -= z; b.x += x; b.z += z;
      }
    }
    let x = 0, z = 0, mass = 0;
    for (const p of w.players) {
      if (!p.here || s.wet[p.id] || !p.grounded) continue;
      x += p.x; z += p.z; mass++;
    }
    for (const b of s.barrels) if (!b.away) { x += 0.45 * b.x; z += 0.45 * b.z; mass += 0.45; }
    if (s.surprise === 2 && w.clock - s.surpriseAt > 1) { x -= 8; z += 3; mass += 2; }
    const load = Math.max(2, mass);
    s.rateX += ((clamp(x / load * 0.145, -0.43, 0.43) - s.heelX) * 8 - s.rateX * 2.5) * TICK;
    s.rateZ += ((clamp(z / load * 0.145, -0.43, 0.43) - s.heelZ) * 8 - s.rateZ * 2.5) * TICK;
    s.heelX += s.rateX * TICK; s.heelZ += s.rateZ * TICK;
    if (w.clock >= s.creak && hypot(s.rateX, s.rateZ) > 0.24) { sounds.push('plaza-creak'); s.creak = w.clock + 2.2; }
    for (const b of s.barrels) {
      if (b.away) continue;
      b.vx += (s.heelX * 10 - b.vx * 0.25) * TICK;
      b.vz += (s.heelZ * 10 - b.vz * 0.25) * TICK;
      b.x += b.vx * TICK; b.z += b.vz * TICK;
      b.roll += (b.vx + b.vz * 0.6) * TICK / 0.5;
      if (!aboard(w, b.x, b.z)) { b.away = true; sounds.push('plop'); continue; }
      for (const p of w.players) {
        if (!p.here || s.wet[p.id] || p.y - deck(w, p.x, p.z) > 1) continue;
        const dx = p.x - b.x, dz = p.z - b.z, d = hypot(dx, dz);
        if (d >= 0.84) continue;
        const nx = d ? dx / d : 1, nz = d ? dz / d : 0;
        const speed = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
        b.x -= nx * (0.84 - d); b.z -= nz * (0.84 - d);
        if (speed <= 0) continue;
        p.vx += nx * speed * 0.9; p.vz += nz * speed * 0.9;
        b.vx -= nx * speed * 0.85; b.vz -= nz * speed * 0.85;
        if (speed > 3) sounds.push('knock');
      }
    }
    for (const p of w.players) {
      if (!p.here || s.wet[p.id]) continue;
      if (s.grip[p.id] > w.clock) continue;
      const outside = !aboard(w, p.x, p.z);
      if (outside && s.grip[p.id] < 0 && s.thrown[p.id] < w.clock && Math.abs(p.x) <= beam(w) + 0.55 && Math.abs(p.z) <= LENGTH + 0.55) {
        s.grip[p.id] = w.clock + 0.7;
        sounds.push('knock'); continue;
      }
      if (p.grounded && !outside) p.y = deck(w, p.x, p.z);
      if ((outside || age >= 35) && p.y <= waterline(w)) {
        s.wet[p.id] = true; p.y = waterline(w) - 1; sounds.push('plop');
      } else if (p.bot && (w.clock - s.since > 1.4)) {
        const q = closest(w, p);
        if (q && hypot(q.x - p.x, q.z - p.z) < 1.95) shove(w, p.id, sounds);
      }
    }
    const left = w.players.filter(p => p.here && !s.wet[p.id]);
    if (left.length <= 1 || age >= 40) {
      s.victor = left.length === 1 ? left[0].id : -1;
      if (s.victor >= 0) s.wins[s.victor]++;
      s.rest = w.clock + 2.5;
    }
  },
  over: w => w.state.done,
});

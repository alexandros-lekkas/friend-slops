/** A soft, inextensible chain. All state is public and survives a change of host. */
import { atan2, sin, cos, clamp } from '../../sim/exact';
import { TICK, walker } from '../../sim/stride';
import { idleInput, type Body, type Input, type Rules } from '../party/types';
import type { Runner } from '../party/walking';
export const LENGTH = 3.5, DURATION = 240, STEPS = 96;
export interface Climber extends Runner { held: boolean; ledge: number }
export interface Tower { players: Climber[]; clock: number; state: { height: number; falls: number; checkpoint: number } }
export type Act = { k: 'hold' };
export const platform = (i: number, clock = 0) => {
  const angle = i * 0.53, moving = i > 9 && i % 7 === 4;
  const radius = (Math.floor(i / 6) % 2 ? 3.5 : 5) + (moving ? sin(clock * (0.65 + i / 150)) * 0.75 : 0);
  return { x: sin(angle) * radius, z: cos(angle) * radius, y: (i + 1) * 1.15, moving };
};
export function floorAt(x: number, z: number, from: number, to: number, clock: number): number {
  let floor = Math.hypot(x, z) < 9 && from >= -0.04 && to <= 0 ? 0 : -Infinity;
  for (let i = Math.max(0, Math.floor(to / 1.15) - 3); i < Math.min(STEPS, Math.ceil(from / 1.15) + 1); i++) {
    const q = platform(i, clock);
    if (from >= q.y - 0.04 && to <= q.y && Math.abs(x - q.x) < 1 && Math.abs(z - q.z) < 1) floor = Math.max(floor, q.y);
  }
  return floor;
}
function footing(p: Body, clock: number): boolean { return floorAt(p.x, p.z, p.y + 0.045, p.y - 0.045, clock) > -Infinity; }
/** Used by both the host and local prediction. No random numbers or frame time. */
export function movePlayer(p: Body, me: Climber, input: Input, clock: number): void {
  const grounded = footing(p, clock), hold = me.held && grounded;
  const n = Math.max(1, Math.hypot(input.mx, input.mz));
  const speed = hold ? 0 : 4.2;
  if (grounded) {
    p.vx += (input.mx / n * speed - p.vx) * 0.24;
    p.vz += (input.mz / n * speed - p.vz) * 0.24;
  } else {
    p.vx = p.vx * 0.998 + input.mx / n * 9 * TICK;
    p.vz = p.vz * 0.998 + input.mz / n * 9 * TICK;
    const limit = Math.max(1, Math.hypot(p.vx, p.vz) / 7); p.vx /= limit; p.vz /= limit;
  }
  if (hold) p.vx = p.vz = 0;
  if (Math.hypot(input.mx, input.mz) > 0.1 && !hold) p.yaw = atan2(input.mx, input.mz);
  p.pitch = input.pitch;
  p.buffer = input.jump && !p.jumpHeld ? 0.14 : Math.max(0, (p.buffer ?? 0) - TICK);
  if (grounded && p.vy <= 0 && p.buffer && !hold) { p.vy = 8.8; p.buffer = 0; }
  p.jumpHeld = input.jump;
  const old = p.y;
  p.vy = Math.max(-22, p.vy - 21 * TICK);
  const wind = Math.min(2.8, Math.max(0, p.y - 8) * 0.035);
  if (!grounded) { p.vx += sin(clock * 0.9 + p.y * 0.1) * wind * TICK; p.vz += cos(clock * 0.7) * wind * TICK; }
  p.x += p.vx * TICK; p.z += p.vz * TICK; p.y += p.vy * TICK;
  const floor = floorAt(p.x, p.z, old, p.y, clock);
  if (p.vy <= 0 && floor > -Infinity) { p.y = floor; p.vy = 0; }
}
function mass(p: Climber, clock: number): number { return p.held && footing(p, clock) ? 0 : 1; }
/** Position correction plus radial velocity cancellation preserves the tangential swing. */
export function tighten(a: Body, b: Body, wa: number, wb: number): void {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, d = Math.hypot(x, y, z), sum = wa + wb;
  if (d <= LENGTH || !sum) return;
  const nx = x / d, ny = y / d, nz = z / d, excess = d - LENGTH;
  a.x += nx * excess * wa / sum; a.y += ny * excess * wa / sum; a.z += nz * excess * wa / sum;
  b.x -= nx * excess * wb / sum; b.y -= ny * excess * wb / sum; b.z -= nz * excess * wb / sum;
  const out = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
  if (out > 0) {
    a.vx += nx * out * wa / sum; a.vy += ny * out * wa / sum; a.vz += nz * out * wa / sum;
    b.vx -= nx * out * wb / sum; b.vy -= ny * out * wb / sum; b.vz -= nz * out * wb / sum;
  }
}
function settle(p: Climber, clock: number) {
  p.grounded = footing(p, clock) && p.vy <= 0.1;
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.grounded) p.ledge = Math.max(-1, Math.round(p.y / 1.15) - 1);
}
export function botInput(p: Climber, w: Tower): Input {
  const target = platform(clamp(p.ledge + 1, 0, STEPS - 1), w.clock);
  const dx = target.x + (p.id % 3 - 1) * 0.35 - p.x, dz = target.z + (Math.floor(p.id / 3) - 1) * 0.3 - p.z, d = Math.hypot(dx, dz);
  // Wait at the edge if the previous friend is still a platform below.
  const wait = w.players.some(q => q.here && Math.abs(q.id - p.id) === 1 && p.y - q.y > 1.5);
  if (p.bot) p.held = wait && p.grounded;
  const mx = p.grounded ? dx / Math.max(1, d) : (dx * 6 - p.vx) / 3;
  const mz = p.grounded ? dz / Math.max(1, d) : (dz * 6 - p.vz) / 3;
  const n = Math.max(1, Math.hypot(mx, mz));
  return { ...idleInput(), mx: wait ? 0 : mx / n, mz: wait ? 0 : mz / n, jump: !wait && p.grounded && !p.jumpHeld && Math.hypot(p.vx, p.vz) > 2.7 };
}
function spawn(p: Climber, checkpoint: number) {
  const q = platform(Math.max(0, checkpoint - 1));
  Object.assign(p, walker(q.x + (p.id % 3 - 1) * 0.65, q.z + (Math.floor(p.id / 3) - 1) * 0.6), { y: q.y, ledge: Math.max(0, checkpoint - 1), held: false });
}
export const rope: Rules<Tower, Act, never> = {
  start(sim) { while (sim.world.players.length < 3) { const id = sim.join(['Ada', 'Pip', 'Moss'][sim.world.players.length], (sim.world.players.length * 3 + 2) % 12); sim.world.players[id].bot = true; } },
  over: w => w.clock >= DURATION,
  open: w => w.clock ? [] : undefined,
  valid: a => a?.k === 'hold',
  predict(p, me, input, clock, w) {
    movePlayer(p, me, input, clock);
    const active = w.players.filter(q => q.here), at = active.findIndex(q => q.id === me.id);
    for (const offset of [-1, 1]) { const q = active[at + offset]; if (q) tighten(p, { ...q }, mass(me, clock), mass(q, clock)); }
  },
  create(world = { players: [], clock: 0, state: { height: 0, falls: 0, checkpoint: 0 } }) {
    return { world, events: [],
      join(name, look, seat) {
        const id = seat ?? world.players.length, previous = world.players[id];
        if (id < 0 || id >= 8 || id > world.players.length || (previous?.here && !previous.bot) || (seat === undefined && world.clock)) return -1;
        const p: Climber = { ...walker(), id, name, look, pitch: 0, here: true, held: false, ledge: -1 };
        if (previous) Object.assign(p, previous, { name, look, bot: false, here: true }); else spawn(p, world.state.checkpoint);
        world.players[id] = p; return id;
      },
      back(id) { const p = world.players[id]; if (!p || p.here) return false; return p.here = true; },
      leave(id) { const p = world.players[id]; if (p) { p.here = false; p.held = false; } },
      drive(id, input) { const p = world.players[id]; if (p?.here && !p.bot && !rope.over(world)) movePlayer(p, p, input, world.clock); },
      act(id, a) { const p = world.players[id]; if (p?.here && rope.valid!(a)) p.held = !p.held; },
      step() {
        if (rope.over(world)) return;
        for (const p of world.players) if (p.here && p.bot) movePlayer(p, p, botInput(p, world), world.clock);
        const active = world.players.filter(p => p.here);
        for (let pass = 0; pass < 10; pass++) for (let i = pass % 2 ? active.length - 2 : 0; pass % 2 ? i >= 0 : i < active.length - 1; i += pass % 2 ? -1 : 1) {
          const a = active[i], b = active[i + 1], ay = a.y, by = b.y;
          tighten(a, b, mass(a, world.clock), mass(b, world.clock));
          for (const [p, old] of [[a, ay], [b, by]] as const) {
            const floor = floorAt(p.x, p.z, old, p.y, world.clock);
            if (floor > -Infinity) { p.y = floor; p.vy = Math.max(0, p.vy); }
          }
        }
        for (const p of active) {
          // Fast cogs sweep the exposed decks. The opening rotates with the teeth.
          if (p.y > 12 && p.grounded && p.ledge % 12 === 10 && !p.held && sin(world.clock * (0.8 + p.y / 90) + p.id * 0.2) > 0.96) { p.vx += cos(world.clock) * 0.9; p.vz += sin(world.clock) * 0.9; }
          settle(p, world.clock);
        }
        if (active.length) {
          const height = Math.max(0, Math.min(...active.map(p => p.y)));
          world.state.height = Math.max(world.state.height, height);
          world.state.checkpoint = Math.max(world.state.checkpoint, Math.floor(height / (12 * 1.15)) * 12);
          if (active.some(p => p.y < -9)) { world.state.falls++; for (const p of active) spawn(p, world.state.checkpoint); }
        }
        world.clock += TICK;
      },
    };
  },
};

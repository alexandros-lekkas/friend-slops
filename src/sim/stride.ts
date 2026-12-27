/** Ordinary footing, in metres and seconds. Use the same arithmetic for a host and a predicting guest. */
import { atan2, clamp, hypot } from './exact';

export const TICK = 1 / 60;
export const RUNS = 5.6;
export const WALK = 4.4, RUN = 7, TURN = 9.4, JUMP = 7.85, RISE = 23;
const FALL = 30, CUT = 38;
interface Velocity { vx: number; vz: number }

export const angleBetween = (from: number, to: number) => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** Turning round bites harder than setting off. In the air one can steer more than brake. */
export function grip(p: Velocity & { grounded: boolean }, dx: number, dz: number, moving: boolean, kicking = false): number {
  const force = !moving ? 35 : p.vx * dx + p.vz * dz < 0 ? 40 : 31;
  return p.grounded ? force : force * (kicking ? 0.05 : moving ? 0.3 : 0.15);
}

export function accelerate(p: Velocity, x: number, z: number, force: number, dt: number): void {
  const ex = x - p.vx, ez = z - p.vz;
  const step = Math.min(1, (force * dt) / (hypot(ex, ez) || 1));
  p.vx += ex * step;
  p.vz += ez * step;
}

/** Keep only the speed along the wall. The normal points into the open. */
export function slide(p: Velocity, nx: number, nz: number): void {
  const into = p.vx * nx + p.vz * nz;
  if (into >= 0) return;
  p.vx -= nx * into;
  p.vz -= nz * into;
}

/** Change pull exactly at 2.5 or 0 m/s, even inside a tick, so rounding on the wire cannot cost a guest a whole tick. */
export function falling(vy: number, released: boolean, dt: number): number {
  const cut = vy > 2.5 && vy < JUMP && released;
  const pull = vy <= 0 ? FALL : cut ? CUT : RISE;
  const edge = vy <= 0 ? -40 : cut ? 2.5 : 0;
  const next = vy - pull * dt;
  return Math.max(-40, next >= edge ? next : edge - ((edge - next) / pull) * (cut ? RISE : FALL));
}

export interface Walker { x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; speed: number; grounded: boolean; jumpHeld?: boolean; buffer?: number }
export const walker = (x = 0, z = 0, yaw = Math.PI): Walker =>
  ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, speed: 0, grounded: true, jumpHeld: false, buffer: 0 });

/** So high a step is walked up or down. More is a wall from below and an edge to fall from above. */
export const STEP = 0.5;
type Floor = (x: number, z: number) => number;
/** On the ground one goes up and down with it. In the air one lands on it. */
function settle(w: Walker, floor: Floor): void {
  const h = floor(w.x, w.z);
  if (w.grounded ? h >= w.y - STEP : w.y <= h && w.vy <= 0) {
    w.y = h;
    w.vy = 0;
    w.grounded = true;
  } else {
    w.y = Math.max(w.y, h);
    w.grounded = false;
  }
}

/** One step, on level ground or on a floor that says how high it is. Input is a direction in world space, at most one metre long. */
export function stride(w: Walker, { mx, mz, sprint, jump }: { mx: number; mz: number; sprint: boolean; jump: boolean }, dt = TICK, fence?: (w: Walker) => void, floor?: Floor): void {
  const size = hypot(mx, mz), moving = size > 0.05;
  const dx = moving ? mx / size : 0, dz = moving ? mz / size : 0;
  const top = (sprint && size > 0.1 ? RUN : WALK) * Math.min(1, size);
  accelerate(w, dx * top, dz * top, grip(w, dx, dz, moving), dt);
  if (moving) w.yaw += clamp(angleBetween(w.yaw, atan2(dx, dz)), -TURN * dt, TURN * dt);
  // As in movePlayer, a tap in the last 120 ms of a jump counts on landing.
  w.buffer = jump && !w.jumpHeld ? 0.12 : Math.max(0, (w.buffer ?? 0) - dt);
  if (w.buffer && w.grounded) { w.vy = JUMP; w.buffer = 0; }
  w.jumpHeld = jump;
  if (w.vy || !w.grounded) {
    w.vy = falling(w.vy, !jump, dt);
    w.y += w.vy * dt;
    w.grounded = false;
  }
  if (floor) {
    settle(w, floor);
    if (floor(w.x + w.vx * dt, w.z) > w.y + STEP) w.vx = 0;
    w.x += w.vx * dt;
    if (floor(w.x, w.z + w.vz * dt) > w.y + STEP) w.vz = 0;
    w.z += w.vz * dt;
    settle(w, floor);
  } else {
    if (w.y <= 0 && !w.grounded) {
      w.y = w.vy = 0;
      w.grounded = true;
    }
    w.x += w.vx * dt;
    w.z += w.vz * dt;
  }
  fence?.(w);
  w.speed = hypot(w.vx, w.vz);
}

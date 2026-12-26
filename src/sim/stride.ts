/** Ordinary footing, in metres and seconds. Use the same arithmetic for a host and a predicting guest. */
import { hypot } from './exact';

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

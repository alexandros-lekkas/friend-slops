/** How a body moves. The host and the guest's own browser both run this, so it must not use luck. */
import { TICK, falling, slide, stride, type Walker } from '../../../sim/stride';
import type { Body, Input } from '../../party/types';
import { BOXES, HALF_X, HALF_Z, type Box } from './room';

export { TICK };
const RADIUS = 0.33;

const floorAt = (x: number, z: number, y: number): number => {
  let top = 0;
  for (const b of BOXES) {
    if (b.h > y + 0.12 || b.h <= top) continue;
    if (Math.abs(x - b.x) < b.w / 2 + RADIUS * 0.6 && Math.abs(z - b.z) < b.d / 2 + RADIUS * 0.6) top = b.h;
  }
  return top;
};

export function move(p: Body, input: Input, limp: boolean, pace: number, dt = TICK, barriers: readonly Box[] = []): void {
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  if (limp) {
    // A shove sends you sliding until you get your feet back.
    const drag = Math.exp(-2.6 * dt);
    p.vx *= drag;
    p.vz *= drag;
    p.vy = falling(p.vy, false, dt);
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.y += p.vy * dt;
    p.jumpHeld = input.jump;
    p.buffer = 0;
  } else {
    // Espresso scales only horizontal ground speed. Aim stays with the camera while strafing.
    const w: Walker = {
      x: 0, y: p.y, z: 0, vx: p.vx / pace, vy: p.vy, vz: p.vz / pace, yaw: p.yaw,
      grounded: p.y <= floorAt(p.x, p.z, p.y) + 0.001 && p.vy <= 0, speed: 0,
      jumpHeld: p.jumpHeld, buffer: p.buffer,
    };
    stride(w, input, dt);
    p.x += w.x * pace;
    p.z += w.z * pace;
    p.y = w.y;
    p.vx = w.vx * pace;
    p.vz = w.vz * pace;
    p.vy = w.vy;
    p.jumpHeld = w.jumpHeld;
    p.buffer = w.buffer;
  }

  for (let i = 0; i < BOXES.length + barriers.length; i++) {
    const b = BOXES[i] ?? barriers[i - BOXES.length];
    if (p.y >= b.h - 0.12) continue;
    const nx = Math.max(b.x - b.w / 2, Math.min(p.x, b.x + b.w / 2));
    const nz = Math.max(b.z - b.d / 2, Math.min(p.z, b.z + b.d / 2));
    const dx = p.x - nx, dz = p.z - nz;
    const far = Math.hypot(dx, dz);
    if (far >= RADIUS) continue;
    if (far > 1e-6) {
      p.x = nx + (dx / far) * RADIUS;
      p.z = nz + (dz / far) * RADIUS;
      // What is left of the speed goes along the edge, not into it.
      slide(p, dx / far, dz / far);
    } else {
      // Inside: out through the nearest side.
      const sx = b.w / 2 + RADIUS - Math.abs(p.x - b.x), sz = b.d / 2 + RADIUS - Math.abs(p.z - b.z);
      if (sx < sz) p.x += p.x < b.x ? -sx : sx;
      else p.z += p.z < b.z ? -sz : sz;
    }
  }
  const [x, z] = [Math.max(-HALF_X + RADIUS, Math.min(HALF_X - RADIUS, p.x)), Math.max(-HALF_Z + RADIUS, Math.min(HALF_Z - RADIUS, p.z))];
  if (x !== p.x) [p.x, p.vx] = [x, 0];
  if (z !== p.z) [p.z, p.vz] = [z, 0];
  const under = floorAt(p.x, p.z, p.y);
  if (p.y <= under && p.vy <= 0) {
    p.y = under;
    p.vy = 0;
  }
}

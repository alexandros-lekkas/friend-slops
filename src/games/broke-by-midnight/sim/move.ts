/** How a body moves. The host and the guest's own browser both run this, so it must not use luck. */
import type { Body, Input } from '../../party/types';
import { BOXES, HALF_X, HALF_Z } from './room';

export const TICK = 1 / 60;
const RADIUS = 0.33;
const [WALK, RUN, JUMP, FALL] = [4.4, 6.8, 6.3, 19];

const floorAt = (x: number, z: number, y: number): number => {
  let top = 0;
  for (const b of BOXES) {
    if (b.h > y + 0.12 || b.h <= top) continue;
    if (Math.abs(x - b.x) < b.w / 2 + RADIUS * 0.6 && Math.abs(z - b.z) < b.d / 2 + RADIUS * 0.6) top = b.h;
  }
  return top;
};

export function move(p: Body, input: Input, limp: boolean, pace: number, dt = TICK): void {
  p.yaw = input.yaw;
  p.pitch = input.pitch;
  const ground = floorAt(p.x, p.z, p.y);
  const standing = p.y <= ground + 0.001 && p.vy <= 0;
  const speed = limp ? 0 : (input.sprint ? RUN : WALK) * pace;
  const grip = 1 - Math.exp(-(limp ? 2.6 : standing ? 14 : 4) * dt);
  p.vx += (input.mx * speed - p.vx) * grip;
  p.vz += (input.mz * speed - p.vz) * grip;
  if (standing && input.jump && !limp) p.vy = JUMP;
  else if (!standing || p.vy > 0) p.vy -= FALL * dt;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  p.y += p.vy * dt;

  for (const b of BOXES) {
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
      const into = Math.min(0, (p.vx * dx + p.vz * dz) / far);
      p.vx -= (into * dx) / far;
      p.vz -= (into * dz) / far;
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

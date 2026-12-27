import { BOXES, HALF_X, HALF_Z } from '../sim/room';

/** The two shoulder rays stop at the walls, cabinets and tall counters. Low felt stays in shot. */
const tall = BOXES.filter(b => b.h >= 1.15);
export function clearAisle(x: number, z: number, yaw: number, limit: number): number {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  for (let far = 0; far < limit; far += 0.1) {
    const a = x + dx * far, b = z + dz * far;
    if (Math.abs(a) > HALF_X - 0.25 || Math.abs(b) > HALF_Z - 0.25 ||
        tall.some(box => Math.abs(a - box.x) < box.w * 0.5 + 0.2 && Math.abs(b - box.z) < box.d * 0.5 + 0.2)) return Math.max(0, far - 0.1);
  }
  return limit;
}

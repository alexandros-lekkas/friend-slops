/** House guests walk by the rules from corner to corner and right up to the stool. Here they cut the corners a little and stop beside it, for the eye only: from the world and its clock, so everybody sees the same. */
import { whereabouts, type Regular } from '../sim/regulars';

/** Seconds of the way before and after now that are taken together, and seconds before the end when they look for the stool. */
const ROUND = 0.32, NEAR = 0.42;

export interface Going { x: number; z: number; vx: number; vz: number; yaw: number; there: boolean }

export function stroll(r: Regular, clock: number): Going {
  const now = whereabouts(r, clock);
  if (now.there || !now.speed) return { x: now.x, z: now.z, vx: 0, vz: 0, yaw: now.yaw, there: now.there };
  let long = 0;
  for (let i = 0; i + 3 < r.way.length; i += 2) long += Math.hypot(r.way[i + 2] - r.way[i], r.way[i + 3] - r.way[i + 1]);
  const gone = clock - r.since, left = long / now.speed - gone;
  // Their seat is free for them: the last step is the one onto the stool.
  if (r.at >= 0 && left < NEAR) { const { x, z, yaw } = whereabouts(r, clock + left + 1); return { x, z, vx: 0, vz: 0, yaw, there: true }; }
  const h = Math.max(0, Math.min(ROUND, gone, left));
  if (h < 0.02) return { x: now.x, z: now.z, vx: Math.sin(now.yaw) * now.speed, vz: Math.cos(now.yaw) * now.speed, yaw: now.yaw, there: false };
  const at = (n: number) => whereabouts(r, clock + (h * n) / 2), [a, b, c, d] = [at(-2), at(-1), at(1), at(1.98)];
  const vx = (d.x - a.x) / (2 * h), vz = (d.z - a.z) / (2 * h);
  return { x: (a.x + b.x + now.x + c.x + d.x) / 5, z: (a.z + b.z + now.z + c.z + d.z) / 5, vx, vz, yaw: Math.hypot(vx, vz) > 0.15 ? Math.atan2(vx, vz) : now.yaw, there: false };
}

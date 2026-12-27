import { Emote } from '../sim/emotes';
import { angleBetween } from '../sim/move';

export interface Friend {
  id: number;
  x: number; y: number; z: number;
  yaw: number; aim: number; tilt: number;
  emote: number;
  status: string;
  hiding: number;
  speed: number;
}

const { hypot, atan2, abs, sin, cos } = Math;
const visible = (p: Friend, q: Friend) => q.id !== p.id && q.hiding < 0 && (q.status === 'up' || q.status === 'ghost' && p.status === 'ghost');

/** A slight correction towards a chest, never away from a deliberate point up or down. */
export function indicated(p: Friend, people: readonly Friend[]): Friend | undefined {
  let best = 0.32, target: Friend | undefined;
  for (const q of people) {
    if (!visible(p, q)) continue;
    const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z);
    if (d < 0.45 || d > 7) continue;
    const error = hypot(angleBetween(p.aim, atan2(x, z)), p.tilt - atan2(p.y - q.y, d)) + 0.02 * d;
    if (error < best) { best = error; target = q; }
  }
  return target;
}

/** Only mutual nearest invitations count. A third friend cannot take one half of a pair. */
export function closest(p: Friend, people: readonly Friend[], speaking?: ReadonlySet<number>): Friend | undefined {
  let best = speaking ? 6 : 1.65, target: Friend | undefined;
  for (const q of people) {
    if (!visible(p, q)) continue;
    const x = q.x - p.x, z = q.z - p.z, d = hypot(x, z);
    if (speaking ? !speaking.has(q.id) || abs(angleBetween(p.yaw, atan2(x, z))) > 1.65
      : q.emote !== p.emote || q.speed > 0.6 || q.status !== p.status || abs(q.y - p.y) > 0.22 || d < 0.1) continue;
    if (d < best || d === best && target && q.id < target.id) { best = d; target = q; }
  }
  return target;
}

/** Only the picture moves. No passenger, collision, seat or new message in the match. */
export class Duet {
  private partner = -1;
  private move = 0;
  private x = 0;
  private z = 0;
  private turn = 0;
  t = 0;
  rider = false;

  step<T extends Friend>(p: T, people: readonly Friend[] | undefined, dt: number, clear?: (a: Friend, b: Friend) => boolean): T {
    if (p.emote === Emote.point && people) {
      const q = indicated(p, people);
      if (q && (!clear || clear(p, q))) p = { ...p, aim: atan2(q.x - p.x, q.z - p.z), tilt: atan2(p.y - q.y, hypot(q.x - p.x, q.z - p.z)) };
    }
    const q = people && p.speed <= 0.6 && p.emote >= Emote.five && closest(p, people);
    if (q && closest(q, people!)?.id === p.id && (!clear || clear(p, q))) {
      this.t = this.partner === q.id && this.move === p.emote ? this.t + dt : dt;
      this.partner = q.id;
      this.move = p.emote;
      const yaw = atan2(q.x - p.x, q.z - p.z);
      this.rider = p.emote === Emote.ride && p.id > q.id;
      const half = p.emote === Emote.five ? 0.46 : p.emote === Emote.hug ? 0.23 : 0.215;
      const across = p.emote === Emote.hug ? 0.145 : 0;
      const ease = 1 - Math.exp(-10 * dt);
      this.x += ((q.x - p.x) / 2 - half * sin(yaw) + across * cos(yaw) - this.x) * ease;
      this.z += ((q.z - p.z) / 2 - half * cos(yaw) - across * sin(yaw) - this.z) * ease;
      const face = p.emote === Emote.ride && !this.rider ? yaw + Math.PI : yaw;
      this.turn += angleBetween(p.yaw + this.turn, face) * ease;
    } else {
      this.partner = -1;
      this.t = 0;
      this.rider = false;
      if (abs(this.x) + abs(this.z) + abs(this.turn) < 0.001) return p;
      const ease = Math.exp(-12 * dt);
      this.x *= ease;
      this.z *= ease;
      this.turn = angleBetween(0, this.turn) * ease;
    }
    return { ...p, x: p.x + this.x, z: p.z + this.z, yaw: p.yaw + this.turn, aim: p.emote === Emote.point ? p.aim : p.yaw + this.turn };
  }
}

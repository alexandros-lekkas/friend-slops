/** The rules put somebody on a stool at once, and beside it when they leave. Here they walk up, climb on, and step down again. */
import type { Stance } from './motion';
import { between, clamp, step } from './row';
import { ON_FOOT } from './seats';

const { atan2, cos, exp, hypot, sin } = Math;

/** Further than this nobody can sit down from, so it was a new day or a new match. */
const LOST = 5.6;
const PACE = 3.8, CLIMB = 0.46;
/** Beside the stool, and a little behind it: from there they swing on. */
const ASIDE = 0.4, BEHIND = 0.12;

export class Arrive {
  x = NaN;
  z = 0;
  private place = '';
  /** Seconds since they set off, or nothing. */
  private t = -1;
  private walk = 0;
  private long = 0;
  private from = { x: 0, z: 0 };
  private spot = { x: 0, z: 0 };
  /** What is left of the way down from a stool. */
  private left = { x: 0, z: 0 };

  /** `x`, `z` is where the rules have them. Where they are drawn is in `this`. */
  step(dt: number, x: number, z: number, s: Stance): Stance {
    const place = s.at && !s.job ? `${s.at}${s.seat}` : '', was = this.place;
    this.place = place;
    if (Number.isNaN(this.x) || hypot(x - this.x, z - this.z) > LOST) {
      [this.x, this.z, this.t, this.left.x, this.left.z] = [x, z, -1, 0, 0];
      return s;
    }
    if (place !== was) {
      this.t = -1;
      this.left = { x: this.x - x, z: this.z - z };
      if (place && s.down <= 0) this.set(x, z, s);
    }
    if (this.t >= 0) return this.come(dt, x, z, s);
    const keep = exp(-(s.down > 0 ? 16 : 8.5) * dt);
    this.left.x *= keep; this.left.z *= keep;
    [this.x, this.z] = [x + this.left.x, z + this.left.z];
    return s;
  }

  private set(x: number, z: number, s: Stance): void {
    const stool = ON_FOOT[s.at!] === undefined, [sy, cy] = [sin(s.yaw), cos(s.yaw)];
    this.from = { x: this.x, z: this.z };
    const side = (this.x - x) * cy - (this.z - z) * sy < 0 ? -1 : 1;
    this.spot = stool ? { x: x + side * cy * ASIDE - sy * BEHIND, z: z - side * sy * ASIDE - cy * BEHIND } : { x, z };
    // Whoever has walked all the way already only climbs on.
    if (stool && hypot(this.x - x, this.z - z) < 0.3) this.spot = this.from;
    this.walk = hypot(this.spot.x - this.x, this.spot.z - this.z);
    this.long = this.walk < 0.12 ? 0 : clamp(this.walk / PACE, 0.16, 1.1);
    this.t = 0;
  }

  private come(dt: number, x: number, z: number, s: Stance): Stance {
    const { from, spot, long } = this;
    this.t += dt;
    if (this.t < long) {
      const u = this.t / long, dx = (spot.x - from.x) / long, dz = (spot.z - from.z) / long;
      [this.x, this.z] = [from.x + (spot.x - from.x) * u, from.z + (spot.z - from.z) * u];
      // They look where they go, and turn to the table as they come near.
      const way = atan2(dx, dz), yaw = way + between(way, s.yaw) * step(this.walk > 1 ? 0.6 : 0.1, 1, u);
      return { ...s, at: undefined, tense: false, vx: dx, vz: dz, yaw, look: undefined };
    }
    const climb = ON_FOOT[s.at!] === undefined ? CLIMB : 0.2;
    const u = clamp((this.t - long) / climb, 0, 1), k = step(0, 0.9, u);
    [this.x, this.z] = [spot.x + (x - spot.x) * k, spot.z + (z - spot.z) * k];
    if (u >= 1) { this.t = -1; this.left = { x: 0, z: 0 }; }
    return { ...s, climb: u };
  }
}

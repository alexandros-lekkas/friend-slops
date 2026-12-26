/** Legs. A foot is put down somewhere in the world and stays there until the leg lifts it, so nobody slides. */
import type { Frame } from '../../../render/dress';
import type { Manner } from './manners';
import { beat, between, C, clamp, ease, frac, hash, lerp, sizeOf, step, type Row } from './row';

const { abs, asin, atan2, cos, exp, hypot, max, min, PI, sin, sqrt, tanh } = Math;

/**
 * How a body travels at each speed, as rows that are blended: metres a second, metres for two steps, share of that a foot is
 * down, lift of the foot, crouch, lean, arm swing, arm rest angle, elbow, hip turn, shoulder turn, hunch.
 */
export const W = { v: 0, stride: 1, duty: 2, lift: 3, crouch: 4, lean: 5, arm: 6, rest: 7, elbow: 8, hips: 9, chest: 10, hunch: 11 } as const;
const WAYS = [
  [0, 0.55, 0.64, 0.04, 0.012, 0, 0.08, 0.02, 0.24, 0.04, 0.07, 0.03],
  [1.2, 0.85, 0.6, 0.05, 0.018, 0.01, 0.22, 0.02, 0.3, 0.06, 0.13, 0.03],
  [2.4, 1.28, 0.4, 0.08, 0.03, 0.04, 0.28, -0.1, 0.5, 0.07, 0.15, 0.035],
  // A brisk walk. Legs this short leave the ground between steps, so the body above them stays upright.
  [3.9, 2.0, 0.24, 0.12, 0.018, 0.075, 0.36, -0.14, 0.6, 0.1, 0.19, 0.035],
  // Running: longer, folded knees, elbows up.
  [5.8, 2.6, 0.185, 0.24, 0.045, 0.24, 0.56, -0.42, 1.25, 0.11, 0.26, 0.05],
  // On coffee.
  [8.4, 3.2, 0.165, 0.33, 0.055, 0.36, 0.66, -0.5, 1.45, 0.12, 0.3, 0.06],
];
/** A swinging foot, toes down: walking, running, and going backwards or sideways. */
const TOES = [[0, 0.5, 0.85, 0.1], [0.28, 0.46, 1.05, 0.2], [0.6, 0.1, 0.45, 0.1], [0.86, -0.26, -0.1, 0], [1, -0.24, -0.1, 0]];
/** Toes point out this far. */
const OUT = 0.13;

interface Foot {
  /** The sole's place in the world. */
  x: number; z: number; yaw: number; pitch: number;
  /** Height above the ground while it swings, and what is left of the height it had in the air. */
  up: number; over: number;
  down: boolean;
  /** How far through its swing, where that began and ends, seen from the body, and how long it takes. */
  u: number; ax: number; az: number; bx: number; bz: number; long: number;
  tx: number; tz: number;
}
export interface Walk { x: number; z: number; vx: number; vz: number; /** Which way the body faces. */ yaw: number; /** How fast it turns. */ spin: number }

export class Steps {
  readonly way: number[] = new Array<number>(12).fill(0);
  /** Where in the two steps of a stride, 0 to 1. */
  cycle = Math.random();
  pace = 0;
  private feet: Foot[] = [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, pitch: 0, up: 0, over: 0, down: true, u: 1, ax: 0, az: 0, bx: 0, bz: 0, long: 0.2, tx: 0, tz: 0 }));
  private waits = true;
  private flow = 0;
  private rest = Math.random() * 40;
  private sink = 0;
  private offX = 0;
  private offZ = 0;
  /** Where each foot stands ahead of its usual place: a step into a throw. */
  readonly stand = [0, 0];

  constructor(private f: Frame, private own: number, private manner: Manner) {}
  fit(f: Frame): void { this.f = f; }
  get leg(): number { return this.f.hip[1] - this.f.ankle[1]; }
  private get tip(): number { return 0.24 * sizeOf(this.f); }

  /** Forget the past: both feet are under the body. */
  restart(b: Walk): void {
    this.feet.forEach((o, s) => {
      const k = s ? -1 : 1;
      Object.assign(o, { x: b.x + cos(b.yaw) * k * this.f.ankle[0], z: b.z - sin(b.yaw) * k * this.f.ankle[0], yaw: b.yaw + k * OUT, pitch: 0, up: 0, over: 0, down: true, u: 1 });
    });
    this.waits = true;
    this.offX = this.offZ = this.sink = 0;
  }

  /** Reads the table at this speed. */
  find(speed: number, dt: number): void {
    this.pace += (speed / sizeOf(this.f) - this.pace) * ease(16, dt);
    let i = 0;
    while (i < WAYS.length - 2 && WAYS[i + 1][0] < this.pace) i++;
    const t = clamp((this.pace - WAYS[i][0]) / (WAYS[i + 1][0] - WAYS[i][0]), 0, 1.15);
    const { way, manner: m } = this;
    for (let n = 0; n < 12; n++) way[n] = lerp(WAYS[i][n], WAYS[i + 1][n], t);
    way[W.stride] *= m.stride; way[W.lift] *= m.lift; way[W.arm] *= m.arms; way[W.elbow] *= m.elbow;
    way[W.hips] *= m.twist; way[W.chest] *= m.twist; way[W.hunch] += m.hunch;
  }

  /** The feet carry on from wherever a pose had them. */
  land(b: Walk, pose: Row): void {
    const [sy, cy] = [sin(b.yaw), cos(b.yaw)];
    const along: number[] = [];
    this.feet.forEach((o, s) => {
      const a = C.ankle + s * 3;
      const [x, z] = [pose[a], pose[a + 2]];
      Object.assign(o, { x: b.x + x * cy + z * sy, z: b.z - x * sy + z * cy, pitch: pose[C.toe + s], yaw: b.yaw + pose[C.turn + s], over: max(0, pose[a + 1] - this.f.ankle[1]) });
      o.up = o.over;
      along.push((o.x - b.x) * b.vx + (o.z - b.z) * b.vz);
    });
    const moving = hypot(b.vx, b.vz) > 0.5;
    const front = along[1] > along[0] ? 1 : 0;
    this.feet.forEach((o, s) => {
      o.down = o.over < 0.03 || !moving || s === front;
      if (!o.down) Object.assign(o, { u: 0, ax: o.x - b.x, az: o.z - b.z, bx: o.x - b.x, bz: o.z - b.z, long: 0.2 });
    });
    this.cycle = front ? 0.52 : 0.02;
    this.waits = !moving;
  }

  /** Moves the feet and writes the ankles into `w`. */
  update(b: Walk, dt: number, w: Row): void {
    const { f, feet, way } = this;
    const size = sizeOf(f);
    const speed = hypot(b.vx, b.vz);
    const [sy, cy] = [sin(b.yaw), cos(b.yaw)];
    const moving = speed > 0.5;
    const across = speed > 0.3 ? abs(b.vx * cy - b.vz * sy) / speed : 0;
    const stride = way[W.stride] * (1 - 0.25 * across) * size;
    const duty = way[W.duty];
    const stance = stride * duty;
    const soar = step(0.5, 0.26, duty);
    // A foot lands a little ahead of the body and leaves further behind it.
    const front = lerp(0.48, 0.38, soar);
    const turn = (speed * dt) / stride;
    if (moving && this.waits) {
      // Set off with the foot that is further back.
      const behind = (o: Foot) => (o.x - b.x) * b.vx + (o.z - b.z) * b.vz;
      const s = !feet[0].down ? 0 : !feet[1].down ? 1 : behind(feet[0]) <= behind(feet[1]) ? 0 : 1;
      this.cycle = duty + 0.01 + (s ? 0.5 : 0);
    }
    this.waits = !moving;
    this.flow += ((moving ? 1 : 0) - this.flow) * ease(12, dt);
    if (moving) this.cycle = frac(this.cycle + turn);
    const [wx, wz] = speed > 0.05 ? [b.vx / speed, b.vz / speed] : [0, 0];
    const ahead = clamp((b.vx * sy + b.vz * cy) / (speed + 0.2), -0.3, 1);
    const flick = lerp(0.66, 1, step(4.6, 6, this.pace));
    this.rest += dt * 0.16;

    for (const s of [0, 1]) {
      const [o, other, k] = [feet[s], feet[1 - s], s ? -1 : 1];
      const lp = frac(this.cycle + (s ? 0.5 : 0));
      // Nobody stands with both feet in line for long: now and then one of them finds a new place.
      const settled = moving || this.stand[0] || this.stand[1] ? 0 : 0.17 * (hash(Math.floor(this.rest + s * 0.5) * 7.3 + this.own * 50 + s * 3.1) - 0.5) * size;
      const nx = k * f.ankle[0] * lerp(0.94, 0.78 * this.manner.wide, step(moving ? 0 : 3.5, 6, this.pace));
      const nz = settled + this.stand[s];
      const [hx, hz] = [cy * nx + sy * nz, -sy * nx + cy * nz];
      const far = hypot(o.x - b.x - hx, o.z - b.z - hz);
      const twisted = between(b.yaw + k * OUT, o.yaw);
      if (o.down) {
        const due = moving
          ? (lp > duty && lp < duty + (1 - duty) * 0.45) || far > stance * 0.62 + 0.09 || ((other.down || other.u > 0.3) && abs(twisted) > 0.7)
          : other.down && (far > 0.06 * size || abs(twisted) > 0.34);
        if (due) Object.assign(o, { down: false, u: 0, ax: o.x - b.x, az: o.z - b.z, bx: hx + wx * stance * front, bz: hz + wz * stance * front, long: moving ? clamp(((1 - duty) * stride) / max(speed, 0.5), 0.12, 0.6) : this.stand[s] ? 0.13 : 0.27 });
      }
      let toe = 0;
      o.over *= exp(-16 * dt);
      if (!o.down) {
        const du = o.u === 0 ? 1e-4 : clamp(moving ? (lp > duty ? (turn * (1 - o.u)) / max(1 - lp, 0.02) : dt / 0.2) : dt / o.long, dt / 0.7, dt / (moving ? max(0.12, 0.72 * o.long) : 0.09));
        o.u += du;
        const { u } = o;
        const out = moving ? stance * front : 0.04;
        const brake = moving ? 0 : 0.05;
        const follow = ease(20, dt);
        o.bx += (hx + wx * out + b.vx * brake - o.bx) * follow;
        o.bz += (hz + wz * out + b.vz * brake - o.bz) * follow;
        // Where it will come down. The last moments before that it no longer follows a body that turns away.
        const left = moving ? (du > 0.001 ? min(o.long, (max(0, 1 - u) / du) * dt) : o.long) : 0;
        const hold = 1 - step(0.8, 0.9, u);
        o.tx += (b.x + o.bx + b.vx * left - o.tx) * hold;
        o.tz += (b.z + o.bz + b.vz * left - o.tz) * hold;
        if (u >= 1) Object.assign(o, { x: o.tx, z: o.tz, down: true });
        else {
          // At both ends it moves exactly with the ground, in between it swings through.
          const mid = lerp(step(0.14, 0.86, u), step(0.04, 0.9, u), this.flow);
          const [e, l] = [min(1, u / 0.26), max(0, (u - 0.72) / 0.28)];
          const drag = -o.long * (0.26 * (e * e * e - 2 * e * e + e) + 0.28 * (l * l * l - l * l) * this.flow);
          const near = step(0.66, 0.9, u);
          o.x = lerp(b.x + lerp(o.ax, o.bx, mid) + b.vx * drag, o.tx, near);
          o.z = lerp(b.z + lerp(o.az, o.bz, mid) + b.vz * drag, o.tz, near);
        }
        const high = moving ? way[W.lift] : 0.035 + 0.035 * min(1, abs(between(o.yaw, b.yaw)) + abs(b.spin) * 0.3);
        const steep = moving ? step(0.1, 0.24, way[W.lift]) : 0;
        o.up = u >= 1 ? 0 : sin(PI * u ** lerp(0.82 - 0.22 * soar, 0.68, steep)) ** lerp(0.75, 0.92, steep) * high * size + o.over;
        // The heel leaves first, the foot trails, passes level and lands heel first.
        toe = !moving ? 0.15 * sin(PI * min(1, u)) : (ahead > 0.3 ? lerp(beat(TOES, u, 1), beat(TOES, u, 2), soar) : beat(TOES, u, 3)) * flick;
        // In a turn it lands the way the body will face over it.
        o.yaw += between(o.yaw, b.yaw + clamp(b.spin * 0.09, -0.6, 0.6) + k * OUT) * ease((moving ? 4 + 30 * u : 24) * step(0.06, 0.3, u) * (1 - step(0.8, 0.95, u)), dt);
      } else {
        o.up = o.over;
        const most = 1.05 + (moving && !other.down ? 0.4 : 0);
        if (abs(twisted) > most) {
          // Further than a hip turns: the shoe goes round on its ball.
          const ball = this.tip - 0.06;
          const [bx, bz] = [o.x + sin(o.yaw) * ball, o.z + cos(o.yaw) * ball];
          o.yaw -= twisted - Math.sign(twisted) * most;
          o.x = bx - sin(o.yaw) * ball;
          o.z = bz - cos(o.yaw) * ball;
        }
        // The heel comes up as the body leaves it behind.
        const late = (lp > duty + 0.1 || lp < duty * 0.5) && (o.x - b.x) * b.vx + (o.z - b.z) * b.vz < 0 ? clamp((far / (stance * 0.62 + 0.08) - 0.45) / 0.55, 0, 1) : 0;
        const push = late || clamp((lp / duty - 0.5) / 0.5, 0, 1);
        if (moving && (late || lp < duty + 0.1)) toe = push * push * lerp(0.5, 0.85, soar) * flick * max(0, ahead);
        // So does the heel left behind by a step into something.
        else if (!moving && this.stand[s] < 0) toe = 0.5;
      }
      o.pitch += (toe - o.pitch) * ease(o.down && toe < o.pitch ? 34 : 26, dt);

      // From the sole to the ankle: the foot rolls over its ball, or lands on its heel.
      const bone = f.ankle[1];
      const pivot = o.pitch > 0 ? this.tip - 0.06 : -0.05;
      const [sp, cp] = [sin(o.pitch), cos(o.pitch)];
      const back = bone * sp - pivot * cp + pivot;
      const [x, z] = [o.x + sin(o.yaw) * back - b.x, o.z + cos(o.yaw) * back - b.z];
      const a = C.ankle + s * 3;
      w[a] = x * cy - z * sy;
      // Short legs fold no further than this.
      const most = f.hip[1] - way[W.crouch] - 0.36 * this.leg + o.over;
      const y = o.up + bone * cp + pivot * sp, near = y - most + 0.09;
      w[a + 1] = near > 0 ? most - 0.09 + 0.09 * tanh(near / 0.09) : y;
      w[a + 2] = x * sy + z * cy;
      w[C.toe + s] = o.pitch;
      w[C.turn + s] = between(b.yaw, o.yaw);
    }
    // Standing with a foot out of place, the weight goes between the feet.
    const [mx, mz] = moving ? [0, 0] : [(w[C.ankle] + w[C.ankle + 3]) / 2, (w[C.ankle + 2] + w[C.ankle + 5]) / 2];
    this.offX += (clamp(mx, -0.14, 0.14) * 0.6 - this.offX) * ease(8, dt);
    this.offZ += (clamp(mz, -0.14, 0.14) * 0.6 - this.offZ) * ease(8, dt);
  }

  /** Hips sink rather than let a planted foot be dragged along by a leg that is too short. */
  reachDown(w: Row, dt: number): void {
    const { f, feet, leg } = this;
    w[C.hx] += this.offX;
    w[C.hz] += this.offZ;
    const low = f.waist - 0.06 - f.hip[1];
    const long = leg * 0.995;
    let top = 9;
    for (const s of [0, 1]) {
      if (!feet[s].down) continue;
      const a = C.ankle + s * 3;
      const [dx, dz] = [w[a] - w[C.hx] - (s ? -1 : 1) * f.hip[0], w[a + 2] - w[C.hz]];
      top = min(top, w[a + 1] + sqrt(max(0.01, long * long - dx * dx - dz * dz)) + low);
    }
    // Once low enough for this stride they stay there, or every step would bounce.
    const over = w[C.hy] - top;
    this.sink += (clamp(over, 0, 0.17) - this.sink) * ease(over > this.sink ? 34 : this.pace > 1 ? 1.6 : 8, dt);
    w[C.hy] -= this.sink;
    for (const s of [0, 1]) {
      if (feet[s].down) continue;
      const a = C.ankle + s * 3;
      const [x, y, z] = [w[C.hx] + (s ? -1 : 1) * f.hip[0], w[C.hy] - low, w[C.hz] - low * sin(w[C.hp])];
      // A leg in the air never pulls quite straight.
      const far = hypot(w[a] - x, w[a + 1] - y, w[a + 2] - z) / leg;
      if (far > 0.94) {
        const keep = lerp(1, (0.94 + 0.06 * (1 - exp((0.94 - far) / 0.06))) / far, step(0, 0.4, feet[s].u));
        w[a] = x + (w[a] - x) * keep;
        w[a + 1] = y + (w[a + 1] - y) * keep;
        w[a + 2] = z + (w[a + 2] - z) * keep;
      }
      // The tip of the shoe stays off the ground, however little the leg folds.
      const bone = f.ankle[1];
      w[C.toe + s] = min(w[C.toe + s], max(0, asin(clamp((w[a + 1] - 0.03) / hypot(bone, this.tip), 0, 1)) - atan2(bone, this.tip)));
    }
  }

  /** Which feet are on the ground, and where: for tests. */
  get soles(): readonly Readonly<Foot>[] { return this.feet; }
}

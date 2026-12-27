/**
 * How a person moves: from what they do to where their bones are. Every frame a pose is written as a row of numbers (row.ts).
 * When somebody starts doing something else, the gap between the old pose and the new one is kept and shrinks away on its own,
 * so nothing snaps. Feet are placed in the world (steps.ts). The rest is in acts.ts, idle.ts and floor.ts.
 */
import * as THREE from 'three';
import { balance } from '../../../render/motion';
import { spreadHem } from '../../../render/hem';
import type { Kind } from '../sim/room';
import { ACTS, LASTS, stance as footing, type Act, type Doing } from './acts';
import { ARM, CHEST, FINGERS, FOOT, FORE, HAND, HEAD, HIPS, SHIN, SKIRT, THIGH, handOf } from './bones';
import { clearWay, falling, FALL, RISE, rising } from './floor';
import { holding, peek, type Hold } from './holds';
import type { Manner } from './manners';
import { bounce, dealing, lending, glance, sitting, standing, talking, washing, type House, type Idle } from './idle';
import { Posing, turn } from './posing';
import type { Rig } from './rig';
import { between, C, CHANNELS, clamp, ease, frac, hash, lerp, Spring, step, type Row } from './row';
import { ON_FOOT, restAt } from './seats';
import { Steps, W } from './steps';

const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math;

/** The top of every stool, and of the shark's chair from where his feet are drawn. */
const SEAT = 0.6, THRONE = 0.42;

export type Job = 'dealer' | 'boss' | 'pawn';
/** What somebody is doing, as the world says it. The place of the body itself is that of `root`. */
export interface Stance {
  /** The match's clock. */
  now: number;
  vx: number;
  vy: number;
  vz: number;
  /** Where they look. The body follows. */
  yaw: number;
  pitch: number;
  /** Where they play, and on which seat. */
  at?: Kind;
  seat: number;
  /** They have money on it and nobody knows yet. */
  tense: boolean;
  /** Seconds left on the floor. */
  down: number;
  /** Pulled over the floor by the collar. */
  drag?: boolean;
  /** The body turns with the eyes at once, for whoever turns it themselves. */
  stiff: boolean;
  air: boolean;
  talks: boolean;
  /** Something worth looking at, in the world. */
  look?: { x: number; y: number; z: number };
  /** Behind a table: whose work it is, and how the round is going. */
  job?: Job;
  /** Getting onto a stool, 0 to 1 (arrive.ts). */
  climb?: number;
  /** A pose kept for a picture (holds.ts), and where the rail is from the feet: how high, how far ahead. */
  hold?: Hold;
  /** A public table action and the game clock when it started. */
  move?: { act: Act; at: number };
  rail?: readonly [high: number, ahead: number];
  phase?: 'open' | 'count' | 'run' | 'deal' | 'done';
  since: number;
}
export const STILL: Stance = { now: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, seat: 0, tense: false, down: 0, stiff: false, air: false, talks: false, since: 0 };

type Mode = '' | 'foot' | 'seat' | 'air' | 'fall' | 'rise';
const [TO, POLE, LINE, AT] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [HIP, TRUNK, TMP, LOW, FLAT, TWIST] = Array.from({ length: 6 }, () => new THREE.Quaternion());
const [X, Y, Z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [M, N] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** Channels that are angles and go the short way round. */
const ROUND = new Set([C.hp, C.hw, C.hr, C.np, C.nw, C.nr, C.toe, C.toe + 1, C.turn, C.turn + 1]);

export class Motion {
  private stumble = 2;
  gestures?: import('./gestures').Gestures;
  /** Which way the body faces. The head turns first. */
  heading = NaN;
  readonly steps: Steps;
  private b: Posing;
  private pose: Row = new Float32Array(CHANNELS);
  private gap: Row = new Float32Array(CHANNELS);
  private gapV: Row = new Float32Array(CHANNELS);
  private speedOf: Row = new Float32Array(CHANNELS);
  private blend = 12;
  private mode: Mode = '';
  private act?: Act;
  private move?: Stance['move'];
  /** The table draws the revealed cards after the first 0.4 seconds. */
  release?: { show: boolean; t: number };
  piles = 1;
  gathering?: number;
  private hold?: Hold;
  private since = 0;
  private turning = false;
  private resting = 0;
  /** How fast they turn on the spot. */
  private whirl = 0;
  private spin = 0;
  private calm = 0;
  private tense = 0;
  private talk = 0;
  private going = 0;
  private near = 0;
  private fell = 0;
  private dragged = false;
  /** Seconds since they were let go. */
  private flown = 9;
  /** Somebody has them by the collar. */
  private pull = 0;
  /** They fell on their back. */
  private back = true;
  private along = 0;
  private lean = new Spring(0, 14, 0.7);
  private roll = new Spring(0, 11, 0.62);
  private dip = new Spring(0, 14, 0.62);
  private lookW = new Spring(0, 9, 0.88);
  private lookP = new Spring(0, 9, 0.9);
  /** Cloth ahead and aside. */
  private seated = new Spring(0, 14, 1);
  private cloth = [new Spring(0, 11, 0.32), new Spring(0, 11, 0.32)];
  private slow = { x: 0, z: 0 };
  private lastVy = 0;
  private free = [1, 1];
  private flats: THREE.Quaternion[] = [];
  private curls: THREE.Vector3[] = [];
  /** How thick the trunk is where hands hang: aside and ahead. */
  private readonly girth: { wide: number; deep: number };

  /** `own`, 0 to 1, sets apart how people fidget, `manner` how they walk and what they do with luck. */
  constructor(private rig: Rig, private own: number, private manner: Manner, private hemDepth?: number) {
    this.b = new Posing(rig.frame);
    this.steps = new Steps(rig.frame, own, manner);
    const f = rig.frame;
    this.girth = { wide: 0.215 * this.b.size, deep: 0.168 * this.b.size };
    const [reach] = handOf(f);
    for (const s of [0, 1]) {
      // From a hand that hangs, palm to the leg, to one flat on a table with its fingers ahead.
      X.set(s ? -reach[0] : reach[0], reach[1], reach[2]).normalize();
      Y.set(s ? 1 : -1, 0, 0).addScaledVector(X, -(s ? 1 : -1) * X.x).normalize();
      Z.crossVectors(X, Y);
      M.makeBasis(X, Y, Z).transpose();
      N.makeBasis(TO.set(0, 0, 1), POLE.set(0, -1, 0), LINE.crossVectors(TO, POLE));
      this.flats[s] = new THREE.Quaternion().setFromRotationMatrix(N.multiply(M));
      this.curls[s] = Z.clone();
    }
    this.mode = '';
  }
  /** Something done once. */
  does(act: Act, delay = 0): void {
    this.act = act;
    this.since = -delay;
    this.carry(act === 'shove' || act === 'throw' ? 30 : 13);
  }
  /** The hand holding chips until the fingers open. */
  chip?: number;
  update(dt: number, root: THREE.Object3D, s: Stance): void {
    const { b, steps } = this;
    const { w, size } = b;
    const { x, z } = root.position;
    if (dt > 0.25 || !this.mode) this.mode = '';
    const fresh = !this.mode;
    if (fresh) { this.heading = s.yaw; this.slow = { x: s.vx, z: s.vz }; }
    if (s.move && (this.move?.act !== s.move.act || this.move.at !== s.move.at)) {
      const elapsed = Math.max(0, s.now - s.move.at);
      if (elapsed < LASTS[s.move.act]) this.does(s.move.act, -elapsed);
    }
    this.move = s.move;
    if (this.act && (this.since += dt) > LASTS[this.act]) this.act = undefined;

    // --- What they are at -------------------------------------------------------------------------------
    const stool = Boolean(s.job === 'boss' || (s.at && ON_FOOT[s.at] === undefined));
    const post = s.at ? ON_FOOT[s.at] ?? 0 : 0;
    if (s.hold !== this.hold) { this.hold = s.hold; this.carry(9); }
    this.fell = s.down > 0 ? this.fell + dt : 0;
    this.flown += dt;
    this.pull += ((s.drag ? 1 : 0) - this.pull) * ease(s.drag ? 14 : 20, dt);
    const mode: Mode = s.down > 0 ? (this.fell > FALL + 0.12 && s.down < RISE ? 'rise' : 'fall') : stool ? 'seat' : s.air ? 'air' : 'foot';
    const was = this.mode;
    const speed = mode === 'foot' && !s.at ? hypot(s.vx, s.vz) : 0;
    this.face(s, x, z, mode, was, speed, dt, stool || Boolean(s.at) || Boolean(s.job));
    const [s0, c0] = [sin(this.heading), cos(this.heading)];
    const walk = { x: x + s0 * post, z: z + c0 * post, vx: speed ? s.vx : 0, vz: speed ? s.vz : 0, yaw: this.heading, spin: this.spin };
    if (fresh) steps.restart(walk);
    steps.find(speed, dt);
    this.going += (min(1, speed / 0.9) - this.going) * ease(13, dt);
    this.calm = mode === 'foot' && speed < 0.4 && !this.act ? min(1, this.calm + dt * 1.4) : mode === 'seat' && !this.act ? min(1, this.calm + dt * 1.4) : max(0, this.calm - dt * 6);
    this.tense += ((s.tense ? 1 : 0) - this.tense) * ease(4, dt);
    this.talk += ((s.talks ? 1 : 0) - this.talk) * ease(7, dt);
    // How hard they are pushed, seen from the body.
    this.slow.x += (s.vx - this.slow.x) * ease(8, dt);
    this.slow.z += (s.vz - this.slow.z) * ease(8, dt);
    const [px, pz] = [s.vx - this.slow.x, s.vz - this.slow.z];
    const pushA = clamp(px * s0 + pz * c0, -5, 5), pushS = clamp(px * c0 - pz * s0, -5, 5);
    if (was === 'air' && mode === 'foot') this.dip.v += clamp(-this.lastVy, 0, 7) * 0.26;
    this.lastVy = s.vy;
    const lean = this.lean.step(clamp(pushA * 0.035, -0.17, 0.17), dt), roll = this.roll.step(clamp(-pushS * 0.022 - this.spin * speed * 0.004, -0.13, 0.13), dt), dip = this.dip.step(0, dt);

    // --- The pose ---------------------------------------------------------------------------------------
    const doing: Doing = { t: this.since, seated: mode === 'seat', lead: 1, own: this.own, table: undefined, manner: this.manner };
    const rests = [0, 1].map((i) => (s.at && !((s.climb ?? 1) < 0.45) ? restAt(s.at, s.seat, i) : undefined));
    // Hands find the table, they are not suddenly on it.
    const resting = (rests[0] ? 1 : 0) + (rests[1] ? 2 : 0);
    if (resting !== this.resting) { this.resting = resting; if (!fresh) this.carry(11); }
    if (rests[0] && !rests[1] && s.hold !== 'cards') doing.lead = 0;
    doing.table = rests[doing.lead] ?? (s.at && this.act === 'bet' ? restAt(s.at, s.seat, doing.lead, true) : undefined);
    const push = this.act === 'allin';
    const betting = (this.act === 'bet' || push) && doing.table && doing.t >= 0 && !s.down;
    this.chip = betting && doing.t < (push ? 0.56 : 0.39) ? doing.lead : undefined;
    this.piles = push ? 3 : 1;
    this.gathering = this.act === 'rake' && !s.down && s.at === 'poker' && doing.t > 0.21 && doing.t < 1.14
      ? step(0.35, 1.04, doing.t) : undefined;
    this.release = (this.act === 'fold' || this.act === 'show') && doing.t < 0.4 && doing.t >= 0 && !s.down && s.at === 'poker'
      ? { show: this.act === 'show', t: doing.t } : undefined;
    const idle: Idle = { now: s.now, own: this.own, calm: this.calm, tense: this.tense, rests: rests.map(Boolean) };
    b.phase = 0;
    b.stand();
    if (mode === 'foot') {
      footing(this.act, doing, steps.stand as number[], size);
      if (was === 'air' || was === 'seat' || was === 'rise' || was === 'fall') steps.land(walk, this.pose);
      steps.update(walk, dt, w);
      if (post) for (const i of [0, 1]) w[C.ankle + i * 3 + 2] += post;
    }
    for (b.phase = 0; b.phase < 2; b.phase++) {
      if (mode === 'fall') {
        falling(b, this.fell, s.now, this.back, this.own, this.pull);
        // Thrown out: legs behind in the air, and once down they look up at where they are.
        const up = step(0.75, 1.1, this.flown) * (1 - step(3, 4, this.flown));
        if (!this.back && up) { b.add(C.np, -1.05 * up); b.add(C.nw, 0.35 * sin(this.flown * 4) * up); b.add(C.cp, -0.3 * up); }
      }
      else if (mode === 'rise') rising(b, clamp(1 - s.down / RISE, 0, 1), this.back);
      else if (mode === 'air') this.fly(s.vy);
      else {
        if (mode === 'seat') this.sit(s, rests, idle);
        else this.walk(lean, roll, dip, s.now, rests, post);
        if (s.job) this.work(s, dt);
        else if (s.hold || this.release) holding(b, this.release ? 'cards' : s.hold!, s.now, this.own, s.rail?.[0] ?? (rests[0]?.high ?? 0.96) + this.manner.palm * 0.7, s.rail?.[1] ?? rests[0]?.ahead ?? 0.42);
        else if (s.at === 'sink') washing(b, s.now, this.own);
        else if (mode === 'seat' || s.at) sitting(b, idle);
        else standing(b, idle);
        if (this.talk > 0.02 && !this.act) talking(b, s.now, this.own, this.talk, this.free);
        if (this.act) ACTS[this.act](b, doing);
        for (const i of [0, 1]) if (rests[i]) b.above(i, rests[i].high + 0.03 * size + this.manner.palm, rests[i].ahead + post);
      }
      if (!b.phase && mode !== 'fall' && mode !== 'rise') this.gaze(s, root, dt);
      if (!b.phase && mode === 'foot') steps.reachDown(w, dt);
    }
    const free = mode === 'foot' && !this.act && !s.at && !s.job && (!s.hold || s.hold === 'rail');
    this.stumble = free && !s.stiff && !this.gestures?.emote ? balance(w, dt, this.spin, step(1, 4, speed), speed, pushA, this.stumble) : 2;
    this.gestures?.overlay(w, dt, s.now, free);
    if (mode !== was) {
      this.mode = mode;
      if (fresh) { this.pose.set(w); this.gap.fill(0); this.gapV.fill(0); } else this.carry(mode === 'fall' ? 26 : was === 'air' ? 20 : mode === 'seat' ? 10 : 11);
    }
    this.settle(dt, mode === 'foot' && was === 'foot');
    this.loose(pushA, pushS, walk, dt);
    if (this.hemDepth && fresh) this.seated.x = mode === 'seat' ? 1 : 0;
    if (this.hemDepth) this.seated.step(mode === 'seat' ? 1 : 0, dt);
    this.bend(mode);
  }

  // --- Which way they face -------------------------------------------------------------------------------

  private face(s: Stance, x: number, z: number, mode: Mode, was: Mode, speed: number, dt: number, fixed: boolean): void {
    const from = this.heading;
    if (mode === 'fall') {
      if (was !== 'fall') {
        // The way they were pushed, on their back or on their face, whichever is nearer.
        const pace = hypot(s.vx, s.vz);
        const way = pace > 0.4 ? atan2(s.vx, s.vz) : this.heading + PI;
        this.back = cos(between(this.heading, way)) < 0.25;
        [this.back, this.along] = clearWay(x + s.vx * 0.35, z + s.vz * 0.35, this.back, this.back ? way + PI : way);
      }
      if (s.drag) {
        // By the collar, so they look back at where they were.
        this.back = true;
        if (hypot(s.vx, s.vz) > 0.5) this.along = atan2(-s.vx, -s.vz);
        if (!this.dragged) this.heading = this.along;
      } else if (this.dragged) {
        // Let go, they fly head first and land on their face, a little turned.
        this.back = false;
        this.flown = 0;
        this.carry(9);
      }
      this.dragged = !!s.drag;
      if (this.flown < 0.45 && hypot(s.vx, s.vz) > 1) this.along = atan2(s.vx, s.vz) - 0.65;
      this.heading += between(this.heading, this.along) * ease(9, dt);
    } else if (mode === 'rise') this.heading += between(this.heading, s.yaw) * ease(1.5 + 7 * step(0.5, 0, s.down), dt);
    else if (s.stiff) this.heading = s.yaw;
    else if (fixed) this.heading += between(this.heading, s.yaw) * ease(14, dt);
    else if (speed > 0.5) {
      // Going sideways or back, the hips turn some of the way there.
      const way = between(s.yaw, atan2(s.vx, s.vz));
      const bias = abs(way) < PI / 2 ? way : between(PI, way);
      this.heading += between(this.heading, s.yaw + clamp(bias * 0.75, -0.75, 0.75) * step(0.5, 2, speed)) * ease(11, dt);
      this.turning = false;
    } else {
      const off = between(this.heading, s.yaw);
      if (abs(off) > 0.75 || (this.calm > 0.95 && abs(off) > 0.3)) this.turning = true;
      if (abs(off) < 0.04) this.turning = false;
      // Head first, then the body, no faster than feet can follow.
      this.whirl += ((this.turning ? clamp(off * 9, -8.5, 8.5) : 0) - this.whirl) * ease(20, dt);
      if (this.turning) this.heading += abs(this.whirl * dt) > abs(off) ? off : this.whirl * dt;
      // A neck turns only so far.
      const over = abs(between(this.heading, s.yaw)) - 1.15;
      if (over > 0) this.heading += Math.sign(off) * over * ease(16, dt);
    }
    this.spin += (clamp(between(from, this.heading) / max(dt, 0.004), -12, 12) - this.spin) * ease(14, dt);
  }

  private gaze(s: Stance, root: THREE.Object3D, dt: number): void {
    const { b } = this;
    let to = clamp(between(this.heading, s.yaw), -1.15, 1.15), tip = clamp(s.pitch * 0.75, -0.7, 0.7);
    if (s.look) {
      const [dx, dz] = [s.look.x - root.position.x, s.look.z - root.position.z];
      const way = between(this.heading, atan2(dx, dz)), far = max(0.5, hypot(dx, dz));
      if (abs(way) < 2) { to = clamp(way, -1.05, 1.05); tip = clamp(atan2(root.position.y + b.f.neck + 0.2 - s.look.y, far), -0.5, 0.55); }
    }
    // Eyes and head never rest for long: something in the room is always worth a glance.
    const [aside, down] = glance(s.now, this.own), idle = this.calm * (s.look ? 0.3 : 1) * (this.act || s.hold ? 0 : 1);
    b.add(C.nw, this.lookW.step(clamp(to + aside * idle, -1.2, 1.2), dt));
    b.add(C.np, this.lookP.step(tip + down * idle, dt));
    if (s.hold === 'cards') {
      const inspecting = peek(s.now, this.own);
      b.w[C.nw] += (0.25 - b.w[C.nw]) * inspecting;
      b.w[C.np] = clamp(b.w[C.np], -0.12, 0.16) + 0.19 * inspecting;
    }
    // The chest goes some of the way.
    b.add(C.cw, this.lookW.x * 0.22 * (1 - this.going));
  }

  // --- What the body does --------------------------------------------------------------------------------

  /** Standing, walking and running, from the moments of a real step: contact, down, passing, up. */
  private walk(lean: number, roll: number, dip: number, now: number, rests: ({ high: number; ahead: number } | undefined)[], post: number): void {
    const { b, steps, going: m } = this;
    const { w, size, tall } = b;
    const { way } = steps;
    const duty = way[W.duty], a = steps.cycle * PI * 2, still = 1 - m;
    const breath = sin(now * 1.9 + this.own * 9);
    if (!b.phase) {
      const lead = cos(a) * m;
      // 0 when the body passes over a foot, half way to the next at 0.5. Weight drops fast and rises slowly.
      const q = frac(2 * steps.cycle - duty + 0.06), q2 = q - 0.045 * sin(PI * 2 * q);
      const flight = (max(0, 0.5 - duty) * way[W.stride]) / max(steps.pace, 0.6), soar = step(0.5, 0.36, duty);
      const bob = m * size * (soar > 0 ? -cos(PI * 2 * q2) * lerp(-0.008, min(0.03, 0.75 * flight * flight) + 0.008, soar) : cos(PI * 2 * q2) * 0.023);
      // Plant the hip on the supporting foot before the shoulders follow through.
      const over = cos(a - PI * duty) * m;
      const follow = cos(a - PI * duty - 0.34) * m;
      const { sway } = this.manner;
      w[C.hx] = over * lerp(0.06, 0.023, soar) * (0.34 + 0.66 * sway) * size - roll * 0.12;
      const land = m * size * step(0.52, 0.65, q) * step(0.95, 0.65, q);
      w[C.hy] = tall - way[W.crouch] * size - 0.028 * land + bob * this.manner.bounce - dip + breath * 0.005 * still;
      w[C.hz] = post - dip * 0.15;
      w[C.hp] = way[W.lean] * m + lean + dip * 0.5;
      w[C.hw] = -lead * way[W.hips] - this.spin * 0.02;
      w[C.hr] = over * 0.089 * sway + roll;
      w[C.cp] = way[W.hunch] + breath * 0.028 + dip * 1.3 - bob * 1.05;
      w[C.cw] = lead * (way[W.hips] + way[W.chest] * 1.72) + this.spin * 0.024;
      w[C.cr] = -follow * 0.185 * sway - roll * 0.4;
      w[C.np] = way[W.lean] * 0.2 * m + dip * 0.7 + breath * 0.006;
      w[C.nr] = roll * 0.3 + follow * 0.039 * sway;
      if (rests[0] || rests[1]) { w[C.hp] += 0.12; w[C.cp] += 0.12; }
      return;
    }
    const soar = step(0.5, 0.36, duty), run = step(4, 5.8, steps.pace);
    for (const s of [0, 1]) {
      // An arm swings with the other leg, a little late, and the forearm later still.
      const swing = (late: number) => -cos(a - late) * (s ? -1 : 1) * m;
      b.dangle(s, way[W.rest] * m + 0.03 * still + swing(0.35) * way[W.arm], lerp(0.3, way[W.elbow], m) + (0.1 + way[W.elbow] * 0.16) * swing(0.95) + breath * 0.02, lerp(0.35, 0.27, soar * m) + this.manner.spread * lerp(0.6, 1, m) + dip * 0.9);
      b.elbow(s, lerp(0.6, 0.35, soar)); b.grip(s, lerp(0.3, 1.25, run));
      const rest = rests[s];
      if (rest) this.rest(s, rest.high, rest.ahead + post, (rests[1 - s]?.ahead ?? rest.ahead) + post);
    }
  }
  /** A hand on the rim. `other` is how far ahead the rim is for the other hand. */
  private rest(s: number, high: number, ahead: number, other = ahead): void {
    const { b } = this;
    const side = s ? -1 : 1;
    // Where the table comes right up to one side, that hand lies further in, where the rim is further off, and the forearm comes from higher up.
    const close = step(0.5, 0.34, ahead);
    const at = ahead + max(0, other - ahead) * 0.3 * close;
    b.palm(s, side * (0.2 - 0.12 * close) * b.size, high + (0.036 + 0.05 * close) * b.size + this.manner.palm, at + 0.07 + 0.05 * close, 1, 0.12 * close - 0.1, 0.35 + 0.3 * close);
    b.grip(s, 0.12 + 0.2 * close); b.elbow(s, 1.1 + 0.8 * close);
  }

  /** On a stool, feet on its ring, hands on the table or on the knees. */
  private sit(s: Stance, rests: ({ high: number; ahead: number } | undefined)[], idle: Idle): void {
    const { b, own } = this;
    const { w, f, size } = b;
    const seat = s.job ? THRONE : SEAT;
    const breath = sin(s.now * 1.7 + own * 9);
    const hip = seat + 0.085 * size;
    if (!b.phase) {
      const far = max(rests[0]?.ahead ?? 0, rests[1]?.ahead ?? 0);
      const reach = far ? clamp((far - 0.36 * size) / 0.32, 0, 1) : 0;
      w[C.hy] = hip + (b.tall - f.hip[1]); w[C.hz] = -0.05 * size + 0.05 * reach;
      w[C.hp] = 0.04 + 0.2 * reach + (far ? 0 : 0.05); w[C.cp] = 0.09 + 0.17 * reach + breath * 0.028 + this.manner.hunch * 0.6; w[C.np] = 0.02;
      if (!s.job) {
        w[C.hp] += 0.085 * this.tense;
        w[C.cp] += 0.055 * this.tense;
        w[C.np] -= 0.07 * this.tense;
      }
      // Up on one hip, over, and down into the leather.
      if (s.climb !== undefined && s.climb < 1) { const up = sin(PI * step(0, 0.85, s.climb)); w[C.hy] += 0.075 * size * up; w[C.hp] += 0.22 * up; w[C.hr] += 0.1 * up; }
      // Whoever reaches with one hand turns that shoulder to it.
      if (far && !(rests[0] && rests[1])) w[C.cw] = (rests[0] ? -1 : 1) * 0.2;
      for (const i of [0, 1]) {
        const side = i ? -1 : 1, up = bounce(idle, i);
        if (s.job) b.foot(i, side * 0.19 * size, 0.12 + f.ankle[1], 0.38 * size);
        // One foot on the ring, the other a little further, each their own way.
        else b.foot(i, side * (0.125 + 0.03 * own) * size, 0.222 + f.ankle[1] + 0.02 * up, (0.215 + 0.045 * hash(own * 9 + i)) * size, 0.05 + 0.2 * up);
        w[C.turn + i] = side * 0.12;
      }
      return;
    }
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, rest = rests[i];
      if (rest && s.at === 'poker' && s.hold === 'cards' && i === 1) {
        // Anchor the betting hand at the near edge while the other one reads.
        b.palm(i, -0.13 - 0.06 * own, rest.high + 0.046, rest.ahead + 0.014, 1, 0.13, 0.45);
        b.elbow(i, 0.55 + 0.63 * own); b.grip(i, 0.24);
      } else if (rest) this.rest(i, rest.high, rest.ahead, rests[1 - i]?.ahead);
      else {
        // On the thigh, near the knee.
        b.palm(i, side * (f.hip[0] + 0.035 * size), hip + 0.115 * size, 0.2 * size, 1, 0.16, 0.3, 0.12);
        b.grip(i, 0.42); b.elbow(i, 1.05);
      }
    }
  }

  private fly(vy: number): void {
    const { b } = this;
    const { size, tall, f } = b;
    const up = clamp(vy / 5.6, -1, 1);
    b.to(C.hy, tall); b.to(C.hp, 0.12 - 0.08 * up); b.to(C.cp, 0.1 - 0.12 * up);
    for (const s of [0, 1]) {
      const side = s ? -1 : 1;
      // One knee leads. Coming down, both legs reach for the floor.
      b.foot(s, side * f.ankle[0], f.ankle[1] + lerp(0.05, s ? 0.2 : 0.12, step(-0.9, 0.3, up)) * size, (s ? -0.13 : 0.1) * size * step(-1, 0.2, up), lerp(0.25, 0.7, step(-0.6, 0.6, up)));
      b.hand(s, side * lerp(0.46, 0.36, step(-0.4, 0.8, up)) * size, f.shoulder[1] - lerp(0.12, 0.3, step(-0.4, 0.8, up)) * size, 0.14 * size);
      b.elbow(s, 1); b.grip(s, 0.3);
    }
  }

  private work(s: Stance, dt: number): void {
    const { b } = this;
    if (s.job === 'boss') {
      if (!b.phase) this.near += ((s.look ? 1 : 0) - this.near) * ease(2, dt);
      return lending(b, s.now, this.near);
    }
    if (s.job === 'pawn') {
      b.add(C.hp, 0.06); b.add(C.cp, 0.05);
      for (const i of [0, 1]) {
        const wipe = step(0.55, 0.65, sin(s.now * 0.31)) * (i ? 1 : 0);
        b.palm(i, (i ? -1 : 1) * 0.21 * b.size + 0.07 * sin(s.now * 5) * wipe, 1.04 + 0.034, 0.36 + 0.05 * wipe + 0.03 * cos(s.now * 5) * wipe, 1, 0, 0.4); b.elbow(i, 1.2); b.grip(i, 0.2);
      }
      return;
    }
    if (!b.phase) {
      this.deals += ((s.phase === 'deal' || (s.phase === 'run' && s.since < 1.3) ? 1 : 0) - this.deals) * ease(9, dt);
      this.pays += ((s.phase === 'done' ? 1 : 0) - this.pays) * ease(6, dt);
    }
    const house: House = { now: s.now, since: s.since, deals: this.deals, pays: this.pays, own: this.own };
    dealing(b, house, 0.96, 0.41);
  }
  private deals = 0;
  private pays = 0;

  // --- Blending -----------------------------------------------------------------------------------------

  /** Keeps the gap between where the body was and where it should now be. */
  private carry(rate: number): void {
    this.carries = true;
    this.blend = rate;
  }
  private carries = false;
  private settle(dt: number, planted: boolean): void {
    const { pose, gap, gapV, speedOf, b: { w } } = this;
    const k = this.blend, drop = exp(-k * dt);
    for (let i = 0; i < CHANNELS; i++) {
      if (this.carries) {
        const d = pose[i] - w[i];
        gap[i] = ROUND.has(i) ? between(0, d) : d;
        gapV[i] = clamp(speedOf[i], -6, 6) * 0.5;
      }
      // A foot on the ground is where it is.
      if (planted && i >= C.ankle && i < C.elbow) gap[i] = gapV[i] = 0;
      // Exact answer for something pulled back as fast as it can be without swinging past.
      const v = gapV[i] + k * gap[i];
      const x = (gap[i] + v * dt) * drop;
      gapV[i] = (gapV[i] - k * v * dt) * drop;
      gap[i] = x;
      const now = w[i] + x;
      speedOf[i] = (now - pose[i]) / max(dt, 0.004);
      pose[i] = now;
    }
    this.carries = false;
    for (const s of [0, 1]) this.free[s] = 1 - 0.6 * w[C.flat + s];
  }

  /** Hems come a little after the body. */
  private loose(pushA: number, pushS: number, walk: { vx: number; vz: number }, dt: number): void {
    const { speedOf, heading } = this;
    const ahead = walk.vx * sin(heading) + walk.vz * cos(heading), side = walk.vx * cos(heading) - walk.vz * sin(heading);
    const beat = speedOf[C.hy];
    this.cloth[0].step(clamp(ahead * 0.03 + pushA * 0.06 + beat * 0.12, -0.4, 0.45), dt);
    this.cloth[1].step(clamp(-side * 0.03 - pushS * 0.06 - speedOf[C.hx] * 0.25, -0.35, 0.35), dt);
  }

  // --- From the row to the bones --------------------------------------------------------------------------

  private bend(mode: Mode): void {
    const { rig, pose: w, b } = this;
    const { bones, frame: f } = rig;
    const { size } = b;
    turn(HIP, w[C.hp], w[C.hw], w[C.hr]);
    bones[HIPS].position.set(w[C.hx], w[C.hy], w[C.hz]);
    bones[HIPS].quaternion.copy(HIP);
    bones[CHEST].quaternion.copy(turn(TMP, w[C.cp], w[C.cw], w[C.cr]));
    TRUNK.copy(HIP).multiply(TMP);
    AT.set(0, 0.12, 0).applyQuaternion(HIP).add(bones[HIPS].position);
    bones[HEAD].quaternion.copy(LOW.copy(TRUNK).invert()).multiply(turn(TMP, w[C.np], w[C.nw], w[C.nr]));
    if (this.hemDepth) {
      const sits = this.seated.x;
      // Move the hem out over the knees while gravity keeps it level.
      const hem = bones[SKIRT];
      const ax = w[C.ankle] - w[C.hx], bx = w[C.ankle + 3] - w[C.hx];
      const az = w[C.ankle + 2] - w[C.hz], bz = w[C.ankle + 5] - w[C.hz];
      const reach = clamp(abs(az - bz) / 0.36, 0, 1) * (1 - sits);
      hem.position.set(0, f.waist - rig.rest[HIPS].y + sits * 0.05, sits * (f.hip[1] - f.knee[1]) * 0.55);
      hem.scale.setScalar(1);
      const free = 1 - sits;
      // A high heel needs extra room behind the knee while the foot swings through.
      const lift = max(0, (az < bz ? w[C.ankle + 1] : w[C.ankle + 4]) - f.ankle[1] - 0.04);
      spreadHem(hem, this.hemDepth, ax * free, bx * free, max(az, bz) * free, (min(az, bz) - lift) * free);
      const pitch = lerp(-w[C.hp] * 0.5 + this.cloth[0].x, -w[C.hp] - 0.12 * sits, sits + reach);
      turn(hem.quaternion, pitch, 0, -w[C.hr] * 0.7 + this.cloth[1].x);
    }

    const lying = mode === 'fall' || mode === 'rise';
    for (const s of [0, 1]) {
      const k = s ? -1 : 1, a = C.ankle + s * 3;
      TO.set(w[a], w[a + 1], w[a + 2]);
      LINE.set(k * f.hip[0], f.hip[1] - b.tall, f.hip[2]).applyQuaternion(HIP).add(bones[HIPS].position);
      LINE.subVectors(TO, LINE).normalize();
      // A knee always bends to the front of its own leg, so it never flips when the foot swings up behind.
      POLE.set(k * 0.12 + sin(w[C.turn + s]) * 0.6, LINE.z, -LINE.y);
      const flat = clamp((abs(w[C.hp]) - 0.6) / 0.6, 0, 1);
      if (flat > 0) POLE.lerp(X.set(k * 0.3, 0, 1).applyQuaternion(HIP), flat);
      if (mode === 'seat') POLE.set(k * 0.32, 0.35, 1);
      if (lying) POLE.y = max(POLE.y, 0.15);
      rig.reach(THIGH + s, TO, POLE);
      LOW.copy(HIP).multiply(bones[THIGH + s].quaternion).multiply(bones[SHIN + s].quaternion).invert();
      bones[FOOT + s].quaternion.copy(LOW).multiply(turn(TMP, w[C.toe + s], w[C.turn + s], 0));

      const h = C.wrist + s * 3;
      TO.set(w[h], w[h + 1], w[h + 2]);
      this.clear(TO, k);
      TO.y -= f.waist + 0.06;
      TO.applyQuaternion(TRUNK).add(AT);
      if (lying) TO.y = max(TO.y, 0.045 * size);
      POLE.set(k * w[C.elbow + s], -0.38, -0.72).applyQuaternion(TRUNK);
      rig.reach(ARM + s, TO, POLE);
      this.lay(s, w);
      // The hands are made nearly closed, so a fist is a small bend.
      bones[FINGERS + s].quaternion.setFromAxisAngle(this.curls[s], w[C.grip + s] * 0.42);
    }
    rig.settle();
  }

  /** Keeps a wrist out of the body it hangs beside. In the room of a body standing straight. */
  private clear(at: THREE.Vector3, k: number): void {
    const { f, size } = this.b;
    if (at.y > f.shoulder[1] || at.y < f.waist - 0.24 * size) return;
    const [wide, deep] = [this.girth.wide + 0.045 * size, this.girth.deep + 0.045 * size];
    const far = hypot(at.x / wide, at.z / deep);
    if (far >= 1) return;
    if (far < 0.05) at.x = k * wide;
    else { at.x /= far; at.z /= far; }
  }

  /** Turns a hand so that it lies as the pose says. The forearm takes most of the twist, as real ones do. */
  private lay(s: number, w: Row): void {
    const { bones } = this.rig;
    const much = clamp(w[C.flat + s], 0, 1);
    const [fore, hand] = [bones[FORE + s], bones[HAND + s]];
    hand.quaternion.identity();
    if (much < 0.01) return;
    LOW.copy(TRUNK).multiply(bones[ARM + s].quaternion).multiply(fore.quaternion);
    FLAT.copy(turn(TMP, w[C.tip + s], w[C.yaw + s], w[C.roll + s])).multiply(this.flats[s]);
    // From the forearm to the hand, and how much of that is a twist about the forearm.
    TMP.copy(LOW).invert().multiply(FLAT);
    X.subVectors(this.rig.rest[HAND + s], this.rig.rest[FORE + s]).normalize();
    const along = TMP.x * X.x + TMP.y * X.y + TMP.z * X.z;
    TWIST.set(X.x * along, X.y * along, X.z * along, TMP.w);
    if (TWIST.lengthSq() < 1e-6) TWIST.identity(); else TWIST.normalize();
    FLAT.identity().slerp(TWIST, 0.6 * much);
    fore.quaternion.multiply(FLAT);
    hand.quaternion.slerp(TMP.premultiply(FLAT.invert()), much);
  }
}

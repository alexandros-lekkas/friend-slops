/** The island's choreography for the shared cast. Times are local to the picture. The
 * host has already taken, placed or thrown the thing when the first frame arrives. */
import * as THREE from 'three';
import { Emote, EMOTE_TIME } from '../sim/emotes';
import type { Player } from '../sim/game';
import { Pose } from '../sim/move';
import type { Body } from './bodies';
import { ACTIONS, ActionHands, type HandAction } from './hands';
import { step, type Motion } from './motion';

const { sin, PI, max, min } = Math;
const low = ACTIONS.take[0];
const JAB: HandAction = [
  [0,'fist',0.53,-1.23,0.39,46,19,21],
  [0.03,'fist',0.47,-0.89,0.37,42,19,21],
  [0.078,'fist',0.04,-0.34,0.51,57,9,24],
  [0.145,'fist',0.045,-0.35,0.5,59,8,26],
  [0.24,'fist',0.28,-0.69,0.43,41,23,19],
  [0.36,'fist',0.63,-1.57,0.4,47,30,18],
];
const GIVE: HandAction = [
  low, [0.072,'palm',0.51,-0.78,0.43,33,133,33], [0.135,'open',0.33,-0.55,0.52,49,148,42],
  [0.195,'open',0.29,-0.56,0.53,54,151,47], [0.42,'palm',0.61,-1.54,0.47,50,123,24],
];
const RELEASE: HandAction = [
  low, [0.048,'grip',0.58,-0.83,0.4,26,34,14], [0.115,'open',0.32,-0.48,0.52,53,16,34],
  [0.174,'open',0.25,-0.54,0.56,73,4,43], [0.41,'palm',0.53,-1.5,0.48,68,16,17],
];
const LIFT: HandAction = [
  low, [0.132,'open',0.51,-0.81,0.52,51,106,38], [0.23,'palm',0.56,-0.72,0.52,41,119,42],
  [0.33,'palm',0.68,-0.73,0.43,28,138,39], [0.56,'palm',0.75,-1.66,0.4,36,118,22],
];
const LOWER: HandAction = [
  low, [0.095,'grip',0.56,-0.79,0.43,44,33,26], [0.19,'palm',0.49,-0.8,0.5,61,23,21],
  [0.29,'open',0.51,-0.86,0.53,72,16,15], [0.52,'palm',0.68,-1.61,0.4,52,25,11],
];
const POINT: HandAction = [
  low, [0.21,'point',0.35,-0.49,0.54,51,11,30], [0.91,'point',0.34,-0.51,0.51,56,9,32],
  [1.1,'point',0.4,-0.56,0.44,36,12,23], [1.29,'point',0.32,-0.46,0.55,49,7,31],
  [2.4,'point',0.38,-0.54,0.49,51,14,26], [2.8,'palm',0.62,-1.62,0.4,47,25,12],
];
const HUSH: HandAction = [
  low, [0.28,'point',0.16,-0.62,0.43,12,78,2], [0.55,'point',0.12,-0.64,0.39,3,83,1],
  [0.81,'point',0.13,-0.63,0.42,10,75,1], [1.16,'point',0.1,-0.66,0.39,2,81,1],
  [2.32,'point',0.14,-0.65,0.42,11,75,3], [2.7,'palm',0.51,-1.68,0.46,28,46,15],
];

const point = new THREE.Vector3(), turn = new THREE.Quaternion();

export class IslandHands extends THREE.Group {
  readonly pair: ActionHands[];
  private previous = 0;
  private gesture = 0;
  private held = false;
  private elapsed = 0;
  private release?: HandAction;
  private lifting = 9;
  private moving = 0;
  private crawl = 0;

  constructor(body: Body) {
    super();
    this.pair = [new ActionHands(body), new ActionHands(body)];
    this.add(...this.pair);
  }

  dispose(): void { for (const hand of this.pair) hand.dispose(); }
  reset(): void {
    this.previous = this.gesture = this.moving = this.crawl = 0;
    this.lifting = 9;
    this.release = undefined;
    for (const hand of this.pair) hand.cancel();
  }

  take(): void { this.lifting = 0; }
  letGo(hard: boolean): void { this.release = hard ? RELEASE : LOWER; }
  feed(): void { this.release = GIVE; }

  draw(eye: THREE.PerspectiveCamera, p: Player, m: Motion, dt: number, fresh: boolean, punch: number, edge: THREE.Vector3[], hold: number, size: number): void {
    for (const hand of this.pair) hand.visible = false;
    const held = p.carry >= 0 || p.grip >= 0;
    if (held && !this.held && !fresh) this.take();
    if (m.toss < this.previous && !fresh) this.letGo(true);
    this.previous = m.toss;
    this.held = held;
    this.lifting += dt;
    if (m.toss >= 0.53) this.release = undefined;
    if (p.emote !== this.gesture) { this.gesture = p.emote; this.elapsed = 0; }
    this.elapsed += dt;
    const up = p.status === 'up' && p.limp <= 0, swim = up && p.pose === Pose.swim;
    const crawl = p.status === 'down' && p.heldBy < 0 && p.limp <= 0;
    const go = (swim || crawl) && p.speed > 0.03;
    this.moving = go ? min(1, this.moving + dt * 6) : 0;
    if (crawl) this.crawl += p.speed * 4.2 * dt;
    if ((!up && !crawl) || p.hiding >= 0 || p.seat || p.pose >= Pose.barrel) return;
    if (hold > 0 && up) {
      // Watch the ledge pass under the wrists. Contact points belong to the wall, not the camera.
      turn.copy(eye.quaternion).invert();
      for (let s = 0; s < 2; s++) {
        if (s && p.carry >= 0) continue;
        point.copy(edge[s]).sub(eye.position).applyQuaternion(turn).divideScalar(size);
        if (point.z > -eye.near - 0.16) continue;
        const hand = this.pair[s];
        hand.place(eye, s, 0, 0, -point.z, 67, 3, 5, 'palm', 'open', hold, min(1.21, (-point.z - eye.near) / 0.25));
        const lift = 1 - hold;
        hand.palm.position.copy(point);
        hand.palm.position.y -= 0.055 + 0.55 * lift;
        hand.arm.position.copy(hand.palm.position);
      }
      return;
    }
    if (crawl || swim) {
      if (!go) return;
      for (let s = 0; s < 2; s++) {
        if (s && p.carry >= 0) continue;
        const phase = ((swim ? m.cycle : this.crawl / (2 * PI)) + 1 + s * 0.5) % 1;
        const reach = sin(PI * step(0, 0.94, phase)) ** 2;
        const press = step(0.42, 0.7, phase);
        const lift = 0.13 * sin(phase * PI * 2);
        this.pair[s].place(eye, s, 0.64 - 0.33 * reach, -1.35 + (swim ? 0.84 : 0.74) * reach * this.moving + lift,
          0.42 + 0.17 * reach, 44 + 29 * press, 12 - 9 * reach, 32 - 24 * reach, 'palm', 'open', reach);
      }
      return;
    }
    if (p.pose === Pose.dive || p.pose === Pose.slide || p.pose === Pose.rise) return;
    if (punch < 0.36) { this.pair[m.fist].sample(eye, JAB, max(0, punch), m.fist); return; }
    const s = p.lantern ? 0 : 1, hand = this.pair[s];
    const t = this.elapsed, end = EMOTE_TIME[this.gesture];
    if (this.gesture > 0 && this.gesture <= Emote.thumb && t < end) {
      const up = step(0, 0.24, t) * (1 - step(end - 0.3, end, t));
      if (this.gesture === Emote.wave) {
        const five = m.acting.five;
        const swing = sin(max(0, t - 0.3) * 7.4) * (1 - step(1.42, 2.4, t) * 0.6);
        const late = sin(max(0, t - 0.35) * 7.4);
        hand.place(eye, s, (0.53 + 0.075 * swing) * (1 - five), -1.64 + 1.15 * up - 0.09 * five,
          0.45 + 0.09 * five, 12 + 6 * five, 7 + 7 * swing, (13 - 21 * late) * (1 - five), 'palm', 'open', up);
      } else if (this.gesture === Emote.come) {
        const beat = max(0, t - 0.24) / 0.6, pull = beat < 3 ? sin(PI * (beat % 1)) ** 2 : 0;
        hand.place(eye, s, 0.44 + 0.03 * pull, -1.63 + 1.09 * up, 0.48 - 0.05 * pull, 42 - 21 * pull, 162, 28,
          'palm', 'grip', pull);
      } else hand.sample(eye, this.gesture === Emote.point ? POINT : this.gesture === Emote.hush ? HUSH : ACTIONS.thumb, this.gesture === Emote.thumb ? t * 1.02 / end : t, s);
    } else if (this.release) hand.sample(eye, this.release, m.toss, s);
    else if (this.lifting < 0.56) hand.sample(eye, LIFT, this.lifting, s);
    else if (p.hold > 0) hand.sample(eye, ACTIONS.pull, p.hold, s);
  }
}

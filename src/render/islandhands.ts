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
  [0.062,'fist',0.04,-0.34,0.51,57,9,24],
  [0.145,'fist',0.045,-0.35,0.5,59,8,26],
  [0.24,'fist',0.28,-0.69,0.43,41,23,19],
  [0.36,'fist',0.63,-1.57,0.4,47,30,18],
];
const GIVE: HandAction = [
  low, [0.072,'palm',0.51,-0.78,0.43,33,133,33], [0.135,'open',0.33,-0.55,0.52,49,148,42],
  [0.195,'open',0.29,-0.56,0.53,54,151,47], [0.42,'palm',0.61,-1.54,0.47,50,123,24],
];
const RELEASE: HandAction = [
  low, [0.038,'palm',0.72,-1.02,0.44,53,137,19], [0.077,'palm',0.60,-0.85,0.47,50,145,27],
  [0.128,'open',0.33,-0.58,0.54,57,161,39], [0.2,'open',0.125,-0.49,0.625,77,119,51],
  [0.255,'palm',0.14,-0.59,0.59,82,96,55], [0.41,'palm',0.58,-1.59,0.46,64,70,17],
];
const LOWER: HandAction = [
  low, [0.063,'palm',0.71,-1.01,0.46,60,131,12], [0.162,'grip',0.67,-0.88,0.52,64,126,16],
  [0.335,'palm',0.52,-0.92,0.57,70,145,26], [0.385,'open',0.48,-0.99,0.61,74,153,29], [0.51,'palm',0.6,-1.6,0.4,47,114,11],
];
const HELM: HandAction = [
  low, [0.14,'palm',0.58,-0.73,0.44,25,57,4], [0.22,'grip',0.51,-0.55,0.47,50,45,21],
  [0.44,'grip',0.29,-0.68,0.4,32,89,66], [0.56,'grip',0.27,-0.71,0.39,24,109,66],
  [0.68,'open',0.51,-0.47,0.48,35,142,12], [0.92,'palm',0.71,-1.69,0.43,43,117,6],
];
const POINT: HandAction = [
  low, [0.21,'point',0.35,-0.49,0.54,26,47,51], [0.91,'point',0.34,-0.51,0.51,30,46,54],
  [1.1,'point',0.4,-0.56,0.44,21,60,27], [1.29,'point',0.32,-0.46,0.55,25,48,54],
  [2.4,'point',0.38,-0.54,0.49,28,47,50], [2.8,'palm',0.62,-1.62,0.4,47,25,12],
];
const HUSH: HandAction = [
  low, [0.28,'point',0.16,-0.62,0.43,12,78,2], [0.55,'point',0.12,-0.64,0.39,3,83,1],
  [0.81,'point',0.13,-0.63,0.42,10,75,1], [1.16,'point',0.1,-0.66,0.39,2,81,1],
  [2.32,'point',0.14,-0.65,0.42,11,75,3], [2.7,'palm',0.51,-1.68,0.46,28,46,15],
];

const point = new THREE.Vector3(), pad = new THREE.Vector3(), turn = new THREE.Quaternion();

export class IslandHands extends THREE.Group {
  readonly pair: ActionHands[];
  private previous = 0;
  private supporting?: ActionHands;
  private contact = 0;
  private side = 1;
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
  /** Once the item has been placed, match the fingers to its lower rim in projection.
   * Keep the wrist at its own depth, even when the item is several metres away. */
  support(eye: THREE.Camera, thing: THREE.Object3D, centre: THREE.Vector3, height: number, grip: 'handle' | 'base' | 'small'): void {
    const hand = this.supporting;
    if (!hand || !this.contact) return;
    point.copy(centre).multiply(thing.scale).applyQuaternion(thing.quaternion).add(thing.position);
    point.sub(eye.position).applyQuaternion(turn.copy(eye.quaternion).invert());
    if (point.z > -0.1) return;
    const handle = grip === 'handle';
    point.y += height * thing.scale.y * (handle ? 0.395 : -0.4);
    const palm = hand.palm;
    if (handle) hand.contact('grip', pad);
    else pad.set(-0.005, 0.132, -0.052).multiply(palm.scale).applyQuaternion(palm.quaternion).add(palm.position);
    point.multiplyScalar(pad.z / point.z).sub(pad);
    // In portrait a small pickup is deeper than the palm. Show its face above
    // the curled fingertips, while keeping the projected lower edge in contact.
    const e = eye.projectionMatrix.elements;
    if (grip === 'small' && e[0] > e[5]) point.y -= 0.041 * palm.scale.y;
    point.z = 0;
    point.clampLength(0, (handle ? 0.37 : 0.24) * palm.scale.y);
    palm.position.addScaledVector(point, this.contact);
    hand.arm.position.copy(palm.position);
  }

  reset(): void {
    this.supporting = undefined;
    this.previous = this.gesture = this.moving = this.crawl = 0;
    this.lifting = 9;
    this.release = undefined;
    for (const hand of this.pair) hand.cancel();
  }

  take(): void { this.lifting = 0; }
  letGo(hard: boolean): void { this.release = hard ? RELEASE : LOWER; this.lifting = 9; }
  feed(): void { this.release = GIVE; this.lifting = 9; }

  draw(eye: THREE.PerspectiveCamera, p: Player, m: Motion, dt: number, fresh: boolean, punch: number, edge: THREE.Vector3[], hold: number, size: number, helm: boolean, handle: boolean): void {
    this.supporting = undefined;
    for (const hand of this.pair) hand.visible = false;
    const held = p.carry >= 0 || p.grip >= 0;
    if (held && !this.held && !fresh) this.take();
    if (m.toss < this.previous && !fresh && !this.release) this.letGo(true);
    if (!this.release) this.side = p.lantern && !held ? 0 : 1;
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
        hand.place(eye, s, 0, 0, -point.z, 58, 12, -6, 'palm', 'grip', 0.36 * hold, min(1.16, (-point.z - eye.near) / 0.25));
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
    const s = this.side, hand = this.pair[s];
    const t = this.elapsed, end = EMOTE_TIME[this.gesture];
    if (this.gesture > 0 && this.gesture <= Emote.thumb && t < end) {
      const up = step(0, 0.24, t) * (1 - step(end - 0.3, end, t));
      if (this.gesture === Emote.wave) {
        const five = step(0.06, 0.54, m.acting.five);
        const swing = sin(max(0, t - 0.3) * 7.4) * (1.14 - step(0.52, 2.13, t) * 0.83);
        const late = sin(max(0, t - 0.39) * 7.4) * (1.17 - 0.83 * step(0.63, 2.21, t));
        const spring = step(0.4, 0.53, m.acting.five) - step(0.53, 0.7, m.acting.five);
        hand.place(eye, s, (0.53 + 0.075 * swing) * (1 - five), -1.64 + 1.15 * up + 0.18 * five,
          0.45 + 0.071 * five + 0.035 * spring, 12 - 13 * five - 7 * spring, 7 + 7 * swing * (1 - five), (13 - 21 * late) * (1 - five), 'palm', 'open', up);
      } else if (this.gesture === Emote.come) {
        const beat = max(0, t - 0.24) / 0.81, pull = beat < 2 ? sin(PI * (beat % 1)) ** 2 : 0;
        // Keep the other fingers tucked so the index curls in silhouette.
        hand.place(eye, s, 0.41 + 0.05 * pull, -1.68 + 1.14 * up + 0.035 * pull,
          0.5 - 0.056 * pull, 17 - 23 * pull, 149 - 13 * pull, 29 - 13 * pull,
          'point', 'crook', pull);
      } else hand.sample(eye, this.gesture === Emote.point ? POINT : this.gesture === Emote.hush ? HUSH : ACTIONS.thumb, this.gesture === Emote.thumb ? t * 1.02 / end : t, s);
    } else if (this.release) {
      if (hand.sample(eye, this.release, m.toss, s)) {
        this.supporting = hand;
        this.contact = step(0, 0.035, m.toss) * (1 - (this.release === LOWER ? step(0.29, 0.395, m.toss) : step(0.114, 0.17, m.toss)));
      }
    } else if (this.lifting < 0.68) {
      const t = this.lifting, reach = step(0, 0.2, t) * (1 - step(0.46, 0.68, t));
      this.contact = reach;
      this.supporting = hand;
      if (handle) {
        hand.place(eye, s, 0.84 - 0.09 * reach, -1.72 + 1.16 * reach,
          0.49 + 0.08 * reach, 65 + 9 * reach, 32, 54, 'palm', 'grip', reach * (1 - step(0.35, 0.48, t)));
      } else hand.place(eye, s, 0.81 - 0.06 * reach, -1.69 + (eye.aspect < 1 ? 0.99 : 0.61) * reach,
        0.48 + 0.075 * reach, 60 + 15 * reach, 118 + 39 * reach, 15 + 5 * reach, 'palm', 'grip', 0.38 * reach);
    } else if (p.hold > 0) hand.sample(eye, helm ? HELM : ACTIONS.pull, p.hold, s);
  }
}

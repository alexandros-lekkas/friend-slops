/** How two dice fly: out of the shooter's hand, once off the cloth, against the far wall, and over their last edge. Metres from the middle of the table. */
import * as THREE from 'three';

export const SIZE = 0.29;
const HALF = SIZE / 2, WALL = -0.71 + HALF;
/** How a die has to turn for each number to come up. */
export const faces = [[Math.PI / 2, 0], [0, -Math.PI / 2], [0, 0], [Math.PI, 0], [0, Math.PI / 2], [-Math.PI / 2, 0]];
/** When a die touches something, in seconds after the roll: cloth, wall, cloth, cloth, and flat. The second die is a little later. */
export const HITS = [0.46, 0.66, 0.88, 1.02, 1.28], LATE = 0.06;
const GRAB = 0.18;

export interface Pose { at: THREE.Vector3; q: THREE.Quaternion }
interface Leg { from: number; to: number; a: THREE.Vector2; b: THREE.Vector2; low: number; high: number; hop: number; axis: THREE.Vector3; turn: number; end: THREE.Quaternion }

/** How high the middle of a turned die is when its lowest corner touches the cloth. */
const m = new THREE.Matrix4();
export function standing(q: THREE.Quaternion): number {
  const e = m.makeRotationFromQuaternion(q).elements;
  return HALF * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
}
const spin = new THREE.Quaternion();
const turned = (axis: THREE.Vector3, angle: number, q: THREE.Quaternion) => spin.setFromAxisAngle(axis, angle).clone().multiply(q);

export class Throw {
  readonly rest: Pose;
  private legs: Leg[] = [];
  private hand: THREE.Vector2;
  /** Every pair of numbers has its own way of falling, the same on every screen. */
  constructor(private i: number, roll: number[], hand: THREE.Vector2) {
    // Two dice side by side in one hand.
    this.hand = hand = new THREE.Vector2(THREE.MathUtils.clamp(hand.x, -0.92, 0.92) + (i ? 0.25 : -0.25), Math.max(-0.4, hand.y));
    const some = (n: number) => { const x = Math.sin(roll[0] * 12.9 + roll[1] * 78.2 + i * 37.7 + n * 4.1) * 43758.5; return x - Math.floor(x); };
    const side = i ? 1 : -1, yaw = side * (some(1) * 0.26 - 0.1), way = new THREE.Vector2(Math.sin(yaw), Math.cos(yaw));
    const end = new THREE.Vector2(side * (0.245 + some(2) * 0.07), -0.134 + (some(3) - 0.5) * 0.048);
    const [rx, rz] = faces[roll[i] - 1];
    let q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-rx, 0, -rz, 'ZYX')));
    this.rest = { at: new THREE.Vector3(end.x, HALF, end.y), q };
    // Worked out backwards from where they lie: the last edge, two small hops, the wall, the cloth, the hand.
    const back = (from: THREE.Vector2, far: number) => from.clone().addScaledVector(way, -far);
    const edge = back(end, SIZE), hop = back(edge, 0.06), wall = back(hop, (hop.y - WALL) / way.y);
    const first = hand.clone().lerp(wall, 0.64), stops = [hand, first, wall, hop, edge, end], times = [GRAB, ...HITS];
    const shape = [[0.34, 0, 0.14, 1.65], [0, 0.05, 0.1, 1.6], [0.05, 0, 0.05, 1.15 + some(4) * 0.3], [0, 0, 0.026, 0.55], [0, 0, 0, 0.5]];
    for (let k = 4; k >= 0; k--) {
      const go = stops[k + 1].clone().sub(stops[k]).normalize(), axis = new THREE.Vector3(go.y, 0, -go.x), turn = shape[k][3] * Math.PI;
      this.legs.unshift({ from: times[k], to: times[k + 1], a: stops[k], b: stops[k + 1], low: shape[k][0], high: shape[k][1], hop: shape[k][2], axis, turn, end: q });
      q = turned(axis, -turn, q);
    }
  }
  /** Where the die is `t` seconds after the roll. `was` is where it lay before: the shooter picks it up first. */
  at(t: number, was: Pose): Pose {
    t -= this.i * LATE;
    if (t >= HITS[4]) return this.rest;
    if (t < GRAB) {
      const s = Math.max(0, t / GRAB), start = turned(this.legs[0].axis, -this.legs[0].turn, this.legs[0].end), q = was.q.clone().slerp(start, s);
      return { at: was.at.clone().lerp(new THREE.Vector3(this.hand.x, standing(start) + 0.34, this.hand.y), s * s), q };
    }
    const leg = this.legs.find((l) => t < l.to)!, u = (t - leg.from) / (leg.to - leg.from), p = leg.a.clone().lerp(leg.b, u);
    if (leg === this.legs[4]) {
      // It stands on its edge for a blink, then falls over it.
      const a = (0.3 * u + 0.7 * u ** 3) * Math.PI / 2, q = turned(leg.axis, a - Math.PI / 2, leg.end);
      p.copy(leg.a).addScaledVector(leg.b.clone().sub(leg.a).normalize(), HALF * (1 - Math.cos(a) + Math.sin(a)));
      return { at: new THREE.Vector3(p.x, standing(q), p.y), q };
    }
    const q = turned(leg.axis, (u - 1) * leg.turn, leg.end);
    return { at: new THREE.Vector3(p.x, standing(q) + leg.low * (1 - u) + leg.high * u + leg.hop * 4 * u * (1 - u), p.y), q };
  }
}

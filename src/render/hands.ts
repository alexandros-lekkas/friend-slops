/** A local action, seen from the camera. Add ActionHands to the camera, play a name (or a new
 * list of beats) on the event and call update(camera, dt). No idle pose, timers or match state. */
import * as THREE from 'three';
import type { Body } from './bodies';
import { wristOf, filesOf } from './cast';
import { inFront } from './foreground';
import { fingers, POSES, sleeve, type HandPose } from './palms';

export type { HandPose };
/** Seconds since the action started. Wrist in the picture (1 at the right and top), distance
 * in metres, then pitch towards the table, turn of the palm and inward roll in degrees. */
export type HandBeat = readonly [seconds: number, pose: HandPose, x: number, y: number, distance: number, pitch: number, turn: number, roll: number];
export type HandAction = readonly HandBeat[];
const low: HandBeat = [0, 'palm', 0.62, -1.72, 0.41, 28, 15, 25];
const out = (t: number): HandBeat => [t, 'palm', 0.72, -1.72, 0.45, 50, 25, 16];
export const ACTIONS = {
  take: [low, [0.13,'open',0.37,-0.61,0.52,57,15,28], [0.21,'grip',0.32,-0.56,0.56,63,12,23], [0.34,'grip',0.43,-0.47,0.43,37,35,38], out(0.57)],
  put: [low, [0.15,'grip',0.5,-0.55,0.43,37,31,34], [0.27,'grip',0.33,-0.66,0.53,64,16,22], [0.36,'open',0.3,-0.69,0.54,72,8,21], out(0.58)],
  throw: [low, [0.13,'grip',0.67,-0.53,0.38,4,43,9], [0.21,'grip',0.71,-0.45,0.37,-8,57,4], [0.32,'open',0.24,-0.43,0.52,51,14,33], [0.39,'open',0.19,-0.51,0.56,70,3,44], out(0.65)],
  push: [low, [0.09,'point',0.42,-0.61,0.42,32,8,26], [0.18,'point',0.27,-0.47,0.52,57,3,33], [0.24,'point',0.27,-0.49,0.51,60,2,34], out(0.47)],
  pull: [low, [0.17,'open',0.39,-0.43,0.51,46,25,24], [0.25,'grip',0.34,-0.43,0.54,53,32,28], [0.36,'grip',0.37,-0.47,0.51,41,38,25], [0.54,'grip',0.56,-0.73,0.36,20,53,14], out(0.78)],
  chips: [low, [0.13,'pinch',0.55,-0.61,0.45,18,112,58], [0.25,'pinch',0.45,-0.52,0.46,25,104,59], [0.37,'pinch',0.28,-0.62,0.54,60,78,56], [0.45,'palm',0.33,-0.65,0.55,62,54,49], out(0.71)],
  cards: [low, [0.17,'open',0.32,-0.65,0.51,65,21,42], [0.25,'pinch',0.25,-0.69,0.54,71,22,47], [0.34,'pinch',0.38,-0.64,0.5,53,66,54], [0.44,'pinch',0.59,-0.49,0.41,12,102,64], out(0.69)],
  knock: [low, [0.12,'fist',0.41,-0.43,0.43,31,42,18], [0.2,'fist',0.37,-0.61,0.49,55,43,21], [0.285,'fist',0.38,-0.48,0.46,33,45,19], [0.36,'fist',0.36,-0.62,0.49,56,41,23], [0.43,'fist',0.4,-0.57,0.46,44,40,22], out(0.65)],
  pay: [low, [0.17,'palm',0.48,-0.56,0.41,32,156,38], [0.29,'pinch',0.29,-0.48,0.51,43,135,42], [0.41,'open',0.23,-0.52,0.53,52,146,45], out(0.7)],
  eat: [low, [0.18,'palm',0.34,-0.61,0.46,40,144,36], [0.37,'grip',0.21,-0.68,0.34,8,104,50], [0.48,'grip',0.19,-0.71,0.33,1,112,57], out(0.74)],
  dig: [low, [0.14,'open',0.43,-0.44,0.43,38,7,18], [0.25,'palm',0.31,-0.67,0.53,78,15,23], [0.35,'grip',0.33,-0.76,0.51,81,35,21], [0.5,'grip',0.59,-0.59,0.38,33,58,14], out(0.71)],
  strike: [low, [0.09,'fist',0.51,-0.7,0.34,46,32,19], [0.17,'fist',0.14,-0.43,0.54,58,11,25], [0.23,'fist',0.13,-0.44,0.53,61,7,27], out(0.49)],
  wave: [low, [0.2,'open',0.53,-0.46,0.44,10,7,21], [0.39,'open',0.6,-0.45,0.46,13,16,-7], [0.65,'open',0.45,-0.47,0.45,9,-7,31], [0.91,'open',0.57,-0.44,0.45,11,12,-4], [1.15,'open',0.48,-0.5,0.44,10,2,26],out(1.44)],
  thumb: [low, [0.16,'fist',0.5,-0.62,0.44,30,122,57], [0.28,'thumb',0.49,-0.4,0.44,9,155,91], [0.42,'thumb',0.49,-0.5,0.45,14,160,84], [0.73,'thumb',0.49,-0.46,0.45,12,158,88],out(1.02)],
} as const satisfies Record<string, HandAction>;
export type HandName = keyof typeof ACTIONS;

const rad = Math.PI / 180;
const turn = new THREE.Euler(), axis = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const { lerp } = THREE.MathUtils;

// Centres of the pads, or of what lies between them, in the sculpt's own coordinates.
const GRASP = {
  pinch: [-0.061, 0.148, -0.093],
  fan: [-0.043, 0.125, -0.081],
  grip: [0, 0.09, -0.06],
  palm: [0, 0.107, -0.048],
  point: [-0.053, 0.214, -0.008],
} as const;

// A turn stops one component, e.g. height at the top of an arc, while the others carry on.
const tangent = (a: number, b: number) => a * b <= 0 ? 0 : 2 * a * b / (a + b);

// The two hands of a person have independent bones and pose weights, but the
// same skin and the same two sleeve cutouts. Upload each shape only once.
interface Parts {
  palm: THREE.BufferGeometry;
  sleeves: THREE.BufferGeometry[];
  users: number;
}
const fitted = new WeakMap<Body, Parts>();

/** Give a game control over the time (e.g. at the moment a slot handle reaches its stop). */
export class ActionHands extends THREE.Group {
  readonly palm: THREE.SkinnedMesh;
  readonly arm: THREE.Mesh;
  private action?: HandAction;
  private elapsed = 0;
  private side = 1;
  private readonly width: number;
  private readonly parts: Parts;
  private disposed = false;

  /** A finished cast body, e.g. makeBody(wearing('island', look)) once ready. */
  constructor(private readonly body: Body) {
    super();
    const who = filesOf(body.key)?.who;
    if (!who || !body.ready) throw new Error('ActionHands needs a finished cast body');
    this.width = wristOf(body.key)[3] * (body.outfit.build?.slim ?? 1);
    let parts = fitted.get(body);
    if (!parts) {
      parts = { palm: fingers(new THREE.Color(who.skin)), sleeves: [sleeve(body, 0), sleeve(body, 1)], users: 0 };
      fitted.set(body, parts);
    }
    this.parts = parts;
    parts.users++;
    this.palm = new THREE.SkinnedMesh(parts.palm, body.material);
    const bones = [new THREE.Bone(), new THREE.Bone()];
    this.palm.add(...bones);
    this.palm.bind(new THREE.Skeleton(bones));
    this.arm = new THREE.Mesh(parts.sleeves[1], body.material);
    this.add(this.arm, this.palm);
    for (const mesh of [this.palm, this.arm]) {
      mesh.receiveShadow = true;
      inFront(mesh, true);
    }
    this.visible = false;
  }

  play(name: HandName | HandAction, side = 1): void {
    this.action = typeof name === 'string' ? ACTIONS[name] : name;
    this.elapsed = 0;
    this.side = side;
  }

  cancel(): void { this.visible = false; this.action = undefined; }

  update(eye: THREE.PerspectiveCamera, dt: number): void {
    if (!this.action) return;
    this.elapsed += dt;
    if (!this.sample(eye, this.action, this.elapsed, this.side)) this.cancel();
  }

  /** The parent is in camera space. The projection includes off-centre table views and zoom. */
  sample(eye: THREE.PerspectiveCamera, track: HandAction, t: number, side = 1): boolean {
    if (track.length < 2 || t < track[0][0] || t >= track[track.length - 1][0]) return this.visible = false;
    let i = 1;
    while (track[i][0] < t) i++;
    const a = track[i - 1], b = track[i];
    const f = (t - a[0]) / (b[0] - a[0]), u = f * f * (3 - 2 * f);
    const pre = track[i - 2], after = track[i + 1], span = b[0] - a[0];
    const at = (k: 2 | 3 | 4 | 5 | 6 | 7) => {
      const rate = (b[k] - a[k]) / span;
      const start = pre ? tangent((a[k] - pre[k]) / (a[0] - pre[0]), rate) : 0;
      const end = after ? tangent(rate, (after[k] - b[k]) / (after[0] - b[0])) : 0;
      return lerp(a[k], b[k], u) + span * f * (1 - f) * lerp(start, -end, f);
    };
    this.place(eye, side, at(2), at(3), at(4), at(5), at(6), at(7), a[1], b[1], u);
    return true;
  }

  place(eye: THREE.PerspectiveCamera, side: number, x: number, y: number, z: number, pitch: number, twist: number, roll: number, pose: HandPose, to = pose, mix = 0, worldScale?: number): void {
    const { palm, arm } = this, dir = side ? 1 : -1;
    const e = eye.projectionMatrix.elements;
    const fit = Math.min(1, eye.aspect * 1.34);
    // Fit the cuff to the hand without shortening the sleeve or moving the elbow on screen.
    const scale = worldScale ?? fit / (0.73 * e[5]);
    const across = scale * Math.min(1, 0.039 / this.width);
    const depth = Math.max(z, eye.near + 0.24 * scale);
    this.visible = true;
    palm.position.set((x * dir + e[8]) * depth / e[0], (y * fit + fit - 1 + e[9]) * depth / e[5], -depth);
    palm.quaternion.setFromEuler(turn.set(-pitch * rad, twist * dir * rad, roll * dir * rad, 'ZXY'));
    const k = this.width * across / 0.043;
    palm.scale.set(dir * k, k, k);
    const weights = palm.morphTargetInfluences!;
    weights.fill(0);
    if (pose !== 'open') weights[POSES.indexOf(pose) - 1] = 1 - mix;
    if (to !== 'open') weights[POSES.indexOf(to) - 1] += mix;
    arm.geometry = this.parts.sleeves[side];
    arm.visible = !!arm.geometry.index?.count;
    arm.position.copy(palm.position);
    arm.scale.set(across, scale, across);
    // Drop the elbow past the bottom edge. The sleeve has a fixed length, whatever the reach.
    axis.set(-dir * (0.31 + roll * 0.003), 1, -Math.min(0.63, 0.26 + pitch * 0.005)).normalize();
    arm.quaternion.setFromUnitVectors(up, axis);
    // Bend the skin through the same angle without winding it around the forearm.
    const joint = palm.skeleton.bones[0].quaternion;
    axis.applyQuaternion(joint.copy(palm.quaternion).invert());
    axis.x *= dir;
    joint.setFromUnitVectors(up, axis);
  }

  /** Place a prop beside this group. Works before the first scene update, on either hand. */
  contact(slot: keyof typeof GRASP, out: THREE.Vector3): THREE.Vector3 {
    const { palm } = this;
    return out.fromArray(GRASP[slot]).multiply(palm.scale).applyQuaternion(palm.quaternion).add(palm.position);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancel();
    this.palm.skeleton.dispose();
    if (--this.parts.users) return;
    fitted.delete(this.body);
    this.parts.palm.dispose();
    for (const g of this.parts.sleeves) g.dispose();
  }
}

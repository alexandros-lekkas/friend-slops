/** The skeleton of one person. Positions and targets are in the room of `root`: feet at 0, looking along +z, left hand at +x. */
import * as THREE from 'three';
import { ALL_BONES, ARM, CHEST, FINGERS, FOOT, FORE, HAIR, HALF, HAND, HEAD, HIPS, SHIN, SKIRT, THIGH, TIE, handOf } from './bones';
import type { Frame } from '../../../render/dress';
import type { V } from '../../../render/sculpt';

/** Until the real body is there. */
const PLAIN: Frame = { hip: [0.123, 0.69, 0], knee: [0.14, 0.41, 0], ankle: [0.145, 0.13, 0], shoulder: [0.22, 1.19, 0], elbow: [0.32, 0.96, 0], hand: [0.39, 0.7, 0.04], waist: 0.81, neck: 1.32 };
/** What each bone hangs on. */
const ON: number[] = [];
ON[HIPS] = -1; ON[CHEST] = HIPS; ON[HEAD] = CHEST; ON[SKIRT] = HIPS; ON[HAIR] = HEAD; ON[TIE] = CHEST;
for (const s of [0, 1]) {
  ON[ARM + s] = ON[HALF + s] = CHEST;
  ON[FORE + s] = ON[HALF + 2 + s] = ARM + s;
  ON[THIGH + s] = ON[HALF + 4 + s] = HIPS;
  ON[SHIN + s] = ON[HALF + 6 + s] = THIGH + s;
  ON[FOOT + s] = SHIN + s;
  ON[HAND + s] = FORE + s;
  ON[FINGERS + s] = HAND + s;
}
/** Whose turn each half bone shares. */
const HALVES = [ARM, ARM + 1, FORE, FORE + 1, THIGH, THIGH + 1, SHIN, SHIN + 1];

const [A, B, C, P, X, Y, Z] = Array.from({ length: 7 }, () => new THREE.Vector3());
const [Q, R] = [new THREE.Quaternion(), new THREE.Quaternion()];
const M = new THREE.Matrix4();
const NONE = new THREE.Quaternion();

/** A turn whose x is `way` and whose y leans to `pole`. */
const facing = (out: THREE.Quaternion, way: THREE.Vector3, pole: THREE.Vector3): THREE.Quaternion => {
  X.copy(way).normalize();
  Z.crossVectors(X, pole).normalize();
  Y.crossVectors(Z, X);
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z));
};

export class Rig {
  readonly bones = Array.from({ length: ALL_BONES }, () => new THREE.Bone());
  readonly skeleton = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
  /** Where each bone turns when standing still. */
  readonly rest = this.bones.map(() => new THREE.Vector3());
  frame: Frame = PLAIN;

  constructor(root: THREE.Object3D) {
    this.bones.forEach((b, i) => { b.rotation.order = 'YXZ'; (ON[i] < 0 ? root : this.bones[ON[i]]).add(b); });
    this.fit(PLAIN);
  }

  /** Takes on the joints of another body. */
  fit(f: Frame): void {
    this.frame = f;
    const [, wrist, knuckle] = handOf(f);
    const at = (b: number, v: V, side = 0) => this.rest[b].set(side ? -v[0] : v[0], v[1], v[2]);
    at(HIPS, [0, f.waist - 0.06, 0]); at(CHEST, [0, f.waist + 0.06, 0]); at(HEAD, [0, f.neck, 0]);
    at(SKIRT, [0, f.waist, 0]); at(HAIR, [0, f.neck + 0.17, 0]); at(TIE, [0, f.neck - 0.06, 0.1]);
    for (const s of [0, 1]) {
      at(ARM + s, f.shoulder, s); at(HALF + s, f.shoulder, s); at(FORE + s, f.elbow, s); at(HALF + 2 + s, f.elbow, s);
      at(THIGH + s, f.hip, s); at(HALF + 4 + s, f.hip, s); at(SHIN + s, f.knee, s); at(HALF + 6 + s, f.knee, s);
      at(FOOT + s, f.ankle, s); at(HAND + s, wrist, s); at(FINGERS + s, knuckle, s);
    }
    this.bones.forEach((b, i) => {
      b.position.copy(this.rest[i]);
      if (ON[i] >= 0) b.position.sub(this.rest[ON[i]]);
      this.skeleton.boneInverses[i].makeTranslation(-this.rest[i].x, -this.rest[i].y, -this.rest[i].z);
    });
  }

  /** Where a bone is now. */
  placed(bone: number, at: THREE.Vector3, turn: THREE.Quaternion): void {
    at.set(0, 0, 0);
    turn.identity();
    for (let b = bone; b >= 0; b = ON[b]) {
      const { position, quaternion } = this.bones[b];
      at.applyQuaternion(quaternion).add(position);
      turn.premultiply(quaternion);
    }
  }

  /**
   * Bends a limb so that its end comes to `to`, or as near as it gets. `upper` is ARM or THIGH plus the side, `pole` the way
   * the elbow or knee points. `much` 0 to 1 blends with how the limb is now. The hand or foot keeps its own turn.
   */
  reach(upper: number, to: THREE.Vector3, pole: THREE.Vector3, much = 1): void {
    if (much <= 0) return;
    const lower = upper + 2;
    const end = upper < THIGH ? HAND + upper - ARM : FOOT + upper - THIGH;
    const back = upper < THIGH ? -1 : 1;
    this.placed(ON[upper], A, Q);
    B.copy(this.bones[upper].position).applyQuaternion(Q).add(A);
    const [one, two] = [this.rest[upper].distanceTo(this.rest[lower]), this.rest[lower].distanceTo(this.rest[end])];
    C.subVectors(to, B);
    const far = Math.min(Math.max(C.length(), Math.abs(one - two) + 0.02), (one + two) * 0.998);
    C.normalize();
    // The elbow lies this far along the line and beside it.
    const along = (one * one - two * two + far * far) / (2 * far);
    const beside = Math.sqrt(Math.max(0, one * one - along * along));
    P.copy(pole).addScaledVector(C, -pole.dot(C)).normalize();
    const elbow = C.clone().multiplyScalar(along).addScaledVector(P, beside);
    const hand = C.multiplyScalar(far).sub(elbow);
    const rest = new THREE.Vector3(0, 0, back);
    const turned = (bone: number, next: number, way: THREE.Vector3) => {
      const from = facing(new THREE.Quaternion(), A.subVectors(this.rest[next], this.rest[bone]), rest);
      return facing(new THREE.Quaternion(), way, P).multiply(from.invert());
    };
    const [up, low] = [turned(upper, lower, elbow), turned(lower, end, hand)];
    // From the room of the body to that of the bone above.
    this.bones[lower].quaternion.slerp(R.copy(up).invert().multiply(low), much);
    this.bones[upper].quaternion.slerp(Q.invert().multiply(up), much);
  }

  /** After everything is posed: the bones in between follow. */
  settle(): void {
    HALVES.forEach((b, i) => this.bones[HALF + i].quaternion.slerpQuaternions(NONE, this.bones[b].quaternion, 0.5));
  }
}

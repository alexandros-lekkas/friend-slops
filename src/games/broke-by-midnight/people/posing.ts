/** What a pose is written with. Everything is asked twice each frame: first for the trunk, then for the hands, which depend on it. */
import * as THREE from 'three';
import { handOf } from './bones';
import type { Frame } from '../../../render/dress';
import { C, CHANNELS, lerp, sizeOf, type Row } from './row';

const { cos, hypot, sin } = Math;
const [V, D] = [new THREE.Vector3(), new THREE.Vector3()];
const [HIP, CHEST, TMP] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const E = new THREE.Euler();
export const turn = (q: THREE.Quaternion, x: number, y: number, z: number) => q.setFromEuler(E.set(x, y, z, 'YXZ'));

export class Posing {
  readonly w: Row = new Float32Array(CHANNELS);
  /** 0: only the trunk listens. 1: only the hands. */
  phase = 0;
  f!: Frame;
  size = 1;
  private upper = 0;
  private fore = 0;
  /** From the wrist to the middle of the palm. */
  palmAt = 0;

  constructor(f: Frame) { this.fit(f); }
  fit(f: Frame): void {
    this.f = f;
    this.size = sizeOf(f);
    const [, wrist] = handOf(f);
    this.upper = hypot(f.elbow[0] - f.shoulder[0], f.elbow[1] - f.shoulder[1], f.elbow[2] - f.shoulder[2]);
    this.fore = hypot(wrist[0] - f.elbow[0], wrist[1] - f.elbow[1], wrist[2] - f.elbow[2]);
    this.palmAt = 0.066 * this.size;
  }
  /** From shoulder to wrist. */
  get arm(): number { return this.upper + this.fore; }
  /** The height of the hips standing straight. */
  get tall(): number { return this.f.waist - 0.06; }

  // --- The trunk -----------------------------------------------------------------------------------------

  /** Standing easy: everything starts from here. */
  stand(): void {
    const { w, f } = this;
    w.fill(0);
    w[C.hy] = this.tall - 0.015;
    for (const s of [0, 1]) {
      const k = s ? -1 : 1;
      w[C.ankle + s * 3] = k * f.ankle[0];
      w[C.ankle + s * 3 + 1] = f.ankle[1];
      w[C.elbow + s] = 0.7;
      w[C.grip + s] = 0.25;
    }
  }
  add(channel: number, v: number): void { if (!this.phase) this.w[channel] += v; }
  to(channel: number, v: number, k = 1): void { if (!this.phase) this.w[channel] = lerp(this.w[channel], v, k); }
  /** An ankle, from the ground. */
  foot(s: number, x: number, y: number, z: number, toe = 0, k = 1): void {
    if (this.phase) return;
    const a = C.ankle + s * 3;
    this.w[a] = lerp(this.w[a], x, k);
    this.w[a + 1] = lerp(this.w[a + 1], y, k);
    this.w[a + 2] = lerp(this.w[a + 2], z, k);
    this.w[C.toe + s] = lerp(this.w[C.toe + s], toe, k);
  }

  // --- Hands ---------------------------------------------------------------------------------------------

  /** Both trunk joints as they are now, for places given from the ground. */
  private trunk(): void {
    const { w } = this;
    turn(HIP, w[C.hp], w[C.hw], w[C.hr]);
    CHEST.copy(HIP).multiply(turn(TMP, w[C.cp], w[C.cw], w[C.cr])).invert();
  }
  /** A wrist, as a place on a body standing straight. It follows the chest. */
  hand(s: number, x: number, y: number, z: number, k = 1): void {
    if (!this.phase || k <= 0) return;
    const h = C.wrist + s * 3;
    this.w[h] = lerp(this.w[h], x, k);
    this.w[h + 1] = lerp(this.w[h + 1], y, k);
    this.w[h + 2] = lerp(this.w[h + 2], z, k);
  }
  /** A wrist at a place given from the ground, whatever the chest does. */
  reach(s: number, x: number, y: number, z: number, k = 1): void {
    if (!this.phase || k <= 0) return;
    const { w, f } = this;
    this.trunk();
    V.set(0, 0.12, 0).applyQuaternion(HIP);
    D.set(x - V.x - w[C.hx], y - V.y - w[C.hy], z - V.z - w[C.hz]).applyQuaternion(CHEST);
    this.hand(s, D.x, D.y + f.waist + 0.06, D.z, k);
  }
  /** No wrist goes below a rim that begins `ahead` and is `high`, whatever the arm is up to. */
  above(s: number, high: number, ahead: number): void {
    if (!this.phase) return;
    const { w, f } = this, h = C.wrist + s * 3;
    this.trunk();
    D.set(w[h], w[h + 1] - f.waist - 0.06, w[h + 2]).applyQuaternion(CHEST.invert());
    V.set(0, 0.12, 0).applyQuaternion(HIP);
    const x = D.x + V.x + w[C.hx], y = D.y + V.y + w[C.hy], z = D.z + V.z + w[C.hz];
    if (z > ahead - 0.1 * this.size && y < high) this.reach(s, x, high, z);
  }
  /** How a hand lies: flat on a table at zero, fingers ahead. Up is a negative `tip`, inward a positive `yaw`, thumb up a positive `roll`. */
  lay(s: number, k: number, tip = 0, yaw = 0, roll = 0): void {
    if (!this.phase || k <= 0) return;
    const { w } = this;
    const side = s ? -1 : 1;
    // Out of an arm that hangs it turns the right way at once.
    const on = Math.max(w[C.flat + s], 1e-3);
    const share = k / (on * (1 - k) + k);
    w[C.tip + s] = lerp(w[C.tip + s], tip, share);
    w[C.yaw + s] = lerp(w[C.yaw + s], -side * yaw, share);
    w[C.roll + s] = lerp(w[C.roll + s], side * roll, share);
    w[C.flat + s] = lerp(w[C.flat + s], 1, k);
  }
  /** The middle of the palm at a place from the ground, lying as told. */
  palm(s: number, x: number, y: number, z: number, k = 1, tip = 0, yaw = 0, roll = 0): void {
    const side = s ? -1 : 1;
    const a = -side * yaw, l = this.palmAt;
    this.reach(s, x - sin(a) * cos(tip) * l, y + sin(tip) * l, z - cos(a) * cos(tip) * l, k);
    this.lay(s, k, tip, yaw, roll);
  }
  grip(s: number, v: number, k = 1): void { if (this.phase) this.w[C.grip + s] = lerp(this.w[C.grip + s], v, k); }
  elbow(s: number, v: number, k = 1): void { if (this.phase) this.w[C.elbow + s] = lerp(this.w[C.elbow + s], v, k); }

  /** A hanging arm: how far it swings ahead, how much the elbow bends, how far it stands off the body. */
  dangle(s: number, open: number, bend: number, out: number): void {
    const { f, upper, fore } = this;
    const k = s ? -1 : 1;
    const [ex, ey, ez] = [f.shoulder[0] + sin(out) * upper, f.shoulder[1] - cos(out) * cos(open) * upper, f.shoulder[2] + cos(out) * sin(open) * upper];
    const inward = out * 0.55 - bend * 0.2;
    this.hand(s, k * (ex + sin(inward) * fore), ey - cos(inward) * cos(open + bend) * fore, ez + cos(inward) * sin(open + bend) * fore);
  }
}

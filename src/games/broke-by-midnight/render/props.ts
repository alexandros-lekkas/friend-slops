/** What people hold: a glass, two hole cards and a stack of chips. Drawn once, shared by everybody. */
import * as THREE from 'three';
import { HAND, handOf } from '../people/bones';
import { DRINKS, sip, type Hold } from '../people/holds';
import type { Rig } from '../people/rig';
import { sizeOf } from '../people/row';
import { Kit } from '../party/kit';

const AT = new THREE.Vector3(), ONE = new THREE.Vector3();
const Q = new THREE.Quaternion(), E = new THREE.Euler();
let signet: THREE.Group | undefined;
/** The band and stone turn with the palm. */
export function rings(rig: Rig): void {
  signet ??= new Kit()
    .add('satin', 0xffc240, new THREE.TorusGeometry(0.055, 0.011, 5, 12).rotateX(Math.PI / 2))
    .ball('satin', 0xffc240, 0.031, { x: 0.056, sx: 0.52 }, 8)
    .ball('satin', 0xb51b30, 0.021, { x: 0.065, sx: 0.63 }, 7).build(false);
  for (const i of [0, 1]) {
    const ring = signet.clone(), side = i ? -1 : 1;
    ring.position.set(side * 0.013, -0.062, 0.01);
    ring.rotation.set(-0.15, i * Math.PI, 0.19 * side);
    rig.bones[HAND + i].add(ring);
  }
}

let stack: THREE.Group | undefined;
/** All chips in the stack share one material and one draw call. */
function chips(): THREE.Group {
  if (!stack) {
    const k = new Kit();
    for (let i = 0; i < 3; i++) {
      const y = i * 0.015;
      k.tube('satin', i === 1 ? 0x164f74 : 0xc92236, 0.043, 0.043, 0.014, { y }, 20);
      k.tube('satin', 0xffe6bc, 0.028, 0.028, 0.015, { y }, 20);
      for (let j = 0; j < 6; j++) {
        const a = i + j * Math.PI / 3;
        k.box('satin', 0xffe6bc, 0.014, 0.012, 0.008, { x: 0.04 * Math.sin(a), z: 0.04 * Math.cos(a), y, ry: a }, 0);
      }
    }
    stack = k.build(false);
  }
  return stack.clone();
}

const made: Partial<Record<Hold, THREE.Group>> = {};
/** A drink, cards or a stack may be in nobody's hand when the hall closes. */
export const props = () => [signet, stack, ...Object.values(made)];
const PROPS: Partial<Record<Hold, () => THREE.Group>> = {
  drink: () => new Kit()
    .turned('gloss', 0xe9d9b0, [[0, -0.065], [0.042, -0.065], [0.052, 0.085], [0.046, 0.085], [0.043, 0.045], [0, 0.045]], {}, 16)
    .turned('gloss', 0xf09a24, [[0, 0.047], [0.0435, 0.047]], {}, 16).build(false),
  // Only the two private cards. The faces are nobody's business.
  cards: () => {
    const k = new Kit();
    for (let i = 0; i < 2; i++) {
      const a = (i - 0.5) * 0.42;
      const card = (w: number, h: number) => new THREE.PlaneGeometry(w, h).translate(0, 0.15, 0).rotateZ(-a);
      k.add('matte', 0xf4ead2, card(0.1, 0.15), { z: i * 0.0016 }).add('matte', 0x7a1526, card(0.082, 0.132), { z: i * 0.0016 + 0.0006 });
      k.add('matte', 0xf4ead2, card(0.1, 0.15).rotateY(Math.PI), { z: i * 0.0016 - 0.0004 });
    }
    return k.build(false);
  },
};

export class Prop {
  private stack?: THREE.Group;
  private what?: Hold;
  private mesh?: THREE.Object3D;

  /** After the bones are where they should be. */
  frame(root: THREE.Object3D, rig: Rig, hold: Hold | undefined, now: number, own: number, chip?: number): void {
    if (chip !== undefined) {
      if (!this.stack) root.add((this.stack = chips()));
      this.palm(rig, chip, 0.071, 0.067);
      this.stack.position.copy(AT);
      this.stack.visible = true;
    } else if (this.stack) this.stack.visible = false;
    if (hold !== this.what) {
      this.mesh?.removeFromParent();
      this.mesh = undefined;
      this.what = hold;
      const make = hold && PROPS[hold];
      if (make) root.add((this.mesh = (made[hold] ??= make()).clone()));
    }
    const { mesh } = this;
    if (!mesh) return;
    const size = sizeOf(rig.frame);
    if (hold === 'drink') {
      this.palm(rig, DRINKS, 0.062 * size, 0.045 * size);
      mesh.position.copy(AT);
      const [, tip] = sip(now, own);
      // It stands upright in the hand, and tips to the mouth.
      mesh.quaternion.setFromEuler(E.set(-1.05 * tip, 0, 0));
    } else {
      this.palm(rig, 0, 0.06 * size, 0.034 * size);
      mesh.position.copy(AT);
      mesh.position.y -= 0.04 * size;
      mesh.quaternion.setFromEuler(E.set(-0.25, 0.2, 0.12));
    }
  }
  /** The middle of a hand, in the room of the body: along the hand, and on the inner side of it. */
  private palm(rig: Rig, s: number, along: number, inside: number): void {
    const [reach] = handOf(rig.frame);
    rig.placed(HAND + s, AT, Q);
    ONE.set(s ? -reach[0] : reach[0], reach[1], reach[2]).multiplyScalar(along);
    ONE.x += s ? inside : -inside;
    AT.add(ONE.applyQuaternion(Q));
  }
  dispose(): void { this.mesh?.removeFromParent(); this.stack?.removeFromParent(); }
}

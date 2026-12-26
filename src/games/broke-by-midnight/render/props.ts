/** What people hold: a glass (holds.ts, `drink`) and a fan of cards (`cards`). Drawn once, shared by everybody. */
import * as THREE from 'three';
import { HAND, handOf } from '../people/bones';
import { DRINKS, sip, type Hold } from '../people/holds';
import type { Rig } from '../people/rig';
import { sizeOf } from '../people/row';
import { Kit } from '../party/kit';

const [AT, UP, ONE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const Q = new THREE.Quaternion(), E = new THREE.Euler();
const made: Partial<Record<Hold, THREE.Group>> = {};
const PROPS: Partial<Record<Hold, () => THREE.Group>> = {
  drink: () => new Kit()
    .turned('gloss', 0xe9d9b0, [[0, -0.065], [0.042, -0.065], [0.052, 0.085], [0.046, 0.085], [0.043, 0.045], [0, 0.045]], {}, 16)
    .turned('gloss', 0xf09a24, [[0, 0.047], [0.0435, 0.047]], {}, 16).build(false),
  // Five backs, fanned. The faces are nobody's business.
  cards: () => {
    const k = new Kit();
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.24;
      const card = (w: number, h: number) => new THREE.PlaneGeometry(w, h).translate(0, 0.15, 0).rotateZ(-a);
      k.add('matte', 0xf4ead2, card(0.1, 0.15), { z: i * 0.0016 }).add('matte', 0x7a1526, card(0.082, 0.132), { z: i * 0.0016 + 0.0006 });
      k.add('matte', 0xf4ead2, card(0.1, 0.15).rotateY(Math.PI), { z: i * 0.0016 - 0.0004 });
    }
    return k.build(false);
  },
};

export class Prop {
  private what?: Hold;
  private mesh?: THREE.Object3D;

  /** After the bones are where they should be. */
  frame(root: THREE.Object3D, rig: Rig, hold: Hold | undefined, now: number, own: number): void {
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
      this.palm(rig, 0, 0.06 * size, 0.02 * size);
      UP.copy(AT);
      this.palm(rig, 1, 0.06 * size, 0.02 * size);
      mesh.position.addVectors(AT, UP).multiplyScalar(0.5);
      mesh.position.y -= 0.02 * size;
      mesh.quaternion.setFromEuler(E.set(-0.35, 0, 0));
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
  dispose(): void { this.mesh?.removeFromParent(); }
}

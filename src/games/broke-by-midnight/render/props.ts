/** What people hold: a glass, two hole cards and a stack of chips. Drawn once, shared by everybody. */
import * as THREE from 'three';
import { HAND, handOf } from '../people/bones';
import { DRINKS, sip, type Hold } from '../people/holds';
import type { Rig } from '../people/rig';
import { sizeOf, step } from '../people/row';
import type { Motion } from '../people/motion';
import { Kit } from '../party/kit';

const AT = new THREE.Vector3(), ONE = new THREE.Vector3();
const Q = new THREE.Quaternion(), E = new THREE.Euler();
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
export const props = () => [stack, ...Object.values(made)];
const PROPS: Partial<Record<Hold, () => THREE.Group>> = {
  drink: () => new Kit()
    .turned('gloss', 0xe9d9b0, [[0, -0.065], [0.042, -0.065], [0.052, 0.085], [0.046, 0.085], [0.043, 0.045], [0, 0.045]], {}, 16)
    .turned('gloss', 0xf09a24, [[0, 0.047], [0.0435, 0.047]], {}, 16).build(false),
  // Only the two private cards. The faces are nobody's business.
  cards: () => {
    const k = new Kit();
    for (let i = 0; i < 2; i++) {
      const a = (i - 0.5) * 0.42;
      const card = (w: number, h: number, face = false) => new THREE.PlaneGeometry(w, h)
        .rotateY(face ? Math.PI : 0).translate(0, 0.15, 0).rotateZ(-a);
      k.add('matte', 0xf4ead2, card(0.1, 0.15), { z: i * 0.0016 }).add('matte', 0x7a1526, card(0.082, 0.132), { z: i * 0.0016 + 0.0006 });
      k.add('matte', 0xf4ead2, card(0.1, 0.15, true), { z: i * 0.0016 - 0.0004 });
    }
    return k.build(false);
  },
};

export class Prop {
  private stacks: THREE.Group[] = [];
  private what?: Hold;
  private mesh?: THREE.Object3D;

  /** After the bones are where they should be. */
  frame(root: THREE.Object3D, rig: Rig, hold: Hold | undefined, now: number, own: number, { chip, piles, release, gathering }: Motion): void {
    const count = gathering !== undefined ? 3 : chip === undefined ? 0 : piles;
    if (gathering !== undefined) AT.set(0, 0.897, 0.85 - 0.32 * gathering);
    else if (chip !== undefined) {
      this.palm(rig, chip, 0.082, 0.052);
      AT.z += 0.082;
    }
    while (this.stacks.length < count) {
      const pile = chips();
      root.add(pile);
      this.stacks.push(pile);
    }
    for (let i = 0; i < this.stacks.length; i++) {
      const pile = this.stacks[i];
      pile.visible = i < count;
      if (pile.visible) pile.position.set(AT.x + (i - (count - 1) / 2) * 0.091, AT.y, AT.z + (i === 1 ? 0.027 : 0));
    }
    if (release) hold = 'cards';
    if (hold !== this.what) {
      this.mesh?.removeFromParent();
      this.mesh = undefined;
      this.what = hold;
      const make = hold && PROPS[hold];
      if (hold && make) root.add((this.mesh = (made[hold] ??= make()).clone()));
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
      // Pinch the bottom corners between the thumb and palm. Keep the high
      // corners clear of the chin even when the owner leans in to read.
      mesh.position.y -= 0.019 * size;
      mesh.position.z += 0.022 * size;
      // A folded pair lands face down. At showdown the table takes over with the
      // public faces. Neither side of the held prop contains a rank or suit.
      const u = release ? step(release.show ? 0.11 : 0.17, 0.4, release.t) : 0;
      if (release) {
        mesh.position.y += (0.902 - mesh.position.y) * u + (release.show ? 0.015 : 0.084) * Math.sin(Math.PI * u);
        mesh.position.z += ((release.show ? 0.668 : 0.89) - mesh.position.z) * u;
        mesh.position.x *= 1 - u;
      }
      mesh.quaternion.setFromEuler(E.set(0.1 + (release?.show ? 1.47 : -1.67) * u, 0.2 * (1 - u), 0.12 + (release?.show ? 0.05 : 0.68) * u));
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
  dispose(): void { this.mesh?.removeFromParent(); this.stacks.forEach(stack => stack.removeFromParent()); }
}

/** A little smoke curls up from the proprietor's cigar, well clear of his spectacles. */
export class Puff extends THREE.Sprite {
  constructor() {
    const n = 48, pixels = new Uint8Array(4 * n * n);
    for (let i = 0; i < n * n; i++) {
      const y = Math.floor(i / n) / n - 0.5;
      const x = i % n / n - 0.5 - 0.085 * Math.sin(10 * (y + 0.5));
      const alpha = Math.max(0, 1 - 4 * y * y - (x / (0.25 + 0.34 * y)) ** 2);
      pixels.set([255, 255, 255, 255 * alpha ** 2], i * 4);
    }
    const map = new THREE.DataTexture(pixels, n, n);
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    super(new THREE.SpriteMaterial({ map, color: 0xfff5e1, transparent: true, depthWrite: false }));
  }

  rise(now: number, head: number): void {
    const u = (now % 5.7) / 2.6;
    this.visible = u < 1;
    if (!this.visible) return;
    this.position.set(head * 0.222, head * 0.018, 0.333 * head);
    this.center.set(0.5, 0.035);
    this.scale.set(0.085 + 0.085 * u, 0.09 + 0.29 * u, 1);
    this.material.rotation = -0.18 + 0.13 * Math.sin(6 * u);
    this.material.opacity = 0.52 * Math.sin(Math.PI * u) * (1 - u);
  }

  dispose(): void {
    this.material.map!.dispose();
    this.material.dispose();
  }
}

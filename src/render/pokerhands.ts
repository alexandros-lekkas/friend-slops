/** The player's private cards are the one sustained hand pose. The table owns the faces,
 * chips, deal and result. This camera child only poses hands and two card centres. */
import * as THREE from 'three';
import type { Body } from './bodies';
import { ACTIONS, ActionHands, type HandAction } from './hands';

const bets = {
  knock: [ACTIONS.knock[0], [0.12,'fist',0.45,-0.38,0.4,24,51,17],
    [0.2,'fist',0.43,-0.68,0.46,63,46,19], [0.285,'fist',0.44,-0.44,0.42,30,48,18],
    [0.36,'fist',0.43,-0.68,0.46,63,46,19], [0.43,'fist',0.44,-0.54,0.44,41,46,20], ACTIONS.knock[6]],
  push: [[0,'palm',0.72,-1.62,0.44,34,11,26], [0.16,'grip',0.58,-0.73,0.44,51,53,21],
    [0.24,'palm',0.52,-0.68,0.46,59,48,21], [0.41,'open',0.4,-0.56,0.5,64,26,24],
    [0.49,'open',0.36,-0.52,0.52,67,17,26], [0.78,'palm',0.6,-1.65,0.49,36,21,22]],
  all: [[0,'palm',0.94,-1.62,0.41,38,19,21], [0.22,'open',0.96,-0.59,0.45,48,61,24],
    [0.36,'palm',0.75,-0.74,0.42,52,68,33], [0.64,'open',0.16,-0.59,0.5,50,9,49],
    [0.75,'open',0.09,-0.57,0.51,54,4,51], [1.05,'palm',0.64,-1.65,0.45,46,16,24]],
  rake: [[0,'open',0.61,-1.61,0.47,56,12,26], [0.26,'open',0.1,-0.51,0.5,36,4,25],
    [0.36,'palm',0.09,-0.53,0.55,64,11,26], [0.51,'grip',0.24,-0.55,0.51,75,12,30],
    [0.72,'grip',0.54,-0.71,0.42,53,45,19], [0.94,'palm',0.68,-1.65,0.4,36,25,24]],
} as const satisfies Record<string, HandAction>;
export type PokerAction = keyof typeof bets | 'fold' | 'open';
const { smoothstep, clamp, lerp } = THREE.MathUtils;
const anchor = new THREE.Vector3(), delta = new THREE.Vector3();

export class PokerHands extends THREE.Group {
  readonly left: ActionHands;
  readonly right: ActionHands;
  /** Attach one 0.2 × 0.28 card per group. +Y towards the rank, +Z towards the player. */
  readonly cards = [new THREE.Group(), new THREE.Group()] as const;
  private lift = 0;
  private deal = 0;
  private release?: 'fold' | 'open';
  private elapsed = 0;

  constructor(body: Body) {
    super();
    this.left = new ActionHands(body);
    this.right = new ActionHands(body);
    this.add(this.left, this.right, ...this.cards);
    this.cancel();
  }

  play(name: PokerAction): void {
    if (name === 'fold' || name === 'open') {
      if (!this.deal || this.release) return;
      this.release = name;
      this.elapsed = 0;
    } else this.right.play(bets[name]);
  }

  cancel(): void {
    this.deal = this.lift = this.elapsed = 0;
    this.release = undefined;
    this.left.cancel();
    this.right.cancel();
    for (const card of this.cards) card.visible = false;
  }

  update(eye: THREE.PerspectiveCamera, dt: number, holding: boolean, lift = false): void {
    this.right.update(eye, dt);
    this.elapsed += dt;
    if (this.release && this.elapsed >= 0.72) {
      this.release = undefined;
      this.deal = 0;
    }
    const show = holding || !!this.release;
    this.left.visible = show;
    for (const card of this.cards) card.visible = show;
    if (!show) { this.deal = this.lift = 0; return; }
    this.deal = Math.min(1, this.deal + dt / 0.34);
    this.lift = clamp(this.lift + (lift && !this.release ? dt / 0.26 : -dt / 0.22), 0, 1);
    const peek = smoothstep(this.lift, 0, 1), enter = smoothstep(this.deal, 0, 1);
    const fold = this.release === 'fold', t = this.release ? this.elapsed : 0;
    const wind = smoothstep(t, 0, 0.12) - smoothstep(t, 0.12, 0.29);
    const reach = smoothstep(t, 0.12, 0.35), loose = smoothstep(t, 0.26, 0.36);
    const back = smoothstep(t, 0.37, 0.71), fly = smoothstep(t, 0.28, 0.71);
    const portrait = eye.aspect < 0.8, short = eye.aspect > 2;
    const tilt = portrait ? -0.31 : -0.51;
    const scale = Math.min(1, eye.aspect * 1.28) / (0.73 * eye.projectionMatrix.elements[5]);
    const depth = Math.max(eye.near + 0.3 * scale, 0.55 - 0.092 * peek - 0.036 * wind + 0.15 * reach);
    const e = eye.projectionMatrix.elements;
    let aside = 0;
    if (this.right.visible && holding) {
      // Make room for a bet. Slide the cards over only while the free hand is
      // actually in view, and keep the sweep on the chip side of the fan.
      const wrist = this.right.palm.position, z = -wrist.z;
      const room = smoothstep(wrist.y * e[5] / z - e[9], -1.27, -0.84);
      const oldX = wrist.x * e[0] / z - e[8];
      const chipSide = portrait ? 0.65 + oldX * 0.47 : 0.27 + oldX * 0.53;
      wrist.x += (chipSide - oldX) * room * z / e[0];
      wrist.y += (portrait ? 0.14 : 0.035) * room * z / e[5];
      this.right.arm.position.copy(wrist);
      aside = (portrait ? 0.26 : 0.126) * room;
    }
    const x = -0.06 * wind + 0.07 * reach - aside;
    const y = (portrait ? -0.498 : short ? -0.551 : -0.665) + 0.24 * peek
      - 1.12 * (1 - enter) + 0.042 * Math.sin(this.deal * Math.PI) - 0.07 * wind + 0.17 * reach;
    // Register the pinch in the frame, so the two corners clear both the rail and the buttons.
    anchor.set((x + e[8]) * depth / e[0] - 0.064 * scale, (y + e[9]) * depth / e[5], -depth);
    this.left.place(eye, 0, 0, 0, depth, 17 - 8 * peek + 27 * reach, 165 + 8 * peek - 13 * reach,
      80 - 20 * peek + 6 * reach, 'fan', 'open', loose, scale);
    this.left.contact('fan', delta).negate().add(anchor);
    // Let the thumb cover both lower corners, even as the hand rolls to peek.
    delta.x += (0.037 + 0.03 * peek) * scale * (1 - loose);
    delta.y -= back * depth / e[5];
    this.left.palm.position.add(delta);
    this.left.arm.position.add(delta);
    for (const [i, card] of this.cards.entries()) {
      const s = i ? 1 : -1;
      const spread = lerp(0.223 + 0.018 * peek, fold ? 0.05 : 0.02, fly);
      const k = scale * (portrait ? 0.9 : short ? 0.82 : 0.91);
      card.scale.setScalar(k);
      card.rotation.set(lerp(tilt, -0.12, peek) - (fold ? 2.45 : 0.6) * fly, 0.13 - 0.1 * peek,
        -0.05 - s * spread + 0.12 * wind + (fold ? -1.08 : 0.05) * fly, 'YXZ');
      card.position.set((0.077 + s * lerp(portrait ? 0.058 : 0.074, fold ? 0.018 : 0.112, fly)) * k,
        0.137 * k, s * 0.007 * k).applyQuaternion(card.quaternion).add(anchor);
      card.position.x += (fold ? -0.64 : 0.01) * fly * depth / e[0];
      card.position.y += ((fold ? 0.19 : -0.05) * fly + (fold ? 0.18 : 0.045) * Math.sin(fly * Math.PI)) * depth / e[5];
      card.position.z -= (fold ? 0.88 : 0.33) * fly;
    }
  }

  dispose(): void { this.cancel(); this.left.dispose(); this.right.dispose(); }
}

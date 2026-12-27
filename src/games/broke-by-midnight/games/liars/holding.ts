import { reducedMotion } from '../../../../settings';
import * as THREE from 'three';
import type { Body, Wardrobe } from '../../../../render/bodies';
import { ActionHands } from '../../../../render/hands';
import { inFront } from '../../../../render/foreground';
import type { World } from '../../sim/world';
import { attach, type Held } from '../roundtable';
import { ease } from '../chips';
import { leather } from './props';

/** The dice stay on the felt. A right hand lifts the near lip, then replaces it for the call. */
class CupHands extends THREE.Group {
  private hand: ActionHands;
  private cup = leather();
  private delta = new THREE.Vector3();
  constructor(body: Body) {
    super();
    this.hand = new ActionHands(body);
    this.add(this.hand, this.cup);
    inFront(this.cup, true);
  }
  update(eye: THREE.PerspectiveCamera, age: number, close: number, caller: boolean) {
    this.cup.visible = close <= 0.4;
    if (caller && !this.cup.visible) {
      const jab = ease(0.4, 0.55, close) - ease(0.78, 1, close);
      this.hand.place(eye, 1, 0.36, -1.25 + 0.99 * jab, 0.53, 62, 16, 29, 'point', 'point', 0, 0.9);
      return;
    }
    const shake = reducedMotion() ? 0 : (1 - ease(0.16, 0.7, age)) * Math.sin(age * 37);
    const enter = ease(0, 0.33, age) - ease(0.18, 0.55, close);
    const peek = ease(0.56, 1.08, age) * (1 - ease(0, 0.22, close));
    const e = eye.projectionMatrix.elements, depth = 0.59;
    const portrait = eye.aspect < 0.8;
    const scale = Math.min(1, eye.aspect * 1.48) / (0.75 * e[5]);
    const x = (portrait ? 0.86 : innerHeight <= 520 ? 0.19 : 0.34) * peek + shake * 0.03;
    const y = (portrait ? -0.46 : -0.56) + 0.17 * peek - 1.12 * (1 - enter);
    this.cup.position.set((x + e[8]) * depth / e[0], (y + e[9]) * depth / e[5], -depth);
    this.cup.scale.setScalar(scale * 0.71);
    this.cup.rotation.set(Math.PI - 0.09 + 0.53 * peek, 0, 0.49 * peek + shake * 0.15);
    this.hand.place(eye, 1, 0, 0, depth, 24, 144, 55, 'grip', 'grip', 0, scale);
    const delta = this.hand.contact('grip', this.delta).negate().add(this.cup.position);
    delta.x += scale * 0.12;
    delta.y -= scale * 0.098;
    delta.z += scale * 0.03;
    this.hand.palm.position.add(delta);
    this.hand.arm.position.add(delta);
    this.hand.arm.scale.y *= 1.48;
  }
  dispose() {
    this.hand.dispose();
    this.cup.geometry.dispose();
    if (!Array.isArray(this.cup.material)) this.cup.material.dispose();
  }
}

export class Holding implements Held {
  private mount = attach((body) => new CupHands(body));
  private hands?: CupHands;
  constructor(private wardrobe: Wardrobe) {}
  cancel() { if (this.hands) this.hands.visible = false; }
  frame(eye: THREE.PerspectiveCamera, _dt: number, w: World, id: number) {
    const p = w.players[id], t = w.tables[p.at], r = t.liars;
    const dice = r?.hands.find((h) => h.p === id)?.dice;
    const close = t.phase === 'deal' ? w.clock - t.since : 0;
    const caller = r?.hands[r.turn].p === id;
    if (!dice?.length || t.phase === 'done' || close > (caller ? 1 : 0.4)) return this.cancel();
    const hands = this.hands = this.mount(eye, p.look, this.wardrobe);
    if (!hands) return;
    hands.visible = true;
    hands.update(eye, t.phase === 'run' ? w.clock - t.since : 1.1, close, caller);
  }
}

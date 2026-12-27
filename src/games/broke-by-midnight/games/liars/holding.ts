import * as THREE from 'three';
import type { Body, Wardrobe } from '../../../../render/bodies';
import { ActionHands } from '../../../../render/hands';
import { inFront } from '../../../../render/foreground';
import type { World } from '../../sim/world';
import { attach, type Held } from '../roundtable';
import { ease } from '../chips';
import { die, leather, places } from './props';

/** Tilt the cup towards just this camera. Its five dice are real meshes inside the rim. */
class CupHands extends THREE.Group {
  readonly hand: ActionHands;
  readonly cup = leather();
  private faces = Array.from({ length: 6 }, (_, i) => die(i + 1));
  private dice = places.map(([x, z]) => {
    const piece = this.faces[0].clone();
    piece.position.set(x * 0.062, 0.095, z * 0.061);
    piece.rotation.y = 0.785;
    this.cup.add(piece);
    return piece;
  });
  constructor(body: Body) {
    super();
    this.hand = new ActionHands(body);
    this.add(this.hand, this.cup);
    inFront(this.cup, true);
  }
  update(eye: THREE.PerspectiveCamera, dice: number[], age: number, close: number) {
    const shake = (1 - ease(0.18, 0.86, age)) * Math.sin(age * 37);
    const enter = ease(0, 0.35, age) - ease(0, 0.54, close);
    const e = eye.projectionMatrix.elements, depth = 0.69;
    const rect = this.panel.getBoundingClientRect();
    const side = rect.left > innerWidth * 0.5;
    const width = side ? rect.left : innerWidth;
    const bottom = side ? innerHeight : rect.top;
    const diameter = Math.min(0.47 * width, 0.285 * innerHeight, 210);
    const scale = diameter * depth / (0.39 * e[5] * innerHeight / 2);
    const x = width / 2 + shake * 9;
    const y = bottom - diameter * 0.58 + (1 - enter) * diameter * 1.75;
    this.cup.position.set((x * 2 / innerWidth - 1 + e[8]) * depth / e[0], (1 - y * 2 / innerHeight + e[9]) * depth / e[5], -depth);
    this.cup.scale.setScalar(scale);
    this.cup.rotation.set(1.34 + 0.18 * shake - close, 0, 0.08 * shake);
    this.dice.forEach((piece, i) => {
      piece.geometry = this.faces[dice[i] - 1].geometry;
      piece.rotation.y = 0.785 + 0.065 * Math.sin(i * 4.5 + age * 32) * shake;
    });
    this.hand.place(eye, 1, 0, 0, depth, 24, 108, 38, 'grip', 'grip', 0, scale * 1.12);
    const delta = this.hand.contact('grip', this.delta).negate().add(this.cup.position);
    delta.x += scale * 0.213;
    delta.y -= scale * 0.045;
    delta.z += scale * 0.071;
    this.hand.palm.position.add(delta);
    this.hand.arm.position.add(delta);
  }
  private delta = new THREE.Vector3();
  panel!: HTMLElement;
  dispose() {
    this.hand.dispose();
    for (const mesh of [this.cup, ...this.faces]) {
      mesh.geometry.dispose();
      if (!Array.isArray(mesh.material)) mesh.material.dispose();
    }
  }
}

export class Holding implements Held {
  private mount = attach((body) => new CupHands(body));
  private hands?: CupHands;
  constructor(private panel: HTMLElement, private wardrobe: Wardrobe, private owner: (id: number) => void) {}
  cancel() { this.owner(-1); if (this.hands) this.hands.visible = false; }
  frame(eye: THREE.PerspectiveCamera, _dt: number, w: World, id: number) {
    const p = w.players[id], t = w.tables[p.at], r = t.liars;
    const dice = r?.hands.find((h) => h.p === id)?.dice;
    if (!dice?.length || t.phase === 'done') return this.cancel();
    const hands = this.hands = this.mount(eye, p.look, this.wardrobe);
    if (!hands) return;
    this.owner(id);
    hands.visible = true;
    hands.panel = this.panel;
    hands.update(eye, dice, t.phase === 'run' ? w.clock - t.since : 1, t.phase === 'deal' ? w.clock - t.since : 0);
  }
}

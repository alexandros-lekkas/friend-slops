import * as THREE from 'three';
import type { Wardrobe } from '../../../../render/bodies';
import { attach, type Held } from '../roundtable';
import { inFront } from '../../../../render/foreground';
import { PokerHands } from '../../../../render/pokerhands';
import { card, cardMaterial } from '../../render/prints';
import type { World } from '../../sim/world';
import { live, TURN } from './rules';

/** Only the local player's hand. Faces never come from the other hands in the snapshot. */
export class Holding implements Held {
  private hands?: PokerHands;
  private mount = attach((body) => {
    const hands = new PokerHands(body);
    this.faces.forEach(({ face }, i) => hands.cards[i].add(face));
    return hands;
  });
  private action = -1;
  private release = false;
  private rake = false;
  private peek = false;
  private readonly faces = [0, 1].map(() => {
    const shape = card(), face = new THREE.Mesh(shape, cardMaterial());
    const cell = new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3);
    shape.setAttribute('cell', cell);
    face.rotation.x = Math.PI / 2;
    inFront(face, true);
    let last = -1;
    return { face, set(c: number) {
      if (c === last) return;
      last = c;
      for (let i = 0; i < cell.count; i++) cell.setXYZ(i, c % 13, 4 - Math.floor(c / 13), 0);
      cell.needsUpdate = true;
    } };
  });

  constructor(canvas: HTMLElement, private wardrobe: Wardrobe) {
    const point = (e: PointerEvent) => {
      this.peek = Math.abs(e.clientX / innerWidth - 0.5) < Math.min(0.43, 0.24 * innerHeight / innerWidth) && e.clientY > innerHeight * 0.62;
    };
    canvas.addEventListener('pointerdown', point);
    canvas.addEventListener('pointermove', point);
    for (const event of ['pointerup', 'pointerleave', 'pointercancel']) canvas.addEventListener(event, () => { this.peek = false; });
  }

  cancel() {
    this.hands?.cancel();
    this.action = -1;
    this.release = this.rake = this.peek = false;
  }

  frame(camera: THREE.PerspectiveCamera, dt: number, w: World, id: number) {
    const p = w.players[id], k = w.tables[p.at].poker;
    const h = k?.hands.find((q) => q.p === id);
    if (!k || !h) return this.cancel();
    const hands = this.hands = this.mount(camera, p.look, this.wardrobe);
    if (!hands) return;
    const show = k.showing && (k.round === 5 || w.clock - k.since >= live(k).indexOf(h) * TURN);
    if (h.last && h.at !== this.action && w.clock - h.at < 0.5 && !h.out) {
      hands.play(h.last === 'check' ? 'knock' : h.allIn ? 'all' : 'push');
      this.action = h.at;
    }
    if (!this.release && (h.out || show)) {
      hands.play(h.out ? 'fold' : 'open');
      this.release = true;
    }
    if (h.won && !this.rake && w.clock - k.since >= 0.66) { hands.play('rake'); this.rake = true; }
    const holding = !show && !h.out && (k.round !== 1 || w.clock - k.since >= 0.28);
    if (holding) this.faces.forEach((face, i) => face.set(h.cards[i]));
    // Leave a narrow strip of felt between the fan and the last row of pips, even sideways.
    const portrait = camera.aspect < 0.8;
    hands.scale.set(portrait ? 1 : 0.89, portrait ? 1 : 0.89, 1);
    hands.position.y = -(portrait ? 0.018 : camera.aspect > 2 ? 0.072 : 0.057) / camera.projectionMatrix.elements[5];
    hands.update(camera, dt, holding, this.peek);
  }
}

/** Two printed boxes on a cloth that are the buttons themselves: a click, a finger or the arrow keys put my stake there. */
import * as THREE from 'three';
import { el } from '../ui/dom';
import type { Tables } from '../render/tables';
import { boxAt, nextBox, type Box } from './boxat';
import { keys, screen } from '../screen';
import { cursor } from './cursor';
import { pin, under } from './pins';

export class Boxes {
  /** The box somebody points at, or -1. */
  over = -1;
  private keyed = false;
  private finger = -1;
  private ready = -1e9;
  private label?: HTMLElement;
  private go: (pick: number) => void = () => {};
  private names: string[] = [];
  private lights: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];

  /** `boxes` lie in the room, `high` above the floor. */
  constructor(private kind: string, private boxes: Box[], private high: () => number) {}
  private get y(): number { return this.high(); }

  get open(): boolean { return performance.now() - this.ready < 300; }
  /** The panel says in every picture that a stake is welcome, what the boxes are called, and what a choice does. */
  offer(names: string[], go: (pick: number) => void): void {
    this.listen();
    this.ready = performance.now();
    this.go = go;
    this.names = names;
    this.tell();
  }
  close(): void {
    this.ready = -1e9;
    this.finger = -1;
    this.keyed = false;
    this.show(-1);
    const canvas = screen.getElementById('view');
    if (canvas) cursor(canvas, this.kind, '');
  }

  /** The next visit has a new canvas, HUD and set of lights. */
  dispose(): void {
    this.close();
    this.go = () => {};
    this.label = undefined;
    this.lights.length = 0;
  }

  private show(pick: number): void { this.over = pick; this.tell(); }
  private tell(): void {
    if (!this.label) return;
    this.label.hidden = this.over < 0 || !this.open;
    if (this.label.hidden) return;
    const { x, z } = this.boxes[this.over];
    if (this.label.textContent !== this.names[this.over]) this.label.textContent = this.names[this.over];
    pin(this.label, x, this.y, z, this.finger < 0 ? 34 : 66);
  }
  private listen(): void {
    if (this.label) return;
    const canvas = screen.getElementById('view')!;
    this.label = el('div', 'aim');
    this.label.setAttribute('aria-live', 'polite');
    screen.getElementById('hud')!.append(this.label);
    const find = (e: PointerEvent) => { const p = under(e.clientX, e.clientY, this.y); this.keyed = false; return p ? boxAt(this.boxes, ...p) : -1; };
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.open || this.finger >= 0 || e.button) return;
      this.show(find(e));
      if (this.over < 0) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.finger = e.pointerId;
      canvas.setPointerCapture?.(e.pointerId);
    }, true);
    canvas.addEventListener('pointermove', (e) => {
      if (!this.open || (this.finger >= 0 ? e.pointerId !== this.finger : e.pointerType !== 'mouse')) return;
      this.show(find(e));
      cursor(canvas, this.kind, this.over < 0 ? '' : 'pointer');
    }, true);
    canvas.addEventListener('pointerleave', () => { if (!this.keyed && this.finger < 0) this.show(-1); });
    // The stake goes down where the finger is lifted. Slide off to think better of it.
    const lift = (e: PointerEvent, counts: boolean) => {
      if (e.pointerId !== this.finger) return;
      const pick = find(e);
      this.finger = -1;
      if (e.pointerType !== 'mouse') this.show(-1);
      if (counts && pick >= 0 && this.open) this.go(pick);
    };
    canvas.addEventListener('pointerup', (e) => lift(e, true), true);
    canvas.addEventListener('pointercancel', (e) => lift(e, false), true);
    keys(this.kind, (code) => {
      if (!this.open) return false;
      if (code.startsWith('Arrow')) {
        (screen.activeElement as HTMLElement | null)?.blur();
        const next = nextBox(this.boxes, this.over, code);
        this.keyed = true;
        this.show(next);
        return true;
      }
      if ((code !== 'Space' && code !== 'Enter') || !this.keyed || this.over < 0) return false;
      this.go(this.over);
      return true;
    });
  }

  /** Once for the scene: a light in each box. */
  build(tables: Tables): void {
    for (const { x, z, w, d } of this.boxes) {
      const light = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      light.visible = false;
      tables.add(light, x, this.y + 0.004, z);
      this.lights.push(light);
    }
  }
  /** Every picture: the boxes breathe while they wait for my stake, and the one under the pointer lights up. */
  frame(now: number): void {
    this.lights.forEach((light, i) => {
      light.visible = this.open;
      light.material.opacity = this.over === i ? 0.3 : 0.045 + 0.045 * Math.sin(now * 3.2 - i * 1.3);
    });
  }
}

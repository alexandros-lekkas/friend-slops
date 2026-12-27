/** The arm of the machine you sit at: take the ball, pull it down and let go. A tap will do too. */
import * as THREE from 'three';
import { cursor } from '../cursor';

/** The ball goes this far round, in radians. */
export const SWING = 1.15;
/** Pull at least this much of the way, or it springs back and nothing happens. */
export const ENOUGH = 0.55;
const FRESH = 250;

export const lever = {
  knob: new THREE.Vector3(),
  /** The machine, or -1. */
  s: -1,
  /** 0 up, 1 all the way down. */
  pull: 0,
  held: false,
  /** This spin was pulled by hand. */
  hand: false,
  /** Where the ball is on the page, how large, and how far it travels. */
  x: 0, y: 0, size: 0, reach: 1,
  /** When the panel last said that the machine takes a bet. */
  ready: 0,
  go: undefined as (() => void) | undefined,
};
/** Whether a pull spins the reels: the ball went far enough, or was just tapped. */
export const spins = (pull: number, moved: number) => pull >= ENOUGH || moved < 6;

const can = () => performance.now() - lever.ready < FRESH;
const over = (e: PointerEvent) => can() && Math.hypot(e.clientX - lever.x, e.clientY - lever.y) < Math.max(34, lever.size * 1.25);

/** Listens to the picture itself, since the arm is part of it. */
export function listen(canvas: HTMLElement): void {
  let from = 0, moved = 0, id = -1;
  canvas.addEventListener('pointerdown', (e) => {
    if (id >= 0 || !over(e)) return;
    [id, from, moved] = [e.pointerId, e.clientY, 0];
    lever.held = true;
    canvas.setPointerCapture?.(id);
    cursor(canvas, 'slots', 'grabbing');
    e.stopImmediatePropagation();
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (id < 0) { cursor(canvas, 'slots', over(e) ? 'grab' : ''); return; }
    if (e.pointerId !== id) return;
    moved = Math.max(moved, Math.abs(e.clientY - from));
    lever.pull = Math.max(0, Math.min(1, (e.clientY - from) / lever.reach));
  });
  const drop = (e: PointerEvent, counts: boolean) => {
    if (e.pointerId !== id) return;
    id = -1;
    lever.held = false;
    cursor(canvas, 'slots', '');
    if (!counts || !can() || !spins(lever.pull, moved)) return;
    lever.hand = lever.pull >= ENOUGH;
    lever.go?.();
  };
  canvas.addEventListener('pointerup', (e) => drop(e, true));
  canvas.addEventListener('pointercancel', (e) => drop(e, false));
}

const at = new THREE.Vector3();
/** Tells the page where the ball is: `up` at rest and `down` at the end of its way. */
export function place(camera: THREE.Camera, up: THREE.Vector3, down: THREE.Vector3, radius: number): void {
  const y = (v: THREE.Vector3) => ((1 - at.copy(v).project(camera).y) / 2) * innerHeight;
  const top = y(up);
  lever.x = ((at.x + 1) / 2) * innerWidth;
  // Below the panel nobody can follow it, so the hand never has to go further than a third of the page.
  lever.reach = Math.max(60, Math.min(innerHeight / 3, y(down) - top));
  const far = at.copy(up).applyMatrix4(camera.matrixWorldInverse).length();
  lever.size = (radius / far) * camera.projectionMatrix.elements[5] * (innerHeight / 2);
  lever.y = top + lever.pull * lever.reach;
}

/** Between the page and the table: where a point of the room is on the page, and what a finger points at. */
import * as THREE from 'three';
import { ground } from '../sim/room';

let eye: THREE.Camera | undefined;
export function unwatch(): void { eye = undefined; }
/** Any mesh that is always drawn tells which camera looks at it. */
export function watch(mesh: THREE.Object3D): void { mesh.onBeforeRender = (_renderer, _scene, camera) => { eye = camera; }; }

const v = new THREE.Vector3(), w = new THREE.Vector3();
/** Where a point of the room is on the page. */
export function onPage(x: number, y: number, z: number): [px: number, py: number] | undefined {
  if (!eye) return;
  // Behind the camera counts as far out on its own side.
  v.set(x, y + ground(x, z), z).applyMatrix4(eye.matrixWorldInverse);
  v.z = Math.min(v.z, -0.1);
  v.applyMatrix4(eye.projectionMatrix);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
}
/** Pins an element of the page above a point of the room. */
export function pin(e: HTMLElement, x: number, y: number, z: number, lift = 0): void {
  const at = onPage(x, y, z);
  if (at) e.style.translate = `clamp(6px, ${at[0]}px - 50%, 100vw - 100% - 6px) max(6px, ${at[1] - lift}px - 100%)`;
}
/** The point under (px, py) on the page at a height above the floor. */
export function under(px: number, py: number, y: number): [x: number, z: number] | undefined {
  if (!eye) return;
  v.set((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2, 0.5).unproject(eye);
  w.setFromMatrixPosition(eye.matrixWorld);
  v.sub(w);
  const s = (y + ground(w.x, w.z) - w.y) / v.y;
  return v.y < 0 ? [w.x + v.x * s, w.z + v.z * s] : undefined;
}

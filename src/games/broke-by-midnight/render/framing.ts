import { screen } from '../screen';
import * as THREE from 'three';
import type { Place } from '../sim/room';

/** Puts everything that has to be seen in boxes. What it returns stays free at the left of the screen, in pixels. */
export type CameraSetup = (shot: {
  x: number; z: number; eye: THREE.Vector3; target: THREE.Vector3; portrait: boolean;
  box(cx: number, cy: number, cz: number, width: number, height: number, depth: number): void;
}) => number | void | { lens: number; glance?: number };

export const feltCamera: CameraSetup = ({ eye, box, x, z }) => {
  eye.set(x + (eye.x - x) * 0.6, 2.34, z + 1.98);
  box(x, 0.92, z - 0.4, 2.36, 0.24, 1.8);
};

export const counterCamera: CameraSetup = ({ eye, target, box, x }) => {
  eye.y = 1.66;
  target.y = 1.48;
  box(x, 1.48, target.z, 1.1, 1.02, 0.24);
};

// Frame the playable part of each machine inside the space between the bank and the controls.
// Bounds are in world units, so a side seat and a centre seat can use the same composition.
export function frameTable(place: Place, eye: THREE.Vector3, setup: CameraSetup, mouse: { x: number; y: number }, glance = mouse) {
  const { x, z } = place;
  const target = new THREE.Vector3(...place.look);
  const points: THREE.Vector3[] = [];
  function box(cx: number, cy: number, cz: number, width: number, height: number, depth: number) {
    for (const i of [-0.5, 0.5]) for (const j of [-0.5, 0.5]) for (const k of [-0.5, 0.5])
      points.push(new THREE.Vector3(cx + width * i, cy + height * j, cz + depth * k));
  }
  const portrait = innerWidth < innerHeight;
  const free = setup({ x, z, target, eye, portrait, box }) || 0;

  const dir = target.sub(eye).normalize();
  const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
  if (typeof free === 'object') {
    // At eye level the player can glance along the rail without recentering on a box.
    dir.addScaledVector(right, glance.x * (free.glance ?? 0.24));
    dir.y -= glance.y * (free.glance ?? 0.24) * 0.32;
    return { dir: dir.normalize(), fov: free.lens, dx: 0, dy: 0 };
  }
  dir.addScaledVector(right, mouse.x * 0.035);
  dir.y -= mouse.y * 0.025;
  dir.normalize();
  right.set(-dir.z, 0, dir.x).normalize();
  const up = right.clone().cross(dir);
  let left = Infinity, top = -Infinity, bottom = Infinity, end = -Infinity;
  for (const pt of points) {
    pt.sub(eye);
    const depth = Math.max(0.25, pt.dot(dir));
    const u = pt.dot(right) / depth, v = pt.dot(up) / depth;
    left = Math.min(left, u); end = Math.max(end, u);
    top = Math.max(top, v); bottom = Math.min(bottom, v);
  }
  const panel = screen.getElementById('panel')?.getBoundingClientRect();
  const side = panel && panel.left > innerWidth * 0.55;
  const width = side ? panel.left : innerWidth;
  const start = (screen.getElementById('bar')?.getBoundingClientRect().bottom || 65) + 10;
  const edge = panel?.height && !side ? panel.top - 10 : innerHeight - 20;
  const focal = Math.min((width - free) * 0.92 / (end - left), Math.max(120, edge - start) * 0.94 / (top - bottom), innerHeight * 1.35);
  return {
    dir, fov: Math.min(112, 360 / Math.PI * Math.atan(innerHeight / (2 * focal))),
    dx: (innerWidth - width - free + focal * (left + end)) / 2,
    dy: (innerHeight - edge - start - focal * (top + bottom)) / 2,
  };
}

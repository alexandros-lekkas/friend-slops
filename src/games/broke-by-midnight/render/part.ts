/** Plants, lamps and ornaments that make way when they sit in front of the walking camera. */
import * as THREE from 'three';
import { Kit } from '../party/kit';

export const HIDEABLE = 'hideable';

export function part(root: THREE.Object3D, x: number, y: number, z: number, build: (k: Kit) => void, ry = 0): THREE.Group {
  const kit = new Kit();
  kit.from(0, 0, 0);
  build(kit);
  const group = kit.build(false);
  group.position.set(x, y, z);
  group.rotation.y = ry;
  group.name = HIDEABLE;
  group.userData.fade = 1;
  root.add(group);
  return group;
}

const mats = (mesh: THREE.Mesh) => Array.isArray(mesh.material) ? mesh.material : [mesh.material];
const faded = new WeakSet<THREE.Object3D>();

export function readyFade(group: THREE.Object3D): void {
  if (faded.has(group)) return;
  faded.add(group);
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = mats(obj).map((m) => {
      const copy = m.clone();
      copy.transparent = true;
      return copy;
    });
    if ((obj.material as THREE.Material[]).length === 1) obj.material = (obj.material as THREE.Material[])[0];
  });
}

export function fadeTo(group: THREE.Object3D, want: number, dt: number): void {
  const now = group.userData.fade ?? 1;
  const next = now + (want - now) * (1 - Math.exp(-8 * dt));
  group.userData.fade = next;
  group.visible = next > 0.02;
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (const m of mats(obj)) {
      m.transparent = next < 0.98;
      m.opacity = next;
      m.depthWrite = next > 0.95;
    }
  });
}

export function inWay(at: THREE.Vector3, cam: THREE.Vector3, player: THREE.Vector3, radius: number, box?: THREE.Box3): boolean {
  if (box) {
    const near = box.clampPoint(cam, new THREE.Vector3());
    if (near.distanceTo(cam) < 0.6) return true;
    at = box.getCenter(new THREE.Vector3());
  } else if (at.distanceTo(cam) < 0.6 + radius) return true;
  const span = player.clone().sub(cam);
  const long = span.lengthSq() || 1;
  const t = THREE.MathUtils.clamp(at.clone().sub(cam).dot(span) / long, 0, 1);
  const on = cam.clone().addScaledVector(span, t);
  if (box) return box.distanceToPoint(on) < 0.55 && t < 0.92;
  return on.distanceTo(at) < 0.55 + radius && t < 0.92;
}

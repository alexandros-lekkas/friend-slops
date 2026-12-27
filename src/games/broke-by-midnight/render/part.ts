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
/** What a thing is made of, and the glassy copy that stands in while it fades. */
const pairs = new WeakMap<THREE.Mesh, { solid: THREE.Material | THREE.Material[]; glassy: THREE.Material | THREE.Material[] }>();
const glassy = (m: THREE.Material): THREE.Material => {
  const copy = m.clone();
  // clone() leaves the shader hooks and switches behind, and with them the look of skin, hair and cloth.
  copy.defines = m.defines && { ...m.defines };
  copy.onBeforeCompile = m.onBeforeCompile;
  copy.customProgramCacheKey = m.customProgramCacheKey;
  copy.transparent = true;
  return copy;
};

export function fadeTo(group: THREE.Object3D, want: number, dt: number): void {
  const now = group.userData.fade ?? 1;
  const next = now + (want - now) * (1 - Math.exp(-8 * dt));
  if (now === 1 && next === 1) return;
  group.userData.fade = next > 0.995 ? 1 : next;
  group.visible = next > 0.02;
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    let pair = pairs.get(obj);
    if (next >= 0.98) {
      if (pair && obj.material === pair.glassy) obj.material = pair.solid;
      return;
    }
    if (!pair) pairs.set(obj, pair = { solid: obj.material, glassy: Array.isArray(obj.material) ? obj.material.map(glassy) : glassy(obj.material) });
    obj.material = pair.glassy;
    for (const m of mats(obj)) {
      m.opacity = next;
      m.depthWrite = next > 0.95;
    }
  });
}

/** `near`: how close to the camera anything fades. Whoever walks sees nobody's hat fill the picture. */
export const WALKING = 1.2, SITTING = 0.6;
export function inWay(at: THREE.Vector3, cam: THREE.Vector3, player: THREE.Vector3, radius: number, box?: THREE.Box3, near = 0.6): boolean {
  if (box) {
    if (box.distanceToPoint(cam) < near) return true;
    at = box.getCenter(new THREE.Vector3());
  } else if (new THREE.Vector3(at.x, THREE.MathUtils.clamp(cam.y, at.y, at.y + 1.7), at.z).distanceTo(cam) < near + radius) return true;
  const span = player.clone().sub(cam);
  const long = span.lengthSq() || 1;
  const t = THREE.MathUtils.clamp(at.clone().sub(cam).dot(span) / long, 0, 1);
  const on = cam.clone().addScaledVector(span, t);
  if (box) return box.distanceToPoint(on) < 0.55 && t < 0.92;
  return on.distanceTo(at) < 0.55 + radius && t < 0.92;
}

/** Nothing stands between you and the camera: solid things keep it nearer, and loose things and people fade while they are in the way. */
import * as THREE from 'three';

/** Whether something solid comes nearer than `pad` to this spot. */
export type Inside = (x: number, z: number, pad: number) => boolean;
/** The camera stays this far out of walls, doors, curtains and large furniture. */
const SKIN = 0.4;

/** How far a ray going backwards gets before it meets something solid. */
export const clearTo = (inside: Inside) => (x: number, z: number, yaw: number, limit: number): number => {
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
  for (let far = 0.05; far < limit; far += 0.05) {
    if (inside(x + dx * far, z + dz * far, SKIN)) return Math.max(0, far - 0.05);
  }
  return limit;
};

/** Last step, as Hungry Totem’s camera: bring the eye back toward the player until it is out of anything solid. */
export function freeCamera(cam: { x: number; y: number; z: number }, from: { x: number; z: number }, inside: Inside): void {
  if (!inside(cam.x, cam.z, SKIN)) return;
  const goal = inside(from.x, from.z, SKIN) ? { x: 0, z: 0 } : from;
  const dx = cam.x - goal.x, dz = cam.z - goal.z;
  for (let k = 1; k >= 0; k -= 0.05) {
    const x = goal.x + dx * k, z = goal.z + dz * k;
    if (!inside(x, z, SKIN)) {
      cam.x = x;
      cam.z = z;
      return;
    }
  }
  cam.x = goal.x;
  cam.z = goal.z;
}

type Look = THREE.Mesh['material'];
interface Pair { solid: Look; glassy: Look; /** The solid ones as they were copied. */ versions: number[] }
/** What a thing is made of, and the glassy copy that stands in while it fades. */
const pairs = new WeakMap<THREE.Object3D, Pair>();
const list = (look: Look): THREE.Material[] => Array.isArray(look) ? look : [look];
const finish = (copy: THREE.Material, m: THREE.Material): THREE.Material => {
  // clone() leaves the shader hooks and their switches behind, and with them the look of skin, hair and cloth.
  if (m.defines) copy.defines = { ...m.defines };
  copy.onBeforeCompile = m.onBeforeCompile;
  copy.customProgramCacheKey = m.customProgramCacheKey;
  copy.transparent = true;
  return copy;
};
const glassy = (m: THREE.Material): THREE.Material => finish(m.clone(), m);
/** The pair of a mesh, made anew when somebody has given it another material meanwhile. */
function pairOf(mesh: THREE.Mesh): Pair {
  let pair = pairs.get(mesh);
  const { material: worn } = mesh;
  if (!pair || (worn !== pair.solid && worn !== pair.glassy)) {
    pairs.set(mesh, pair = { solid: worn, glassy: Array.isArray(worn) ? worn.map(glassy) : glassy(worn), versions: list(worn).map((m) => m.version) });
  }
  return pair;
}
/** Colours and pictures may have changed since the copy was made. A shader of its own keeps its values where the card already looks for them. */
function renew({ solid, glassy, versions }: Pair): void {
  const copies = list(glassy);
  list(solid).forEach((m, i) => {
    if (!(m as THREE.ShaderMaterial).isShaderMaterial) finish(copies[i].copy(m), m);
    if (versions[i] !== m.version) copies[i].needsUpdate = true;
    versions[i] = m.version;
  });
}
/** This may fade later. warm() then gets its glassy look ready too, and nobody waits for it in the middle of a round. */
export function mayFade(group: THREE.Object3D): void {
  group.traverse((o) => { if (o instanceof THREE.Mesh) pairOf(o); });
}
/** The look of a pair that a mesh does not wear now. */
export function otherLook(o: THREE.Object3D): Look | undefined {
  const pair = pairs.get(o), worn = (o as THREE.Mesh).material;
  return pair && (worn === pair.solid ? pair.glassy : worn === pair.glassy ? pair.solid : undefined);
}

export function fadeTo(group: THREE.Object3D, want: number, dt: number): void {
  const now = group.userData.fade ?? 1;
  const next = now + (want - now) * (1 - Math.exp(-8 * dt));
  if (now === 1 && next === 1) return;
  group.userData.fade = next > 0.995 ? 1 : next;
  group.visible = next > 0.02;
  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (next >= 0.98) {
      const pair = pairs.get(obj);
      if (pair && obj.material === pair.glassy) obj.material = pair.solid;
      return;
    }
    const pair = pairOf(obj);
    if (obj.material !== pair.glassy) renew(pair);
    obj.material = pair.glassy;
    for (const m of list(obj.material)) {
      m.opacity = next;
      m.depthWrite = next > 0.95;
    }
  });
}

/** Nearer than `near` to the camera, or between it and the player. `tall`: how high the thing reaches above its spot. */
export function inWay(at: THREE.Vector3, cam: THREE.Vector3, player: THREE.Vector3, radius: number, box?: THREE.Box3, near = 0.6, tall = 0): boolean {
  if (box) {
    if (box.distanceToPoint(cam) < near) return true;
    at = box.getCenter(new THREE.Vector3());
  } else if (Math.hypot(cam.x - at.x, cam.y - THREE.MathUtils.clamp(cam.y, at.y, at.y + tall), cam.z - at.z) < near + radius) return true;
  const span = player.clone().sub(cam);
  const long = span.lengthSq() || 1;
  const t = THREE.MathUtils.clamp(at.clone().sub(cam).dot(span) / long, 0, 1);
  const on = cam.clone().addScaledVector(span, t);
  if (box) return box.distanceToPoint(on) < 0.55 && t < 0.92;
  return on.distanceTo(at) < 0.55 + radius && t < 0.92;
}

const [RAY, WAY, ASIDE, BOX] = [new THREE.Raycaster(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Box3()];
/** Whether a thing really hides the player: a palm by its trunk, not by the air below its leaves. */
export function hides(thing: THREE.Object3D, cam: THREE.Vector3, player: THREE.Vector3): boolean {
  WAY.subVectors(cam, player);
  RAY.far = WAY.length() + 0.3;
  WAY.normalize();
  ASIDE.set(WAY.z, 0, -WAY.x).multiplyScalar(0.3);
  BOX.setFromObject(thing);
  for (const side of [0, -1, 1]) {
    RAY.set(player, WAY);
    RAY.ray.origin.addScaledVector(ASIDE, side);
    if (RAY.ray.intersectsBox(BOX) && RAY.intersectObject(thing).length) return true;
  }
  return false;
}

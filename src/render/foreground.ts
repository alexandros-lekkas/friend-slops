import * as THREE from 'three';

/** So near to your own lantern a thing would shine like noon in a dark wood: it gives back only this much of the light. */
export const NEAR_LIGHT = 0.4;
/** Paints one thing darker, not its likes: it gets its own copy of its materials, and its old ones back at 1. */
export function shade(thing: THREE.Object3D, light: number): void {
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const own = o.userData as { full?: THREE.MeshStandardMaterial; dim?: THREE.MeshStandardMaterial };
    if (light >= 1) { if (own.full) o.material = own.full; return; }
    if (o.material !== own.dim) {
      if (!(o.material instanceof THREE.MeshStandardMaterial) || o.material.transparent) return;
      if (own.full !== o.material) {
        own.dim?.dispose();
        const { onBeforeCompile, customProgramCacheKey } = own.full = o.material;
        own.dim = Object.assign(own.full.clone(), { onBeforeCompile, customProgramCacheKey });
      }
      o.material = own.dim!;
    }
    own.dim!.color.copy(own.full!.color).multiplyScalar(light);
  });
}

/** Draws a thing in front of the whole world, so what you hold never sticks into a wall. It keeps its light and shape. */
export function inFront(thing: THREE.Object3D, on: boolean, light = 1): void {
  if (!!thing.userData.inFront === on) return;
  thing.userData.inFront = on;
  if (on ? light < 1 : !thing.userData.leaving) shade(thing, on ? light : 1);
  thing.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const gl = (r: THREE.WebGLRenderer) => r.getContext();
    if (o.userData.asMade === undefined) o.userData.asMade = [o.onBeforeRender, o.onAfterRender, o.frustumCulled];
    const [before, after, culled] = o.userData.asMade as [typeof o.onBeforeRender, typeof o.onAfterRender, boolean];
    o.frustumCulled = on ? false : culled;
    o.onBeforeRender = !on ? before : (...a) => { before.apply(o, a); gl(a[0]).depthRange(0, 0.02); };
    o.onAfterRender = !on ? after : (...a) => { after.apply(o, a); gl(a[0]).depthRange(0, 1); };
  });
}

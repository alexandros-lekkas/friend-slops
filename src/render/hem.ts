import type { Object3D } from 'three';

/** Leave room for both legs inside a single hem. The lap already follows the
 * thighs, so only open the folds once the feet outgrow the resting width. */
export function spreadHem(hem: Object3D, depth: number, ax: number, bx: number, az: number, bz: number): void {
  const stride = Math.abs(az - bz);
  hem.scale.x *= 1 + Math.max(0, Math.abs(ax - bx) - 0.24) * 1.7;
  hem.scale.z *= Math.max(1, (0.2 + Math.max(0, stride - 0.18) * 0.68) / depth);
  hem.position.x += (ax + bx) * 0.45;
  // At a run the trailing heel lifts into the narrower part of the skirt.
  hem.position.z += (az + bz) * 0.45 - Math.max(0, stride - 0.36) * 0.23;
}

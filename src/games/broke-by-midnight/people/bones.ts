/** The cast joints, plus a wrist and knuckles on each side for handling the chips. */
import type { Frame } from '../../../render/dress';
import type { V } from '../../../render/sculpt';
import { ALL_BONES as CAST } from '../../../render/weights';
export { ARM, CHEST, FOOT, FORE, HEAD, HIPS, SHIN, THIGH } from '../../../render/mould';
export { HALF, HAIR, PACK, SKIRT } from '../../../render/weights';

export const HAND = CAST;
export const FINGERS = HAND + 2;
export const ALL_BONES = FINGERS + 2;

/** Which way a hanging hand points, where it bends at the wrist, and where the fingers bend. */
export function handOf(f: Frame): [reach: number[], wrist: V, knuckle: V] {
  const d = [0, 1, 2].map((i) => f.hand[i] - f.elbow[i]);
  const long = Math.hypot(...d);
  const reach = d.map((v) => v / long);
  const k = f.neck / 1.2;
  const at = (far: number): V => [f.hand[0] + reach[0] * far * k, f.hand[1] + reach[1] * far * k, f.hand[2] + reach[2] * far * k];
  return [reach, at(-0.066), at(0.036)];
}

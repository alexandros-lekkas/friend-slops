/** The bones of a person. Left (+x) comes before right. rig.ts hangs them on each other, weights.ts decides what each one moves. */
import type { Frame } from '../../../render/dress';
import type { V } from '../../../render/sculpt';

export const HIPS = 0;
export const CHEST = 1;
export const HEAD = 2;
export const ARM = 3;
export const FORE = 5;
export const THIGH = 7;
export const SHIN = 9;
export const FOOT = 11;
/** Cloth below the waist, hair with hats, and what hangs from the neck. */
export const SKIRT = 13;
export const HAIR = 14;
export const TIE = 15;
/** Shoulders, elbows, hips and knees: each turns half as far as the bone below it, which keeps them round. */
export const HALF = 16;
export const HAND = 24;
/** Four fingers together. */
export const FINGERS = 26;
export const ALL_BONES = 28;
/** What each half bone stands between. */
export const BETWEEN = [[CHEST, ARM], [CHEST, ARM + 1], [ARM, FORE], [ARM + 1, FORE + 1], [HIPS, THIGH], [HIPS, THIGH + 1], [THIGH, SHIN], [THIGH + 1, SHIN + 1]];

/** Which way a hanging hand points, where it bends at the wrist, and where the fingers bend. */
export function handOf(f: Frame): [reach: number[], wrist: V, knuckle: V] {
  const d = [0, 1, 2].map((i) => f.hand[i] - f.elbow[i]);
  const long = Math.hypot(...d);
  const reach = d.map((v) => v / long);
  const k = f.neck / 1.2;
  const at = (far: number): V => [f.hand[0] + reach[0] * far * k, f.hand[1] + reach[1] * far * k, f.hand[2] + reach[2] * far * k];
  return [reach, at(-0.066), at(0.036)];
}

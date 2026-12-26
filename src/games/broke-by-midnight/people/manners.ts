/** How each of them carries themselves. Everything is a share of the plain walk in steps.ts and motion.ts, or added to it. */
import { mannerOf } from '../../../render/manners';
import { personNumber } from '../../../people';

export interface Manner {
  /** Length and lift of a step, how much the body goes up and down, sways and twists. */
  stride: number; lift: number; bounce: number; sway: number; twist: number;
  /** Swing of the arms, how far they hang off the body, how much the elbows bend. */
  arms: number; spread: number; elbow: number;
  /** Bent back, chest out below zero. */
  hunch: number;
  /** Feet on one line at 0, wide above 1. */
  wide: number;
  /** Metres their hand is thicker than a small one. */
  palm: number;
  /** Which way of being glad and of being sorry (luck.ts). */
  glad: 0 | 1 | 2 | 3 | 4 | 5; sorry: 0 | 1 | 2;
}
const PLAIN: Manner = { stride: 1, lift: 1, bounce: 1, sway: 1, twist: 1, arms: 1, spread: 0, elbow: 1, hunch: 0, wide: 1, palm: 0.02, glad: 0, sorry: 0 };

/** Keep a friend's posture, stride and energy when they come through the gate. */
export function manner(key: string): Manner {
  const { big, quick, high, stoop, legs, free } = mannerOf(key);
  const look = personNumber(key);
  return {
    ...PLAIN, stride: 0.6 + 0.4 * big, lift: high, bounce: quick, sway: legs === 'roll' ? 1.6 : big,
    twist: big, arms: big, spread: free === 'flex' ? 0.19 : 0.06, hunch: stoop * 0.65,
    glad: ([4, 3, 2, 5, 0, 1] as const)[look % 6], sorry: ([0, 2, 1] as const)[look % 3],
  };
}

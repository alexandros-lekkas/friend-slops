/** How each of them carries themselves. Everything is a share of the plain walk in steps.ts and motion.ts, or added to it. */
import type { Key } from './outfits';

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

export const MANNERS: Record<Key, Manner> = {
  // The strongman rolls from side to side, chest first, arms that do not fit beside him.
  0: { ...PLAIN, stride: 1.04, bounce: 1.1, sway: 2.1, twist: 1.35, arms: 0.8, spread: 0.2, elbow: 1.15, hunch: -0.08, wide: 1.25, palm: 0.05, glad: 3, sorry: 2 },
  // The singer has a stage under her: hips, and one foot before the other.
  1: { ...PLAIN, stride: 0.94, bounce: 0.7, sway: 1.7, twist: 1.9, arms: 0.62, spread: 0.1, elbow: 0.8, hunch: -0.06, wide: 0.45, palm: 0, glad: 5, sorry: 0 },
  // The old card player shuffles: short, quick, bent.
  2: { ...PLAIN, stride: 0.76, lift: 0.55, bounce: 0.6, sway: 1.3, twist: 0.6, arms: 0.55, spread: 0.06, elbow: 1.5, hunch: 0.15, wide: 1.2, glad: 0, sorry: 1 },
  // The gambler has all night.
  3: { ...PLAIN, stride: 1.12, lift: 0.85, bounce: 1.25, sway: 1.1, twist: 1.2, arms: 1.15, elbow: 0.6, hunch: 0.09, wide: 0.9, glad: 1, sorry: 1 },
  // The countess glides.
  4: { ...PLAIN, stride: 0.86, lift: 0.7, bounce: 0.4, sway: 0.6, twist: 0.5, arms: 0.45, spread: 0.12, elbow: 1.4, hunch: -0.1, wide: 0.7, glad: 2, sorry: 0 },
  // The runner is always about to run.
  5: { ...PLAIN, stride: 1.02, lift: 1.25, bounce: 1.6, twist: 1.1, arms: 1.25, elbow: 1.45, hunch: 0.02, glad: 4, sorry: 2 },
  dealer: PLAIN, dealer2: PLAIN, pawn: PLAIN, boss: { ...PLAIN, sway: 1.6, arms: 0.7, spread: 0.2, hunch: 0.04 },
};

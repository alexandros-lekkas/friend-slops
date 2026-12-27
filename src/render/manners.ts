import { PEOPLE, personNumber } from '../people';
/**
 * Everybody makes the same gestures, each in their own way. It hangs on the body and on nothing else: whoever borrows a
 * face (sim/gimmick.ts) moves like its owner, and no browser is told more than it can see.
 */
export interface Manner {
  walk: {
    /** Multipliers on the shared walk and run. */
    tempo: number; bounce: number; width: number; swing: number; sway: number;
    /** Radians forward at the chest, at the elbow, out from the side, over a shoulder and at the neck. */
    lean: number; bend: number; flare: number; roll: number; nod: number;
  };
  /** How far arms and hips swing, and how high a hand is raised. */
  big: number;
  high: number;
  /** How fast they repeat it, and how many times an arm goes round for `come`. */
  quick: number;
  rounds: number;
  /** The back: bent forward, or (less than nothing) chest out. */
  stoop: number;
  /** Where the hands settle while waiting. */
  rest?: 'hip' | 'hips' | 'pockets' | 'back' | 'pouch' | 'strap' | 'bag';
  /** What the other hand does meanwhile. */
  free: '' | 'run' | 'flex' | 'hat' | 'hip' | 'elbow' | 'back' | 'both' | 'pocket';
  /** What the legs do: run on the spot, jump, roll like a deck, or bob in the knees. */
  legs: '' | 'run' | 'jump' | 'roll' | 'bob';
  /** Counts of the music for each pose of the dance. */
  counts: 1 | 2;
}
const PLAIN: Manner = {
  walk: { tempo: 1, bounce: 1, width: 1, swing: 1, lean: 0, sway: 1, bend: 0, flare: 0, roll: 0, nod: 0 },
  big: 1, high: 1, quick: 1, rounds: 3, stoop: 0, free: '', legs: '', counts: 1,
};
/** By the name of the body. Killers have none of these: theirs are slow enough as they are. */
export const mannerOf = (body: string): Manner => ({ ...PLAIN, ...PEOPLE[personNumber(body)]?.manner });

/** When somebody says something with an emote: from and to in seconds after it begins, and how wide the mouth goes. */
type Word = readonly [number, number, number];
/** The middle of each round of the arm in `come`. */
const calls = (rounds: number): Word[] => Array.from({ length: rounds }, (_, i) => 0.23 + (1.89 * (i + 0.5)) / rounds).map((at, i) => [at, at + 0.2, i ? 0.7 : 1]);
/** A voice for the emotes can start on the same times. Shushing and shivering go through closed lips, and a dance has its own face. */
export function words(body: string, emote: number): readonly Word[] {
  if (Number.isNaN(personNumber(body))) return [];
  if (emote === 10) return [[0.28, 0.6, 1], [0.67, 0.92, 0.9], [1.05, 1.31, 1], [1.7, 2.05, 0.85]];
  if (emote === 1) return [[0.3, 0.62, 1]];
  if (emote === 2) return [[0.28, 0.5, 0.9], [1.42, 1.6, 0.6]];
  if (emote === 3) return CALLS[mannerOf(body).rounds] ??= calls(mannerOf(body).rounds);
  if (emote === 5) return [[0.7, 0.85, 0.5], [1.2, 1.4, 0.6]];
  if (emote === 7) return [[0.6, 1, 0.7]];
  return [];
}
const CALLS: Word[][] = [];
/** How far open the mouth is for it, `t` seconds in. */
export const speaks = (body: string, emote: number, t: number): number => { for (const [from, to, much] of words(body, emote)) if (t >= from && t < to) return much; return 0; };

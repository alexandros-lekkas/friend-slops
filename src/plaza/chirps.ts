/** How the star talks: one quick, high syllable for a letter, so it gabbles along with the words as they are written. */
import { line, sing, type Vowel } from '../audio/dsp';
import type { Recipe } from '../audio/bank';

const VOWELS: Vowel[] = ['a', 'e', 'i', 'o', 'u'];
const LONG = 0.078;
export const CHIRPS: Record<string, Recipe> = Object.fromEntries(VOWELS.map((v): [string, Recipe] => [`chirp-${v}`, {
  lufs: -25, takes: 3, all: true,
  // Each opens from other lips: m, w and y.
  make: (rng, k) => sing({
    rng, seconds: LONG, size: 1.42, breath: 0.07, rough: 0.12,
    pitch: line([0, 450], [0.022, 520], [LONG, 480]),
    mouth: [[0, (['m', 'u', 'i'] as Vowel[])[k % 3]], [0.018, v], [0.056, v], [LONG, 'm']],
    loud: line([0, 0], [0.008, 1], [0.05, 0.85], [LONG, 0]),
  }),
}]));

/** The sound for a letter, and nothing for a space or a stop. */
export function chirpOf(letter: string): { name: string; take: number } | undefined {
  const n = letter.toLowerCase().charCodeAt(0) - 97;
  if (!(n >= 0 && n < 26)) return undefined;
  const v = VOWELS.indexOf(letter.toLowerCase() as Vowel);
  return { name: `chirp-${VOWELS[v < 0 ? n % 5 : v]}`, take: n % 3 };
}

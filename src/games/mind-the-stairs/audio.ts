import type { Recipe } from '../../audio/bank';
import { blank, midi, mix, strike } from '../../audio/dsp';

/** Loose, slightly detuned strings struck by the piano's own lid. */
export const MOVING: Record<string, Recipe> = {
  'moving-piano': {
    lufs: -21, takes: 3,
    make(_rng, take) {
      const wave = blank(1.25);
      for (const [i, note] of [43 + take, 55, 61 + take, 72].entries()) {
        const f = midi(note);
        mix(wave, strike([[f, 0.7, 1.0], [f * 1.004, 0.4, 0.8], [f * 2.003, 0.35, 0.5], [f * 3.008, 0.12, 0.28]], 1.18, 0.001), i * 0.009, 0.35);
      }
      return wave;
    },
  },
};

import type { Sound } from '../../audio';
import { STOPS } from './rules';

export function reels(sound: Sound, v: number) {
  for (let i = 0; i < 20; i++) sound.tone(300 + (i % 4) * 90, 0.05, 0.035 * v, { type: 'square', at: 0.1 + i * 0.1 });
  for (const at of STOPS) {
    sound.hiss(0.035, 0.24 * v, 1800, { at, to: 480 });
    sound.tone(235, 0.09, 0.25 * v, { at, type: 'triangle', to: 82 });
  }
}

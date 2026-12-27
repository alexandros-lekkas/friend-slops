import type { Sound } from '../../audio';
import { PRESS } from './rules';

export function press(sound: Sound, v: number) {
  sound.tone(1850, 0.18, 0.13 * v, { at: 0.34, to: 1500 });
  sound.hiss(0.65, 0.22 * v, 600, { at: 0.45, to: 1550 });
  sound.tone(68, 0.65, 0.14 * v, { type: 'triangle', at: 0.45, to: 156 });
  sound.tone(190, 0.21, 0.22 * v, { at: PRESS, to: 46 });
  sound.hiss(0.1, 0.28 * v, 2200, { at: PRESS });
}

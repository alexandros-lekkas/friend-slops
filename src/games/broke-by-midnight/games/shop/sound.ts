import type { Sound } from '../../audio';

export function buy(sound: Sound, v: number) {
  sound.tone(1200, 0.1, 0.13 * v, { type: 'square' });
  sound.tone(1600, 0.35, 0.13 * v, { at: 0.09 });
}

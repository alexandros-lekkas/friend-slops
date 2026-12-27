import type { Sound } from '../../audio';

export function safe(sound: Sound, v: number) {
  sound.tone(880, 0.12, 0.13 * v);
  sound.tone(1320, 0.16, 0.1 * v, { at: 0.06 });
}

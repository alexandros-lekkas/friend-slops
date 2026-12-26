import type { Sound } from '../../audio';

export function plate(sound: Sound, v: number) {
  sound.tone(2100, 0.3, 0.13 * v);
  sound.tone(3170, 0.22, 0.07 * v);
}

export function scrub(sound: Sound) {
  sound.hiss(0.08, 0.2, 3000 + Math.random() * 1500);
}

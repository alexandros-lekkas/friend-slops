import type { Sound } from '../../audio';

export function flip(sound: Sound, v: number) {
  sound.hiss(0.12, 0.25 * v, 2900, { to: 1150, at: 1.1 });
  sound.hiss(0.07, 0.4 * v, 700, { to: 260, at: 1.93 });
  sound.tone(740, 0.15, 0.09 * v, { type: 'triangle', at: 1.96 });
}

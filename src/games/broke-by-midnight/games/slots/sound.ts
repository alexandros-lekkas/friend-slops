import type { Sound } from '../../audio';

export function reels(sound: Sound, v: number) {
  for (let i = 0; i < 20; i++) sound.tone(300 + (i % 4) * 90, 0.05, 0.035 * v, { type: 'square', at: 0.1 + i * 0.1 });
}

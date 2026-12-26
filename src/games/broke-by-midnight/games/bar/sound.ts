import type { Sound } from '../../audio';

export function toast(sound: Sound, volume: number): void {
  for (const [at, pitch] of [[0.14, 1820], [0.17, 1955]]) {
    sound.tone(pitch, 0.38, 0.09 * volume, { at });
    sound.tone(3940, 0.14, 0.035 * volume, { at });
  }
}

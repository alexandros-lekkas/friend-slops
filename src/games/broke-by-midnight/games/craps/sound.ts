import type { Sound } from '../../audio';
import { HITS, LATE } from './dice';

/** A rattle in the hand, then every time a die touches the cloth or the wall. */
export function roll(sound: Sound, v: number) {
  for (const at of [0, 0.055, 0.11]) sound.hiss(0.035, 0.1 * v, 2100, { at, to: 1200 });
  HITS.forEach((at, k) => { for (const late of [0, LATE]) sound.hiss(0.05, [0.26, 0.24, 0.17, 0.11, 0.15][k] * v, k === 1 ? 900 : 1300, { at: at + late, to: 480 }); });
}

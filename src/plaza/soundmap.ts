/** The same ground as the walkers and the same paths as the grass. No renderer needed. */
import { FALLS, GATES, LADDER, PAD, ROCKS, TREES, ground, land, padOf, soil, terraceAt, type Gate } from './layout';

export type Surface = 'stone' | 'dirt' | 'grass' | 'planks' | 'water';
type Source = { at: [number, number]; near: number; far: number; sound: 'falls' | 'treehouse' | 'totem' | 'midnight' | 'hammer' };
export interface SoundMap {
  surface(x: number, z: number): Surface;
  sources: Source[];
  trees: number[][];
}

const doors: Record<string, Source['sound']> = { 'hungry-totem': 'totem', 'broke-by-midnight': 'midnight' };
export function gateSources(gates: readonly Gate[]): Source[] {
  return gates.flatMap((gate): Source[] => {
    const sound = doors[gate.game];
    return sound ? [{ at: padOf(gate), near: PAD, far: 6, sound }] : [];
  });
}

export const SOUNDMAP: SoundMap = {
  surface(x, z) {
    const floor = soil(x, z);
    if (floor) return floor === 'grass' ? 'grass' : 'dirt';
    const height = ground(x, z);
    if (height <= 0) return 'water';
    if (height !== land(x, z)) {
      if (terraceAt(x, z) || ROCKS.some((r) => r.top === height && Math.hypot(x - r.x, z - r.z) <= r.r)) return 'stone';
      return 'planks'; // Bridges, log seats, ladder and treehouse.
    }
    return 'dirt'; // Damp sand just above the waterline.
  },
  trees: TREES,
  sources: [
    { at: FALLS, near: 3, far: 20, sound: 'falls' },
    { at: [LADDER.x, LADDER.z - LADDER.run * LADDER.steps], near: 2, far: 5, sound: 'treehouse' },
    ...gateSources(GATES),
  ],
};

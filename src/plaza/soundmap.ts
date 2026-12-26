/** All the geography the sound needs. A new park can supply its own surface lookup and move or repeat any source. */
import { FLOOR, GATES, PAD, RADIUS, padOf } from './layout';

export type Surface = 'stone' | 'grass' | 'planks' | 'water';
type Source = { at: [number, number]; near: number; far: number; sound: 'fountain' | 'jungle' | 'midnight' | 'hammer' };
export interface SoundMap {
  surface(x: number, z: number): Surface;
  sources: Source[];
}

// A game without an entry is quiet. A building site can add a hammer source without needing a gate.
const doors: Record<string, Source['sound']> = { 'hungry-totem': 'jungle', 'broke-by-midnight': 'midnight' };
const ways = GATES.map((g) => ({ gate: g, sin: Math.sin(g.turn), cos: Math.cos(g.turn), pad: padOf(g) }));
export const SOUNDMAP: SoundMap = {
  surface(x, z) {
    const r = Math.hypot(x, z);
    // The painted drum, the paving around it and the path from the arrival point.
    if (r < FLOOR - 0.9) return 'planks';
    if (r < FLOOR + 1.35 || r >= RADIUS - 0.75 || (z > 0 && Math.abs(x) < 1.5)) return 'stone';
    for (const { sin, cos, pad } of ways) {
      if (Math.hypot(x - pad[0], z - pad[1]) < PAD) return 'planks';
      if (x * sin - z * cos > 0 && Math.abs(x * cos + z * sin) < 1.62) return 'stone';
    }
    return 'grass';
  },
  sources: [
    { at: [0, 0], near: 3.25, far: FLOOR + 5, sound: 'fountain' },
    ...ways.flatMap(({ gate, pad }): Source[] => {
      const sound = doors[gate.game];
      return sound ? [{ at: pad, near: PAD, far: 9, sound }] : [];
    }),
  ],
};

/** All the geography the sound needs. A new park can supply its own surface lookup and move or repeat any source. */
import { FLOOR, GATES, PAD, PLINTH, RADIUS, padOf } from './layout';

export type Surface = 'stone' | 'grass' | 'planks' | 'water';
export interface SoundMap {
  surface(x: number, z: number): Surface;
  sources: { at: [number, number]; near: number; far: number; sound: 'fountain' | 'jungle' | 'midnight' | 'hammer' }[];
}

const ways = GATES.map((g) => ({ gate: g, sin: Math.sin(g.turn), cos: Math.cos(g.turn), pad: padOf(g) }));
export const SOUNDMAP: SoundMap = {
  surface(x, z) {
    const r = Math.hypot(x, z);
    // The painted drum, the paving around it and the path from the arrival point.
    if (r < FLOOR - 0.9) return 'planks';
    if (r < FLOOR + 1.35 || r >= RADIUS - 0.75 || (z > 0 && Math.abs(x) < 1.5)) return 'stone';
    for (const { gate, sin, cos, pad } of ways) {
      if (gate.game && Math.hypot(x - pad[0], z - pad[1]) < PAD) return 'planks';
      if (x * sin - z * cos > 0 && Math.abs(x * cos + z * sin) < 1.62) return 'stone';
    }
    return 'grass';
  },
  sources: [
    { at: [0, 0], near: PLINTH + 0.65, far: FLOOR + 5, sound: 'fountain' },
    ...ways.map(({ gate, pad }, i): SoundMap['sources'][number] => ({
      at: pad, near: PAD, far: 9, sound: gate.game === 'hungry-totem' ? 'jungle' : i === 1 ? 'midnight' : 'hammer',
    })),
  ],
};

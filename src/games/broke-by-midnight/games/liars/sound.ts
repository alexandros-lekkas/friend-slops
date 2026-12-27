import type { Sound } from '../../audio';
import type { Table } from '../../sim/world';

export function rattle(sound: Sound, t: Table) {
  if (t.phase === 'run' && !t.liars?.bid) {
    for (let i = 0; i < 19; i++) {
      const at = i * 0.037 + (i % 3) * 0.007;
      sound.hiss(0.04, 0.18, 1900 + i % 4 * 490, { at });
      sound.tone(470 + (i * 193) % 310, 0.043, 0.14, { at, type: 'triangle', to: 205 });
    }
  } else if (t.phase === 'deal') {
    for (const at of [0, 0.16]) sound.tone(160, 0.26, 0.3, { at, to: 56 });
    sound.hiss(0.28, 0.25, 800, { at: 0.57, to: 4400 });
  } else if (t.phase === 'run') sound.tone(530, 0.1, 0.12, { to: 216, type: 'triangle' });
}

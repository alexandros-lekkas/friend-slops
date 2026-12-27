import type { Sound } from '../../audio';
import type { Table } from '../../sim/world';

export function shuffle(sound: Sound, t: Table) {
  if (t.phase === 'run' && t.result.length === 2) {
    const duration = t.until - t.since;
    sound.hiss(duration * 0.79, 0.13, 900, { to: 3200 });
    sound.tone(470, 0.065, 0.11, { type: 'triangle', at: duration * 0.87, to: 210 });
  } else if (t.phase === 'run') {
    sound.tone(825, 0.3, 0.09);
    sound.tone(242, 0.07, 0.17, { at: 1.22, to: 119 });
  } else if (t.phase === 'done') {
    sound.tone(t.result[0] === t.bets[0]?.pick ? 1200 : 210, 0.35, 0.12, { at: 0.22, to: t.result[0] === t.bets[0]?.pick ? 1700 : 110 });
  }
}

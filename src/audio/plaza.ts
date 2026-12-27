/** Round the fountain. Forty bars in D, 120 bpm, with a little swing in the offbeats. */
import type { Layer, Step } from './tune';

// Bass, its answer, and two notes for the marimba.
const chords = {
  D: [38, 45, 54, 61], G: [43, 38, 55, 59], Em: [40, 47, 55, 62], A: [33, 40, 55, 61],
  Bm: [35, 42, 54, 62], Fsm: [42, 37, 57, 64], B7: [35, 42, 57, 63], E7: [40, 47, 56, 62],
  Gm: [43, 38, 58, 64], Df: [42, 45, 57, 62], Fs7: [42, 37, 58, 64], C: [36, 43, 55, 64],
};
type Bar = [chord: keyof typeof chords, number, number, number, number, number, number, number, number];
// Eighths. A dash (-1) holds the note before it, zero leaves a space.
const hook: Bar[] = [
  ['D', 66, -1, 69, 73, -1, 71, 69, 0], ['G', 0, 74, -1, 71, 67, -1, 0, 69],
  ['Em', 71, -1, 67, 66, -1, 64, 0, 62], ['A', 64, 0, 69, -1, -1, 0, 61, 64],
];
const bars: Bar[] = [
  ...hook,
  ['D', 66, -1, 69, 73, -1, 71, 69, 0], ['B7', 0, 75, -1, 71, 66, -1, 0, 69],
  ['Em', 67, 66, 64, 0, 71, -1, 67, 0], ['A', 69, -1, -1, 0, 0, 64, 67, 69],
  ...hook,
  ['Fsm', 66, -1, 69, 73, -1, 76, 73, 0], ['Bm', 0, 74, -1, 69, 71, -1, 0, 66],
  ['Em', 67, 0, 71, 69, -1, 67, 66, 64], ['A', 61, -1, 64, 0, 69, -1, 0, 0],

  // The thumb piano takes the tune for eight bars, then the reed holds longer notes.
  ['Bm', 62, 66, 0, 71, -1, 69, 66, 0], ['Fs7', 61, 66, 0, 70, -1, 0, 73, 70],
  ['Bm', 71, -1, 0, 66, 62, 0, 61, 62], ['E7', 64, -1, -1, 0, 0, 68, 71, 76],
  ['G', 74, 71, 0, 67, -1, 66, 62, 0], ['D', 73, 69, 0, 66, -1, 64, 62, 0],
  ['C', 64, 67, 0, 72, -1, 71, 67, 0], ['A', 69, -1, 64, 0, 61, 64, 67, 69],

  ['G', 71, -1, -1, -1, 0, 69, 71, 74], ['Gm', 76, -1, 74, 0, 70, -1, -1, 0],
  ['Df', 69, -1, -1, 66, 62, 0, 64, 66], ['B7', 63, -1, 66, 0, 69, -1, 71, 0],
  ['Em', 67, -1, -1, -1, 0, 66, 67, 71], ['E7', 74, -1, 71, 0, 68, -1, 66, 64],
  ['A', 61, -1, 64, 67, -1, 0, 69, 73], ['A', 76, -1, -1, -1, 0, 0, 69, 67],

  ...hook,
  ['G', 67, -1, 71, 74, -1, 71, 69, 0], ['Gm', 0, 70, -1, 67, 64, -1, 0, 62],
  ['Df', 66, -1, 64, 62, -1, -1, 0, 0], ['A', 0, 61, 64, 69, -1, 0, 67, 64],
];
export const PLAZA_STEPS = bars.length * 8;
const eighth = 0.25;
// The thumb piano answers the reed in the gaps. A higher answer on the last lap.
const answers: Record<number, number[]> = {
  1: [0, 0, 0, 0, 0, 71, 74, 0], 3: [0, 0, 0, 0, 73, 71, 0, 0],
  9: [0, 0, 0, 0, 0, 74, 79, 0], 11: [0, 0, 0, 0, 76, 73, 0, 0],
  15: [0, 0, 0, 0, 0, 76, 73, 69], 31: [0, 0, 0, 0, 73, 76, 0, 0],
  33: [0, 0, 0, 0, 0, 79, 83, 0], 35: [0, 0, 0, 0, 81, 76, 0, 0],
  38: [0, 0, 0, 0, 0, 69, 74, 78],
};

export function plazaStep(step: number, home: boolean): Step {
  const lap = Math.floor(step / PLAZA_STEPS);
  const bar = Math.floor(step / 8) % bars.length;
  const n = step % 8;
  const [chord, ...line] = bars[bar];
  const [root, fifth, low, high] = chords[chord];
  const out: Step = { seconds: eighth, notes: [], fog: 0, bad: 0 };
  const lift = [1.16, 1.24, 1.25, 1.06, 1.33][Math.floor(bar / 8)];
  // The bass player leads the beat. The mallets lean back a little at the end of a phrase.
  const swing = [0.027, 0.033, 0.023, 0.03][(bar + lap) % 4];
  const play = (layer: Layer, instrument: string, gain: number, note?: number, ring?: number, late = 0) => {
    const touch = layer === 'wood' ? 0.009 + (bar % 4) * 0.002 : layer === 'other' ? 0.004 : 0;
    out.notes.push({ layer, play: instrument, gain: gain * lift, note, ring, wait: (n % 2 ? swing : 0) + late + touch });
  };
  const middle = bar >= 16 && bar < 24;
  const bridge = bar >= 24 && bar < 32;
  if (line[n] > 0) {
    let beats = 1;
    while (line[n + beats] === -1) beats++;
    const long = beats * eighth - 0.068;
    const accent = beats > 1 ? 1 : n % 2 ? 0.78 : 0.9;
    if (middle) play('wood', 'tine', 0.63 * accent, line[n], long);
    else play('other', 'reed', 0.61 * accent, line[n], long);
  }
  // Sometimes the mallets take the lower harmony or leave the reed's last word alone.
  const response = (lap + Math.floor(bar / 8)) % 3;
  let answer = answers[bar]?.[n];
  if (answer && response === 1) answer = n % 2 ? high + 12 : low + 12;
  if (answer && response === 2 && n === 5) answer = 0;
  if (answer) play('wood', 'tine', 0.33, answer, 0.2);
  if (n === 0) play('low', 'bass', 0.8, root, 0.52);
  const spare = (lap + Math.floor(bar / 4)) % 4 === 2;
  if (n === (middle || bar % 4 === 1 ? 3 : 4) && !(spare && bar % 4 === 2)) play('low', 'bass', 0.63, fifth, 0.42);
  // The little bass walk into each phrase also runs across the loop point.
  if (n === 7 && bar % 4 === 3) {
    const next = chords[bars[(bar + 1) % bars.length][0]][0];
    play('low', 'bass', 0.46, next + (spare ? 1 : bar === 15 ? -2 : -1), 0.12);
  }
  if (bridge) {
    if (n === 1 || n === 3 || n === 5) play('wood', 'wood', 0.34, n === 3 ? high : low, 0.29);
  } else if (n === 1 || n === (middle ? 4 : 5) || (!home && n === 3 && bar % 2)) {
    play('wood', 'wood', 0.26, low, 0.13);
    if (!spare || n === 1) play('wood', 'wood', 0.24, high, 0.14, 0.012);
  }
  if (n === 0 || (n === 4 && !bridge)) play('drum', 'skin-low', 0.5);
  if (!home && !bridge && (n === 2 || n === 6)) play('drum', 'clap', n === 6 ? 0.24 : 0.19, undefined, undefined, 0.013);
  if ((n % 2 || (!home && !bridge)) && !(spare && n < 4)) play('drum', 'seeds', n % 2 ? 0.14 : 0.065);
  return out;
}

import type { Recipe } from './bank';
import { RATE, level, midi, pluck, shape, tone, type Rng, type Wave } from './dsp';
import { box, drum, pipe, pizz, puff, reed, xylo } from './stuff';

// Eight bars each. Bass notes, then a little call and answer in eighths.
// Spaces hold the previous note, dots give the player a breath.
interface Chart {
  step: number;
  bass: number[];
  lead: (note: number, seconds: number, rng: Rng) => Wave;
  bars: string[];
  pulse: string;
  swing?: number;
}
const charts = {
  sneaky: {
    step: 0.284, bass: [38, 38, 41, 40, 38, 34, 33, 37], lead: pizz, swing: 0.22,
    bars: ['.A.D F E', 'D ..C# A', '.C.F A G', 'E ...B-C', '.A.D F A', 'B-..D F.', 'E C#..A.', '.E G F E'],
    pulse: 'k..t.kt.',
  },
  storm: {
    step: 0.252, bass: [35, 31, 40, 38, 35, 36, 33, 30], lead: reed,
    bars: ['B  .F#', 'G  D  ', 'E .B A', 'F# D  ', 'B  C#D', 'G E  .', 'A  E G', 'F#   .'],
    pulse: 'k.kt.k',
  },
  race: {
    step: 0.193, bass: [40, 43, 45, 38, 40, 36, 38, 35], lead: xylo,
    bars: ['E.B GE.F', 'G .D.B A', 'C.E A .G', 'F#.A D .', 'E.B GE.B', 'C G.E D.', 'A .D F#A', 'B .F#D#B'],
    pulse: 'k.tkk.t.',
  },
  'cosy-snow': {
    step: 0.368, bass: [41, 45, 38, 34, 43, 36, 41, 36], lead: box,
    bars: ['A  C F', 'E  . C', 'D F  A', 'B-   .', 'D  B-G', 'E G  D', 'C  A .', '.G D E'],
    pulse: 'k..t.t',
  },
  haunted: {
    step: 0.391, bass: [36, 32, 35, 31, 36, 39, 37, 31], lead: pipe,
    bars: ['.G  D-', 'C   ..', '.F  B ', 'D   ..', '.G B-C', 'E-  G ', 'A- F .', 'B   .D'],
    pulse: 'kk..t.',
  },
  'happy-seaside': {
    step: 0.241, bass: [43, 40, 36, 38, 43, 35, 36, 38], lead: pipe, swing: 0.13,
    bars: ['.B D .AG', 'E .G B .', '.E G .DC', 'A  .F#D.', '.B D .GE', 'F# D B .', 'G .E D C', '.A F# A.'],
    pulse: 'k..tk.t.',
  },
} satisfies Record<string, Chart>;
const semitone: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export type MusicMood = keyof typeof charts;
export const moods = Object.keys(charts) as MusicMood[];
export const isMood = (name: string): name is MusicMood => Object.hasOwn(charts, name);

function music(name: MusicMood, tense: boolean, rng: Rng): Wave {
  const { step, bars, pulse, swing = 0, bass, lead }: Chart = charts[name];
  const out = new Float32Array(Math.round(RATE * step * pulse.length * bars.length));
  // Fold tails and the quiet, late repeat back into the first bar.
  function put(wave: Wave, at: number, gain: number) {
    const start = Math.round(at * step * RATE);
    level(wave, gain);
    for (let i = 0; i < wave.length; i++) {
      const edge = Math.min(1, (wave.length - i - 1) / 320, i / 24);
      out[(start + i) % out.length] += edge * wave[i];
    }
  }
  const snow = name === 'cosy-snow', dark = name === 'haunted' || name === 'storm';
  bars.forEach((bar, b) => {
    const root = bass[b], start = b * pulse.length;
    for (let i = 0; i < pulse.length; i++) {
      const at = start + i + (i % 2) * swing;
      if (tense) {
        const accent = pulse[i];
        if (accent === 'k') put(drum(dark ? 65 : 88, rng, step * 1.7), at, 0.74);
        if (accent === 't') put(puff(rng, snow ? 3800 : 700, 5600, 0.004, step), at, 0.42);
        const n = root + (i % 3 === 2 ? 19 : 12);
        put((snow ? box : dark ? reed : xylo)(n, step * 1.3, rng), at, i % 2 ? 0.23 : 0.39);
        if (b % 4 === 3 && i >= pulse.length - 2) put(drum(142, rng, 0.17), at + 0.5, 0.35);
        continue;
      }
      if (i === 0 || i === pulse.length / 2) {
        const hz = midi(root + (i && !dark ? 7 : 0)), length = step * pulse.length * 0.54;
        put(shape(tone(hz, length, dark ? [1, 0.42, 0.23] : [1, 0.32]), pluck(0.012, length * (dark ? 2 : 1))), at, i ? 0.38 : 0.58);
      }
      if (name === 'happy-seaside' && i % 2) put(pizz(root + 19, 0.28, rng), at, 0.31);
      if (name === 'race' && !(i % 2)) put(drum(95, rng, 0.25), at, 0.36);
      const pitch = semitone[bar[i]];
      if (pitch === undefined) continue;
      const note = 60 + pitch + (bar[i + 1] === '#' ? 1 : bar[i + 1] === '-' ? -1 : 0) + (snow ? 12 : 0);
      let end = i + 1;
      while (end < bar.length && ' #-'.includes(bar[end])) end++;
      const wave = lead(note, step * (end - i + (snow ? 2 : 0.24)), rng);
      put(wave, at, 0.5);
      put(wave, at + (dark ? 3 : 1.5), dark ? 0.15 : 0.065);
    }
  });
  // The last notes may still be sounding. Bring the tail to the first
  // sample, with a flat slope at the join, before the loop repeats.
  const join = Math.round(RATE * 0.12);
  const first = out[0];
  for (let i = 0; i < join; i++) {
    const u = (i + 1) / join;
    const t = u * u * (3 - 2 * u);
    const at = out.length - join + i;
    out[at] = out[at] * (1 - t) + first * t;
  }
  return out;
}

export const tracks: Record<string, Recipe> = {};
for (const name of moods) for (const layer of ['calm', 'tense']) {
  tracks[`music-${name}-${layer}`] = { lufs: -21, loop: true, dull: true, make: rng => music(name, layer === 'tense', rng) };
}

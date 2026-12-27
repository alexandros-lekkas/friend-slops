/**
 * What is only heard in the casino. The worker makes it when somebody comes near that gate, and nobody else pays for it.
 * Steps, blows, buttons and throats are the same as everywhere and are not in here.
 */
import type { Recipe } from './bank';
import {
  between, blank, blend, filter, hiss, level, line, midi, mix, pink, pluck, shape, specks, strike, swell, tone, type Rng, type Wave,
} from './dsp';
import {
  CAN, LOG, PLATE, TIN, band, bubble, cloth, contact, creak, grunt, higher, jitter, pizz, play, puff, room, thump, tuba, whoosh, type Mode, type Note,
} from './stuff';

const CHIP: Mode[] = [[1240, 0.4, 0.034], [2360, 1, 0.03], [3890, 0.7, 0.019], [5570, 0.3, 0.012]];
const COIN: Mode[] = [[2050, 0.34, 0.1], [3130, 1, 0.17], [4870, 0.75, 0.12], [6640, 0.4, 0.07]];
const IVORY: Mode[] = [[930, 0.7, 0.03], [1720, 1, 0.024], [3140, 0.6, 0.014], [4800, 0.25, 0.009]];
/** The cups of the alley are turned brass. */
const CUP: Mode[] = [[540, 0.8, 0.13], [1180, 1, 0.2], [1930, 0.6, 0.15], [2870, 0.4, 0.1], [4300, 0.2, 0.05]];

/** Several of the same, not evenly: `when` says how far along each comes, from 0 to 1. */
function many(rng: Rng, n: number, seconds: number, modes: Mode[], when = (u: number) => u, tail = 0.2): Wave {
  const x = blank(seconds);
  for (let i = 0; i < n; i++) {
    const at = when(i / n) * (seconds - tail) + rng() * 0.6 * (seconds - tail) / n;
    mix(x, strike(jitter(rng, modes, 0.09, 0.3), tail, 0.0004), at, between(rng, 0.35, 1));
  }
  return x;
}
/** A bar of the vibraphone, with the slow turning of its fans. */
const vibe = (note: number, seconds: number, strong = 1): Wave => {
  const f = midi(note);
  const x = strike([[f, 1, seconds * 0.95], [f * 3.98, 0.3 * strong, 0.5], [f * 9.6, 0.09 * strong, 0.09]], seconds, 0.0012);
  return shape(x, (t) => (0.86 + 0.14 * Math.cos(t * 31)) * Math.min(1, (seconds - t) / 0.03));
};
const brass = (rng: Rng) => (note: number, seconds: number, strong: number) => tuba(note, seconds, rng, strong);
const tune = (seconds: number, beat: number, ...parts: [Note[], (note: number, seconds: number, strong: number) => Wave, number][]) => {
  const x = blank(seconds);
  for (const [notes, make, gain] of parts) play(x, beat, notes, make, gain);
  return x;
};
const bell = (f: number, seconds: number, ring = 1): Wave =>
  strike([[f * 0.5, 0.5, seconds], [f, 1, seconds * 0.8 * ring], [f * 1.19, 0.6, seconds * 0.6 * ring], [f * 1.5, 0.4, seconds * 0.5 * ring], [f * 2, 0.7, seconds * 0.45 * ring], [f * 2.74, 0.4, seconds * 0.3 * ring], [f * 4.1, 0.22, seconds * 0.16 * ring]], seconds, 0.0012);

/** The trio: one string and one bar for every few half tones, played faster or slower in between. */
export const BASSES = [33, 37, 41, 45, 49];
export const VIBES = [57, 62, 67, 72, 77];
const trio: Record<string, Recipe> = {
  ...Object.fromEntries(BASSES.map((n): [string, Recipe] => [`bass-${n}`, { lufs: -26, dull: true, make: (rng) => blend(0.8, [pizz(n, 0.8, rng)], [level(filter(pizz(n, 0.8, rng), 'high', 260)), 0, 0.3]) }])),
  ...Object.fromEntries(VIBES.map((n): [string, Recipe] => [`vibe-${n}`, { lufs: -30, dull: true, make: () => vibe(n, 1.7) }])),
  brush: { lufs: -37, takes: 3, make: (rng) => level(puff(rng, 1500, 6500, 0.02, between(rng, 0.11, 0.16))) },
  ride: { lufs: -40, takes: 3, make: (rng) => many(rng, 1, 0.34, [[3170, 1, 0.3], [4430, 0.9, 0.24], [5870, 0.8, 0.2], [7300, 0.5, 0.14]], undefined, 0.33) },
};

/** When each reel stops, as in games/slots/rules.ts. */
export const REELS = [0.8, 1.4, 2] as const;
const stop = (rng: Rng, up = 1): Wave => blend(0.2, [strike(jitter(rng, higher(LOG, 1.15 * up), 0.05), 0.12, 0.0008)], [strike(jitter(rng, higher(CAN, 1.3 * up, 0.25)), 0.12), 0, 0.6], [thump(250 * up, 120, 0.07), 0, 0.5]);

const HOUSE: Record<string, Recipe> = {
  // --- Money ---
  chip: { lufs: -30, takes: 5, make: (rng) => blend(0.09, [strike(jitter(rng, CHIP, 0.07), 0.08, 0.0004)], [thump(330, 210, 0.03), 0, 0.18]) },
  chips: { lufs: -29, takes: 4, make: (rng) => many(rng, 6 + Math.floor(rng() * 4), 0.46, CHIP, (u) => u ** 0.7, 0.09) },
  rake: { lufs: -30, takes: 2, make: (rng) => blend(0.8, [many(rng, 17, 0.75, CHIP, undefined, 0.09)], [level(shape(band(pink(0.7, rng), 500, 2600), swell(0.3, 0.7))), 0, 0.4]) },
  coin: { lufs: -32, takes: 5, make: (rng) => strike(jitter(rng, COIN, 0.07), 0.2, 0.0003) },
  coins: { lufs: -27, takes: 3, make: (rng) => blend(1.1, [many(rng, 15, 1.05, COIN, (u) => u ** 1.3)], [many(rng, 9, 0.8, higher(TIN, 0.55, 1.4), undefined, 0.2), 0, 0.4]) },
  won: { lufs: -28, takes: 4, make: (_, k) => tune(0.9, 0.1, [[[[0, 74], [1, 78]], [[0, 71], [1, 78]], [[0, 74], [1, 81]], [[0, 69], [1, 74], [2, 78]]][k] as Note[], (n) => vibe(n, 0.7), 1]) },
  jackpot: { lufs: -23, takes: 2, make: (rng, k) => blend(1.9,
    [tune(1.8, 0.09, [[[0, 62], [1, 66], [2, 69], [3, 74], [4, 78], [6, 81], [8, k ? 86 : 83]], (n) => vibe(n, 0.9), 1])],
    [many(rng, 26, 1.4, COIN, (u) => u ** 0.8), 0.35, 0.33]) },
  lost: { lufs: -31, takes: 4, make: (rng, k) => tune(0.55, 0.13, [[[0, [55, 54, 57, 53][k], 1.2], [1.3, [50, 50, 51, 48][k], 2]], brass(rng), 1]) },
  pickup: { lufs: -29, takes: 3, make: (rng) => blend(0.4, [strike(jitter(rng, COIN, 0.05), 0.2, 0.0003), 0, 0.7], [strike(jitter(rng, COIN, 0.05), 0.2, 0.0003), 0.06], [vibe(83, 0.3), 0.05, 0.5]) },
  paper: { lufs: -32, takes: 4, make: (rng) => blend(0.26, [level(shape(band(specks(0.24, 1300, rng), 1400, 6200), swell(0.08, 0.24)))], [level(puff(rng, 900, 4200, 0.02, 0.1)), 0.06, 0.6]) },
  till: { lufs: -28, takes: 2, make: (rng) => blend(0.9, [strike(jitter(rng, LOG, 0.05), 0.12, 0.001)], [level(whoosh(rng, 0.2, 500, 1700, 1)), 0.05, 0.35], [strike(jitter(rng, higher(CAN, 1.4, 0.4)), 0.2), 0.21, 0.6], [strike([[2093, 1, 0.7], [4210, 0.5, 0.4], [6300, 0.16, 0.2]], 0.65), 0.24, 0.5]) },

  // --- Cards ---
  card: { lufs: -30, takes: 6, make: (rng) => blend(0.13, [level(puff(rng, 900, 4600, 0.035, 0.05)), 0, 0.5], [level(puff(rng, 1300, 7000, 0.0007, 0.021)), 0.05], [strike(jitter(rng, [[720, 1, 0.02], [1480, 0.6, 0.014]], 0.08), 0.05), 0.05, 0.5]) },
  shuffle: { lufs: -33, takes: 3, make: (rng) => {
    const x = blank(1);
    for (let i = 0; i < 30; i++) mix(x, level(puff(rng, 1500, 6800, 0.0005, 0.012)), 0.02 + 0.52 * (i / 30) ** 0.8 + rng() * 0.005, between(rng, 0.4, 0.8) * (0.5 + i / 60));
    return mix(x, level(puff(rng, 900, 4300, 0.13, 0.12)), 0.64, 0.55);
  } },
  knock: { lufs: -29, takes: 4, make: (rng) => blend(0.32, [strike(jitter(rng, LOG, 0.07), 0.13, 0.0012)], [strike(jitter(rng, LOG, 0.07), 0.13, 0.0012), between(rng, 0.12, 0.17), 0.72]) },

  // --- Dice ---
  die: { lufs: -30, takes: 6, make: (rng) => blend(0.1, [strike(jitter(rng, IVORY, 0.09), 0.06, 0.0003)], [level(puff(rng, 300, 1500, 0.001, 0.03)), 0, 0.35]) },
  'dice-shake': { lufs: -28, takes: 4, make: (rng) => blend(0.85, [filter(many(rng, 21, 0.82, IVORY, undefined, 0.06), 'low', 3300)], [level(filter(many(rng, 11, 0.8, LOG, undefined, 0.09), 'low', 1500)), 0, 0.35]) },
  'dice-slam': { lufs: -25, takes: 3, make: (rng) => blend(0.34, [thump(230, 105, 0.13)], [strike(jitter(rng, LOG, 0.06), 0.16, 0.001), 0, 0.9], [many(rng, 5, 0.2, IVORY, (u) => u * u, 0.05), 0.02, 0.4]) },
  'dice-lift': { lufs: -30, takes: 4, make: (rng) => blend(0.42, [level(puff(rng, 500, 2600, 0.09, 0.13)), 0, 0.5], [many(rng, 5, 0.27, IVORY, (u) => u ** 0.7, 0.05), 0.1]) },

  // --- The alley's three cups ---
  'cup-slide': { lufs: -32, takes: 5, make: (rng) => {
    const long = between(rng, 0.38, 0.5);
    return blend(long, [level(shape(filter(pink(long, rng), 'band', line([0, 700], [long * 0.5, 1900], [long, 900]), 0.8), swell(long * 0.45, long)))], [strike(jitter(rng, CUP, 0.05), 0.2, 0.004), 0, 0.07]);
  } },
  'cup-down': { lufs: -31, takes: 4, make: (rng) => blend(0.26, [strike(jitter(rng, CUP, 0.05), 0.24, 0.0012)], [thump(260, 150, 0.06), 0, 0.5]) },
  'cup-found': { lufs: -26, takes: 2, make: (rng) => blend(0.85, [strike(jitter(rng, LOG, 0.03), 0.12)], [strike(higher(LOG, 1.2), 0.12), 0.11, 0.7], [strike(higher(LOG, 1.36), 0.1), 0.19, 0.5], [bell(1175, 0.6), 0.21, 0.42]) },
  'cup-empty': { lufs: -29, takes: 3, make: (rng) => blend(0.5, [strike(jitter(rng, higher(CUP, 0.8, 1.4), 0.04), 0.4, 0.001)], [strike(jitter(rng, higher(CUP, 0.63, 1.2), 0.04), 0.3, 0.001), 0.15, 0.7]) },

  // --- The coin pusher ---
  'push-slot': { lufs: -29, takes: 4, make: (rng) => {
    const x = blend(0.62, [strike(jitter(rng, COIN, 0.05), 0.2, 0.0003)]);
    for (let i = 0, at = 0.1; i < 6; i++, at += between(rng, 0.05, 0.095)) mix(x, strike(jitter(rng, COIN.map(([f, g, t]): Mode => [f * 0.86, g, t * 0.4]), 0.09), 0.1, 0.0003), at, between(rng, 0.35, 0.8));
    return x;
  } },
  'push-shelf': { lufs: -31, takes: 2, make: (rng) => blend(0.78,
    [shape(tone(line([0, 92], [0.2, 128], [0.7, 118]), 0.76, [0.3, 0.5, 1, 0.6, 0.3, 0.3, 0.1]), swell(0.3, 0.76, 0.7))],
    [level(shape(band(specks(0.7, 900, rng), 900, 5200), swell(0.36, 0.7))), 0.02, 0.5], [strike(jitter(rng, higher(CAN, 0.9, 0.5)), 0.2), 0.62, 0.4]) },
  'push-none': { lufs: -31, takes: 2, make: (rng) => blend(0.3, [strike(jitter(rng, higher(CAN, 0.7, 0.35)), 0.2, 0.002)], [thump(210, 130, 0.09), 0.01, 0.7]) },

  // --- Machines and wheels ---
  lever: { lufs: -27, takes: 3, make: (rng) => blend(0.5, [creak(rng, 0.22, 160, 90, 1.5), 0, 0.5], [strike(jitter(rng, higher(CAN, 0.8, 0.35)), 0.2), 0.17], [thump(210, 95, 0.09), 0.17, 0.6], [strike(jitter(rng, higher(TIN, 0.7)), 0.15), 0.29, 0.35]) },
  // One turn of the three reels in one piece, or a full room of machines would use up all the voices of a phone.
  reels: { lufs: -29, takes: 4, make: (rng) => {
    const x = blank(REELS[2] + 0.22);
    // Three reels hum, then two, then one.
    for (let at = 0.12; at < REELS[2]; at += (at < REELS[0] ? 0.055 : at < REELS[1] ? 0.075 : 0.1) * between(rng, 0.9, 1.1)) {
      const down = 1.15 - at * 0.14;
      mix(x, level(strike(jitter(rng, [[890 * down, 1, 0.018], [1990 * down, 0.7, 0.01], [3600 * down, 0.2, 0.006]], 0.09), 0.04)), at, between(rng, 0.2, 0.3));
    }
    REELS.forEach((at, i) => mix(x, level(stop(rng, 0.94 + i * 0.07)), at));
    return x;
  } },
  'reel-stop': { lufs: -29, takes: 4, make: (rng) => stop(rng) },
  'reel-bells': { lufs: -24, takes: 2, make: (rng) => {
    const x = blank(1.6);
    for (let i = 0, at = 0; at < 1.1; i++, at += between(rng, 0.052, 0.068)) mix(x, strike(jitter(rng, [[1760, 1, 0.4], [2840, 0.7, 0.25], [4510, 0.4, 0.13]], 0.006), 0.4), at, i % 2 ? 0.7 : 1);
    return x;
  } },
  peg: { lufs: -29, takes: 6, make: (rng) => blend(0.09, [strike(jitter(rng, [[610, 0.8, 0.034], [1290, 1, 0.028], [2470, 0.7, 0.016]], 0.05), 0.08, 0.0005)], [level(puff(rng, 1400, 5400, 0.0005, 0.012)), 0, 0.35]) },
  'wheel-stop': { lufs: -29, takes: 2, make: (rng) => blend(0.9, [creak(rng, 0.4, 40, 14, 1.4), 0, 0.35], [bell(880, 0.6), 0.3, 0.55]) },
  pin: { lufs: -29, takes: 5, make: (rng) => strike(jitter(rng, [[880, 1, 0.13], [2430, 0.5, 0.06], [4700, 0.2, 0.03]], 0.012), 0.15, 0.0007) },
  bin: { lufs: -28, takes: 3, make: (rng) => blend(0.24, [strike(jitter(rng, higher(LOG, 1.3), 0.05), 0.12)], [strike(jitter(rng, higher(LOG, 1.5), 0.05), 0.12), 0.075, 0.4]) },
  hoof: { lufs: -25, takes: 6, make: (rng) => blend(0.17, [contact('dirt', rng, false), 0, 0.7], [strike(jitter(rng, [[430, 1, 0.05], [870, 0.7, 0.035], [1620, 0.3, 0.02]], 0.07), 0.09, 0.0014), 0, 0.8]) },
  'race-bell': { lufs: -25, takes: 2, make: (rng) => many(rng, 11, 0.95, [[1320, 1, 0.3], [2110, 0.6, 0.2], [3480, 0.4, 0.1]], undefined, 0.3) },
  boom: { lufs: -20, takes: 3, make: (rng) => blend(1.2, [level(shape(filter(hiss(1.15, rng), 'low', line([0, 5200], [0.12, 1500], [1.1, 230])), pluck(0.002, 1.1)))], [thump(150, 44, 0.5), 0, 0.8], [level(shape(band(specks(0.8, 260, rng), 700, 4200), pluck(0.05, 0.8))), 0.12, 0.35]) },
  tile: { lufs: -30, takes: 4, make: (rng) => blend(0.42, [strike(jitter(rng, higher(LOG, 1.7), 0.05), 0.1)], [strike([[1175, 1, 0.34], [3540, 0.24, 0.14]], 0.36, 0.002), 0.05, 0.5]) },
  lamp: { lufs: -32, takes: 2, make: (rng) => blend(1.1, [strike(jitter(rng, higher(CAN, 1.1, 0.2)), 0.12)], [shape(vibe(74, 1), swell(0.2, 1)), 0.05, 0.5], [shape(vibe(81, 0.9), swell(0.3, 0.9)), 0.14, 0.4]) },

  // --- Bar, sink and what flies about ---
  glass: { lufs: -29, takes: 4, make: (rng) => { const m = jitter(rng, [[1830, 1, 0.5], [3950, 0.6, 0.3], [6420, 0.25, 0.13]], 0.05); return blend(0.6, [strike(m, 0.55)], [strike(higher(m, between(rng, 1.05, 1.12)), 0.5), 0.028, 0.8], [bubble(700, 0.05), 0.12, 0.08]); } },
  plate: { lufs: -28, takes: 3, make: (rng) => blend(0.8, [strike(jitter(rng, PLATE, 0.05), 0.7, 0.0008)], [strike(jitter(rng, higher(PLATE, 1.12, 0.6), 0.04), 0.4), 0.09, 0.5]) },
  scrub: { lufs: -33, takes: 6, make: (rng) => { const f = between(rng, 1200, 1900); return blend(0.17, [level(shape(band(pink(0.16, rng), 700, 5000), swell(0.06, 0.16)))], [shape(tone(line([0, f], [0.12, f * between(rng, 1.15, 1.4)]), 0.13, [1, 0.3]), swell(0.07, 0.13)), 0.01, 0.16]); } },
  spring: { lufs: -25, takes: 3, make: (rng) => { const f = between(rng, 170, 215); return blend(0.75, [shape(tone((t) => f * (1.7 - 0.8 * Math.exp(-t * 5)) * (1 + 0.16 * Math.exp(-t * 4) * Math.sin(t * 92)), 0.72, [0.6, 1, 0.8, 0.5, 0.3]), pluck(0.004, 0.72))], [strike(jitter(rng, higher(TIN, 0.6)), 0.2), 0, 0.3]); } },

  // --- The shark ---
  'shark-step': { lufs: -26, takes: 5, make: (rng) => blend(0.36, [thump(180, 72, 0.15), 0, 0.42], [strike(jitter(rng, higher(LOG, 1.5, 1.4), 0.05), 0.16, 0.0015), 0, 1.1], [level(puff(rng, 700, 2600, 0.002, 0.04)), 0, 0.6], [creak(rng, 0.16, 120, 170, 1.7), 0.12, 0.13]) },
  'shark-up': { lufs: -23, make: (rng) => blend(1.7, [creak(rng, 0.42, 110, 190, 0.9), 0, 0.4], [tune(1.5, 0.2, [[[0, 57, 1.4], [2, 56, 1.2], [3.6, 50, 3.2]], brass(rng), 0.9], [[[0, 45, 1.4], [2, 44, 1.2], [3.6, 38, 3.2]], brass(rng), 0.2]), 0.2]) },
  'shark-grab': { lufs: -23, takes: 2, make: (rng) => blend(0.6, [cloth(rng, 0.3, 3)], [level(contact('planks', rng, true)), 0.03, 0.6], [grunt(rng, 0.36, 96, 78, 'm', 'o', 0.72, 0.8, 0.3), 0.08, 0.9]) },
  /** Heels over the carpet, and over the strip of brass at each door. */
  'shark-drag': { lufs: -28, takes: 2, make: (rng) => {
    const x = level(shape(band(pink(2.9, rng), 240, 1900), (t) => Math.min(1, t / 0.15, (2.9 - t) / 0.3) * (0.62 + 0.38 * Math.sin(t * 12.4) ** 2)));
    for (let t = 0.35; t < 2.6; t += between(rng, 0.42, 0.78)) { mix(x, strike(jitter(rng, LOG, 0.08), 0.12, 0.002), t, 0.9); mix(x, strike(jitter(rng, LOG, 0.08), 0.12, 0.002), t + 0.07, 0.6); }
    return x;
  } },
  /** The back door, and what stands behind it. */
  'shark-door': { lufs: -21, make: (rng) => blend(1.8, [creak(rng, 0.4, 70, 120, 1), 0, 0.35], [thump(170, 58, 0.3), 0.44], [level(contact('planks', rng, true)), 0.44, 0.9], [strike(jitter(rng, CAN, 0.05), 0.5), 0.74, 0.5], [strike(jitter(rng, higher(CAN, 1.2)), 0.4), 0.93, 0.34], [many(rng, 6, 0.6, higher(CAN, 1.5, 0.6), (u) => 1 - (1 - u) ** 2, 0.2), 1.08, 0.18]) },

  // --- The clock ---
  tick: { lufs: -32, takes: 3, make: (rng) => blend(0.12, [strike(jitter(rng, [[760, 0.8, 0.045], [1900, 1, 0.022], [3500, 0.4, 0.01]], 0.02), 0.1, 0.0004)]) },
  midnight: { lufs: -23, make: () => bell(311, 3) },
  'last-hour': { lufs: -25, make: (rng) => room(tune(1.5, 0.13, [[[0, 50, 1], [2, 53, 1], [4, 57, 1], [6, 62, 4]], brass(rng), 1], [[[0, 62], [2, 65], [4, 69], [6, 74]], (n) => vibe(n, 0.6), 0.5]), 0.25, 0.6) },
  golden: { lufs: -25, make: (rng) => blend(2.1, [tune(2, 0.085, [[62, 66, 69, 73, 74, 78, 81, 85, 86, 90].map((n, i): Note => [i, n, 1, 1 - i * 0.04]), (n) => vibe(n, 1.1), 1])], [many(rng, 22, 1.3, higher(COIN, 1.1), undefined, 0.2), 0.7, 0.12]) },
  open: { lufs: -26, make: (rng) => blend(1.9, [creak(rng, 0.3, 90, 130, 1.3), 0, 0.16], [tune(1.6, 0.19, [[[0, 57], [0, 62], [1.5, 64], [1.5, 69], [3, 66], [3, 74]], (n) => vibe(n, 1), 0.8], [[[0, 38], [1.5, 45], [3, 50, 3]], (n, s) => level(pizz(n, Math.max(0.4, s), rng)), 0.7]), 0.24]) },
  safe: { lufs: -26, make: (rng) => tune(2, 0.24, [[[0, 78], [1, 76], [2, 71], [3.5, 74, 3], [3.5, 66, 3]], (n) => vibe(n, 1.1), 1], [[[0, 43], [2, 45], [3.5, 38, 2]], (n) => level(pizz(n, 0.6, rng)), 0.7]) },
  out: { lufs: -26, make: (rng) => tune(2.1, 0.27, [[[0, 57, 0.9], [1, 56, 0.9], [2, 55, 0.9], [3, 50, 3.4]], brass(rng), 1]) },

  // --- The last spin and the end of the evening ---
  win: { lufs: -21, make: (rng) => {
    const x = tune(4, 0.15, [[[0, 57, 0.8], [1, 62, 0.8], [2, 66, 0.8], [3, 69, 2.4], [6, 66, 0.9], [7, 71, 2], [9, 69, 0.9], [10, 74, 7, 1.2], [10, 66, 7], [10, 62, 7]], brass(rng), 0.7],
      [[[3, 81], [4, 78], [5, 81], [7, 83], [8, 79], [9, 81], [10, 86], [11, 90], [12, 93], [13, 90], [14, 98]], (n) => vibe(n, 0.8), 0.55],
      [[[0, 38], [3, 45], [6, 43], [7, 43], [9, 45], [10, 38, 4]], (n) => level(pizz(n, 0.7, rng)), 0.6]);
    mix(x, many(rng, 34, 2.1, COIN, (u) => u ** 1.2), 1.55, 0.22);
    return room(x, 0.3, 0.9);
  } },
  friend: { lufs: -25, make: (rng) => tune(2.4, 0.2, [[[0, 69], [1, 74], [2, 78], [4, 76], [5, 73], [6, 74, 2], [6, 66, 2]], (n) => vibe(n, 1), 1], [[[0, 50, 1.4], [2, 55, 1.4], [4, 57, 1.4], [6, 50, 4]], brass(rng), 0.45]) },
  house: { lufs: -24, make: (rng) => room(tune(2.6, 0.3, [[[0, 67, 0.8], [1, 63, 0.8], [2, 60, 0.8], [3, 55, 3.6]], brass(rng), 1], [[[0, 48], [1, 44], [2, 41], [3, 43, 2]], (n) => level(pizz(n, 0.6, rng)), 0.3]), 0.3, 0.7) },
};

export const CASINO: Record<string, Recipe> = Object.fromEntries(Object.entries({ ...trio, ...HOUSE }).map(([name, r]) => [`casino-${name}`, r]));

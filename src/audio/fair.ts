/** The plaza's sound cupboard. As on the island the worker makes these once, including the little bands behind doors. */
import type { Recipe } from './bank';
import {
  between, blank, blend, filter, hiss, level, line, looped, mix, pink, pluck, shape, strike, swell, tone, type Rng,
} from './dsp';
import { band, bubble, cloth, contact, CRATE, drum, jitter, pizz, puff, room, splash, thump, tuba, whoosh } from './stuff';

/** A soft glass button. The rim rings just after the middle pops in. */
const button = (f: number, s: number) => blend(s,
  [shape(tone(line([0, f * 0.73], [0.032, f], [s, f * 1.02]), s, [1, 0.12]), pluck(0.008, s))],
  [strike([[f * 2.01, 1, s], [f * 3.03, 0.4, s * 0.6]], s, 0.006), 0.015, 0.23]);

/** Small voices on the far side of the fair. Many different pitches, none close enough to make out words. */
function fair(rng: Rng) {
  const air = shape(level(band(pink(8, rng), 180, 1450)), (t) => 0.35 + 0.1 * Math.sin(t * 2.7));
  const crowd = blank(8);
  for (let i = 0; i < 86; i++) {
    const f = between(rng, 140, 385), long = between(rng, 0.32, 1.1);
    const call = tone(line([0, f], [long * 0.4, f * between(rng, 1.1, 1.6)], [long, f * 0.9]), long, [0.3, 1, 0.7, 0.4, 0.3]);
    const phrase = between(rng, 14, 28), rise = swell(long * 0.4, long);
    mix(crowd, shape(call, (t) => rise(t) * (0.6 + 0.4 * Math.sin(t * phrase))), rng() * 7);
  }
  mix(air, level(band(crowd, 320, 1150)), 0, 0.52);
  return looped(air, 1);
}

/** Spray over moving water, with the occasional drop big enough to hear on its own. */
function fountain(rng: Rng) {
  const x = level(band(pink(5, rng), 320, 4200));
  mix(x, level(band(hiss(5, rng), 2200, 5800)), 0, 0.6);
  shape(x, (t) => 0.72 + 0.15 * Math.sin(t * 5.3) + 0.13 * Math.sin(t * 8.2));
  for (let i = 0; i < 13; i++) mix(x, splash(rng, 0.18, 0.3), 0.25 + rng() * 4.4, 0.7);
  for (let i = 0; i < 280; i++) {
    const big = i % 9 === 0;
    mix(x, bubble(between(rng, big ? 380 : 900, big ? 1100 : 3100), between(rng, 0.025, 0.085)), rng() * 5, big ? 0.62 : 0.18);
  }
  return looped(x, 0.5);
}

/** The little birds outside and a deeper, hooting reply from the jungle. */
function call(rng: Rng, low: boolean) {
  const x = blank(1.3);
  const f = between(rng, 1400, 2100) * (low ? 0.36 : 1);
  let at = 0;
  for (let i = 0; i < (low ? 3 : 5); i++) {
    const s = (low ? 0.24 : 0.1) * between(rng, 0.75, 1.3);
    const high = f * between(rng, 1.32, 1.76);
    const hz = line([0, f], [0.4 * s, high], [s, i % 2 ? f * 0.85 : high * 0.93]);
    mix(x, shape(tone(hz, s, [1, low ? 0.52 : 0.12, 0.08]), swell(s * 0.38, s)), at, between(rng, 0.5, 1));
    at += s + (i === 1 ? 0.19 : rng() * 0.06);
  }
  return x;
}

function jungle(rng: Rng) {
  const x = band(pink(6.5, rng), 650, 3100);
  for (let i = 0; i < 24; i++) {
    if (i % 8 >= 6) continue;
    const t = 0.25 * i + rng() * 0.024;
    for (const j of [0, 0.047, 0.09]) mix(x, shape(tone(3870 + 210 * Math.sin(t), 0.035), swell(0.012, 0.035)), t + j, 0.022);
  }
  shape(x, (t) => 0.68 + 0.2 * Math.sin(t * 3.5) + 0.1 * Math.sin(t * 11.2));
  mix(x, call(rng, true), 1.54, 0.32);
  return looped(x, 0.5);
}

function drums(rng: Rng) {
  const x = blank(4);
  for (const t of [0, 1.5, 3, 4, 5.5, 7, 8, 9.5, 11, 12, 13.5, 14.5]) {
    const bass = t % 4 === 0;
    mix(x, drum(bass ? 74 : t % 1 ? 172 : 114, rng, 0.34), t / 4, bass ? 1 : t % 1 ? 0.4 : 0.65);
  }
  return x;
}

/** Bass walks, brushed snare and short answers from the brass section. Only the clock is this side of the door. */
function midnight(rng: Rng) {
  const x = blank(8);
  const chords = [[54, 61, 64], [59, 62, 66], [55, 59, 62], [55, 61, 64]];
  for (const [i, n] of [38, 45, 49, 47, 40, 43, 47, 46, 43, 47, 50, 51, 45, 49, 40, 37].entries()) {
    mix(x, level(pizz(n, 0.43, rng)), i / 2, 0.62);
    if (i % 2) mix(x, level(puff(rng, 620, 4200, 0.012, 0.25)), i / 2, 0.35);
  }
  for (const beat of [0.67, 2, 4.67, 5.67, 7, 9, 10.67, 12.67, 14]) {
    const held = Number.isInteger(beat);
    for (const n of chords[Math.floor(beat / 4)]) mix(x, tuba(n, held ? 0.41 : 0.16, rng, 0.8), beat / 2, 0.36);
  }
  const muffled = filter(room(x, 0.55, 0.55), 'low', 880);
  return shape(muffled, (t) => Math.min(1, t / 0.003, (8 - t) / 0.06));
}

export const FAIR: Record<string, Recipe> = {
  'plaza-hover': { lufs: -42, make: () => button(988, 0.09) },
  'plaza-click': { lufs: -32, make: () => button(587, 0.19) },
  'plaza-join': { lufs: -30, make: () => blend(0.68, [button(440, 0.24)], [button(659, 0.26), 0.09], [button(880, 0.42), 0.2]) },
  'plaza-leave': { lufs: -30, make: () => blend(0.74, [button(880, 0.22)], [button(659, 0.26), 0.11], [button(440, 0.5), 0.23]) },
  'plaza-shut': { lufs: -29, make: (rng) => blend(0.4, [level(whoosh(rng, 0.34, 310, 2400, 1.2, 0.7))],
    [shape(tone(line([0, 225], [0.31, 760]), 0.32), swell(0.25, 0.32)), 0, 0.24], [bubble(930, 0.065), 0.304, 0.45]) },
  'plaza-open': { lufs: -30, make: (rng) => blend(0.5, [level(whoosh(rng, 0.4, 200, 1850, 0.7, 0.22))], [button(587, 0.32), 0.04, 0.32], [button(880, 0.32), 0.13, 0.22]) },
  'plaza-hop': { lufs: -32, takes: 2, make: (rng) => blend(0.26, [thump(180, 94, 0.09)],
    [shape(tone(line([0, 230], [0.14, 530], [0.22, 574]), 0.22, [1, 0.22]), swell(0.06, 0.22)), 0.02, 0.6], [cloth(rng, 0.24, 2)]) },
  'plaza-land': { lufs: -33, takes: 2, make: (rng) => blend(0.24, [thump(192, 81, 0.18)], [puff(rng, 240, 980, 0.004, 0.13)], [thump(146, 77, 0.13), 0.044, 0.64]) },

  // Keep the island's sole and change what follows it. Short blades, a hollow board, then drops falling back.
  'plaza-step-grass': { lufs: -32, takes: 3, make: (rng) => blend(0.16,
    [contact('grass', rng, false)], [puff(rng, 1500, 4800, 0.002, 0.055), 0.03, 0.7]) },
  'plaza-step-planks': { lufs: -32, takes: 3, make: (rng) => blend(0.27,
    [contact('planks', rng, false)], [strike(jitter(rng, [[510, 1, 0.13], [1330, 0.6, 0.095], [1890, 0.32, 0.06]]), 0.15), 0.047, 0.84]) },
  'plaza-step-water': { lufs: -30, takes: 3, make: (rng) => {
    const x = blend(0.37, [contact('water', rng, false)], [splash(rng, 0.21, 0.32), 0.078, 0.65]);
    for (let i = 0; i < 6; i++) mix(x, bubble(between(rng, 470, 1330), 0.09), 0.08 + i * 0.034 + rng() * 0.017, 0.31 - i * 0.029);
    return x;
  } },

  'plaza-fair': { lufs: -39, loop: true, dull: true, make: fair },
  'plaza-fountain': { lufs: -33, loop: true, dull: true, make: fountain },
  'plaza-bird': { lufs: -37, takes: 3, make: (rng) => call(rng, false) },
  'plaza-flags': { lufs: -35, takes: 2, make: (rng) => {
    const x = level(whoosh(rng, 1.7, 220, 1050, 0.85));
    mix(x, level(cloth(rng, 1.15, 9)), 0.27, 0.83);
    for (const t of [0.38, 0.54, 0.95, 1.06, 1.24]) mix(x, level(puff(rng, 100, 490, 0.004, 0.14)), t, 0.8);
    return x;
  } },
  'plaza-jungle': { lufs: -33, loop: true, dull: true, make: jungle },
  'plaza-drums': { lufs: -30, loop: true, dull: true, make: drums },
  'plaza-midnight': { lufs: -30, loop: true, dull: true, make: midnight },
  'plaza-clock': { lufs: -32, loop: true, dull: true, make: () => blend(2, ...[0, 1].map((t): [Float32Array, number] =>
    [strike([[1350 - 340 * t, 1, 0.073], [3370, 0.63, 0.024], [630, 0.5, 0.1]], 0.16, 0.001), t])) },
  'plaza-hammer': { lufs: -32, loop: true, dull: true, make: (rng) => {
    const x = blank(5);
    for (const t of [0, 0.48, 0.9, 2.57, 2.79, 3.25, 3.71]) {
      const knock = strike(jitter(rng, CRATE, 0.08), 0.27);
      mix(knock, strike(jitter(rng, [[1100, 1, 0.18], [2940, 0.63, 0.13], [4500, 0.5, 0.03]]), 0.22), 0, 0.9);
      mix(x, knock, t, between(rng, 0.63, 1));
      mix(x, knock, t + 0.084, 0.15);
    }
    return x;
  } },
};

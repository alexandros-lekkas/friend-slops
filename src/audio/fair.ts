/** The plaza's sound cupboard. As on the island the worker makes these once, including the little bands behind doors. */
import type { Recipe } from './bank';
import {
  between, blank, blend, filter, level, line, looped, mix, pink, pluck, shape, strike, swell, tone, type Rng,
} from './dsp';
import { band, breathe, bubble, cloth, contact, CRATE, creak, grunt, jitter, leaves, pizz, puff, room, splash, thump, tuba, whoosh, xylo } from './stuff';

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

/** Two clear whistles, a rest, then a descending run. */
function songbird(rng: Rng) {
  const x = blank(1.3), f = between(rng, 1750, 2280);
  const trill = between(rng, 0.06, 0.098);
  for (let i = 0; i < 7; i++) {
    const s = i < 2 ? 0.16 : trill * 0.81;
    const start = f * (i < 2 ? 0.88 + i * 0.16 : 1.52 - i * 0.07);
    const hz = line([0, start], [0.43 * s, start * 1.19], [s, start * (i === 0 ? 1.3 : 0.82)]);
    const note = shape(tone(hz, s, [1, 0.075]), swell(s * 0.38, s));
    mix(x, note, i < 2 ? i * 0.2 : 0.59 + (i - 2) * trill, between(rng, 0.55, 1));
  }
  return x;
}

/** A rapid roll on a hollow limb slows down and trails off, with a faint reply across the clearing. */
function woodpecker(rng: Rng) {
  const x = blank(1);
  let at = 0;
  for (let i = 0; i < 12; i++) {
    const tap = strike(jitter(rng, [[640, 1, 0.047], [1590, 0.75, 0.026], [3280, 0.5, 0.013]], 0.035), 0.064, 0.0007);
    const gain = between(rng, 0.76, 1) * (1 - i / 15);
    mix(x, tap, at, gain);
    mix(x, tap, at + 0.128, gain * 0.12);
    at += between(rng, 0.044, 0.05) + 0.00036 * i * i;
  }
  return x;
}

/** A gust bends the crowns together. The smaller leaves flutter in its wake. */
function gust(rng: Rng) {
  const x = level(whoosh(rng, 3.2, 200, 1200, 0.95));
  return mix(x, shape(level(leaves(rng, 3.2, 22)), swell(1.3, 3.2)), 0, 1.1);
}

/** Air drawn through the mouth sets the hollow stone singing. */
function temple(rng: Rng) {
  const x = blank(5.3);
  mix(x, breathe(rng, 1.67, false, 0.43), 0.05, 0.46);
  mix(x, breathe(rng, 3.1, true, 0.49), 1.89, 0.81);
  const hum = tone(line([0, 85], [0.8, 91], [3.1, 72]), 3.1, [0.46, 0.81, 0.35, 0.13, 0.42, 0.13, 0.31, 0.11, 0.17]);
  mix(x, shape(hum, swell(0.86, 3.1)), 1.92, 0.34);
  return room(x, 0.65, 0.46);
}

/** A pile of chips slides together under the ticking pendulum. */
function chips(rng: Rng) {
  const x = blank(6);
  for (let i = 0; i < 6; i++) {
    mix(x, strike([[1350 - 340 * (i % 2), 1, 0.073], [3370, 0.63, 0.024], [630, 0.5, 0.1]], 0.16, 0.001), i, 0.65);
  }
  for (const at of [0.35, 2.53, 4.22, 4.67]) {
    for (let i = 0; i < 6; i++) {
      const clink = strike(jitter(rng, [[1960, 1, 0.041], [3300, 0.72, 0.026], [4800, 0.4, 0.017]], 0.09), 0.06, 0.001);
      mix(x, clink, at + i * 0.039 + rng() * 0.028, between(rng, 0.3, 1));
    }
  }
  return filter(room(x, 0.27, 0.34), 'low', 3250);
}

/** One guest sets another off behind the curtain. */
function laughter(rng: Rng) {
  const x = blank(1.54);
  for (const [start, pitch, size] of [[0, 265, 1.16], [0.41, 184, 0.98]]) {
    for (let i = 0; i < 4; i++) {
      const f = pitch * (1.26 - i * 0.09);
      const ha = grunt(rng, 0.15, f, f * 0.69, 'a', 'a', size, 0.18, 0.44);
      mix(x, ha, start + i * 0.204 + rng() * 0.036, 1 - i * 0.16);
    }
  }
  return filter(room(x, 0.53, 0.52), 'low', 1450);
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
  'plaza-hover': { lufs: -34, make: () => blend(0.13, [button(988, 0.13)], [strike([[2080, 1, 0.032]], 0.04, 0.002), 0, 0.55]) },
  'plaza-click': { lufs: -32, make: () => blend(0.23, [button(587, 0.19)], [button(1174, 0.2), 0.02, 0.34]) },
  // B, A, then home to the plaza's D, with the soft third underneath.
  'plaza-join': { lufs: -28, make: () => blend(0.76, [button(494, 0.18)], [button(440, 0.19), 0.105, 0.78],
    [button(587, 0.46), 0.28], [button(370, 0.41), 0.291, 0.39]) },
  'plaza-leave': { lufs: -28, make: () => blend(0.74, [button(1047, 0.22)], [button(659, 0.26), 0.11], [button(440, 0.5), 0.23], [button(880, 0.28), 0.24, 0.19]) },
  'plaza-shut': { lufs: -29, make: (rng) => blend(0.4, [shape(level(whoosh(rng, 0.34, 310, 2400, 1.2, 0.7)), (t) => Math.min(1, t / 0.08))],
    [shape(tone(line([0, 225], [0.31, 760]), 0.32), swell(0.25, 0.32)), 0, 0.24], [bubble(930, 0.065), 0.304, 0.45]) },
  'plaza-open': { lufs: -30, make: (rng) => blend(0.5, [level(whoosh(rng, 0.4, 200, 1850, 0.7, 0.22))], [button(587, 0.32), 0.04, 0.32], [button(880, 0.32), 0.13, 0.22]) },
  'plaza-hop': { lufs: -32, takes: 2, make: (rng) => blend(0.26, [thump(180, 94, 0.09)],
    [shape(tone(line([0, 230], [0.14, 530], [0.22, 574]), 0.22, [1, 0.22]), swell(0.06, 0.22)), 0.02, 0.6], [cloth(rng, 0.24, 2)]) },
  'plaza-bar': { lufs: -29, make: (rng) => xylo(66, 0.88, rng) },
  'plaza-land': { lufs: -33, takes: 2, make: (rng) => blend(0.24, [thump(192, 81, 0.18)], [puff(rng, 240, 980, 0.004, 0.13)], [thump(146, 77, 0.13), 0.044, 0.64]) },

  // Loose earth scuffs under the sole. Stone answers the heel with a higher, pitched knock.
  'plaza-step-dirt': { lufs: -33, takes: 3, make: (rng) => blend(0.16,
    [filter(contact('dirt', rng, false), 'low', 840)], [level(puff(rng, 330, 850, 0.012, 0.106)), 0.031, 0.67]) },
  'plaza-step-stone': { lufs: -31, takes: 3, make: (rng) => blend(0.19,
    [contact('stone', rng, false)], [strike(jitter(rng, [[1640, 1, 0.122], [2760, 0.8, 0.081], [4210, 0.4, 0.058]]), 0.15, 0.004), 0.024, 1.21]) },
  'plaza-step-grass': { lufs: -32, takes: 3, make: (rng) => {
    const x = blend(0.24, [contact('grass', rng, false)], [level(puff(rng, 1900, 4800, 0.008, 0.112)), 0.025, 0.8]);
    // A few blades brush the ankle after the foot has rolled through.
    for (let i = 0; i < 4; i++) mix(x, level(puff(rng, between(rng, 1700, 2700), 4900, 0.006, 0.051)),
      0.079 + 0.03 * i + rng() * 0.018, 0.45 - i * 0.08);
    return x;
  } },
  'plaza-step-planks': { lufs: -32, takes: 3, make: (rng) => blend(0.27,
    [contact('planks', rng, false)], [strike(jitter(rng, [[580, 0.82, 0.18], [1280, 1, 0.16], [2460, 0.86, 0.11]]), 0.2, 0.002), 0.042, 1.85]) },
  'plaza-step-water': { lufs: -30, takes: 3, make: (rng) => {
    const x = blend(0.235, [splash(rng, 0.16, 0.45)], [thump(160, 95, 0.08), 0, 0.31],
      [level(puff(rng, 950, 4850, 0.004, 0.046)), 0.006, 0.56]);
    for (let i = 0; i < 5; i++) mix(x, bubble(between(rng, 470, 1330), 0.062), 0.047 + i * 0.027 + rng() * 0.015, 0.25 - i * 0.036);
    return x;
  } },

  'plaza-fair': { lufs: -39, loop: true, dull: true, narrow: true, make: fair },
  'plaza-bird': { lufs: -37, takes: 3, make: songbird },
  'plaza-woodpecker': { lufs: -38, takes: 2, make: woodpecker },
  'plaza-leaves': { lufs: -36, takes: 2, make: gust },
  'plaza-creak': { lufs: -29, takes: 2, make: (rng) => blend(1.42,
    [creak(rng, 0.79, 85, 42, 0.88)], [creak(rng, 0.55, 43, 67, 0.94), 0.8, 0.55],
    [creak(rng, 0.37, 95, 58, 1.83), 0.025, 0.56]) },
  'plaza-temple': { lufs: -32, loop: true, dull: true, narrow: true, make: temple },
  'plaza-midnight': { lufs: -30, loop: true, dull: true, narrow: true, make: midnight },
  'plaza-chips': { lufs: -33, loop: true, dull: true, make: chips },
  'plaza-guests': { lufs: -34, loop: true, dull: true, make: (rng) => {
    const x = blank(6);
    for (const at of [0.12, 1.73, 3.65]) mix(x, laughter(rng), at, between(rng, 0.35, 0.9));
    return room(x, 0.38, 0.42);
  } },
  'plaza-laugh': { lufs: -35, takes: 2, make: laughter },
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

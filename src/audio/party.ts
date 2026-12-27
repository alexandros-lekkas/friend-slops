import type { Recipe } from './bank';
import { between, blank, blend, filter, hiss, level, line, mix, pluck, shape, specks, strike, swell, tone, type Rng, type Wave } from './dsp';
import { CAN, CRATE, LOG, PLATE, TIN, bubble, cloth, creak, higher, jitter, puff, rattle, slosh, splash, thump, voiced, whoosh, type Mode } from './stuff';

function hit(rng: Rng, modes: Mode[], pitch: number, seconds: number): Wave {
  return strike(jitter(rng, higher(modes, pitch), 0.025), seconds);
}

// Each successive bounce is lighter and closer to the last.
function tumble(rng: Rng, modes: Mode[], count: number, pitch: number): Wave {
  const out = blank(0.85);
  for (let i = 0; i < count; i++) {
    const weight = 0.68 ** i;
    mix(out, hit(rng, modes, pitch * between(rng, 0.92, 1.1), 0.42), 0.44 * (1 - weight), weight);
  }
  return out;
}

const glass: Mode[] = [[1190, 1, 0.29], [2430, 0.53, 0.25], [3740, 0.4, 0.19], [5160, 0.29, 0.15]];
function shards(rng: Rng, count: number): Wave {
  const out = blank(count > 5 ? 0.74 : 0.36);
  for (let i = 0; i < count; i++) {
    const t = (i / count) ** 1.8;
    mix(out, hit(rng, glass, between(rng, 0.76, 1.7), 0.26), t * (count > 5 ? 0.49 : 0.12), 1 - t);
  }
  return mix(out, puff(rng, 900, 8500, 0.001, 0.095), 0, 2);
}

function slide(from: number, high: number, to: number, seconds: number): Wave {
  return shape(tone(line([0, from], [seconds * 0.35, high], [seconds, to]), seconds, [1, 0.17, 0.07]), swell(seconds * 0.36, seconds, 1));
}

function crowd(rng: Rng, cheer: boolean): Wave {
  const out = blank(1.55);
  for (let i = 0; i < 11; i++) {
    const f = between(rng, 145, 370), seconds = between(rng, 0.66, 1.19);
    const pitch = line([0, f], [0.22, f * (cheer ? 1.65 : 1.1)], [seconds, f * (cheer ? 1.2 : 0.57)]);
    mix(out, voiced({ rng, seconds, pitch, mouth: cheer ? [[0, 'a'], [0.25, i % 2 ? 'i' : 'u']] : [[0, 'o'], [0.4, 'u']],
      loud: swell(0.22, seconds), size: f / 250 + 0.26, breath: 0.22 }), rng() * 0.34);
  }
  return out;
}

const cue = (lufs: number, make: (rng: Rng) => Wave): Recipe => ({ lufs, make });
export const party = {
  'glass-crack': cue(-24, r => shards(r, 4)),
  'glass-shatter': cue(-21, r => shards(r, 22)),
  'glass-clink': cue(-27, r => hit(r, glass, 0.74, 0.34)),
  'ice-split': cue(-23, r => blend(0.53, [creak(r, 0.27, 710, 210)], [shards(r, 3), 0.18, 0.34], [thump(310, 73, 0.29), 0.21])),
  'water-plop': cue(-26, r => blend(0.29, [bubble(310, 0.15)], [bubble(610, 0.1), 0.085, 0.39], [splash(r, 0.23, 0.3), 0, 0.3])),
  'splash-big': cue(-20, r => blend(1.18, [splash(r, 1.15, 1.4)], [thump(165, 48, 0.45)], [slosh(r, 0.73), 0.38, 0.43])),
  'bucket-slosh': cue(-27, r => blend(0.59, [slosh(r, 0.58)], [hit(r, CAN, 0.6, 0.36), 0.05, 0.18])),
  'bubble-trail': cue(-28, r => {
    const out = blank(0.68);
    for (let i = 0; i < 12; i++) mix(out, bubble(between(r, 280, 720) + i * 41, 0.14), i * 0.046, r());
    return out;
  }),
  'heavy-thud': cue(-21, r => blend(0.42, [thump(185, 58, 0.39)], [hit(r, CRATE, 0.85, 0.31), 0, 0.52], [puff(r, 120, 870, 0.005, 0.23)])),
  'soft-thud': cue(-27, r => blend(0.26, [thump(151, 84, 0.22)], [cloth(r, 0.21, 1)])),
  'rubber-bounce': cue(-25, () => blend(0.31, [thump(380, 112, 0.19)], [slide(240, 554, 469, 0.22), 0.04, 0.4])),
  'spring-release': cue(-24, () => shape(tone(t => 271 + 143 * Math.sin(t * 53) * Math.exp(-4 * t), 0.71, [1, 0.4, 0.19]), pluck(0.005, 0.86))),
  'rope-pull': cue(-26, r => blend(0.49, [creak(r, 0.47, 117, 387)], [cloth(r, 0.48, 4)])),
  'rope-snap': cue(-22, r => blend(0.34, [whoosh(r, 0.16, 530, 5300, 2)], [hit(r, LOG, 2, 0.13), 0.1], [thump(680, 87, 0.21), 0.1])),
  'rope-swing': cue(-27, r => blend(0.7, [whoosh(r, 0.68, 170, 1570, 2)], [creak(r, 0.32, 290, 155), 0.25, 0.38])),
  'rubber-squeak': cue(-28, r => blend(0.24, [slide(719, 1360, 810, 0.19)], [puff(r, 910, 4100, 0.013, 0.2)])),
  'toy-squeak': cue(-26, () => blend(0.39, [slide(476, 973, 646, 0.23)], [slide(580, 1050, 778, 0.14), 0.23, 0.64])),
  'ref-whistle': cue(-23, r => blend(0.53, [shape(tone(t => 2130 + 58 * Math.sin(148 * t), 0.51), swell(0.077, 0.51, 0.55))], [puff(r, 1700, 4800, 0.03, 0.46), 0, 0.4])),
  'fall-whistle': cue(-25, () => slide(1130, 1540, 190, 0.84)),
  'sheep-bleat': cue(-23, r => voiced({ rng: r, pitch: t => 267 + 22 * Math.sin(39 * t) - t * 90, seconds: 0.86,
    mouth: [[0, 'm'], [0.1, 'e'], [0.49, 'a'], [0.8, 'e']], rough: 0.39, size: 1.27, loud: t => swell(0.19, 0.86, 0.6)(t) * (0.75 + 0.25 * Math.sin(39 * t)) })),
  'sleepy-snore': cue(-27, r => blend(1.52, [voiced({ rng: r, pitch: t => 91 + t * 58, seconds: 0.81, mouth: [[0, 'm'], [0.38, 'o']], rough: 0.87, breath: 0.46, loud: swell(0.59, 0.81) })], [slide(721, 810, 582, 0.51), 0.97, 0.23])),
  'pan-sizzle': cue(-28, r => blend(1.08, [shape(filter(hiss(1.08, r), 'high', 2400), swell(0.09, 1.08))], [level(specks(1, 57, r)), 0, 1.8])),
  'steam-jet': cue(-26, r => shape(filter(hiss(0.68, r), 'band', line([0, 1100], [0.1, 4900], [0.68, 740]), 1.4), swell(0.07, 0.68))),
  'cloth-flap': cue(-29, r => blend(0.53, [cloth(r, 0.52, 3)], [puff(r, 72, 460, 0.016, 0.24), 0.18])),
  'cloth-rip': cue(-25, r => blend(0.47, [cloth(r, 0.43, 2)], [filter(specks(0.39, 233, r), 'band', 2100), 0.04])),
  'wood-knock': cue(-25, r => hit(r, LOG, 1.28, 0.16)),
  'wood-tumble': cue(-24, r => tumble(r, CRATE, 5, 1.4)),
  'wood-creak': cue(-28, r => creak(r, 0.75, 85, 232)),
  'wood-split': cue(-22, r => blend(0.47, [creak(r, 0.2, 131, 410)], [hit(r, CRATE, 1.1, 0.24), 0.16], [specks(0.22, 114, r), 0.18, 0.53])),
  'metal-clang': cue(-23, r => hit(r, PLATE, 0.63, 0.83)),
  'metal-rattle': cue(-26, r => rattle(r, 9, 0.48)),
  'metal-drop': cue(-24, r => tumble(r, CAN, 6, 1.07)),
  'key-turn': cue(-27, r => blend(0.42, [rattle(r, 4, 0.22)], [hit(r, TIN, 0.59, 0.14), 0.22], [hit(r, LOG, 1.34, 0.13), 0.27])),
  'gate-slam': cue(-21, r => blend(0.65, [hit(r, CRATE, 0.81, 0.3)], [hit(r, CAN, 0.74, 0.42), 0.03, 0.5], [rattle(r, 6, 0.35), 0.15])),
  'snow-crunch': cue(-28, r => blend(0.39, [puff(r, 90, 550, 0.025, 0.34)], [shape(filter(specks(0.35, 760, r), 'low', 3800), swell(0.07, 0.35))])),
  'snowball-hit': cue(-24, r => blend(0.36, [thump(225, 88, 0.21)], [puff(r, 650, 6100, 0.002, 0.29)], [specks(0.24, 120, r), 0.04, 0.63])),
  'wind-gust': cue(-29, r => whoosh(r, 1.3, 95, 830, 3)),
  'crowd-cheer': cue(-21, r => crowd(r, true)),
  'crowd-groan': cue(-24, r => crowd(r, false)),
  'crowd-clap': cue(-24, r => {
    const out = blank(1.21);
    for (let i = 0; i < 52; i++) mix(out, puff(r, 490, between(r, 1400, 5700), 0.001, 0.081), r() * 1.1, between(r, 0.28, 1));
    return out;
  }),
};

/**
 * The people who go from game to game. They all have one body: the same bones, height, head size and eyes. Who somebody is
 * comes from skin and hair (`PEOPLE`), what they wear from where they are (`Wear`), so a look is a person and never a costume.
 *
 * tools/people.mjs bakes heads (src/people/person0.bin ...) and clothes (plaza.bin ...) apart, and `dress` puts one of each together when it is
 * loaded. Clothes are baked with white skin and with the marks `MAIN` and `DEEP`, which take the colours of whoever wears them.
 */
import { LENDER_EYES, sharkFace } from './lender';
import { cuts, evening, eveningFile, eveningLook, house, houseHead, uncover } from './evening';
import { GEAR } from './accessories';
import { PEOPLE, type Someone } from '../people';
export { PEOPLE } from '../people';
import {
  ball, balls, band, buttons, collar, cuff, ease, edge, lowWrap, on, RAISED, armRows, sewTrousers, shell, sleeve, topWrap, vee, patch,
  tube,
} from './cardroom';
import { flower, leaf, palm, pineapple, rect, scatter, stitch, type Brush, type Frame, type Outfit, type Part } from './dress';
import type { Mould } from './mould';
import { above, below, brick, cut, egg, grow, join, limb, melt, mirror, put, ring, type Shape } from './sculpt';
import { upper, bareFoot, ear, eyesOn, feet, level, loft, print as sole, turned } from './tailor';

const { abs, cos, hypot, max } = Math;

// --- The body everybody has ------------------------------------------------------------------------------------

/** Compact shoulders and legs, with the crown of the bare head still at 1.55 m. */
const BUILD = { tall: 1.02, slim: 1.08, head: 1.15 };
export const BASE: Frame = { hip: [0.086, 0.55, 0], knee: [0.094, 0.335, 0.004], ankle: [0.1, 0.085, 0], shoulder: [0.152, 0.912, 0], elbow: [0.23, 0.738, 0], hand: [0.274, 0.524, 0.03], waist: 0.665, neck: 1.02 };
const [HEAD_Y, HEAD_R] = [1.24, 0.222];
export const SKULL = ball(HEAD_Y, HEAD_R);
const HAND = 0.84;
const ARM = armRows(BASE, [0.055, 0.055, 0.052, 0.049, 0.039], HAND);
const EYES = eyesOn(SKULL, 0.068, 1.242, 0.032, 0.053);

// --- Who there is ----------------------------------------------------------------------------------------------

type Tint = Someone['tint'];

/** Hair made for a head of radius `r` at height `y`, moved onto the one everybody has. It is given that head as it lies there. */
function fitted(y: number, r: number, make: (skull: Shape) => Part[]): Part[] {
  const k = HEAD_R / r;
  const there = put(put(SKULL, [0, -HEAD_Y, 0]), [0, y, 0], [0, 0, 0], 1 / k);
  return make(there).map((p) => ({ stuff: 'hair', on: 'head', ...p, shape: put(put(p.shape, [0, -y, 0]), [0, HEAD_Y, 0], [0, 0, 0], k) }));
}

/** Carve parting lines into one sweep. They fan out from the crown and fade into the sides. */
function comb(hair: Shape, long: boolean): Shape {
  const partings = long ? [-0.19, -0.084, 0.051, 0.178] : [-0.154, -0.027, 0.118];
  return (x, y, z) => {
    const d = hair(x, y, z);
    if (z > -0.08 || d > 0.02) return d;
    const t = ease(1.48, long ? 0.92 : 1.08, y);
    const bend = long ? 0.044 * Math.sin(6 * t - 0.85) : 0.05 * cos(4.4 * t + 0.3);
    const fan = 0.57 + 0.43 * ease(0, 0.64, t);
    let groove = 0;
    for (const part of partings) {
      const along = x - (part * fan + bend);
      groove = max(groove, ease(long ? 0.035 : 0.027, 0, abs(along)));
    }
    return d + groove * (long ? 0.012 : 0.01) * ease(-0.08, -0.17, z) * ease(0.06, 0.34, t);
  };
}

const HAIR = {
  curls: (color: string): Part[] => {
    const crown = balls([[0, 1.46, 0.102, 0.096], [-0.119, 1.448, 0.06, 0.092], [0.121, 1.444, 0.061, 0.094],
      [-0.062, 1.512, -0.035, 0.095], [0.069, 1.514, -0.041, 0.093], [0, 1.451, -0.147, 0.079],
      [-0.135, 1.449, -0.079, 0.086], [0.134, 1.446, -0.079, 0.086]], 0.018);
    return [{ color, stuff: 'hair', on: 'head', shape: melt(0.018, crown, shell(SKULL, 0.016, 1.364, 1.247, 1.118, 0.036)) }];
  },
  quiff: (color: string): Part[] => [
    { color, stuff: 'hair', on: 'head', shape: melt(0.034, shell(SKULL, 0.026, 1.39, 1.239, 1.105, 0.03),
      egg([0, 1.433, 0.032], [0.174, 0.071, 0.152]), egg([-0.029, 1.469, 0.081], [0.088, 0.072, 0.097])) },
  ],
  silver: (color: string): Part[] => {
    const sides = mirror(tube([[0.093, 1.399, 0.032, 0.088], [0.194, 1.307, 0.079, 0.072], [0.215, 1.188, 0.012, 0.068], [0.155, 1.104, -0.049, 0.054]]));
    const sweep = tube([[-0.06, 1.398, 0.129, 0.06], [-0.154, 1.303, 0.128, 0.059], [-0.23, 1.23, 0.128, 0.041], [-0.266, 1.225, 0.105, 0.014]]);
    return [{ color, stuff: 'hair', on: 'head', shape: melt(0.022, sides, sweep, egg([0, 1.236, -0.107], [0.272, 0.19, 0.181])) }];
  },
  pony: (color: string): Part[] => [
    { color, stuff: 'hair', on: 'head', shape: shell(SKULL, 0.031, 1.385, 1.225, 1.097) },
    { color, stuff: 'hair', on: 'head', shape: melt(0.035,
      egg([-0.095, 1.47, -0.209], [0.173, 0.16, 0.156]),
      egg([-0.213, 1.296, -0.301], [0.148, 0.165, 0.149]),
      egg([-0.24, 1.143, -0.296], [0.11, 0.117, 0.113])) },
  ],
  wool: (color: string): Part[] => fitted(1.155, 0.232, () => [{
    color, fine: 0.62, shape: mirror(balls([[0.235, 1.194, 0.012, 0.038], [0.238, 1.14, -0.017, 0.04], [0.227, 1.18, -0.06, 0.041],
      [0.219, 1.11, -0.083, 0.043], [0.19, 1.17, -0.127, 0.052], [0.154, 1.107, -0.16, 0.055], [0.123, 1.16, -0.19, 0.052],
      [0.076, 1.08, -0.20, 0.059], [0.043, 1.14, -0.212, 0.057], [0.016, 1.082, -0.21, 0.052]], 0.012)),
  }]),
  brush: (color: string): Part[] => [
    { color, stuff: 'hair', on: 'head', shape: shell(SKULL, 0.022, 1.38, 1.202, 1.102, 0.034) },
  ],
  bob: (color: string): Part[] => {
    const tips = mirror(melt(0.016,
      tube([[0.167, 1.407, 0.034, 0.062], [0.222, 1.222, 0.072, 0.057], [0.209, 1.114, 0.066, 0.062], [0.161, 1.079, 0.044, 0.041]]),
      egg([0.213, 1.233, -0.015], [0.088, 0.196, 0.083])));
    return [{ color, stuff: 'hair', on: 'head', shape: melt(0.026, tips, egg([0, 1.227, -0.106], [0.288, 0.194, 0.168]), shell(SKULL, 0.023, 1.383, 1.231, 1.08)) }];
  },
  locs: (color: string): Part[] => {
    const locks = [-7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const a = i * 0.314;
      const at = (out: number, y: number, r: number) => [Math.sin(a) * out, y, -cos(a) * out, r];
      return tube([at(0.044, 1.463, 0.059), at(0.178, 1.405, 0.052), at(0.239, 1.277, 0.045), at(0.242, 1.115 + 0.022 * cos(i * 3), 0.041)]);
    });
    const fringe = mirror(tube([[0, 1.458, 0.055, 0.048], [0.048, 1.426, 0.138, 0.047], [0.098, 1.365, 0.194, 0.042]]));
    return [
      { color, stuff: 'hair', on: 'head', shape: melt(0.007, shell(SKULL, 0.025, 1.393, 1.246, 1.116), fringe, ...locks) },
      { color: '#dfa238', stuff: 'metal', on: 'head', shape: mirror(egg([0.21, 1.063, 0.131], [0.032, 0.048, 0.033])) },
    ];
  },
  // Four loose sweeps above the ears, with a part just to the right of centre.
  messy: (color: string): Part[] => {
    const fringe = [
      tube([[0.054, 1.45, 0.099, 0.059], [-0.016, 1.47, 0.154, 0.077], [-0.087, 1.419, 0.213, 0.069], [-0.145, 1.369, 0.208, 0.04]]),
      tube([[0.054, 1.44, 0.129, 0.06], [0.063, 1.399, 0.212, 0.042], [0.03, 1.349, 0.219, 0.024]]),
      tube([[0.047, 1.447, 0.083, 0.066], [0.128, 1.434, 0.133, 0.073], [0.208, 1.372, 0.101, 0.054], [0.254, 1.365, 0.08, 0.02]]),
      tube([[0.012, 1.455, 0.035, 0.08], [-0.103, 1.472, 0.028, 0.083], [-0.189, 1.438, 0.051, 0.06], [-0.233, 1.481, 0.054, 0.031]]),
    ];
    const sides = mirror(tube([[0.128, 1.415, 0.028, 0.079], [0.206, 1.379, 0.043, 0.072], [0.257, 1.322, 0.017, 0.049], [0.296, 1.309, -0.023, 0.019]]));
    const back = put(egg([0, 0, 0], [0.247, 0.206, 0.159]), [0, 1.281, -0.116], [0.15, 0.12, -0.17]);
    const hair = melt(0.032, shell(SKULL, 0.022, 1.402, 1.245, 1.122), sides, back, ...fringe);
    return [{ color, stuff: 'hair', on: 'head', fine: 0.74, shape: comb(hair, false) }];
  },
  // The part sits off centre. Both sides roll out over the ear, then turn under on the shoulder.
  waves: (color: string): Part[] => {
    const crown = shell(SKULL, 0.027, 1.404, 1.247, 1.126);
    const side = mirror(tube([[0.108, 1.431, 0.038, 0.087], [0.208, 1.334, 0.04, 0.076], [0.237, 1.203, 0.038, 0.063],
      [0.259, 1.092, 0.008, 0.082], [0.231, 1.023, 0.025, 0.078], [0.179, 0.99, 0.034, 0.049]]));
    // A broad curtain, fuller just above the shoulders, with a loose inward turn at the ends.
    const fall = egg([0, 1.203, -0.124], [0.254, 0.274, 0.158]);
    const back: Shape = (x, y, z) => {
      const wave = cos((y - 1.093) * 15 + x * 4);
      return fall(x * (0.91 - 0.06 * wave), y + 0.015 * cos(17 * x + 0.8) + 0.32 * x * x, z + 0.017 * wave);
    };
    const left = tube([[0.054, 1.458, 0.097, 0.055], [-0.038, 1.433, 0.143, 0.078], [-0.129, 1.355, 0.166, 0.065], [-0.231, 1.287, 0.121, 0.054], [-0.288, 1.274, 0.074, 0.027]]);
    const right = tube([[0.055, 1.458, 0.089, 0.057], [0.141, 1.403, 0.132, 0.063], [0.202, 1.313, 0.117, 0.054], [0.264, 1.243, 0.096, 0.038]]);
    return [{ color, stuff: 'hair', on: 'head', fine: 0.76, shape: comb(melt(0.038, crown, back, side, left, right), true) }];
  },
};
export type Haircut = keyof typeof HAIR;

/** Under a closed crown the hair lies flat. Leave the fringe and sides clear. */
function hairOf(who: Someone): Part[] {
  const high = who.gear === 'sunhat' ? 1.399 : who.gear === 'beanie' || who.gear === 'cap' ? 1.377 : 0;
  const hair = HAIR[who.hair](who.color);
  return high ? hair.map((p) => ({ ...p, shape: below(p.shape, high) })) : hair;
}

const EXTRAS = {
  moustache: (color: string): Part[] => fitted(1.265, 0.228, (skull) => {
    const lip = (x: number, y: number, r: number, out: number) => [...on(skull, x, y, out), r];
    return [
      { color, fine: 0.53, shape: mirror(tube([lip(0.004, 1.168, 0.027, 0.012), lip(0.044, 1.16, 0.038, 0.018), lip(0.095, 1.145, 0.031, 0.019), lip(0.14, 1.157, 0.021, 0.016), lip(0.152, 1.177, 0.009, 0.011)])) },
    ];
  }),
  glasses: (_color: string): Part[] => {
    const face = (x: number, y: number, out: number) => on(SKULL, x, y, out)[2];
    const glass = put((x, y, z) => hypot(hypot(x, y * 0.94) - 0.0587, z * 0.8) - 0.008, [0.07, 1.241, face(0.079, 1.236, 0.02)], [0, 0.34, 0]);
    const [edge0, z] = [0.136, face(0.136, 1.24, 0.024)];
    return [
      { color: '#3a2c2a', stuff: 'gloss', on: 'head', fine: 0.4, shape: melt(0.004, mirror(glass), tube([[-0.024, 1.246, face(0.024, 1.246, 0.018), 0.006], [0, 1.254, face(0, 1.254, 0.018), 0.006], [0.024, 1.246, face(0.024, 1.246, 0.018), 0.006]], 5), mirror(tube([[edge0, 1.243, z, 0.0062], [0.193, 1.24, 0.13, 0.0058], [0.232, 1.232, 0.04, 0.0058], [0.236, 1.215, -0.02, 0.0056]], 6))) },
    ];
  },
  beard: (color: string): Part[] => {
    const chin = melt(0.049, grow(SKULL, 0.031), egg([0, 1.075, 0.104], [0.158, 0.085, 0.104]));
    const line: Shape = (x, y, z) => y - (1.134 + 0.047 * ease(0.018, 0.108, abs(x)) + 0.056 * ease(0.167, 0.214, abs(x))) + 0.6 * max(0, -z);
    return [{ color, stuff: 'hair', on: 'head', // It ends at the ears. Behind them the nape stays bare.
      shape: (x, y, z) => edge(edge(chin(x, y, z), line(x, y, z), 0.024), -0.004 - z, 0.03) }];
  },
};
export type Extra = keyof typeof EXTRAS;

function features({ color, extra }: Someone): Part[] {
  return extra ? EXTRAS[extra](color) : [];
}

/** The head everybody has, in somebody's skin. */
const headOf = (skin: string): Part => ({ color: skin, stuff: 'skin', on: 'head', fine: 0.9, shape: melt(0.024, SKULL, egg([0, 1.209, 0.219], [0.018, 0.015, 0.011]), ear(HEAD_R - 0.001, 1.195, 0.88)) });

// --- What they wear --------------------------------------------------------------------------------------------

interface Clothes extends Pick<Outfit, 'most' | 'follows' | 'loose' | 'hemDepth' | 'parts'> { paint: (c: Brush, back: boolean) => void }
/** Marks in baked clothes: the colour of whoever wears them, and a darker one. */
const [MAIN, DEEP] = ['#ff00ff', '#00ffff'];
const WHITE = '#ffffff';

/** What is printed on somebody's holiday shirt: it only needs painting, so each has their own. */
const PRINTS = {
  hibiscus: (c, _main, deep) => scatter(c, 0.153, -0.5, 0.55, 0.55, 1.1, (i) => (i % 3 ? flower(c, 0.069, '#ff764e', '#ffcc41') : leaf(c, 0.071, deep)), 6),
  palms: (c, _main, deep) => scatter(c, 0.15, -0.5, 0.5, 0.55, 1.1, (i) => palm(c, 0.075, i % 2 ? '#ffe2b0' : deep), 0.6),
  orchids: (c, _main, deep) => scatter(c, 0.125, -0.5, 0.5, 0.55, 1.1, (i) => (i % 2 ? flower(c, 0.052, '#f3c9ef', '#ffd34d') : leaf(c, 0.05, deep)), 6),
  leaves: (c, _main, deep) => scatter(c, 0.095, -0.5, 0.5, 0.55, 1.1, (i) => leaf(c, 0.062, i % 2 ? '#d8f0c8' : deep), 6),
  pineapples: (c) => scatter(c, 0.234, -0.5, 0.55, 0.55, 1.12, () => pineapple(c, 0.103), 0.52),
  surf: (c, _main, deep) => {
    // Waves, one row above the other.
    c.lineCap = 'round';
    for (let row = 0, y = 0.52; y < 1.1; y += 0.047, row++) {
      c.strokeStyle = row % 2 ? '#dcecff' : deep;
      c.lineWidth = 0.013;
      c.beginPath();
      for (let i = 0; i <= 120; i++) { const x = -0.6 + i / 100; c[i ? 'lineTo' : 'moveTo'](x, y + 0.012 * Math.sin(x * 62 + row * 1.7)); }
      c.stroke();
    }
  },
  daisies: (c, _main, deep) => scatter(c, 0.078, -0.5, 0.5, 0.55, 1.1, (i) => flower(c, 0.027, i % 4 ? '#ffffff' : deep, '#ffc93c'), 6),
  gold: (c, _main, deep) => scatter(c, 0.159, -0.5, 0.55, 0.55, 1.1, () => flower(c, 0.068, '#ffe5a0', deep), 0.8),
  sails: (c, _main, deep) => scatter(c, 0.115, -0.5, 0.5, 0.55, 1.1, () => {
    c.fillStyle = '#fff3d4';
    c.beginPath(); c.moveTo(-0.027, -0.009); c.lineTo(0.003, 0.033); c.lineTo(0.003, -0.009); c.fill();
    c.fillStyle = deep;
    c.beginPath(); c.moveTo(0.009, -0.009); c.lineTo(0.009, 0.02); c.lineTo(0.029, -0.009); c.fill();
    rect(c, '#fbb462', -0.029, -0.022, 0.031, -0.014);
  }, 0.25),
  blossom: (c, _main, deep) => scatter(c, 0.107, -0.5, 0.5, 0.55, 1.1, (i) => i % 3 ? leaf(c, 0.048, deep) : flower(c, 0.043, '#fff3cc', '#ffad39'), 5),
} satisfies Record<string, (c: Brush, main: string, deep: string) => void>;
export type Print = keyof typeof PRINTS;

export type Cut = 'track' | 'broad' | 'camp' | 'sport' | 'holiday' | 'jumper' | 'tee' | 'vest' | 'open' | 'blouse';

const arms = {
  regular: armRows(BASE, [0.074, 0.072, 0.065, 0.063, 0.055], HAND),
  strong: armRows(BASE, [0.104, 0.096, 0.084, 0.082, 0.072], HAND),
  slim: armRows(BASE, [0.067, 0.064, 0.059, 0.056, 0.049], HAND),
};
const night = (wear: keyof typeof cuts) => (tint: Tint, _print: Print, look: number) =>
  evening(cuts[wear](look), tint, BASE, SKULL, ARM, HAND, wear === 'guest');
const armsOf = (cut: Cut) => cut === 'broad' ? arms.strong : cut === 'tee' || cut === 'blouse' || cut === 'sport' ? arms.slim : arms.regular;
export const CAST_WRIST = arms.regular[5];
export function wristOf(key: string): number[] {
  const file = filesOf(key);
  return file && CLOTHES[file.wear] === everyday ? armsOf(file.who.cut)[5] : ARM[5];
}

/** Leather sandals with two broad bands over the instep. */
function sandals(): Part[] {
  const pair = (shape: Shape) => feet(shape, 0.107, 0, 0.27);
  const band = (z: number, height: number) => tube([[-0.077, 0.026, z, 0.019], [-0.071, 0.069, z, 0.02],
    [-0.043, height - 0.009, z, 0.021], [0, height, z, 0.021], [0.043, height - 0.009, z, 0.021],
    [0.071, 0.069, z, 0.02], [0.077, 0.026, z, 0.019]]);
  return [
    { color: WHITE, stuff: 'skin', on: 'legs', shape: pair(melt(0.028, bareFoot, egg([0, 0.064, 0.078], [0.08, 0.049, 0.088]))) },
    { color: '#543424', stuff: 'leather', on: 'legs', shape: pair(sole(0, 0.039, 0.099, 0.081, 0.112, 0.012)) },
    { color: '#804025', stuff: 'leather', on: 'legs', shape: pair(join(band(0.099, 0.113), band(0.029, 0.131))) },
  ];
}

function sneakers(color: string, bottom: string, trim: string): Part[] {
  const pair = (shape: Shape) => feet(shape, 0.107, 0, 0.24);
  const tie = (y: number, z: number) => tube([[-0.042, y - 0.011, z, 0.009], [0, y, z + 0.004, 0.01], [0.042, y - 0.011, z, 0.009]]);
  return [
    { color: bottom, stuff: 'cloth', on: 'legs', shape: pair(sole(0, 0.047, 0.098, 0.086, 0.099, 0.016)) },
    { color, stuff: 'cloth', on: 'legs', shape: pair(above(upper(0.006), 0.032)) },
    { color: trim, stuff: 'cloth', on: 'legs', shape: pair(mirror(put(brick([0, 0, 0], [0.014, 0.039, 0.016], 0.009), [0.073, 0.081, 0.035], [-0.51, 0, 0]))) },
    { color: '#fff2db', stuff: 'cloth', on: 'legs', fine: 0.66, shape: pair(join(tie(0.169, 0.077), tie(0.14, 0.113))) },
  ];
}

// Rounded forearms flow into a mitten. Only the thumb stands out from the palm.
function bareArms(arm: number[][], trunk: Shape, broad: boolean): Part[] {
  const [x, y, z] = BASE.hand;
  const r = broad ? 0.073 : 0.059;
  const fist = melt(0.026, egg([x, y, z], [r, r * 1.38, r * 1.06]), egg([x - 0.029, y + 0.012, z + r * 0.79], [0.033, 0.044, 0.031]));
  const shoulder = egg([0.121, 0.943, 0], [broad ? 0.107 : 0.081, broad ? 0.079 : 0.066, broad ? 0.086 : 0.066]);
  const armAndHand = melt(0.046, tube(arm), shoulder, fist);
  return [{ color: WHITE, stuff: 'skin', fine: 0.83, shape: melt(0.047, trunk, limb([0, 0.923, 0], [0, 1.088, 0], 0.099, 0.069), mirror(armAndHand)) }];
}

/** Everyday clothes keep the same joints and change the amount of cloth and muscle around them. */
const everyday = (tint: Tint, print: Print, look: number): Clothes => {
  const cutName = PEOPLE[look].cut;
  const sport = cutName === 'sport', tee = cutName === 'tee', hoodie = cutName === 'jumper';
  const tropical = cutName === 'holiday' || cutName === 'camp';
  const { main, deep, trousers: low } = tint;
  const broad = cutName === 'broad', open = cutName === 'open', track = cutName === 'track';
  const tank = broad || track || cutName === 'sport' || cutName === 'vest';
  const arm = armsOf(cutName);
  const width = broad ? 0.226 : hoodie || tropical ? 0.205 : open || tee || cutName === 'blouse' ? 0.174 : 0.189;
  const depth = broad ? 0.182 : hoodie ? 0.163 : 0.144;
  const trunk = loft([[0.55, 0.118, 0.098], [0.72, width - 0.022, depth - 0.015], [0.854, width, depth], [0.926, width - 0.012, depth - 0.018], [0.99, 0.07, 0.068]], 2.1, 0.024);
  const skin = bareArms(arm, trunk, broad);
  const hem = open ? 0.532 : tropical ? 0.541 : tee || sport ? 0.628 : 0.591;
  const body = loft([[hem, width, depth + 0.013], [hem + 0.042, width + 0.016, depth + 0.026], [0.746, width + 0.008, depth + 0.022], [0.847, width + 0.014, depth + 0.018], [0.932, width + 0.006, depth + 0.007], [0.995, width - 0.028, depth - 0.014], [1.053, 0.081, 0.085]], 2.14, 0.024);
  const s = sleeve(BASE, arm, hoodie ? 1.86 : tee ? 0.59 : tropical ? 0.716 : 0.688, hoodie ? [0.033, 0.031, 0.038, 0.043, 0.04, 0.024] : [0.025, 0.027, open || cutName === 'blouse' ? 0.032 : 0.023, 0.022, 0.026, 0.027]);
  const shoulder = mirror(egg([0.115, 0.952, 0], [broad ? 0.13 : 0.099, 0.089, broad ? 0.123 : 0.102]));
  // Keep the turned edge and sleeve in the same surface so the elbow cannot tear the seam open.
  const rolled: Shape = (x, y, z) => {
    const past = s.past(x, y, z), side = s.tube(x, y, z);
    return Math.min(edge(side, past, 0.012), edge(side - 0.016, abs(past + 0.018) - 0.034, 0.013));
  };
  const cloth = tank ? melt(0.033, body, shoulder) : melt(0.036, body, shoulder, mirror(hoodie ? s.shape : rolled));
  const parts: Part[] = [...skin];
  if (tank) {
    // Bind both armholes and the scoop neck in a contrasting tape.
    const neck = egg([0, 1.074, 0.076], [0.089, 0.139, 0.199]);
    const armholes = mirror(egg([broad ? 0.249 : 0.224, 0.913, 0], [0.116, 0.156, 0.224]));
    const opening = join(neck, armholes);
    const vest = cut(turned(cloth, [neck, armholes, level(hem)], 0.005, 0.026), opening);
    parts.push({ color: WHITE, stuff: 'cloth', painted: true, wrap: topWrap, shape: vest });
    const tape = cut(grow(vest, 0.009), (x, y, z) => 0.024 - opening(x, y, z));
    parts.push({ color: deep, stuff: 'cloth', fine: 0.7, shape: tape });
    parts.push({ color: main, stuff: 'cloth', on: 'body', shape: band(body, hem + 0.015, 0.02, 0.009, 0.012) });
    if (track || sport) {
      const strip = cuff(sleeve(BASE, arm, 1.85, 0.018), 0, 0.071, 0.003);
      parts.push({ color: track ? '#383449' : '#fff1db', stuff: 'cloth', on: 'arms', shape: sport ? mirror(strip) : (x, y, z) => strip(-x, y, z) });
    }
  } else if (hoodie) {
    const hood = melt(0.03, ring([0, 1.015, -0.024], 0.15, 0.052, 0.91), egg([0, 0.92, -0.14], [0.139, 0.109, 0.082]));
    const pouch = patch(body, [[-0.123, 0.637], [-0.119, 0.708], [-0.073, 0.785], [0.073, 0.785], [0.119, 0.708], [0.123, 0.637]], 0.009, 0.014, 0.012);
    const tie = mirror(tube([[0.064, 0.991, 0.126, 0.012], [0.073, 0.926, 0.163, 0.014], [0.079, 0.828, 0.185, 0.011]]));
    parts.push({ color: WHITE, stuff: 'cloth', painted: true, wrap: topWrap, shape: cloth },
      { color: main, stuff: 'cloth', on: 'chest', shape: hood },
      { color: main, stuff: 'cloth', on: 'body', shape: grow(pouch, 0.011) },
      { color: '#563429', stuff: 'leather', on: 'chest', shape: tie },
      { color: deep, stuff: 'cloth', on: 'body', shape: band(body, 0.61, 0.027, 0.006) },
      { color: deep, stuff: 'cloth', on: 'arms', shape: mirror(cuff(s, -0.014, 0.044, 0.008)) });
  } else {
    const neck = tee ? egg([0, 1.057, 0.058], [0.092, 0.094, 0.177]) : vee(0.87, 1.04, 0.11);
    const opening: Shape = (x, y, z) => max(abs(x) - 0.045 - 0.06 * (0.9 - y), -z);
    const shirt = cut(cloth, open ? join(neck, opening) : neck);
    parts.push({ color: WHITE, stuff: 'cloth', painted: true, wrap: topWrap, shape: shirt });
    if (!tee) parts.push({ color: main, on: 'chest', shape: collar(cloth, 1.009, 0.089, 0.127, 0.068, 0.007) });
    if (open) {
      parts.push({ color: '#fff3da', stuff: 'cloth', shape: above(cut(grow(body, -0.009), egg([0, 1.029, 0.08], [0.078, 0.091, 0.152])), 0.61) },
        { color: '#f5e1bf', on: 'chest', shape: buttons(body, [[-0.068, 0.85], [-0.074, 0.75], [-0.081, 0.65]], 0.014, 0.01) });
    } else if (!tee) {
      parts.push({ color: main, on: 'body', shape: patch(body, [[-0.016, hem + 0.02], [0.016, hem + 0.02], [0.016, 0.868], [-0.016, 0.868]], 0.003, 0.005) },
        { color: '#ffe6bd', on: 'body', shape: buttons(body, [[0, 0.842], [0, 0.744], [0, 0.646]], 0.011, 0.012) });
    }
  }
  const long = open || hoodie;
  const end = long ? 0.107 : broad || tropical ? 0.326 : sport ? 0.404 : 0.365;
  const leg = loft([[end - 0.01, 0.103, 0.109, 0.117], [0.433, 0.108, 0.12, 0.115], [0.528, 0.115, 0.134, 0.096], [0.623, 0.08, 0.1, 0.079]], 2.2, 0.018);
  const legs = melt(0.036, mirror(leg), loft([[0.43, 0.145, 0.119], [0.54, 0.184, 0.152], [0.665, 0.15, 0.122]], 2.16, 0.02));
  parts.push({ color: WHITE, stuff: 'cloth', on: 'legs', painted: true, wrap: lowWrap, shape: above(legs, end) });
  if (!long) {
    const shin = mirror(loft([[0.052, 0.06, 0.06, 0.105], [0.157, 0.075, 0.076, 0.103], [0.274, 0.085, 0.086, 0.1], [0.46, 0.09, 0.092, 0.096]], 2, 0.02));
    parts.push({ color: WHITE, stuff: 'skin', on: 'legs', shape: shin });
    if (cutName !== 'holiday') {
      parts.push({ color: track ? main : '#fff1de', stuff: 'cloth', on: 'legs', shape: below(grow(shin, 0.008), tee ? 0.236 : 0.18) });
      if (tee) parts.push({ color: '#cb4433', stuff: 'cloth', on: 'legs', shape: band(shin, 0.207, 0.011, 0.011) });
    } else parts.push(...sandals());
  }
  if (!broad && !track) parts.push({ color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', shape: mirror(band(leg, end + 0.024, 0.029, 0.009, 0.014)) });
  if (cutName !== 'holiday') parts.push(...sneakers(open ? '#86512f' : track || sport || cutName === 'vest' ? '#3d557a' : '#f1dab9', open ? '#5e3926' : '#fff5db', broad ? '#4f372e' : main));
  // Keep the shorts under the wide vest when it lifts away from the hip.
  return { parts, loose: broad ? 0.12 : undefined, paint: (c, back) => {
    rect(c, main, -1, 0, 1, RAISED);
    if (tropical || cutName === 'vest') PRINTS[print](c, main, deep);
    if (sport) for (const x of [-0.29, 0.181]) rect(c, '#f7e9d8', x, hem, x + 0.109, 1.06);
    stitch(c, hem + 0.019, deep, -0.5, 0.5);
    rect(c, low, -1, RAISED, 1, 2);
    if (!track && !broad) rect(c, sport ? '#fff1dc' : 'rgba(255,244,227,.23)', -1, RAISED + end - 0.008, 1, RAISED + end + 0.057);
    if (broad) for (const [x, y, angle] of [[-0.151, 0.445, 0.31], [0.135, 0.349, 1.3], [0.222, 0.551, 0.6], [0.015, 0.631, -0.4]]) {
      c.save(); c.translate(x, RAISED + y); c.rotate(angle); flower(c, 0.078, '#f5dfb1', '#c4a364'); c.restore();
    }
    if (track || sport) for (const x of [-0.283, 0.243]) rect(c, '#fff3db', x, RAISED + 0.36, x + 0.04, RAISED + 0.65);
    sewTrousers(c, back, legs, 0.62, 0.47, 0.158, end + 0.02, 'rgba(255,255,255,0.22)');
  } };
};
const CLOTHES = { plaza: everyday, island: everyday, casino: night('casino'), guest: night('guest'), staff: night('staff') };
export type Wear = keyof typeof CLOTHES;
export const WEARS = Object.keys(CLOTHES) as Wear[];

// --- Putting them together -------------------------------------------------------------------------------------

/** The name of somebody in some clothes, as bodies.ts and all that asks it wants it. */
export const wearing = (wear: Wear, look: number): string => `${wear}${((look % PEOPLE.length) + PEOPLE.length) % PEOPLE.length}`;
/** Places that dress people alike share a single geometry, paint job and material. */
export function sharedLook(key: string): string {
  const [, place, look] = /^([a-z]+)(\d+)$/.exec(key) ?? [];
  const first = WEARS.find((wear) => CLOTHES[wear] === CLOTHES[place as Wear]);
  return first && first !== place ? first + look : key;
}

/** The files such a name is made of. */
function pattern(wear: Wear, look: number): string {
  if (wear in cuts) return eveningFile(wear as keyof typeof cuts, look);
  if (CLOTHES[wear] !== everyday) return wear;
  const cut = PEOPLE[look].cut;
  return cut === 'jumper' ? 'plaza' : cut === 'holiday' ? 'island' : 'day' + cut;
}
export function filesOf(key: string): { wear: Wear; clothes: string; head: string; who: Someone } | undefined {
  const [, wear, n] = /^([a-z]+)(\d+)$/.exec(key) ?? [];
  if (!WEARS.includes(wear as Wear) || !PEOPLE[Number(n)]) return undefined;
  const clothes = pattern(wear as Wear, Number(n));
  const head = headKey(wear as Wear, Number(n));
  const person = PEOPLE[Number(n)];
  const dressed = head.startsWith('personBare') || head.startsWith('personHouse') ? { ...person, gear: undefined } : person;
  const who = head === 'personHouselender' ? { ...dressed, skin: '#e69a54' } : wear in cuts ? eveningLook(dressed, Number(n)) : dressed;
  return { wear: wear as Wear, clothes, head, who };
}

// Gear is sewn into the hair bake. Keep face details (including prescription glasses).
const removeGear: Partial<Record<Wear, readonly NonNullable<Someone['gear']>[]>> = {
  casino: ['band', 'sunglasses', 'sunhat', 'visor', 'camera', 'beanie', 'cap', 'headphones', 'daypack', 'satchel'],
};
function headKey(wear: Wear, look: number) {
  if (wear === 'staff' || wear === 'guest') return `personHouse${houseHead(wear, look)}`;
  const gear = PEOPLE[look].gear;
  return gear && removeGear[wear]?.includes(gear) ? `personBare${look}` : `person${look}`;
}

/** What tools/people.mjs bakes. */
const heads = new Set<string>();
const patterns = new Map<string, { wear: Wear; look: number }>();
for (const wear of WEARS) PEOPLE.forEach((_, look) => {
  if (sharedLook(wear + look) !== wear + look) return;
  heads.add(headKey(wear, look));
  const name = pattern(wear, look);
  if (!patterns.has(name)) patterns.set(name, { wear, look });
});
export const BAKED = [...patterns.keys(), ...heads];

/** Only combinations made in this wardrobe can reuse an unpacked piece. */
export function pieceUses(wears: readonly Wear[]): Map<string, number> {
  const counts = new Map<string, number>();
  const keys = new Set(wears.flatMap(wear => PEOPLE.map((_, look) => sharedLook(wear + look))));
  for (const key of keys) {
    const { head, clothes } = filesOf(key)!;
    for (const name of [head, clothes]) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}
const plain = { frame: BASE, build: BUILD, rough: 0.7, eyes: EYES };
const nightFace = { ...plain, eyes: eyesOn(SKULL, 0.06, 1.24, 0.022, 0.036) };
const lender = { ...plain, build: { ...BUILD, head: 1.22 }, eyes: LENDER_EYES };
/** An outfit for a dressed person, or for one of the two halves. The other half only throws its shade then. */
export function castOutfit(key: string): Outfit | undefined {
  const marks: Tint = { main: MAIN, deep: DEEP, trousers: '#808080' };
  const n = /^person(?:Bare)?(\d+)$/.exec(key)?.[1];
  const role = key.startsWith('personHouse') ? house[key.slice('personHouse'.length) as keyof typeof house] : undefined;
  if (role || (n !== undefined && PEOPLE[Number(n)])) {
    const chest = loft([[0.8, 0.17, 0.14], [0.89, 0.156, 0.124], [0.95, 0.122, 0.1], [1.0, 0.084, 0.084], [1.06, 0.066, 0.066]]);
    const who = role ? { ...PEOPLE[role.look], gear: undefined, color: role.color }
      : key.startsWith('personBare') ? { ...PEOPLE[Number(n)], gear: undefined } : PEOPLE[Number(n)];
    if (role === house.lender) return { ...lender, most: 11500, parts: sharkFace() };
    const hair = hairOf(who);
    if (key.startsWith('personBare')) uncover(who, hair, SKULL);
    if (role) for (const part of hair) part.shape = below(part.shape, role.crown);
    return { ...plain, most: role ? 9800 : key.startsWith('personBare') ? 5100 : 23500, parts: [headOf(who.skin), ...hair, ...features(who), ...(who.gear ? GEAR[who.gear]() : []), { color: WHITE, ghost: true, shape: chest }] };
  }
  const cut = patterns.get(key);
  if (cut) {
    const { parts, paint, ...cutDetails } = CLOTHES[cut.wear](marks, PEOPLE[cut.look].print, cut.look);
    return { ...(key === 'staffshark' ? lender : plain), ...cutDetails, most: cutDetails.most ?? (cut.wear in cuts ? 13500 : 23500), paint, parts: [...parts, { color: WHITE, ghost: true, on: 'head', shape: SKULL }] };
  }
  const files = filesOf(key);
  if (!files) return undefined;
  const { parts, paint, hemDepth } = CLOTHES[files.wear](files.who.tint, files.who.print, Number(key.slice(files.wear.length)));
  return { ...(files.clothes === 'staffshark' ? lender : files.wear in cuts ? nightFace : plain), hemDepth, paint, parts: [...parts, headOf(files.who.skin)] };
}

/** As stuff.ts writes a colour into a point, in the steps pack.ts keeps, so that neck and head are exactly alike. */
const rooted = (hex: string): number[] => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return Math.round(Math.sqrt(v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 255) / 255; });
/** One body out of baked clothes and a head, in the colours of `who`. */
export function dress(clothes: Mould, head: Mould, who: Someone): Mould {
  const count = clothes.position.length / 3;
  const all = <T extends Float32Array | Uint16Array>(a: T, b: T): T => { const to = new (a.constructor as new (n: number) => T)(a.length + b.length); to.set(a); to.set(b, a.length); return to; };
  const color = all(clothes.color, head.color);
  const [skin, main, deep] = [who.skin, who.tint.main, who.tint.deep].map(rooted);
  for (let i = 0; i < color.length; i += 4) {
    const [r, g, b] = [color[i], color[i + 1], color[i + 2]];
    // Plain trim bakes its shade into the mark itself. Other fabrics carry it in alpha (stuff.ts).
    const kind = Math.floor(color[i + 3] / 2 + 0.02);
    const marked = kind === 0 ? b > 0 : b === 1;
    const to = kind === 1 ? skin : !marked ? undefined : r === b && g === 0 ? main : g === b && r === 0 ? deep : undefined;
    if (to && kind === 0) {
      for (let k = 0; k < 3; k++) color[i + k] = to[k] * to[k] * b;
    } else if (to) color.set(to, i);
  }
  const index = new Uint32Array(clothes.index.length + head.index.length);
  index.set(clothes.index);
  for (let i = 0; i < head.index.length; i++) index[clothes.index.length + i] = head.index[i] + count;
  return {
    position: all(clothes.position, head.position), normal: all(clothes.normal, head.normal), color, uv: all(clothes.uv!, head.uv!),
    skinIndex: all(clothes.skinIndex!, head.skinIndex!), skinWeight: all(clothes.skinWeight!, head.skinWeight!), index,
  };
}

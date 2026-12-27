/** Broke by Midnight. The same pattern can be cut in different colours, but a fur collar needs its own silhouette.
 * The bake keeps the shape of each cut once. Players and house guests keep their own skin and hair. */
import type { Someone } from '../people';
import { balls, band, buttons, collar, cuff, elbows, flesh, lowWrap, on, patch, RAISED, sewTrousers, shell, sleeve, tube, topWrap, trainers, trousers, tucked, worn } from './cardroom';
import { flower, palm, rand, rect, stitch, thread, type Brush, type Frame, type Part } from './dress';
import { above, egg, grow, join, limb, melt, mirror, put, type Shape, type V } from './sculpt';
import { folds, loft } from './tailor';

const { atan2, cos, sin, PI } = Math;
const INK = '#211c30', SILK = '#fff2d6', BRASS = '#ffbe50', WINE = '#ab213d';
const suits = ['gold', 'tux', 'wrap', 'jade', 'bowling', 'plaid', 'boa', 'copper', 'varsity', 'coral'] as const;
type Cut = typeof suits[number] | 'dealer' | 'counter' | 'bar' | 'shark' | 'boater' | 'plume';
// Mickey, Lola, Vince, Dot, Roxy and Earl. Several outfits use an existing cut in
// somebody else's colours. Only the striped boater and feathered gown need new meshes.
const guests: Cut[] = ['boater', 'coral', 'copper', 'plume', 'wrap', 'boater'];
export const cuts = {
  casino: (look: number): Cut => suits[look % suits.length],
  staff: (look: number): Cut => look === 5 ? 'shark' : look === 4 ? 'counter' : look === 1 ? 'bar' : 'dealer',
  guest: (look: number): Cut => guests[look % guests.length],
};

// A change of day shirt should never recolour an evening dress.
const colours = [
  ['#ba701e', '#733412'], ['#a51e2d', '#781a21'], ['#661731', '#46152c'], ['#14543e', '#093525'],
  ['#9abb49', '#698834'], ['#305597', '#1d3768'], ['#f18eaa', '#c0507b'], ['#d86021', '#93370d'],
  ['#187482', '#214455'], ['#ee5d53', '#bd433d'],
];
export function eveningLook(person: Someone, look: number): Someone {
  const [main, deep] = colours[look % colours.length];
  return { ...person, tint: { ...person.tint, main, deep } };
}

export function eveningFile(wear: keyof typeof cuts, look: number): string {
  const cut = cuts[wear](look);
  return (suits.some(name => name === cut) ? 'casino' : wear) + cut;
}

/** House uniforms borrow the friends’ hairstyles, trimmed under each cap. The shark has his own face. */
export const house = {
  moustache: { look: 1, color: '#462630', crown: 1.514 },
  silver: { look: 4, color: '#cba68d', crown: 1.404 },
  bob: { look: 6, color: '#352635', crown: 1.52 },
  waves: { look: 9, color: '#643536', crown: 1.6 },
  lender: { look: 5, color: '#241f2b', crown: 1.52 },
};
export function houseHead(wear: 'guest' | 'staff', look: number): keyof typeof house {
  const cut = cuts[wear](look);
  if (cut === 'shark') return 'lender';
  if (cut === 'counter') return 'silver';
  if (cut === 'plume') return 'waves';
  if (cut === 'coral') return 'bob';
  if (cut === 'copper') return 'moustache';
  if (cut === 'wrap') return 'waves';
  if (cut === 'bar') return 'moustache';
  if (cut === 'dealer') return look === 3 ? 'bob' : 'moustache';
  return look % guests.length === 5 ? 'silver' : 'bob';
}

/** Extend the cropped styles under the plaza hats without changing the cut around the ears. */
export function uncover(who: Someone, hair: Part[], skull: Shape) {
  if (who.hair === 'bob') {
    const fringe = Array.from({ length: 7 }, (_, i) => {
      const x = (i - 3) * 0.05;
      return egg([x, 1.413 - 2 * x * x, 0.154 - 1.55 * x * x], [0.049, 0.06, 0.069]);
    });
    hair[0].shape = melt(0.012, hair[0].shape, shell(skull, 0.049, 1.401, 1.184, 1.098), ...fringe);
  } else if (who.hair === 'brush' || who.hair === 'curls') {
    const thick = who.hair === 'curls', rows = thick ? 4 : 3;
    const ringlets: number[][] = [];
    for (let row = 0; row < rows; row++) {
      const n = 6 + 4 * row, a = 0.48 + 0.53 * row;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.45 * row) * PI * 2 / n;
        const radius = (thick ? 0.266 : 0.226) * sin(a);
        const y = 1.243 + 0.239 * cos(a) + 0.009 * sin(7 * i);
        const z = radius * cos(t);
        if (z > 0.06 && y < 1.33) continue;
        ringlets.push([radius * sin(t), y, z, (thick ? 0.089 : 0.069) + 0.007 * sin(t * 3)]);
      }
    }
    hair[0].shape = melt(0.01, hair[0].shape, balls(ringlets, 0.009));
  } else if (who.hair === 'pony') {
    // One long fall from the high tie. The end turns back just above the shoulder.
    hair[1].shape = tube([[0, 1.423, -0.164, 0.091], [-0.079, 1.536, -0.204, 0.115],
      [-0.167, 1.493, -0.245, 0.112], [-0.213, 1.271, -0.271, 0.097],
      [-0.209, 1.081, -0.25, 0.082], [-0.273, 1.032, -0.219, 0.05], [-0.322, 1.079, -0.205, 0.012]]);
    hair.push({ color: BRASS, on: 'head', stuff: 'metal', shape: egg([-0.086, 1.451, -0.175], [0.107, 0.052, 0.114]) });
  } else if (who.hair === 'quiff') {
    hair[0].color = '#67402d';
    hair[0].shape = melt(0.018, hair[0].shape,
      tube([[0.204, 1.338, 0.084, 0.051], [0.106, 1.425, 0.143, 0.065], [-0.08, 1.46, 0.162, 0.084], [-0.111, 1.565, 0.142, 0.054], [-0.067, 1.613, 0.139, 0.031], [0.012, 1.601, 0.135, 0.008]]));
  } else if (who.hair === 'messy') {
    // Preserve the part in the day cut and turn its ends out at the nape.
    const rolls = mirror(balls([[0.229, 1.301, -0.037, 0.073], [0.193, 1.211, -0.111, 0.078],
      [0.14, 1.171, -0.158, 0.084], [0.058, 1.171, -0.191, 0.068], [0.193, 1.356, -0.139, 0.081],
      [0.093, 1.359, -0.191, 0.071], [0.073, 1.278, -0.219, 0.065], [0.139, 1.259, -0.208, 0.07]], 0.015));
    hair[0].shape = melt(0.012, hair[0].shape, rolls);
  } else if (who.hair === 'waves') {
    const wave = mirror(tube([[0.235, 1.295, 0.07, 0.053], [0.21, 1.196, 0.081, 0.067],
      [0.257, 1.101, 0.075, 0.083], [0.311, 1.101, 0.029, 0.048], [0.34, 1.137, -0.004, 0.015]]));
    const set = melt(0.019, wave, hair[0].shape);
    hair[0].shape = grow(set, (x, y, z) => {
      const along = z < 0 ? x + 0.032 * sin(y * 25 + 2 * x) : y - 0.64 * x + 2.3 * x * x;
      return 0.008 + 0.007 * cos(along * 73);
    });
  } else if (who.hair === 'locs') {
    const ends = Array.from({ length: 7 }, (_, j) => {
      const a = (j - 3) * 0.314;
      return [0.238 * sin(a), 1.077 + 0.022 * cos((j - 3) * 3), -0.238 * cos(a), 0.036];
    });
    hair.push({ color: BRASS, shape: balls(ends), on: 'head', stuff: 'metal' });
  } else if (who.hair === 'silver') {
    const crest = tube([[0.08, 1.409, 0.102, 0.05], [0.048, 1.481, 0.107, 0.084], [-0.06, 1.448, 0.155, 0.088], [-0.183, 1.332, 0.151, 0.078], [-0.243, 1.245, 0.118, 0.053], [-0.296, 1.249, 0.091, 0.016]]);
    const roll = tube([[0.04, 1.427, 0.039, 0.081], [-0.098, 1.407, 0, 0.102], [-0.213, 1.231, -0.043, 0.087], [-0.132, 1.142, -0.181, 0.062]]);
    const nape = tube([[-0.221, 1.259, -0.085, 0.067], [-0.195, 1.162, -0.152, 0.076], [-0.099, 1.114, -0.171, 0.066], [0.008, 1.12, -0.227, 0.032]]);
    const back = melt(0.024, hair[0].shape, shell(skull, 0.042, 1.415, 1.23, 1.137), crest, roll, nape);
    // Broad curved ridges follow the part all the way round the back.
    hair[0].shape = grow(back, (x, y, z) => {
      const t = y - 1.273;
      const backComb = (x - 0.64 * t + 0.86 * t * t) * 55;
      const frontComb = (y - 0.67 * x + 1.47 * x * x) * 102;
      const groove = (a: number) => Math.pow(0.5 + 0.5 * cos(a), 3);
      if (z < 0) return Math.min(1, -z * 12) * (0.012 - 0.016 * groove(backComb));
      return Math.min(1, z * 12) * (0.006 - 0.01 * groove(frontComb));
    });
  }
}

const bow = (at: V, angle = 0, size = 1) => put(join(
  mirror(put(egg([0, 0, 0], [0.054, 0.041, 0.022]), [0.049, 0, 0], [0, -0.15, 0.23])),
  egg([0, 0, 0.014], [0.026, 0.029, 0.024])), at, [0, 0, angle], size);

/** A row of irregular overlapping tufts. The large ones break the outline. */
function fur(n: number, along: (u: number) => V, size: number): Shape {
  const tufts = Array.from({ length: n }, (_, i) => {
    const [x, y, z] = along(i / (n - 1));
    return [x + 0.012 * sin(i * 19), y + 0.012 * sin(i * 7), z + 0.01 * cos(i * 7), size * (0.82 + 0.18 * cos(i * 2.7))];
  });
  const a = balls(tufts, 0.01);
  return grow(a, (x, y, z) => 0.005 * sin(x * 128 + z * 57) * cos(y * 106 - z * 75));
}

function hat(cut: Cut, main: string): Part[] {
  const pieces: Part[] = [];
  const add = (color: string, shape: Shape, stuff: Part['stuff'] = 'cloth') => pieces.push({ color, shape, fine: 0.72, on: 'head', stuff });
  if (cut === 'boater' || cut === 'counter' || cut === 'bar') {
    const wide = cut === 'boater', r = wide ? 0.275 : cut === 'bar' ? 0.252 : 0.206, y = wide ? 1.407 : cut === 'bar' ? 1.41 : 1.38;
    const cap = loft([[0, r, r], [0.13, r * 0.96, r * 0.96], [0.16, r * 0.9, r * 0.9]], 2, 0.018);
    const jaunty = (s: Shape) => put(s, [0, y, -0.024], [-0.08, 0, wide ? -0.11 : 0.14]);
    add(wide ? '#f5cb78' : SILK, jaunty(wide ? join(cap, egg([0, 0.012, 0], [0.369, 0.023, 0.369])) : cap));
    add(wide ? main : WINE, jaunty(band(cap, 0.052, 0.029, 0.007)));
    add(BRASS, jaunty(band(cap, 0.092, 0.012, 0.009)), 'metal');
  } else if (cut === 'dealer') {
    const peak = put(egg([0, 0, 0], [0.244, 0.023, 0.184]), [0, 1.387, 0.193], [0.13, 0, 0]);
    const strip = loft([[1.372, 0.25, 0.248], [1.435, 0.231, 0.238]], 2, 0.008);
    add('#14765e', join(strip, peak), 'leather');
    add(SILK, band(strip, 1.425, 0.01, 0.008));
  } else if (cut === 'plume') {
    const fan = [0, 1, 2].map((i) => put(egg([0, 0.155, 0], [0.063, 0.185, 0.037]), [0.172, 1.423, 0.117], [0, -0.34, -0.14 - i * 0.59]));
    add(main, join(...fan));
    add(BRASS, egg([0.17, 1.43, 0.154], [0.046, 0.047, 0.027]), 'metal');
  }
  return pieces;
}

export function evening(cut: Cut, { main, deep }: Someone['tint'], f: Frame, skull: Shape, arm: number[][], hand: number, guestLook = false) {
  const staff = cut === 'dealer' || cut === 'counter' || cut === 'bar';
  const guest = cut === 'boater' || cut === 'plume';
  const dress = ['wrap', 'jade', 'boa', 'coral', 'plume'].includes(cut);
  const vest = cut === 'dealer' || cut === 'bar';
  const trim = cut === 'wrap' ? SILK : cut === 'boa' || guest ? main : cut === 'counter' ? WINE : INK;
  const coat = cut === 'shark' ? '#3d384a' : cut === 'boa' || cut === 'plume' ? INK : cut === 'counter' ? SILK : cut === 'dealer' ? WINE : cut === 'bar' ? '#1b7068' : cut === 'wrap' ? guestLook ? '#254650' : '#70284e' : main;
  const trousersColor = cut === 'plaid' ? '#d9bc8b' : cut === 'copper' || cut === 'tux' ? deep : cut === 'bowling' ? '#624330' : cut === 'counter' ? WINE : INK;
  const shirt = cut === 'bowling' || cut === 'varsity';
  const parts: Part[] = [...flesh('#ffffff', skull, f, 0.066, arm, hand).slice(1)];
  const add = (color: string, shape: Shape, on: Part['on'] = 'chest', stuff: Part['stuff'] = 'cloth', fine = 0.64) => parts.push({ color, shape, on, stuff, fine });
  const paint = (shape: Shape, low = false) => parts.push({ color: '#ffffff', shape, stuff: 'cloth', painted: true, wrap: low ? lowWrap : topWrap, fine: 0.69, on: low ? 'legs' : undefined });

  const suit = !dress && !guest && !staff && cut !== 'shark';
  const legs = suit ? worn(trousers([[0.428, 0.173, 0.135], [0.527, 0.198, 0.158], [0.659, 0.172, 0.13]],
    [[0.084, 0.108, 0.121, 0.121], [0.198, 0.106, 0.113, 0.118], [0.348, 0.101, 0.119, 0.115],
      [0.41, 0.102, 0.118, 0.107], [0.486, 0.112, 0.136, 0.092], [0.588, 0.101, 0.111, 0.088]], 0.026),
    0.431, 0.189, 0.149, f.knee, 0.115, 0.106, 0.092, 0.006) : worn(trousers([[0.46, 0.12, 0.105], [0.54, 0.157, 0.13], [0.66, 0.146, 0.12]],
    [[0.106, guest || staff || cut === 'shark' ? 0.081 : 0.094, 0.095, 0.101], [0.25, 0.078, 0.085, 0.099], [0.4, 0.086, 0.095, 0.094], [0.53, 0.091, 0.111, 0.086], [0.61, 0.08, 0.098, 0.077]], 0.024),
    0.47, 0.158, 0.125, f.knee, 0.102, 0.084, 0.106, 0.005);
  if (!dress) {
    paint(legs, true);
    if (suit) paint(band(legs, 0.133, 0.034, 0.009), true);
  }
  else add('#ffffff', mirror(loft([[0.08, 0.05, 0.054, 0.104], [0.22, 0.06, 0.066, 0.101], [0.33, 0.062, 0.067, 0.094], [0.48, 0.073, 0.085, 0.09], [0.56, 0.079, 0.09, 0.088]])), 'legs', 'skin');
  const shoes = trainers(shirt ? SILK : cut === 'wrap' ? '#491125' : dress ? deep : '#291f29', '#231927', shirt ? deep : '#49313a', shirt ? SILK : BRASS, 0.104, dress ? 0.9 : 0.99);
  parts.push(...shoes.filter((_, i) => !dress || i === 0 || i === 4).map((p, i) => ({ ...p, stuff: i === 0 && !shirt ? 'leather' as const : p.stuff })));

  const stole = cut === 'boa' || cut === 'plume';
  const tiers = cut === 'coral';
  const hem = cut === 'wrap' ? 0.208 : tiers || stole ? 0.164 : dress ? 0.32 : cut === 'varsity' ? 0.555 : suit ? 0.473 : 0.55;
  const body = cut === 'wrap' ? loft([[0.18, 0.334, 0.249], [0.32, 0.313, 0.234], [0.49, 0.27, 0.208],
    [0.68, 0.218, 0.18], [0.84, 0.208, 0.168], [0.94, 0.169, 0.122], [1.01, 0.079, 0.085]], 2.2, 0.017)
    : suit ? loft([[0.453, 0.245, 0.186], [0.542, 0.232, 0.177], [0.695, 0.201, 0.162],
      [0.853, 0.202, 0.166], [0.955, 0.17, 0.132], [1.046, 0.116, 0.113]], 2.2, 0.018)
    : loft([...(dress ? [[tiers || stole ? 0.14 : 0.29, tiers ? 0.335 : stole ? 0.297 : 0.26, tiers || stole ? 0.233 : 0.205], [0.47, tiers || stole ? 0.225 : 0.204, 0.169]] : []),
    [0.545, 0.18, 0.149], [0.62, 0.172, 0.144], [0.705, dress ? 0.147 : 0.17, dress ? 0.128 : 0.145], [0.8, 0.165, 0.144], [0.89, 0.156, 0.127], [0.953, 0.128, 0.102], [1.01, 0.079, 0.085]], 2.2, 0.014);
  const ease = cut === 'shark' ? [0.048, 0.05, 0.049, 0.043, 0.036, 0.03]
    : cut === 'wrap' ? [0.057, 0.055, 0.055, 0.049, 0.048, 0.044]
    : suit ? [0.073, 0.074, 0.069, 0.066, 0.061, 0.057]
    : cut === 'boater' ? [0.043, 0.047, 0.044, 0.039, 0.036, 0.03]
    : [0.018, 0.022, 0.024, 0.025, 0.025, 0.023];
  const sleeves = sleeve(f, arm, cut === 'bowling' ? 0.83 : vest ? 1.26 : 1.8, ease);
  const bare = dress && cut !== 'wrap';
  const split = vest;
  const jacket = suit || cut === 'shark' || cut === 'wrap' || cut === 'boater';
  if (jacket && cut !== 'bowling') {
    // A broad shoulder and the jacket front overlap, but must bend with different bones.
    // End the unseen upper arm inside the wristband so it cannot poke out in a tight bend.
    const skin = parts[0].shape;
    parts[0].shape = (x, y, z) => Math.max(skin(x, y, z), Math.min(y - 0.612, Math.abs(x) - 0.083));
  }
  const bodice = vest || cut === 'boater' ? grow(body, 0.026) : body;
  const cloth = folds(bare || split || jacket ? bodice : melt(0.038, body, mirror(sleeves.shape)), [...tucked(dress ? 0.67 : hem, 0.164, 0.14, 0.007), ...elbows(f, 0.077)]);
  const skirt = cut === 'wrap' ? body : grow(cloth, (x, y, z) => y < 0.63 ? (0.63 - y) * (tiers ? 0.067 : 0.027) * cos(atan2(x, z) * 9 + y * 4) : 0);
  paint(above(dress ? skirt : cloth, hem));
  if (jacket) {
    const front = parts[parts.length - 1];
    front.on = 'body'; front.separate = true;
    const cloth = folds(mirror(sleeves.shape), elbows(f, 0.077));
    // A soft crease on the inner sleeve also gives the shoulder room to bend.
    const shape = suit ? grow(cloth, (_x, y, z) => -0.009 * Math.exp(-(((y - 0.823 + 0.24 * z) / 0.021) ** 2))) : cloth;
    const wrap = cut === 'shark' ? (x: number, y: number, z: number): [number, number] =>
      [0.08 * atan2(Math.abs(x) - 0.23 + 0.32 * (y - 0.738), Math.abs(z) + 0.016), y] : topWrap;
    parts.push({ color: '#ffffff', shape, stuff: 'cloth', painted: true, wrap, fine: 0.69, on: 'arms', separate: true });
  }
  if (split) add(SILK, mirror(sleeves.shape), 'arms');
  if (suit) {
    add(cut === 'tux' ? SILK : main, band(body, 0.998, 0.047, 0.018), 'chest');
    if (cut === 'tux') {
      // Two tails split at the centre seam. Their lower corners hang free.
      const tails = mirror(put(egg([0, 0, 0], [0.113, 0.165, 0.03]), [0.106, 0.481, -0.164], [0.14, 0.36, 0.37]));
      add(main, tails, 'body');
      add(deep, band(body, 0.645, 0.021, 0.011), 'body');
    }
    if (cut === 'varsity') {
      add(SILK, patch(body, [[-0.058, 0.991], [0.058, 0.991], [0.049, 0.562], [-0.049, 0.562]], 0.008, 0.013), 'body');
      for (const t of [0.021, 0.058]) add('#ffd077', mirror(cuff(sleeves, t, t + 0.014, 0.013)), 'arms');
    }
  }
  if (cut === 'wrap') {
    const wool = fur(23, u => [0.261 + 0.084 * sin(u * PI * 2), 0.633 + 0.017 * sin(u * PI * 2), 0.017 + 0.084 * cos(u * PI * 2)], 0.081);
    add('#ffd7a9', mirror(wool), 'arms', 'cloth', 0.46);
  } else if (!bare) add(cut === 'shark' || split || cut === 'bowling' ? SILK : cut === 'varsity' ? deep : trim, mirror(cuff(sleeves, -0.008, cut === 'shark' ? 0.022 : 0.031, 0.009)), 'arms', cut === 'shark' ? 'plain' : 'cloth');
  if (dress) {
    add(cut === 'wrap' ? '#43172e' : deep, band(body, 0.674, 0.036, 0.023), 'body', 'cloth');
    add(cut === 'wrap' ? '#b76277' : cut === 'coral' ? SILK : BRASS, band(skirt, hem + 0.015, 0.011, 0.007), 'legs', 'leather');
    if (cut === 'coral') {
      // Droop the piping with each fold. A flounce widens from the waist to its lip.
      for (const y0 of [0.309, 0.472]) {
        const flounce = grow(skirt, (x, y, z) => 0.036 + (y0 - y) * 0.32 + 0.015 * cos(atan2(x, z) * 9 + y * 4));
        const edge = (x: number, y: number, z: number) => y - y0 - 0.034 * cos(atan2(x, z) * 9 + y0 * 4) - 0.102 * x;
        add(main, (x, y, z) => Math.max(flounce(x, y, z), -edge(x, y, z), y - y0 - 0.146), 'legs');
        add('#ffce93', (x, y, z) => Math.max(flounce(x, y, z) - 0.007, Math.abs(edge(x, y, z)) - 0.011), 'legs');
      }
      add(main, bow([0, 0.675, -0.164], 0, 1.26), 'body');
    }
    if (cut === 'coral' || cut === 'wrap' || cut === 'jade') {
      const scale = cut === 'coral' ? 1.8 : cut === 'wrap' ? 1.28 : 0.68;
      const ribbon = cut === 'wrap' ? '#661333' : cut === 'coral' ? main : deep;
      add(ribbon, bow([0.078, 0.668, cut === 'wrap' ? 0.211 : 0.17], 0.22, scale), 'body', 'leather');
      add(ribbon, patch(body, [[0.07, 0.666], [0.11, 0.661], [0.137, 0.49], [0.072, 0.535]], 0.019, 0.012), 'body');
    }
    if (cut === 'wrap') {
      add('#751840', patch(body, [[0.081, 0.657], [0.045, 0.643], [-0.026, 0.419], [0.046, 0.454]], 0.019, 0.013), 'body');
      add('#ffd7a9', mirror(fur(35, u => [0.229 * sin(u * PI), 0.846 + 0.134 * sin(u * 1.98), 0.203 * cos(u * PI)], 0.126)), 'chest', 'cloth', 0.45);
      add(BRASS, egg([0.126, 0.9, 0.283], [0.05, 0.05, 0.026]), 'chest', 'metal', 0.42);
      add(SILK, egg([0.126, 0.9, 0.306], [0.029, 0.029, 0.023]), 'chest', 'gloss', 0.42);
    } else if (stole) {
      // An unbroken mantle across the shoulder blades. Offset the two hanging ends so
      // the tips read as separate feathers, even as the arm swings past.
      const plume = cut === 'plume' ? '#156466' : trim;
      const under = melt(0.034, egg([0, 0.778, -0.164], [0.287, 0.195, 0.097]),
        mirror(egg([0.224, 0.847, -0.016], [0.117, 0.158, 0.203])));
      add(plume, grow(under, (x, y, z) => 0.007 * cos(x * 91 + 7 * sin(y * 14)) * sin(z * 70 + y * 38)), 'chest');
      const plumes: Shape[] = [];
      for (let i = 0; i < 36; i++) {
        const a = i * 2.4, back = i < 18;
        const x = back ? 0.254 * sin(a) : (i % 2 ? -1 : 1) * (0.202 + 0.054 * sin(a));
        const y = back ? 0.816 + 0.131 * cos(a) : 0.94 - (i - 18) * 0.021;
        const z = back ? -0.219 + 0.047 * sin(a + 0.4) : 0.139 + 0.038 * cos(a);
        plumes.push(put(egg([0, 0, 0], [0.054, 0.112, 0.049]), [x, y, z],
          [0.4 * cos(a), 0.15, x * 1.7 + 0.56 * sin(a * 5)]));
      }
      add(plume, join(...plumes), 'chest', 'cloth', 0.61);
      add(plume, mirror(fur(21, u => [0.198 * sin(u * PI), 0.865 + 0.081 * sin(u * 2.1), 0.153 * cos(u * PI)], 0.103)));
      add(BRASS, egg([0.126, 0.905, 0.204], [0.035, 0.036, 0.019]), 'chest', 'metal');
    } else {
      for (const y of [0.81, 0.865, 0.92]) {
        const pearls = Array.from({ length: 13 }, (_, i) => { const x = (i - 6) * 0.017; return [...on(body, x, y + 6.2 * x * x, 0.014), 0.016]; });
        add(SILK, balls(pearls, 0.002), 'chest', 'gloss', 0.45);
      }
    }
  } else if (shirt) {
    add(main, collar(body, 0.978, 0.082, 0.1, 0.062));
    add(cut === 'bowling' ? BRASS : SILK, buttons(body, [[0, 0.85], [0, 0.78], [0, 0.71], [0, 0.64]], 0.012, 0.008), 'body', 'metal', 0.46);
    if (cut === 'varsity') add(deep, band(body, 0.623, 0.023, 0.008), 'body');
  } else if (cut === 'counter') {
    for (const y of [0.85, 0.755, 0.66]) {
      add(BRASS, limb([-0.07, y, 0.145], [0.07, y, 0.145], 0.011), 'body', 'metal');
      add(BRASS, mirror(egg([0.072, y, 0.148], [0.02, 0.02, 0.018])), 'body', 'metal');
    }
  } else {
    const lapel = cut === 'copper' || cut === 'plaid' || cut === 'boater' ? deep : cut === 'tux' ? '#991c21' : INK;
    add(cut === 'copper' ? INK : SILK, patch(bodice, [[-0.09, 0.973], [0.09, 0.973], [0, 0.718]], 0.002, 0.009), 'chest', cut === 'shark' ? 'plain' : 'cloth');
    add(lapel, mirror(patch(bodice, [[0, 0.696], [0.135, 0.867], [0.102, 0.885], [0.135, 0.923], [0.068, 0.98]], 0.014, cut === 'shark' ? 0.011 : 0.026)), 'chest', 'leather');
    if (cut === 'plaid' || cut === 'shark') add(cut === 'shark' ? '#db1425' : WINE, patch(bodice, [[-0.033, 0.944], [0.033, 0.944], [0.016, 0.89], [0.032, 0.79], [0, 0.758], [-0.032, 0.79], [-0.016, 0.89]], 0.013, 0.008));
    else if (cut !== 'copper') add(cut === 'boater' || vest ? WINE : INK, bow([0, 0.9, 0.185], cut === 'tux' ? 0.32 : 0, cut === 'tux' ? 2.23 : 0.99), 'chest', 'leather');
    add(BRASS, buttons(bodice, cut === 'copper' ? [[-0.048, 0.71], [0.048, 0.71], [-0.048, 0.635], [0.048, 0.635]] : [[0, 0.702], [0, 0.634]], 0.015, 0.012), 'body', 'metal', 0.48);
    if (cut !== 'shark') add(SILK, patch(bodice, [[0.069, 0.799], [0.09, 0.837], [0.104, 0.816], [0.121, 0.84], [0.131, 0.794]], 0.009, 0.01));
  }
  const layered = stole || tiers || cut === 'wrap' || suit || vest || cut === 'boater';
  if (layered) for (const part of parts) {
    if (stole || part.stuff !== 'skin') part.separate = true;
  }
  parts.push(...hat(cut, main));
  // Keep the side of the broad velvet coat intact even where a sleeve hides it at rest.
  const loose = cut === 'wrap' || suit ? 0.18 : layered ? 0.119 : jacket ? 0.065 : guest || staff ? undefined : 0.023;
  return { parts, loose, skirted: dress, paint(c: Brush, back: boolean) {
    rect(c, coat, -1, 0, 1, RAISED);
    rect(c, cut === 'boater' ? deep : trousersColor, -1, RAISED, 1, 2);
    if (cut === 'bar') {
      // A black waist apron, with a folded bar towel tucked in on one side.
      rect(c, INK, -1, 0.53, 1, 0.685);
      rect(c, '#102f2d', -1, 0.664, 1, 0.69);
      if (!back) {
        rect(c, SILK, 0.055, 0.535, 0.139, 0.676);
        rect(c, WINE, 0.055, 0.56, 0.139, 0.571);
      }
    }
    if (cut === 'plaid' || cut === 'shark' || cut === 'boater') {
      const w = cut === 'plaid' ? 0.062 : cut === 'shark' ? 0.06 : 0.054;
      for (let i = -7; i <= 7; i++) {
        const a = i * w;
        if (cut === 'plaid') {
          if (a > 0.22) continue;
          rect(c, '#18357d99', a, 0.465, a + 0.018, 1.04);
          rect(c, '#162d6299', -0.5, 0.8 + a, 0.5, 0.816 + a);
          rect(c, '#efbe80', -0.5, 0.8 + a, 0.5, 0.803 + a);
        }
        rect(c, cut === 'boater' ? SILK : cut === 'shark' ? '#baadbb73' : '#efce9dbb', a, cut === 'plaid' ? 0.466 : 0.54, a + (cut === 'boater' ? 0.018 : 0.005), cut === 'plaid' ? 1.04 : 2);
      }
    }
    if (cut === 'gold' || cut === 'jade') {
      for (let i = 0; i < 20; i++) for (let j = 0; j < 24; j++) {
        const x = (j - 12 + (i % 2) * 0.5) * 0.043, y = 0.33 + i * 0.036;
        const light = rand(i * 47 + j);
        const gold = cut === 'gold';
        c.fillStyle = gold ? light < 0.065 ? '#ffe19b' : light < 0.47 ? deep : '#d3841c'
          : light < 0.12 ? '#478157' : light < 0.58 ? deep : '#226142';
        c.beginPath(); c.arc(x, y, gold ? 0.022 : 0.028, 0, 2 * PI); c.fill();
        c.strokeStyle = gold ? '#65301099' : '#0a332a';
        c.lineWidth = 0.003;
        c.stroke();
        rect(c, gold ? '#ffce6c94' : '#81bf8244', x - 0.011, y, x, y + 0.007);
      }
    }
    if (cut === 'bowling') for (const s of [-1, 1]) {
      rect(c, SILK, s * 0.036, hem, s * 0.131, 1.02);
      if (back) continue;
      c.save(); c.translate(s * 0.088, 0.814); flower(c, 0.033, deep, BRASS); c.restore();
    }
    if (cut === 'varsity') {
      c.save(); c.translate(back ? 0 : 0.085, back ? 0.75 : 0.801);
      palm(c, back ? 0.158 : 0.071, '#ffcb65'); c.restore();
      for (const side of [-1, 1]) {
        if (back) {
          c.save(); c.translate(side * 0.087, 0.713); flower(c, 0.039, '#ee8772', '#ffce67'); c.restore();
        } else {
          rect(c, SILK, side * 0.023, 0.644, side * 0.036, 0.971);
          thread(c, [[[side * 0.079, 0.69], [side * 0.133, 0.756]]], '#ffcc75', 0.015);
        }
      }
    }
    if (suit) rect(c, '#f2d49345', -1, RAISED + 0.108, 1, RAISED + 0.162);
    if (cut === 'plaid') rect(c, trousersColor, -1, RAISED, 1, 2);
    if (cut === 'tux' && back) {
      thread(c, [[[0, 0.48], [0, 0.643]]], '#5d0c24', 0.009);
      rect(c, '#f4ab5a', -0.015, 0.637, 0.015, 0.659);
    }
    if (!dress) sewTrousers(c, back, legs, 0.62, 0.47, 0.158, 0.127, '#ffebc252');
    stitch(c, hem + 0.016, '#fff0bdad');
    if (!back && !dress) {
      thread(c, [[ [0, hem], [0, 0.904] ]], '#150c2866', 0.008);
      if (!shirt && !staff) for (const side of [-1, 1]) thread(c, [[[side * 0.063, 0.664], [side * 0.157, 0.69]]], '#281429aa', 0.013);
    }
    for (let i = 0; i < 360; i++) {
      const x = (i - 180) * 0.005;
      rect(c, '#31102c16', x, 0, x + 0.002, 2);
      rect(c, '#fff7cc13', -0.6, x + 1, 0.6, x + 1.002);
    }
  } };
}

/** Broke by Midnight. The same pattern can be cut in different colours, but a fur collar needs its own silhouette.
 * The bake keeps the shape of each cut once. Players and house guests keep their own skin and hair. */
import type { Someone } from '../people';
import { balls, band, buttons, collar, cuff, elbows, fedora, flesh, lowWrap, on, patch, RAISED, sewTrousers, sleeve, topWrap, trainers, trousers, tube, tucked, worn } from './cardroom';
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

export function eveningFile(wear: keyof typeof cuts, look: number): string {
  const cut = cuts[wear](look);
  return (suits.some(name => name === cut) ? 'casino' : wear) + cut;
}

/** House hats replace the regular accessories. Croupiers, the broker and the shark all borrow
 * the same cuts of hair as the friends, trimmed under the crown, with their own colours. */
export const house = {
  moustache: { look: 1, color: '#462630', crown: 1.514 },
  silver: { look: 4, color: '#cba68d', crown: 1.404 },
  bob: { look: 6, color: '#352635', crown: 1.52 },
  waves: { look: 9, color: '#643536', crown: 1.6 },
  beard: { look: 5, color: '#322537', crown: 1.382 },
};
export function houseHead(wear: 'guest' | 'staff', look: number): keyof typeof house {
  const cut = cuts[wear](look);
  if (cut === 'shark') return 'beard';
  if (cut === 'counter') return 'silver';
  if (cut === 'plume') return 'waves';
  if (cut === 'coral') return 'bob';
  if (cut === 'copper') return 'moustache';
  if (cut === 'wrap') return 'waves';
  if (cut === 'bar') return 'moustache';
  if (cut === 'dealer') return look === 3 ? 'bob' : 'moustache';
  return look % guests.length === 5 ? 'silver' : 'bob';
}

/** The shark keeps his cigar even on his rounds. His spectacles use the shared frames. */
export function sharkFace(frames: Part[]): Part[] {
  return [
    ...frames.filter(part => part.stuff === 'gloss').map(part => ({ ...part, color: BRASS, shape: grow(part.shape, 0.003) })),
    { color: '#71311e', stuff: 'leather', on: 'head', shape: limb([0.066, 1.155, 0.191], [0.184, 1.123, 0.365], 0.024) },
    { color: BRASS, stuff: 'metal', on: 'head', shape: limb([0.135, 1.136, 0.293], [0.142, 1.134, 0.303], 0.026) },
    { color: '#ff5720', stuff: 'glow', on: 'head', shape: limb([0.179, 1.125, 0.357], [0.188, 1.122, 0.371], 0.023) },
  ];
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
  if (cut === 'shark') {
    const { brim, crown, ribbon, bow } = fedora(0.255, 0.379, 0.225);
    const low = (s: Shape) => put(s, [0, 1.366, 0], [0.055, 0, -0.065]);
    add(INK, low(join(brim, crown)));
    add('#ce2543', low(join(ribbon, bow)), 'leather');
  } else if (cut === 'boater' || cut === 'counter' || cut === 'bar') {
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
    const fan = [0, 1, 2].map((i) => put(egg([0, 0.125, 0], [0.049, 0.157, 0.028]), [0.172, 1.423, 0.117], [0, -0.34, -0.2 - i * 0.46]));
    add(main, join(...fan));
    add(BRASS, egg([0.17, 1.43, 0.154], [0.046, 0.047, 0.027]), 'metal');
  }
  return pieces;
}

export function evening(cut: Cut, { main, deep }: Someone['tint'], f: Frame, skull: Shape, arm: number[][], hand: number) {
  const staff = cut === 'dealer' || cut === 'counter' || cut === 'bar';
  const guest = cut === 'boater' || cut === 'plume';
  const dress = ['wrap', 'jade', 'boa', 'coral', 'plume'].includes(cut);
  const puffy = cut === 'wrap' || cut === 'boa' || cut === 'plume';
  const vest = cut === 'dealer' || cut === 'bar';
  const trim = cut === 'wrap' ? SILK : cut === 'boa' || guest ? main : cut === 'counter' ? WINE : INK;
  const coat = cut === 'shark' || cut === 'boa' || cut === 'plume' ? INK : cut === 'counter' ? SILK : cut === 'dealer' ? WINE : cut === 'bar' ? '#1b7068' : cut === 'wrap' ? '#70284e' : main;
  const trousersColor = cut === 'plaid' ? '#d9bc8b' : cut === 'copper' || cut === 'tux' ? deep : cut === 'bowling' ? '#624330' : cut === 'counter' ? WINE : INK;
  const shirt = cut === 'bowling' || cut === 'varsity';
  const parts: Part[] = [...flesh('#ffffff', skull, f, 0.066, arm, hand).slice(1)];
  const add = (color: string, shape: Shape, on: Part['on'] = 'chest', stuff: Part['stuff'] = 'cloth', fine = 0.64) => parts.push({ color, shape, on, stuff, fine });
  const paint = (shape: Shape, low = false) => parts.push({ color: '#ffffff', shape, stuff: 'cloth', painted: true, wrap: low ? lowWrap : topWrap, fine: 0.69, on: low ? 'legs' : undefined });

  const legs = worn(trousers([[0.46, 0.12, 0.105], [0.54, 0.157, 0.13], [0.66, 0.146, 0.12]],
    [[0.106, guest || staff || cut === 'shark' ? 0.081 : 0.094, 0.095, 0.101], [0.25, 0.078, 0.085, 0.099], [0.4, 0.086, 0.095, 0.094], [0.53, 0.091, 0.111, 0.086], [0.61, 0.08, 0.098, 0.077]], 0.024),
    0.47, 0.158, 0.125, f.knee, 0.102, 0.084, 0.106, 0.005);
  if (!dress) paint(legs, true);
  else add('#ffffff', mirror(loft([[0.08, 0.05, 0.054, 0.104], [0.22, 0.06, 0.066, 0.101], [0.33, 0.062, 0.067, 0.094], [0.48, 0.073, 0.085, 0.09], [0.56, 0.079, 0.09, 0.088]])), 'legs', 'skin');
  const shoes = trainers(shirt ? SILK : dress ? deep : '#291f29', '#231927', shirt ? deep : '#49313a', shirt ? SILK : BRASS, 0.104, dress ? 0.9 : 0.99);
  parts.push(...shoes.map((p, i) => ({ ...p, stuff: i === 0 && !shirt ? 'leather' as const : p.stuff })));

  const stole = cut === 'boa' || cut === 'plume';
  const tiers = cut === 'coral';
  const hem = tiers ? 0.335 : dress ? 0.39 : cut === 'varsity' ? 0.605 : 0.55;
  const body = loft([...(dress ? [[tiers ? 0.31 : 0.37, tiers || stole ? 0.269 : 0.222, tiers || stole ? 0.219 : 0.183], [0.47, tiers || stole ? 0.225 : 0.204, 0.169]] : []),
    [0.545, 0.18, 0.149], [0.62, 0.172, 0.144], [0.705, dress ? 0.147 : 0.17, dress ? 0.128 : 0.145], [0.8, 0.165, 0.144], [0.89, 0.156, 0.127], [0.953, 0.128, 0.102], [1.01, 0.079, 0.085]], 2.2, 0.014);
  const suit = !dress && !guest && !staff && cut !== 'shark';
  const sleeves = sleeve(f, arm, cut === 'bowling' ? 0.83 : vest ? 1.26 : 1.8, suit ? [0.032, 0.036, 0.035, 0.032, 0.031, 0.026] : [0.018, 0.022, 0.024, 0.025, 0.025, 0.023]);
  const bare = dress && cut !== 'wrap';
  const split = vest || cut === 'varsity';
  const cloth = folds(bare || split ? body : melt(0.038, body, mirror(sleeves.shape)), [...tucked(dress ? 0.67 : hem, 0.164, 0.14, 0.007), ...elbows(f, 0.077)]);
  const skirt = grow(cloth, (x, y, z) => y < 0.63 ? (0.63 - y) * 0.051 * cos(atan2(x, z) * 12 + y * 4) : 0);
  paint(above(dress ? skirt : cloth, hem));
  if (split) add(SILK, mirror(sleeves.shape), 'arms');
  if (!bare) add(cut === 'wrap' ? SILK : split ? cut === 'varsity' ? main : SILK : shirt ? SILK : trim, mirror(cuff(sleeves, -0.008, cut === 'wrap' ? 0.065 : 0.031, cut === 'wrap' ? 0.021 : 0.009)), 'arms');
  if (dress) {
    add(cut === 'wrap' ? '#43172e' : deep, band(body, 0.674, 0.032, 0.013), 'body', 'leather');
    add(cut === 'coral' ? SILK : BRASS, band(skirt, hem + 0.015, 0.011, 0.007), 'legs', 'leather');
    if (cut === 'coral') {
      for (const y0 of [0.465, 0.571]) {
        const flounce = grow(skirt, (x, y, z) => 0.036 + (y0 - y) * 0.29 + 0.013 * cos(atan2(x, z) * 9 + y * 5));
        add(main, band(flounce, y0, 0.051, 0.001), 'body');
        add(SILK, band(flounce, y0 - 0.044, 0.011, 0.005), 'body');
      }
    }
    if (cut === 'coral' || cut === 'wrap' || cut === 'jade') {
      const scale = cut === 'coral' ? 1.37 : 0.68;
      add(deep, bow([0.078, 0.668, 0.151], 0.22, scale), 'body', 'leather');
      add(deep, patch(body, [[0.07, 0.666], [0.11, 0.661], [0.137, 0.49], [0.072, 0.535]], 0.019, 0.012), 'body');
    }
    if (puffy) {
      add(trim, mirror(fur(20, u => [0.204 * sin(u * PI), 0.876 + 0.092 * sin(u * 2.1), 0.162 * cos(u * PI)], cut === 'wrap' ? 0.071 : 0.094)));
      if (stole) {
        // The loose tails hang down the bodice, leaving both forearms free to raise cards.
        add(trim, fur(9, u => [-0.119 + 0.039 * sin(u * 5), 0.904 - u * 0.32, 0.154 + 0.015 * sin(u * 7)], 0.065), 'body');
        add(trim, fur(6, u => [0.095 + 0.036 * sin(u * 4), 0.898 - u * 0.18, 0.149], 0.063), 'body');
      }
      add(BRASS, egg([0.062, 0.896, 0.222], [0.035, 0.036, 0.019]), 'chest', 'metal');
    } else {
      const pearls = Array.from({ length: 13 }, (_, i) => { const x = (i - 6) * 0.017; return [...on(body, x, 0.877 + 7.5 * x * x, 0.012), 0.013]; });
      add(SILK, balls(pearls, 0.002), 'chest', 'gloss', 0.45);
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
    const lapel = cut === 'copper' || cut === 'plaid' ? deep : cut === 'boater' ? SILK : INK;
    add(cut === 'copper' ? INK : SILK, patch(body, [[-0.09, 0.973], [0.09, 0.973], [0, 0.718]], 0.002, 0.009));
    add(lapel, mirror(patch(body, [[0, 0.696], [0.135, 0.867], [0.102, 0.885], [0.135, 0.923], [0.068, 0.98]], 0.014, 0.011)), 'chest', 'leather');
    if (cut === 'plaid' || cut === 'shark') add(WINE, patch(body, [[-0.033, 0.944], [0.033, 0.944], [0.016, 0.89], [0.032, 0.79], [0, 0.758], [-0.032, 0.79], [-0.016, 0.89]], 0.013, 0.008));
    else if (cut !== 'copper') add(cut === 'boater' || cut === 'bar' ? WINE : INK, bow([0, 0.921, 0.152], cut === 'tux' ? 0.32 : 0, cut === 'tux' ? 1.42 : 0.77), 'chest', 'leather');
    add(BRASS, buttons(body, cut === 'copper' ? [[-0.048, 0.71], [0.048, 0.71], [-0.048, 0.635], [0.048, 0.635]] : [[0, 0.702], [0, 0.634]], 0.015, 0.012), 'body', 'metal', 0.48);
    add(cut === 'shark' ? WINE : SILK, patch(body, [[0.069, 0.799], [0.09, 0.837], [0.104, 0.816], [0.121, 0.84], [0.131, 0.794]], 0.009, 0.01));
    if (cut === 'shark') add(BRASS, tube([[0, 0.741, 0.17, 0.012], [0.055, 0.644, 0.169, 0.012], [0.126, 0.68, 0.121, 0.012], [0.16, 0.739, 0.076, 0.012]]), 'body', 'metal');
  }
  if (stole || tiers) for (const part of parts) {
    if (stole || part.stuff !== 'skin') part.sleeveless = true;
  }
  parts.push(...hat(cut, main));
  return { parts, loose: stole || tiers ? 0.065 : guest || staff || cut === 'shark' ? undefined : 0.023, skirted: dress, paint(c: Brush, back: boolean) {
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
      const w = cut === 'plaid' ? 0.086 : 0.054;
      for (let i = -7; i <= 7; i++) {
        const a = i * w;
        if (cut === 'plaid') {
          if (a > 0.22) continue;
          rect(c, '#18357d99', a, 0.53, a + 0.029, 1.04);
          rect(c, '#162d6299', -0.5, 0.8 + a, 0.5, 0.826 + a);
          rect(c, '#efbe80', -0.5, 0.8 + a, 0.5, 0.805 + a);
        }
        rect(c, cut === 'boater' ? SILK : '#efce9dbb', a, 0.54, a + (cut === 'boater' ? 0.021 : 0.005), cut === 'plaid' ? 1.04 : 2);
      }
    }
    if (cut === 'gold' || cut === 'jade' || cut === 'plume') {
      for (let i = 0; i < 32; i++) for (let j = 0; j < 38; j++) {
        const x = (j - 19 + (i % 2) * 0.5) * 0.023, y = 0.38 + i * 0.021;
        const light = rand(i * 47 + j);
        c.fillStyle = light < 0.18 ? '#fff7b4' : light < 0.5 ? deep : cut === 'gold' ? '#ffda56' : '#55d6ac';
        c.beginPath(); c.arc(x, y, 0.0118, 0, 2 * PI); c.fill();
        rect(c, '#fff7d899', x - 0.007, y, x, y + 0.005);
      }
    }
    if (cut === 'bowling') for (const s of [-1, 1]) {
      rect(c, SILK, s * 0.036, hem, s * 0.131, 1.02);
      c.save(); c.translate(s * 0.088, 0.814); flower(c, 0.033, deep, BRASS); c.restore();
    }
    if (cut === 'varsity') {
      c.save(); c.translate(back ? 0 : 0.085, back ? 0.75 : 0.801);
      palm(c, back ? 0.158 : 0.071, '#ffcb65'); c.restore();
    }
    if (cut === 'plaid') rect(c, trousersColor, -1, RAISED, 1, 2);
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

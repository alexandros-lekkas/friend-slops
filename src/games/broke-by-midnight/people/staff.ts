/** The four who work here: two dealers, the pawnbroker and the loan shark. */
import { rect, type Brush, type Frame, type Outfit, type Part } from './dress';
import type { Shape, V } from './sculpt';
import {
  above, armRows, ball, balls, band, both, bow, buttons, collar, cuff, cut, ears, ease, edge, edgeBox, egg, eyes, flesh, front, GOLD, grow, join, lapels,
  limb, loft, melt, mirror, mouth, on, patch, peep, pressed, put, sewn, shell, SHOE, shoes, skullOf, sleeve, SOLE, trousers, tube, vee, type Rows,
} from './wardrobe';

const { abs, atan2, cos, hypot, max, min } = Math;

export const dealer = (): Outfit => {
  const f: Frame = { hip: [0.08, 0.6, 0], knee: [0.09, 0.36, 0.004], ankle: [0.096, 0.075, 0], shoulder: [0.15, 0.96, 0], elbow: [0.218, 0.775, 0], hand: [0.25, 0.555, 0.03], waist: 0.7, neck: 1.07 };
  const skull = ball(1.3, 0.222);
  const arm = armRows(f, [0.054, 0.053, 0.051, 0.05, 0.044], 0.05);
  const body = loft([[0.57, 0.158, 0.13], [0.66, 0.152, 0.126], [0.78, 0.154, 0.128], [0.88, 0.158, 0.128], [0.945, 0.144, 0.112], [1.0, 0.112, 0.094], [1.045, 0.08, 0.08], [1.08, 0.072, 0.076]], 2.25, 0.016);
  const s = sleeve(f, arm, 1.88, [0.018, 0.021, 0.025, 0.027, 0.027, 0.021]);
  const shirt = melt(0.035, grow(body, -0.004), mirror(s.shape));
  const vestCloth = grow(body, 0.012);
  const v = vee(0.835, 1.05, 0.09, 0.85);
  const holes = mirror(egg([0.212, 0.98, 0], [0.066, 0.15, 0.3]));
  const hem: Shape = (x, y, z) => ((z > 0 ? 0.612 - 0.52 * max(0, 0.062 - abs(abs(x) - 0.055)) * 1.0 : 0.6) - y) * 0.8;
  const vest = cut(cut(cut(both(vestCloth, hem), v), holes), (x, y, z) => max(egg([0, 1.09, -0.03], [0.1, 0.06, 0.13])(x, y, z), z - 0.03));
  const hips: Rows = [[0.5, 0.115, 0.1], [0.57, 0.15, 0.123], [0.66, 0.146, 0.12], [0.7, 0.14, 0.114]];
  const legs = pressed(trousers(hips, [[0.097, 0.074, 0.085, 0.099, -0.002], [0.25, 0.077, 0.087, 0.094], [0.42, 0.083, 0.097, 0.086], [0.56, 0.086, 0.106, 0.078], [0.64, 0.07, 0.1, 0.07]], 0.025), 0.505, 0.15);
  // Parted on his left; one crest climbs from there and drops over the other temple.
  const crest = melt(0.016, tube([[0.15, 1.455, 0.09, 0.04], [0.09, 1.51, 0.105, 0.066], [0.0, 1.525, 0.13, 0.082], [-0.085, 1.485, 0.15, 0.08], [-0.16, 1.43, 0.14, 0.064], [-0.215, 1.4, 0.115, 0.044], [-0.235, 1.425, 0.1, 0.028]], 8), tube([[0.1, 1.51, 0.02, 0.062], [0.0, 1.555, 0.03, 0.07], [-0.1, 1.525, 0.045, 0.072], [-0.19, 1.45, 0.055, 0.056]], 8));
  const cap = melt(0.04, shell(skull, 0.026, 1.45, 1.27, 1.13, 0.035), egg([0, 1.345, -0.08], [0.215, 0.18, 0.17]), mirror(egg([0.198, 1.375, -0.01], [0.056, 0.1, 0.1])));
  const IVORY = '#ffe4cc';
  return {
    frame: f, eyes: eyes(skull, 0.08, 1.305, 0.028, 0.057), mouth: mouth(skull, 1.18),
    parts: [
      ...flesh('#eda678', melt(0.02, skull, ears(0.22, 1.245, 0.85)), 1.06, 0.062, arm, 1.08),
      { color: IVORY, fine: 0.75, shape: above(shirt, 0.66) },
      { color: IVORY, fine: 0.6, shape: mirror(cuff(s, -0.004, 0.04, 0.006, 0.013)) },
      { color: IVORY, on: 'chest', fine: 0.55, shape: collar(shirt, 1.062, 0.078, 0.03, 0.05) },
      { color: '#40373a', on: 'body', fine: 0.7, shape: vest },
      { color: '#4f464a', stuff: 'gloss', on: 'body', fine: 0.45, shape: buttons(vestCloth, [[0, 0.782], [0, 0.705]], 0.019, 0.007) },
      { color: '#bb3833', on: 'chest', fine: 0.5, shape: bow(on(shirt, 0, 1.03, 0.026), 1.08) },
      { color: '#453b3e', on: 'legs', shape: legs },
      ...shoes(SHOE, SOLE, 0.104, 1),
      { color: '#583b30', stuff: 'hair', on: 'head', fine: 0.8, shape: melt(0.01, cap, crest) },
    ],
  };
};

export const croupier = (): Outfit => {
  const f: Frame = { hip: [0.084, 0.57, 0], knee: [0.092, 0.35, 0.004], ankle: [0.096, 0.075, 0], shoulder: [0.142, 0.92, 0], elbow: [0.234, 0.755, 0], hand: [0.264, 0.54, 0.03], waist: 0.7, neck: 1.015 };
  const skull = ball(1.228, 0.216);
  const arm = armRows(f, [0.05, 0.049, 0.046, 0.046, 0.04], 0.05);
  const bust = mirror(egg([0.066, 0.83, 0.07], [0.072, 0.066, 0.062]));
  const body = melt(0.04, loft([[0.54, 0.19, 0.162], [0.6, 0.173, 0.146], [0.69, 0.142, 0.12], [0.77, 0.148, 0.128, 0, 0.004], [0.84, 0.154, 0.134, 0, 0.006], [0.91, 0.142, 0.11], [0.96, 0.112, 0.094], [1.0, 0.08, 0.082], [1.035, 0.072, 0.076]], 2.2, 0.014), bust);
  const s = sleeve(f, arm, 1.8, [0.02, 0.02, 0.022, 0.024, 0.026, 0.024]);
  const cloth = grow(sewn(body, s.shape, 0.04, 0.82), 0.004);
  const v = vee(0.765, 1.02, 0.09, 0.85);
  const hem: Shape = (x, y, z) => (0.59 + (z > 0 ? 0.07 * ease(0.06, 0, abs(x)) - 0.02 * ease(0.14, 0.05, abs(x)) : 0) - y) * 0.85;
  const jacket = cut(both(cloth, hem), v);
  const hips: Rows = [[0.47, 0.12, 0.108], [0.54, 0.165, 0.138], [0.63, 0.148, 0.122], [0.67, 0.136, 0.112]];
  const legs = pressed(trousers(hips, [[0.097, 0.076, 0.086, 0.099, -0.002], [0.25, 0.079, 0.09, 0.095], [0.42, 0.086, 0.102, 0.089], [0.54, 0.091, 0.115, 0.082], [0.61, 0.07, 0.1, 0.07]], 0.025), 0.475, 0.155);
  // The hairline is one clean arch from ear to ear: what lies above and behind a leaning plane.
  const drawn = (a: Shape, b: Shape): Shape => (x, y, z) => { const line = (1.365 - y) * 0.62 + (z - 0.17) * 0.78 + x * x * 0.5; return edge(a(x, y, z) + 0.022 * ease(-0.06, 0, line), max(line, 1.075 - y, b(x, y, z) - 0.05), 0.02); };
  const HAIR = '#41343a', IVORY = '#ffe4cc', WINE = '#6a3139';
  return {
    frame: f, eyes: eyes(skull, 0.077, 1.228, 0.027, 0.055), mouth: mouth(skull, 1.11),
    parts: [
      ...flesh('#a2673a', melt(0.02, skull, ears(0.226, 1.17, 0.9)), 1.01, 0.06, arm, 1.02),
      { color: IVORY, stuff: 'plain', on: 'chest', fine: 0.7, shape: both(grow(body, -0.004), (x, y, z) => max(0.74 - y, abs(x) - 0.088, -z)) },
      { color: IVORY, on: 'chest', fine: 0.55, shape: collar(grow(body, -0.004), 1.012, 0.078, 0.03, 0.045) },
      { color: IVORY, on: 'arms', fine: 0.6, shape: mirror(peep(s, 0.036)) },
      { color: WINE, fine: 0.72, shape: jacket },
      { color: '#72363f', on: 'chest', fine: 0.55, shape: lapels(cloth, 0.755, 0.99, 0.075, 0.075, 0.008, 0.009) },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.45, shape: buttons(cloth, [[0, 0.728]], 0.019) },
      { color: '#483e42', stuff: 'cloth', on: 'chest', fine: 0.5, shape: bow(on(body, 0, 0.982, 0.024), 1.02) },
      { color: '#453b3e', on: 'legs', shape: legs },
      ...shoes(SHOE, SOLE, 0.103, 0.98),
      // Drawn back smooth into one round bun.
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.85, shape: drawn(grow(skull, 0.038), skull) },
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.9, shape: egg([0, 1.515, -0.13], [0.13, 0.125, 0.127]) },
    ],
  };
};

export const pawnbroker = (): Outfit => {
  const f: Frame = { hip: [0.115, 0.4, 0], knee: [0.128, 0.26, 0.004], ankle: [0.134, 0.075, 0], shoulder: [0.232, 0.795, 0], elbow: [0.37, 0.635, 0], hand: [0.402, 0.435, 0.035], waist: 0.5, neck: 0.92 };
  const skull = skullOf(1.185, [0.245, 0.258, 0.24], 0.98);
  const arm = armRows(f, [0.084, 0.084, 0.08, 0.074, 0.064], 0.05);
  const body = loft([[0.42, 0.266, 0.212, 0, 0.01], [0.49, 0.27, 0.23, 0, 0.016], [0.58, 0.264, 0.23, 0, 0.02], [0.68, 0.24, 0.208, 0, 0.012], [0.79, 0.205, 0.166], [0.86, 0.158, 0.126], [0.92, 0.112, 0.106], [0.965, 0.1, 0.1]], 2.2, 0.02);
  const s = sleeve(f, arm, 1.78, [0.022, 0.022, 0.024, 0.026, 0.028, 0.024]);
  const cloth = sewn(body, s.shape, 0.035, 0.7);
  const v = vee(0.665, 0.95, 0.1, 0.9);
  const knit = (a: Shape, n: number, deep: number): Shape => (x, y, z) => a(x, y, z) + deep * (0.5 + 0.5 * cos(atan2(z, x) * n)) ** 2;
  const ribs: Shape = (x, y, z) => cuff(s, -0.004, 0.066, 0.01, 0.018)(x, y, z) + 0.0032 * (0.5 + 0.5 * cos(atan2(z - 0.02, x - 0.393) * 14)) ** 2;
  const hips: Rows = [[0.31, 0.19, 0.155], [0.38, 0.248, 0.192], [0.48, 0.244, 0.192]];
  const legs = pressed(trousers(hips, [[0.097, 0.11, 0.12, 0.136, -0.002], [0.2, 0.112, 0.122, 0.132], [0.31, 0.12, 0.136, 0.126], [0.4, 0.1, 0.14, 0.1]]), 0.32, 0.22);
  const inner = grow(body, -0.012);
  const lens = (a: Shape): Shape => mirror(put(a, [0.106, 1.19, front(skull, 0.106, 1.19) + 0.026], [-0.02, 0.3, 0]));
  const lip = (x: number, y: number, r: number, out: number) => [...on(skull, x, y, out), r];
  const curls = mirror(balls([[0.278, 1.2, 0.015, 0.082], [0.284, 1.24, -0.075, 0.094], [0.245, 1.15, -0.12, 0.084], [0.19, 1.19, -0.175, 0.086], [0.115, 1.12, -0.205, 0.092], [0, 1.1, -0.215, 0.09]], 0.012));
  const WOOL = '#775340', RIB = '#69483a', WHITE = '#ecd8cf';
  return {
    frame: f, eyes: eyes(skull, 0.1, 1.19, 0.03, 0.05), mouth: mouth(skull, 1.0),
    parts: [
      ...flesh('#eba677', melt(0.02, skull, ears(0.245, 1.125)), 0.92, 0.095, arm, 1.24),
      { color: '#f6d8b0', stuff: 'plain', on: 'chest', fine: 0.7, shape: cut(both(inner, (x, y, z) => max(0.64 - y, abs(x) - 0.135, -z)), vee(0.87, 0.965, 0.045)) },
      { color: '#ffeacb', on: 'chest', fine: 0.55, shape: collar(inner, 0.932, 0.1, 0.055, 0.078) },
      { color: '#ffe2b4', on: 'chest', fine: 0.45, shape: buttons(inner, [[0, 0.835], [0, 0.755]], 0.012) },
      { color: WOOL, fine: 0.72, shape: above(cut(cloth, v), 0.44) },
      { color: RIB, on: 'body', fine: 0.6, shape: knit(band(body, 0.445, 0.042, 0.013, 0.02), 44, 0.0032) },
      { color: RIB, fine: 0.6, shape: mirror(ribs) },
      { color: RIB, on: 'chest', fine: 0.55, shape: mirror(patch(cloth, [[0.0, 0.42], [0.036, 0.42], [0.046, 0.665], [0.178, 0.875], [0.168, 0.975], [0.094, 0.95], [0.0, 0.635]], 0.01, 0.0145)) },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.45, shape: buttons(cloth, [[0, 0.61], [0, 0.5]], 0.022, 0.018) },
      { color: '#5a443b', on: 'legs', shape: legs },
      ...shoes(SHOE, SOLE, 0.138, 1.12),
      { color: WHITE, stuff: 'hair', on: 'head', fine: 0.8, shape: curls },
      { color: '#f8e2d6', stuff: 'hair', on: 'head', fine: 0.6, shape: mirror(tube([lip(0.004, 1.08, 0.03, 0.014), lip(0.045, 1.072, 0.042, 0.018), lip(0.09, 1.047, 0.036, 0.018), lip(0.128, 1.035, 0.022, 0.015), lip(0.152, 1.045, 0.009, 0.012)])) },
      { color: '#483536', stuff: 'gloss', on: 'head', fine: 0.42, shape: lens((x, y, z) => hypot(hypot(x, y) - 0.079, z) - 0.013) },
      { color: '#483536', stuff: 'gloss', on: 'head', fine: 0.42, shape: join(tube([[...on(skull, -0.03, 1.203, 0.032), 0.01], [...on(skull, 0, 1.211, 0.032), 0.01], [...on(skull, 0.03, 1.203, 0.032), 0.01]]), mirror(limb([0.183, 1.2, 0.19], [0.285, 1.195, -0.0], 0.0115))) },
    ],
  };
};

export const boss = (): Outfit => {
  const f: Frame = { hip: [0.185, 0.41, 0], knee: [0.196, 0.26, 0.004], ankle: [0.2, 0.075, 0], shoulder: [0.425, 0.84, 0], elbow: [0.6, 0.665, 0], hand: [0.628, 0.445, 0.045], waist: 0.55, neck: 1.07 };
  const skull = melt(0.1, egg([0, 1.4, -0.01], [0.222, 0.215, 0.205]), egg([0, 1.225, 0.012], [0.288, 0.165, 0.232]), egg([0, 1.3, 0.01], [0.25, 0.2, 0.215]));
  const arm = armRows(f, [0.172, 0.166, 0.152, 0.138, 0.112], 0.085);
  const body = loft([[0.38, 0.41, 0.276, 0, 0.006], [0.48, 0.418, 0.296, 0, 0.014], [0.57, 0.408, 0.306, 0, 0.018], [0.66, 0.386, 0.306, 0, 0.017], [0.75, 0.366, 0.302, 0, 0.016], [0.85, 0.36, 0.274, 0, 0.006], [0.94, 0.335, 0.232], [1.03, 0.25, 0.19], [1.1, 0.18, 0.165]], 2.35, 0.03);
  const s = sleeve(f, arm, 1.84, [0.02, 0.022, 0.026, 0.032, 0.036, 0.034], 0.018);
  const cloth = sewn(melt(0.06, body, mirror(limb([0.16, 1.0, -0.01], [0.42, 0.9, 0], 0.115, 0.15))), s.shape, 0.06, 0.69);
  const v = vee(0.62, 1.1, 0.165, 0.9);
  const hem: Shape = (x, y, z) => (0.445 + (z > 0 ? 0.03 * ease(0.1, 0, abs(x)) : 0) - y) * 0.85;
  // Under the button the fronts fall apart and show the waistcoat.
  const open: Shape = (x, y, z) => max(abs(x) - 0.006 - 0.062 * ease(0.64, 0.5, y), y - 0.66, 0.02 - z);
  const jacket = cut(cut(both(cloth, hem), v), open);
  const shirt = grow(body, -0.022), vest = grow(body, -0.01);
  const vv = vee(0.745, 1.1, 0.17, 0.85);
  const vestHem: Shape = (x, y) => (0.5 - 0.03 * ease(0.07, 0.03, abs(x)) + 0.035 * ease(0.03, 0, abs(x)) - y) * 0.8;
  const hips: Rows = [[0.31, 0.26, 0.196], [0.39, 0.352, 0.246], [0.48, 0.34, 0.23]];
  const legs = pressed(trousers(hips, [[0.097, 0.158, 0.164, 0.206, -0.002], [0.2, 0.163, 0.168, 0.2], [0.31, 0.174, 0.186, 0.19], [0.41, 0.14, 0.186, 0.165]]), 0.32, 0.29);
  // Slicked straight back from a high square forehead. The ridges fan out from the brow and meet at the nape.
  const under = melt(0.05, grow(skull, 0.024), egg([0, 1.43, -0.055], [0.222, 0.2, 0.2]), egg([0, 1.32, -0.095], [0.212, 0.17, 0.152]));
  const combs: Shape = (x, y, z) => { const a = atan2(x, hypot(max(0, y - 1.36), max(0, -z)) + 0.01); return (under(x, y, z) - 0.03 * abs(cos(a * 7.5)) ** 0.6 * ease(0.17, -0.03, z) + 0.012) * 0.85; };
  const slick: Shape = (x, y, z) => {
    const brow = 1.55 - 0.012 * ease(0.05, 0, abs(x)) - 2.4 * max(0, abs(x) - 0.175), temple = 1.335 - 0.2 * ease(-0.05, -0.13, z);
    const line = temple + (max(temple, brow) - temple) * ease(0.03, 0.09, z);
    return edge(combs(x, y, z), max((line - y) * 0.75, 1.185 + x * x * 1.6 - y), 0.03);
  };
  const at: V = [0.112, 1.345, 0.244];
  const lens = (a: Shape): Shape => mirror(put(a, at, [-0.03, 0.26, 0]));
  const rim = (hx: number, hy: number, r: number, w: number): Shape => (x, y, z) => { const [a, b] = [abs(x) - hx + r, abs(y) - hy + r]; const d = hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r; return hypot(d, max(0, abs(z) - 0.004)) - w; };
  const cigar: [V, V] = [[0.03, 1.205, 0.235], [0.215, 1.135, 0.315]];
  const mid = (t: number): V => [0, 1, 2].map((k) => cigar[0][k] + (cigar[1][k] - cigar[0][k]) * t) as unknown as V;
  // Stripes run round the body, and along each sleeve.
  const wrap = (x: number, y: number, z: number): [number, number] => {
    const side = x < 0 ? -1 : 1;
    const ax = abs(x);
    const down = ease(0.4, 0.5, ax - max(0, y - 0.9) * 0.3);
    const around = 0.33 * atan2(ax, abs(z) * 1.3 + 0.02);
    const cx = 0.43 + ((0.9 - y) / 0.5) * 0.17;
    const sl = 0.41 + 0.17 * atan2(ax - cx, abs(z) + 0.03);
    return [side * (around + (sl - around) * down) * 0.98, y];
  };
  const flat = (x: number, y: number): [number, number] => [x, y];
  const SUIT = '#453f4d', LAPEL = '#494351', IVORY = '#fff0dc', SKIN = '#e69a62';
  const ring = signet(arm, 1.95);
  // His jowls lie on the collar.
  const LOW = 0.07;
  return {
    frame: f, size: 1.28, build: { tall: 1, slim: 1, head: 1.1 }, eyes: { x: 0.082, y: 1.349 - LOW, z: 0.268, w: 0.027, h: 0.045 }, mouth: { ...mouth(skull, 1.19), y: 1.19 - LOW },
    parts: ([
      ...flesh(SKIN, melt(0.02, skull, ears(0.262, 1.265, 1.25)), 1.06, 0.14, arm, 1.95),
      { color: IVORY, stuff: 'plain', on: 'chest', fine: 0.7, shape: both(shirt, (x, y, z) => max(0.7 - y, abs(x) - 0.2, -0.1 - z)) },
      { color: IVORY, on: 'chest', fine: 0.6, shape: collar(shirt, 1.085, 0.15, 0.07, 0.115, 0.01, 0.018) },
      { color: IVORY, on: 'arms', fine: 0.7, shape: mirror(peep(s, 0.05, -0.002, 0.018)) },
      { color: '#ffffff', painted: true, wrap, on: 'body', fine: 0.7, shape: both(cut(vest, vv), (x, y, z) => max(vestHem(x, y, z), abs(x) - 0.17, 0.05 - z)) },
      { color: '#ffffff', painted: true, wrap, fine: 0.85, shape: jacket },
      { color: LAPEL, on: 'chest', fine: 0.55, shape: lapels(cloth, 0.6, 1.075, 0.135, 0.15, 0.013, 0.013) },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.5, shape: buttons(vest, [[0, 0.675], [0, 0.575]], 0.023) },
      { color: '#a63a35', on: 'chest', fine: 0.55, shape: melt(0.006, patch(shirt, [[-0.026, 1.0], [0.026, 1.0], [0.056, 0.8], [0.0, 0.715], [-0.056, 0.8]], 0.013, 0.012), egg(on(shirt, 0, 1.02, 0.02), [0.046, 0.038, 0.026])) },
      { color: IVORY, on: 'chest', fine: 0.5, shape: patch(cloth, [[0.205, 0.866], [0.248, 0.94], [0.262, 0.94], [0.325, 0.866]], 0.008, 0.013) },
      { color: LAPEL, on: 'chest', fine: 0.5, shape: patch(cloth, [[0.2, 0.872], [0.326, 0.872], [0.326, 0.848], [0.2, 0.848]], 0.007, 0.008) },
      { color: '#ffffff', painted: true, wrap: flat, on: 'legs', shape: legs },
      ...shoes(SHOE, SOLE, 0.21, 1.5),
      { color: '#43343a', stuff: 'hair', on: 'head', fine: 0.8, shape: slick },
      { color: '#b87a3c', stuff: 'gloss', on: 'head', fine: 0.7, shape: lens(edgeBox([0, 0, -0.005], [0.092, 0.061, 0.007], 0.003)) },
      { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.42, shape: lens(rim(0.092, 0.062, 0.02, 0.0105)) },
      { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.42, shape: join(tube([[-0.03, 1.36, 0.266, 0.01], [0, 1.366, 0.27, 0.01], [0.03, 1.36, 0.266, 0.01]]), mirror(limb([0.2, 1.362, 0.208], [0.275, 1.335, -0.01], 0.01))) },
      { color: '#744128', stuff: 'plain', on: 'head', fine: 0.5, shape: limb(cigar[0], mid(0.96), 0.033, 0.038) },
      { color: '#ecac38', stuff: 'metal', on: 'head', fine: 0.45, shape: both(limb(mid(0), mid(1.2), 0.038, 0.045), slab(mid(0.8), cigar, 0.024)) },
      { color: '#ecac38', stuff: 'metal', on: 'arms', fine: 0.36, shape: ring },
    ] satisfies Part[]).map((p: Part) => (p.on === 'head' ? { ...p, shape: put(p.shape, [0, -LOW, 0]) } : p)),
    paint: (c: Brush) => { rect(c, SUIT, -1, 0, 1, 2); c.fillStyle = '#62586a'; for (let x = -1; x < 1; x += 0.058) c.fillRect(x + 0.029, 0, 0.0042, 2); },
  };
};
const slab = (at: V, [a, b]: [V, V], half: number): Shape => { const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const w = [0, 1, 2].map((k) => (b[k] - a[k]) / l); return (x, y, z) => abs((x - at[0]) * w[0] + (y - at[1]) * w[1] + (z - at[2]) * w[2]) - half; };
/** A square gold signet on the outer front of the +x fist. */
const signet = (arm: Rows, k: number): Shape => {
  const [x, y, z] = arm[arm.length - 1];
  return put(edgeBox([0, 0, 0], [0.044, 0.037, 0.02], 0.009), [x + 0.032 * k, y - 0.07 * k, z + 0.064 * k], [0, 0.5, 0]);
};

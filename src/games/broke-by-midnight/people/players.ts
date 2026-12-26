/** The six players, sculpted after the target pictures. Metres on a figure of about 1.6, the player's own left at +x. */
import { rect, type Frame, type Outfit } from './dress';
import type { Shape } from './sculpt';
import {
  above, armRows, ball, balls, band, below, both, buttons, collar, combed, CREAM, cuff, cut, ears, ease, edge, edgeBox, egg, eyes, fedora, flesh,
  GOLD, grow, hoop, join, limb, loft, melt, mirror, mouth, on, pair, patch, pressed, puffs, put, sewn, shell, SHOE, shoes, skullOf, sleeve, SOLE, stand,
  trainers, trousers, tube, vee, type Rows,
} from './wardrobe';

const { abs, atan2, hypot, max } = Math;

/** The strongman in a striped bowling shirt. */
export const strongman = (): Outfit => {
  const f: Frame = { hip: [0.115, 0.46, 0], knee: [0.125, 0.29, 0.004], ankle: [0.132, 0.075, 0], shoulder: [0.252, 0.87, 0], elbow: [0.386, 0.695, 0], hand: [0.408, 0.485, 0.03], waist: 0.57, neck: 1.02 };
  const skull = skullOf(1.265, [0.222, 0.236, 0.22], 1);
  const arm = armRows(f, [0.112, 0.112, 0.104, 0.1, 0.078], 0.05);
  const body = loft([[0.53, 0.228, 0.172, 0, 0.006], [0.59, 0.244, 0.19, 0, 0.012], [0.67, 0.226, 0.202, 0, 0.016], [0.76, 0.206, 0.202, 0, 0.014], [0.84, 0.2, 0.196, 0, 0.01], [0.915, 0.2, 0.17], [0.98, 0.168, 0.136], [1.045, 0.12, 0.112]], 2.3, 0.02);
  const s = sleeve(f, arm, 0.72, 0.022);
  const cloth = sewn(body, s.shape, 0.06, 0.76);
  const v = vee(0.95, 1.06, 0.074);
  const shirt = above(cut(cloth, v), 0.548);
  const hips: Rows = [[0.4, 0.17, 0.14], [0.47, 0.234, 0.18], [0.56, 0.238, 0.184], [0.6, 0.232, 0.18]];
  const legs = pressed(trousers(hips, [[0.097, 0.108, 0.117, 0.134, -0.002], [0.2, 0.11, 0.118, 0.13], [0.32, 0.12, 0.134, 0.124], [0.44, 0.124, 0.15, 0.115], [0.54, 0.1, 0.14, 0.1]]), 0.4, 0.22);
  const lip = (x: number, y: number, r: number, out: number) => [...on(skull, x, y, out), r];
  const HAIR = '#4a3530', RED = '#d8533a';
  return {
    frame: f, short: true, eyes: eyes(skull, 0.086, 1.285, 0.029, 0.057), mouth: mouth(skull, 1.13),
    parts: [
      ...flesh('#df8c5e', melt(0.02, skull, ears(0.232, 1.235)), 1.02, 0.1, arm, 1.5),
      { color: '#ffffff', painted: true, fine: 0.8, shape: shirt },
      { color: CREAM, fine: 0.6, shape: mirror(cuff(s, -0.004, 0.03, 0.011, 0.014)) },
      { color: RED, on: 'chest', fine: 0.55, shape: collar(cloth, 1.03, 0.11, 0.08, 0.075) },
      { color: '#554849', on: 'legs', shape: legs },
      { color: '#443634', stuff: 'leather', on: 'body', fine: 0.7, shape: band(loft(hips, 2.3, 0.02), 0.56, 0.027, 0.019) },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.5, shape: edgeBox(on(loft(hips, 2.3, 0.02), 0, 0.56, 0.024), [0.046, 0.03, 0.011]) },
      ...shoes(SHOE, SOLE, 0.14, 1.12),
      // A cap round the back that swells beside the face, and the quiff rolled over the brow with its tip standing up.
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.8, shape: melt(0.014, melt(0.04, shell(skull, 0.03, 1.42, 1.26, 1.1, 0.03), egg([0, 1.29, -0.09], [0.232, 0.185, 0.18]), mirror(egg([0.2, 1.33, -0.01], [0.072, 0.115, 0.1]))),
        melt(0.03, tube([[0.18, 1.425, 0.09, 0.034], [0.12, 1.468, 0.11, 0.07], [0.03, 1.485, 0.13, 0.088], [-0.065, 1.485, 0.135, 0.098], [-0.125, 1.53, 0.12, 0.078], [-0.115, 1.595, 0.105, 0.05], [-0.06, 1.64, 0.1, 0.02]]), egg([0.02, 1.45, 0.02], [0.17, 0.075, 0.13]))) },
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.6, shape: mirror(tube([lip(0.004, 1.2, 0.03, 0.016), lip(0.045, 1.196, 0.043, 0.02), lip(0.095, 1.175, 0.037, 0.02), lip(0.136, 1.18, 0.023, 0.016), lip(0.152, 1.2, 0.009, 0.012)])) },
    ],
    paint: (c, back) => {
      rect(c, RED, -1, 0, 1, 2);
      if (back) return;
      for (const s of [-1, 1]) rect(c, CREAM, s * 0.088, 0.4, s * 0.17, 1.12);
      rect(c, '#b93c20', -0.0025, 0.4, 0.0025, 0.97);
    },
  };
};

/** Blue sheath dress under a great round head of curls. */
export const singer = (): Outfit => {
  const f: Frame = { hip: [0.086, 0.5, 0], knee: [0.084, 0.3, 0.006], ankle: [0.082, 0.12, -0.01], shoulder: [0.148, 0.925, 0], elbow: [0.196, 0.75, -0.004], hand: [0.236, 0.545, 0.02], waist: 0.74, neck: 1.03 };
  const skull = ball(1.232, 0.202);
  const arm = armRows(f, [0.054, 0.052, 0.049, 0.047, 0.039], 0.045);
  const rows: Rows = [[0.35, 0.145, 0.124], [0.43, 0.17, 0.144], [0.53, 0.194, 0.165, 0, -0.008], [0.62, 0.178, 0.148, 0, -0.006], [0.765, 0.114, 0.1], [0.83, 0.138, 0.12, 0, 0.004], [0.89, 0.147, 0.126, 0, 0.008], [0.945, 0.143, 0.104, 0, 0.002], [0.99, 0.116, 0.08], [1.03, 0.066, 0.06]];
  const bust = mirror(egg([0.064, 0.866, 0.07], [0.07, 0.062, 0.06]));
  const trunk = melt(0.045, loft(rows, 2.1, 0.014), bust);
  const v = vee(0.875, 1.02, 0.078, 0.85);
  const holes = mirror(egg([0.2, 0.96, 0], [0.068, 0.12, 0.3]));
  const back = put(vee(0.94, 1.03, 0.07), [0, 0, 0], [0, Math.PI, 0]);
  const cloth = grow(trunk, 0.01);
  const dress = cut(cut(cut(cloth, v), back), holes);
  const calf = tube([[0.088, 0.44, 0, 0.082], [0.087, 0.32, 0.002, 0.068], [0.085, 0.22, -0.006, 0.06], [0.083, 0.13, -0.014, 0.042], [0.083, 0.085, -0.018, 0.039]]);
  // A court shoe: the foot slopes down to a round toe from a thick heel.
  const foot = melt(0.03, egg([0, 0.05, 0.09], [0.054, 0.04, 0.07]), limb([0, 0.055, 0.085], [0, 0.098, -0.02], 0.041, 0.045));
  const pump = cut(above(grow(foot, 0.007), 0.012), put(egg([0, 0, 0], [0.038, 0.052, 0.07]), [0, 0.128, 0.03], [0.45, 0, 0]));
  const heel: Shape = both(limb([0, 0.0, -0.044], [0, 0.08, -0.036], 0.022, 0.034), (_x, y) => -y);
  const curls = puffs(30, [0, 1.36, -0.07], [0.252, 0.226, 0.22], 0.099, ([x, y, z]) => !(z > 0.06 && y < 1.455 && abs(x) < 0.17) && !(z > 0.0 && y < 1.33 && abs(x) < 0.235) && y > 1.12, 0.4);
  const front_ = balls([[0.01, 1.48, 0.13, 0.088], [0.135, 1.45, 0.1, 0.086], [-0.125, 1.455, 0.105, 0.084], [0.215, 1.355, 0.055, 0.086], [-0.21, 1.36, 0.06, 0.084], [0.252, 1.24, 0.0, 0.084], [-0.25, 1.245, 0.005, 0.082], [0.2, 1.14, -0.07, 0.086], [-0.2, 1.14, -0.07, 0.086], [0.09, 1.09, -0.15, 0.085], [-0.09, 1.09, -0.15, 0.085]], 0.003);
  const SKIN = '#a0632f';
  return {
    frame: f, skirt: true, eyes: eyes(skull, 0.07, 1.235, 0.026, 0.053), mouth: mouth(skull, 1.12),
    parts: [
      ...flesh(SKIN, melt(0.02, skull, ears(0.2, 1.19, 0.8)), 1.02, 0.056, arm, 1.02, [below(above(trunk, 0.8), 1.03)]),
      { color: SKIN, stuff: 'skin', on: 'legs', fine: 0.85, shape: melt(0.02, mirror(calf), pair(foot, 0.085, 0.16)) },
      { color: '#474a90', on: 'body', fine: 0.7, shape: dress },
      { color: '#efb63c', stuff: 'leather', on: 'legs', fine: 0.55, shape: pair(melt(0.012, pump, heel), 0.085, 0.16) },
      { color: '#41343a', stuff: 'hair', on: 'head', fine: 0.95, shape: melt(0.003, egg([0, 1.36, -0.07], [0.24, 0.21, 0.2]), front_, ...curls) },
      { color: GOLD, stuff: 'metal', on: 'head', fine: 0.5, shape: mirror(hoop([0.212, 1.095, 0.03], 0.046, 0.0125, [0, 0.6, 0.05])) },
      { color: GOLD, stuff: 'metal', on: 'arms', fine: 0.5, shape: cuffRing(f, arm, 0.9, 0.0135) },
    ],
  };
};
/** A bracelet: `t` along the forearm. */
const cuffRing = (f: Frame, arm: Rows, t: number, r: number): Shape => {
  const [a, b] = [f.elbow, arm[arm.length - 1]];
  const l = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const w = [0, 1, 2].map((k) => (b[k] - a[k]) / l), at = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
  const big = arm[4][3] + (arm[5][3] - arm[4][3]) * max(0, t * 2 - 1) + 0.004;
  return (x, y, z) => { const p = [x - at[0], y - at[1], z - at[2]]; const u = p[0] * w[0] + p[1] * w[1] + p[2] * w[2]; const q = hypot(p[0] - w[0] * u, p[1] - w[1] * u, p[2] - w[2] * u); return hypot((q - big), max(0, abs(u) - 0.009)) - r; };
};

/** The old card player in a green tracksuit. */
export const veteran = (): Outfit => {
  const f: Frame = { hip: [0.1, 0.42, 0], knee: [0.112, 0.26, 0.004], ankle: [0.118, 0.075, 0], shoulder: [0.176, 0.8, 0], elbow: [0.283, 0.645, 0], hand: [0.31, 0.45, 0.03], waist: 0.52, neck: 0.92 };
  const skull = skullOf(1.155, [0.232, 0.232, 0.225], 0.97);
  const arm = armRows(f, [0.064, 0.062, 0.06, 0.058, 0.054], 0.05);
  const body = loft([[0.485, 0.21, 0.178, 0, 0.012], [0.54, 0.226, 0.202, 0, 0.022], [0.62, 0.224, 0.21, 0, 0.026], [0.72, 0.198, 0.184, 0, 0.016], [0.8, 0.168, 0.146], [0.87, 0.136, 0.12], [0.95, 0.1, 0.1]], 2.12, 0.02);
  const s = sleeve(f, arm, 1.9, [0.02, 0.02, 0.022, 0.024, 0.024, 0.02]);
  const cloth = melt(0.03, body, mirror(s.shape));
  const v = vee(0.845, 0.98, 0.075, 0.9);
  const hips: Rows = [[0.33, 0.15, 0.13], [0.4, 0.206, 0.168], [0.5, 0.206, 0.174], [0.54, 0.196, 0.164]];
  const leg: Rows = [[0.12, 0.08, 0.086, 0.12, -0.002], [0.15, 0.102, 0.108, 0.119], [0.24, 0.104, 0.112, 0.115], [0.36, 0.11, 0.13, 0.106], [0.46, 0.092, 0.13, 0.09]];
  const pants = pressed(trousers(hips, leg), 0.335, 0.2);
  const GREEN = '#477c4b', WOOL = '#dccac0';
  // Two stripes down the outside of sleeves and legs.
  const lanes = (a: Shape, off: Shape, by = 0.004): Shape => (x, y, z) => edge(a(x, y, z) - by, off(x, y, z), 0.004);
  const sleeveLanes = mirror(lanes(cloth, (x, y, z) => max(abs(abs(z - 0.004 - (0.83 - y) * 0.06) - 0.024) - 0.012, 0.085 - x, 0.0 - (x - 0.16 - (0.815 - y) * 0.42), s.past(x, y, z) + 0.03)));
  const legLanes = mirror(lanes(pants, (x, y, z) => max(abs(abs(z) - 0.024) - 0.012, 0.16 - y, y - 0.5, 0.13 - x)));
  const collars = stand(cloth, 0.935, 0.105, 0.095, 0.045);
  // The visor: a band round the head that sits lower behind, and a long curved bill running round to the sides.
  const hat = (a: Shape): Shape => put(a, [0, 1.268, 0], [-0.17, 0, 0]);
  const bare = put(skull, [0, -1.268, 0]);
  const peak: Shape = (x, y, z) => {
    const q = hypot(x, z * 0.98), c = max(0, z / (hypot(x, z) || 1));
    const reach = 0.03 + 0.165 * c ** 0.6;
    const high = 0.004 - 0.3 * max(0, q - 0.2) - x * x * 0.5;
    return edge((abs(y - high) - 0.0135) * 0.86, max(q - 0.218 - reach, 0.185 - q, -0.04 - z), 0.016);
  };
  const curls = mirror(balls([[0.234, 1.145, 0.015, 0.068], [0.236, 1.11, -0.065, 0.088], [0.18, 1.09, -0.145, 0.1], [0.045, 1.085, -0.185, 0.122]], 0.02));
  return {
    frame: f, eyes: eyes(skull, 0.086, 1.14, 0.028, 0.055), mouth: mouth(skull, 1.03),
    parts: [
      ...flesh('#f0ab7c', melt(0.02, skull, ears(0.232, 1.1, 0.9)), 0.92, 0.085, arm, 1.12),
      { color: GREEN, fine: 0.8, shape: above(cut(cloth, v), 0.5) },
      { color: CREAM, on: 'body', fine: 0.7, shape: band(body, 0.504, 0.022, 0.007, 0.012) },
      { color: CREAM, fine: 0.6, shape: mirror(cuff(s, -0.004, 0.036, 0.005, 0.012)) },
      { color: CREAM, on: 'arms', fine: 0.55, shape: sleeveLanes },
      { color: CREAM, on: 'legs', fine: 0.55, shape: legLanes },
      { color: GREEN, on: 'chest', fine: 0.6, shape: collars.shape },
      { color: CREAM, on: 'chest', fine: 0.5, shape: join(patch(cloth, [[-0.0105, 0.51], [0.0105, 0.51], [0.0105, 0.86], [-0.0105, 0.86]], 0.003, 0.0075), collars.trim) },
      { color: '#f7e6c8', stuff: 'plain', on: 'chest', fine: 0.5, shape: melt(0.006, edgeBox(on(cloth, 0, 0.808, 0.014), [0.018, 0.027, 0.01]), edgeBox(on(cloth, 0, 0.845, 0.014), [0.011, 0.014, 0.009], 0.006)) },
      { color: GREEN, on: 'legs', shape: pants },
      ...trainers('#ffdcb6', '#e6c19e', '#ffdcb6', 0.124, 1.07).slice(0, 2),
      { color: WOOL, stuff: 'hair', on: 'head', fine: 0.8, shape: curls },
      { color: '#46854b', on: 'head', fine: 0.6, shape: hat(melt(0.006, peak, both(grow(bare, 0.022), (_x, y) => abs(y + 0.004) - 0.024))) },
      { color: CREAM, on: 'head', fine: 0.6, shape: hat(both(grow(bare, 0.022), (_x, y) => abs(y - 0.038) - 0.02)) },
    ],
  };
};

/** Thin and neat, in braces and a felt hat. */
export const gambler = (): Outfit => {
  const f: Frame = { hip: [0.08, 0.58, 0], knee: [0.09, 0.35, 0.004], ankle: [0.096, 0.075, 0], shoulder: [0.146, 0.92, 0], elbow: [0.215, 0.745, 0], hand: [0.24, 0.535, 0.03], waist: 0.68, neck: 1.02 };
  const skull = ball(1.225, 0.219);
  const arm = armRows(f, [0.056, 0.056, 0.054, 0.053, 0.046], 0.05);
  const body = loft([[0.64, 0.142, 0.116], [0.72, 0.147, 0.122], [0.82, 0.154, 0.128], [0.89, 0.147, 0.12], [0.95, 0.118, 0.1], [1.0, 0.084, 0.084], [1.04, 0.074, 0.077]], 2.2, 0.016);
  const s = sleeve(f, arm, 1.0, [0.018, 0.018, 0.021, 0.023, 0.026, 0.026]);
  const cloth = melt(0.045, body, mirror(s.shape));
  const hips: Rows = [[0.49, 0.115, 0.1], [0.56, 0.152, 0.126], [0.645, 0.152, 0.126], [0.69, 0.15, 0.124]];
  const legs = pressed(trousers(hips, [[0.097, 0.076, 0.086, 0.098, -0.002], [0.25, 0.078, 0.088, 0.094], [0.42, 0.084, 0.098, 0.087], [0.55, 0.088, 0.108, 0.079], [0.63, 0.07, 0.1, 0.07]], 0.025), 0.495, 0.15);
  const waist = loft(hips, 2.3, 0.02);
  const lane = (y: number) => 0.094 - 0.006 * ease(0.8, 1.0, y);
  const braces = mirror(both(grow(cloth, 0.0105), (x, y) => max(abs(x - lane(y)) - 0.018, 0.67 - y)));
  const { crown, brim, ribbon } = fedora(0.206, 0.305, 0.25);
  const hat = (a: Shape): Shape => put(a, [0, 1.352, -0.014], [-0.23, 0, 0.0]);
  const HAIR = '#40302e', AMBER = '#e69a32', BROWN = '#5f4236';
  return {
    frame: f, short: true, eyes: eyes(skull, 0.078, 1.235, 0.028, 0.055), mouth: mouth(skull, 1.115),
    parts: [
      ...flesh('#c67d48', melt(0.02, skull, ears(0.216, 1.195, 0.9)), 1.01, 0.066, arm, 1.12),
      { color: AMBER, fine: 0.75, shape: cut(cloth, vee(0.965, 1.05, 0.05)) },
      { color: AMBER, fine: 0.6, shape: mirror(cuff(s, -0.006, 0.055, 0.012, 0.016)) },
      { color: AMBER, on: 'chest', fine: 0.55, shape: collar(cloth, 1.015, 0.082, 0.065, 0.066) },
      { color: BROWN, stuff: 'leather', on: 'chest', fine: 0.5, shape: braces },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.45, shape: mirror(edgeBox(on(waist, 0.09, 0.69, 0.018), [0.02, 0.024, 0.009], 0.007)) },
      { color: BROWN, on: 'legs', shape: melt(0.004, legs, band(waist, 0.678, 0.02, 0.012, 0.01)) },
      ...shoes(SHOE, SOLE, 0.104, 1),
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.85, shape: melt(0.02, shell(skull, 0.022, 1.4, 1.235, 1.09, 0.02), egg([0, 1.24, -0.1], [0.19, 0.14, 0.135])) },
      { color: '#6d4937', on: 'head', fine: 0.7, shape: hat(melt(0.02, crown, brim)) },
      { color: '#46342f', on: 'head', fine: 0.6, shape: hat(ribbon) },
    ],
  };
};

/** Silver hair and a purple waistcoat. */
export const countess = (): Outfit => {
  const f: Frame = { hip: [0.092, 0.52, 0], knee: [0.1, 0.32, 0.004], ankle: [0.104, 0.075, 0], shoulder: [0.16, 0.89, 0], elbow: [0.243, 0.71, 0], hand: [0.274, 0.495, 0.03], waist: 0.67, neck: 1.0 };
  const skull = ball(1.196, 0.208);
  const arm = armRows(f, [0.058, 0.057, 0.055, 0.053, 0.045], 0.05);
  const bust = mirror(egg([0.072, 0.81, 0.072], [0.08, 0.072, 0.068]));
  const body = melt(0.04, loft([[0.48, 0.192, 0.162], [0.55, 0.184, 0.156], [0.66, 0.15, 0.126], [0.74, 0.158, 0.134, 0, 0.004], [0.82, 0.166, 0.14, 0, 0.006], [0.89, 0.154, 0.118], [0.945, 0.12, 0.098], [0.99, 0.08, 0.08], [1.03, 0.07, 0.074]], 2.2, 0.016), bust);
  const s = sleeve(f, arm, 1.88, [0.018, 0.02, 0.023, 0.026, 0.026, 0.02]);
  const shirt = melt(0.03, grow(body, -0.006), mirror(s.shape));
  const vestCloth = grow(body, 0.013);
  const v = vee(0.775, 1.0, 0.088, 0.85);
  const holes = mirror(egg([0.225, 0.915, 0], [0.066, 0.15, 0.3]));
  // Two points in front, one behind.
  const hem: Shape = (x, y, z) => ((z > 0 ? 0.545 - 0.042 * ease(0.12, 0.06, abs(x)) + 0.045 * ease(0.05, 0, abs(x)) : 0.545 - 0.055 * ease(0.15, 0, abs(x))) - y) * 0.8;
  const vest = cut(cut(cut(both(vestCloth, hem), v), holes), (x, y, z) => max(egg([0, 1.02, -0.03], [0.1, 0.065, 0.13])(x, y, z), z - 0.03));
  const hips: Rows = [[0.41, 0.14, 0.124], [0.48, 0.186, 0.156], [0.58, 0.172, 0.144], [0.66, 0.15, 0.125]];
  const legs = pressed(trousers(hips, [[0.097, 0.092, 0.104, 0.106, 0.004], [0.2, 0.092, 0.104, 0.103], [0.34, 0.097, 0.112, 0.098], [0.47, 0.102, 0.13, 0.09], [0.56, 0.08, 0.12, 0.08]], 0.025), 0.415, 0.17);
  // One broad S rolls from a parting on her left over the brow and flicks out past her right cheek.
  const lock = (dy: number, dz: number, k: number): Shape => tube([[0.13, 1.42 + dy, 0.045 + dz, 0.04 * k], [0.09, 1.465 + dy, 0.085 + dz, 0.056 * k], [0.02, 1.468 + dy, 0.125 + dz, 0.074 * k], [-0.055, 1.415 + dy, 0.15 + dz, 0.08 * k], [-0.12, 1.335 + dy, 0.155 + dz, 0.076 * k], [-0.178, 1.262 + dy, 0.13 + dz, 0.068 * k], [-0.24, 1.225 + dy, 0.105 + dz, 0.057 * k], [-0.287, 1.245 + dy, 0.09 + dz, 0.043 * k]], 8);
  const brow = melt(0.012, lock(0, 0, 1), lock(0.03, -0.07, 1.05), egg([0.07, 1.4, 0.06], [0.1, 0.07, 0.09]));
  // Behind, one mass with a few wide soft furrows falling towards her right.
  const mass = melt(0.06, egg([0, 1.21, -0.12], [0.272, 0.18, 0.195]), egg([0.02, 1.37, -0.1], [0.215, 0.125, 0.175]), egg([0, 1.08, -0.11], [0.2, 0.1, 0.14]));
  const backs = combed(mass, (x, y, z) => (y - x * 0.5 - x * x * 1.6 + z * 0.35) / 0.15, 0.009);
  const sides = melt(0.012, tube([[0.09, 1.415, 0.0, 0.064], [0.17, 1.375, -0.005, 0.08], [0.228, 1.29, -0.035, 0.086], [0.246, 1.19, -0.065, 0.084], [0.225, 1.09, -0.08, 0.07], [0.175, 1.03, -0.08, 0.05]], 8), tube([[-0.19, 1.27, 0.02, 0.06], [-0.228, 1.18, 0.01, 0.07], [-0.22, 1.1, -0.01, 0.066], [-0.17, 1.035, -0.03, 0.05]], 8));
  const LILAC = '#ca9ad4';
  return {
    frame: f, eyes: eyes(skull, 0.068, 1.196, 0.026, 0.055), mouth: mouth(skull, 1.085),
    parts: [
      ...flesh('#eda06a', skull, 0.99, 0.062, arm, 1.06),
      { color: LILAC, fine: 0.75, shape: cut(above(shirt, 0.6), vee(0.915, 1.03, 0.062)) },
      { color: LILAC, fine: 0.6, shape: mirror(cuff(s, -0.004, 0.042, 0.006, 0.014)) },
      { color: LILAC, on: 'chest', fine: 0.55, shape: collar(shirt, 0.998, 0.08, 0.085, 0.07, 0.01, 0.026) },
      { color: '#6f3e78', on: 'body', fine: 0.7, shape: vest },
      { color: GOLD, stuff: 'metal', on: 'body', fine: 0.45, shape: buttons(vestCloth, [[0, 0.738], [0, 0.668], [0, 0.598]], 0.0185) },
      { color: '#613c69', on: 'legs', shape: legs },
      ...shoes('#4a3d44', '#41353b', 0.107, 0.98),
      { color: '#c0b1b7', stuff: 'hair', on: 'head', fine: 0.72, shape: melt(0.01, shell(skull, 0.024, 1.375, 1.22, 1.06, 0.0), brow, backs, sides) },
      { color: GOLD, stuff: 'metal', on: 'head', fine: 0.5, shape: egg([0.228, 1.105, 0.062], [0.033, 0.034, 0.033]) },
    ],
  };
};

/** Cream tracksuit, red band, one great tail of hair. */
export const runner = (): Outfit => {
  const f: Frame = { hip: [0.09, 0.52, 0], knee: [0.1, 0.32, 0.004], ankle: [0.107, 0.075, 0], shoulder: [0.15, 0.92, 0], elbow: [0.24, 0.745, 0], hand: [0.29, 0.52, 0.03], waist: 0.68, neck: 1.03 };
  const skull = ball(1.24, 0.217);
  const arm = armRows(f, [0.05, 0.05, 0.048, 0.047, 0.042], 0.05);
  const bust = mirror(egg([0.07, 0.825, 0.074], [0.077, 0.07, 0.066]));
  const hips: Rows = [[0.42, 0.14, 0.124], [0.5, 0.19, 0.16, 0, -0.004], [0.58, 0.176, 0.148, 0, -0.002], [0.66, 0.145, 0.12], [0.7, 0.142, 0.118]];
  const body = melt(0.04, loft([[0.645, 0.146, 0.12], [0.69, 0.146, 0.122], [0.76, 0.15, 0.13, 0, 0.004], [0.84, 0.156, 0.135, 0, 0.006], [0.91, 0.144, 0.112], [0.965, 0.114, 0.095], [1.01, 0.08, 0.082], [1.045, 0.074, 0.078]], 2.2, 0.014), bust);
  const s = sleeve(f, arm, 1.9, [0.018, 0.02, 0.026, 0.03, 0.03, 0.022]);
  const cloth = melt(0.045, body, mirror(s.shape));
  const v = vee(0.905, 1.05, 0.072, 0.9);
  const leg: Rows = [[0.125, 0.066, 0.07, 0.11, -0.002], [0.155, 0.088, 0.094, 0.112], [0.26, 0.09, 0.098, 0.107], [0.4, 0.1, 0.112, 0.098], [0.5, 0.102, 0.132, 0.088], [0.58, 0.08, 0.12, 0.08]];
  const pants = pressed(trousers(hips, leg, 0.025), 0.43, 0.17);
  const lane = (a: Shape, off: Shape, by = 0.004): Shape => (x, y, z) => edge(a(x, y, z) - by, off(x, y, z), 0.004);
  const RED = '#c4362f', IVORY = '#ffd9b2', HAIR = '#43322f';
  const collars = stand(cloth, 1.02, 0.084, 0.115, 0.05);
  // The band goes over the top of the brow and down behind the ears.
  const bandOn: Shape = put(both(put(grow(skull, 0.041), [0, -1.24, 0]), (_x, y) => abs(y - 0.0875) - 0.04), [0, 1.24, 0], [-0.62, 0, 0]);
  const tail = melt(0.014,
    tube([[0.0, 1.42, -0.15, 0.075], [0.03, 1.52, -0.225, 0.105], [0.1, 1.535, -0.325, 0.112], [0.165, 1.45, -0.375, 0.102], [0.185, 1.35, -0.38, 0.09], [0.225, 1.25, -0.41, 0.108], [0.255, 1.15, -0.42, 0.11], [0.215, 1.06, -0.4, 0.088]], 8),
    tube([[0.16, 1.14, -0.39, 0.092], [0.175, 1.04, -0.39, 0.1], [0.215, 0.965, -0.4, 0.084], [0.225, 0.9, -0.41, 0.054], [0.18, 0.862, -0.41, 0.024]], 8),
    tube([[0.0, 1.49, -0.26, 0.088], [0.03, 1.39, -0.34, 0.096], [0.07, 1.27, -0.37, 0.098], [0.12, 1.15, -0.385, 0.094], [0.14, 1.04, -0.38, 0.074]], 8));
  const hair: Shape = (x, y, z) => {
    const a = abs(atan2(x, z + 0.02));
    const line = a < 1.35 ? 1.372 - 0.014 * ease(0.16, 0, a) - 0.02 * ease(0.3, 0.7, a) - 0.135 * ease(0.72, 1.12, a) : 1.217 + 0.05 * ease(1.35, 1.5, a) - 0.16 * ease(1.6, 2.1, a);
    return edge(skull(x, y, z) - 0.03 * (0.45 + 0.55 * ease(0, 0.05, y - line)), (line - y) * 0.7, 0.018);
  };
  return {
    frame: f, eyes: eyes(skull, 0.077, 1.23, 0.029, 0.054), mouth: mouth(skull, 1.12),
    parts: [
      ...flesh('#da8f5a', melt(0.02, skull, ears(0.215, 1.185, 0.85)), 1.02, 0.062, arm, 1.06),
      { color: IVORY, fine: 0.75, shape: cut(cloth, v) },
      { color: RED, fine: 0.6, shape: mirror(cuff(s, -0.004, 0.036, 0.005, 0.012)) },
      { color: RED, on: 'arms', fine: 0.5, shape: mirror(lane(cloth, (x, y, z) => max(abs(z - 0.004 - (0.94 - y) * 0.05) - 0.018, 0.07 - x, 0.0 - (x - 0.135 - (0.92 - y) * 0.42), s.past(x, y, z) + 0.03))) },
      { color: IVORY, on: 'chest', fine: 0.55, shape: collars.shape },
      { color: RED, on: 'chest', fine: 0.5, shape: join(patch(cloth, [[-0.0105, 0.69], [0.0105, 0.69], [0.0105, 0.92], [-0.0105, 0.92]], 0.003, 0.0075), collars.trim) },
      { color: GOLD, stuff: 'metal', on: 'chest', fine: 0.45, shape: melt(0.004, edgeBox(on(cloth, 0, 0.868, 0.013), [0.013, 0.024, 0.009], 0.006), edgeBox(on(cloth, 0, 0.9, 0.013), [0.008, 0.013, 0.008], 0.005)) },
      { color: RED, on: 'body', fine: 0.6, shape: band(loft(hips, 2.3, 0.02), 0.664, 0.0135, 0.009, 0.008) },
      { color: IVORY, on: 'legs', shape: pants },
      { color: RED, on: 'legs', fine: 0.5, shape: mirror(lane(pants, (x, y, z) => max(abs(z) - 0.02, 0.16 - y, y - 0.66, 0.1 - x))) },
      ...trainers('#ffdab4', '#e6c19e', RED, 0.114, 1.02),
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.8, shape: hair },
      { color: HAIR, stuff: 'hair', on: 'head', fine: 0.9, shape: tail },
      { color: RED, on: 'head', fine: 0.65, shape: bandOn },
    ],
  };
};

/**
 * The people who go from game to game. They all have one body: the same bones, head, eyes, hands and feet. Who somebody is
 * comes from skin and hair (`PEOPLE`), what they wear from where they are (`Wear`), so a look is a person and never a costume.
 *
 * tools/people.mjs bakes heads (src/people/person0.bin ...) and clothes (plaza.bin ...) apart, and `dress` puts one of each together when it is
 * loaded. Clothes are baked with white skin and with the marks `MAIN` and `DEEP`, which take the colours of whoever wears them.
 */
import { LENDER_EYES, sharkFace } from './lender';
import { cuts, evening, eveningFile, house, houseHead } from './evening';
import { GEAR } from './accessories';
import { PEOPLE, type Someone } from '../people';
export { PEOPLE } from '../people';
import {
  ball, balls, band, buttons, collar, combed, cuff, ease, edge, elbows, flesh, lock, lowWrap, on, puffs, RAISED, armRows, sewTrousers, shell, sleeve, topWrap, trainers, trousers, vee, patch,
  tube, tucked, worn,
} from './cardroom';
import { flower, leaf, palm, pineapple, rect, scatter, stitch, thread, type Brush, type Frame, type Outfit, type Part } from './dress';
import type { Mould } from './mould';
import { above, below, brick, cut, egg, grow, join, limb, melt, mirror, put, type Shape } from './sculpt';
import { bareFoot, ear, eyesOn, feet, folds, level, loft, onto, print as sole, sandals, turned } from './tailor';

const { abs, atan2, cos, hypot, max } = Math;

// --- The body everybody has ------------------------------------------------------------------------------------

/** Compact shoulders and legs, with the crown of the bare head still at 1.58 m. */
const BUILD = { tall: 1.02, slim: 1.08, head: 1.22 };
export const BASE: Frame = { hip: [0.086, 0.55, 0], knee: [0.094, 0.335, 0.004], ankle: [0.1, 0.085, 0], shoulder: [0.152, 0.912, 0], elbow: [0.23, 0.738, 0], hand: [0.274, 0.524, 0.03], waist: 0.665, neck: 1.02 };
const [HEAD_Y, HEAD_R] = [1.24, 0.222];
export const SKULL = ball(HEAD_Y, HEAD_R);
const HAND = 0.84;
const ARM = armRows(BASE, [0.055, 0.055, 0.052, 0.049, 0.039], HAND);
/** The ring where the hand joins the sleeve, before the outfit's proportions are applied. */
export const CAST_WRIST = ARM[5];
const EYES = eyesOn(SKULL, 0.078, 1.238, 0.0265, 0.05);

// --- Who there is ----------------------------------------------------------------------------------------------

type Tint = Someone['tint'];

/** Hair made for a head of radius `r` at height `y`, moved onto the one everybody has. It is given that head as it lies there. */
function fitted(y: number, r: number, make: (skull: Shape) => Part[]): Part[] {
  const k = HEAD_R / r;
  const there = put(put(SKULL, [0, -HEAD_Y, 0]), [0, y, 0], [0, 0, 0], 1 / k);
  return make(there).map((p) => ({ stuff: 'hair', on: 'head', ...p, shape: put(put(p.shape, [0, -y, 0]), [0, HEAD_Y, 0], [0, 0, 0], k) }));
}

const HAIR = {
  curls: (color: string): Part[] => fitted(1.232, 0.202, () => {
    const curls = puffs(46, [0, 1.37, -0.06], [0.235, 0.205, 0.2], 0.084, ([x, y, z]) => !(z > 0.06 && y < 1.455 && abs(x) < 0.17) && !(z > 0.0 && y < 1.33 && abs(x) < 0.235) && y > 1.19, 0.4);
    const brow = [[0, 1.475, 0.125, 0.084], [0.1, 1.455, 0.115, 0.08], [-0.105, 1.46, 0.11, 0.082], [0.055, 1.535, 0.07, 0.08], [-0.06, 1.54, 0.065, 0.082], [0.185, 1.385, 0.065, 0.08], [-0.188, 1.39, 0.06, 0.08], [0.226, 1.3, 0.02, 0.074], [-0.228, 1.3, 0.015, 0.076], [0.22, 1.215, -0.03, 0.07], [-0.22, 1.215, -0.03, 0.07], [0.175, 1.155, -0.09, 0.072], [-0.175, 1.155, -0.09, 0.072], [0.09, 1.135, -0.14, 0.074], [-0.09, 1.135, -0.14, 0.074], [0, 1.125, -0.155, 0.068]];
    return [{ color, fine: 0.8, shape: join(egg([0, 1.36, -0.06], [0.24, 0.205, 0.185]), balls([...brow, ...curls], 0.012)) }];
  }),
  quiff: (color: string): Part[] => fitted(1.265, 0.228, (skull) => {
    return [
      { color, fine: 0.7, shape: melt(0.012,
        combed(melt(0.04, shell(skull, 0.03, 1.42, 1.26, 1.1, 0.03), egg([0, 1.29, -0.09], [0.226, 0.185, 0.17]), mirror(egg([0.198, 1.335, 0.005], [0.06, 0.1, 0.09]))), (x, y, z) => (y + z * 0.75 + abs(x) * 0.15) / 0.062, 0.006),
        melt(0.03, lock([[0.18, 1.425, 0.09, 0.034], [0.12, 1.465, 0.115, 0.062], [0.03, 1.475, 0.135, 0.078], [-0.065, 1.475, 0.135, 0.09], [-0.12, 1.515, 0.12, 0.07], [-0.105, 1.578, 0.105, 0.038], [-0.05, 1.625, 0.1, 0.012]], 7, 0.009, 0.7), egg([0.02, 1.45, 0.02], [0.17, 0.075, 0.13]))) },
    ];
  }),
  silver: (color: string): Part[] => fitted(1.196, 0.208, (skull) => {
    const roll = (dy: number, dz: number, k: number): Shape => lock([[0.105, 1.405 + dy, 0.085 + dz, 0.036 * k], [0.075, 1.455 + dy, 0.105 + dz, 0.054 * k], [0.015, 1.478 + dy, 0.125 + dz, 0.068 * k], [-0.06, 1.44 + dy, 0.14 + dz, 0.07 * k], [-0.13, 1.375 + dy, 0.13 + dz, 0.068 * k], [-0.185, 1.29 + dy, 0.095 + dz, 0.058 * k], [-0.222, 1.215 + dy, 0.06 + dz, 0.044 * k], [-0.252, 1.17 + dy, 0.035 + dz, 0.026 * k], [-0.285, 1.165 + dy, 0.03 + dz, 0.009 * k]], 6, 0.009, 0.5);
    const mass = melt(0.06, egg([0, 1.215, -0.11], [0.262, 0.17, 0.18]), egg([0.02, 1.37, -0.09], [0.215, 0.125, 0.175]), egg([0, 1.115, -0.1], [0.2, 0.08, 0.13]));
    const sides = melt(0.012, lock([[0.07, 1.425, 0.045, 0.06], [0.16, 1.38, 0.05, 0.075], [0.215, 1.29, 0.02, 0.076], [0.23, 1.19, -0.035, 0.07], [0.21, 1.11, -0.06, 0.056], [0.17, 1.07, -0.06, 0.04]], 6, 0.008, 0.4), lock([[-0.19, 1.27, 0.02, 0.06], [-0.228, 1.18, 0.0, 0.066], [-0.215, 1.11, -0.02, 0.058], [-0.17, 1.07, -0.04, 0.044]], 6, 0.008, 0.4));
    return [{ color, fine: 0.62, shape: melt(0.01, shell(skull, 0.03, 1.345, 1.22, 1.08, 0.03), melt(0.03, roll(-0.02, -0.012, 1), roll(0.012, -0.07, 1.02), egg([-0.02, 1.4, 0.03], [0.15, 0.075, 0.12])), combed(mass, (x, y, z) => (y - x * 0.5 - x * x * 1.6 + z * 0.35) / 0.078, 0.009), sides) }];
  }),
  pony: (color: string): Part[] => fitted(1.24, 0.217, (skull) => {
    const tail = melt(0.014,
      lock([[0.006, 1.43, -0.164, 0.057], [0.048, 1.51, -0.209, 0.089], [0.117, 1.478, -0.302, 0.105], [0.158, 1.359, -0.328, 0.084], [0.164, 1.245, -0.345, 0.069], [0.133, 1.11, -0.38, 0.058], [0.153, 1.039, -0.396, 0.016]], 5, 0.009, 0.53),
      lock([[0.0, 1.42, -0.15, 0.06], [0.015, 1.512, -0.225, 0.101], [0.03, 1.481, -0.315, 0.116], [0.045, 1.38, -0.35, 0.092], [0.05, 1.29, -0.35, 0.084], [0.07, 1.2, -0.385, 0.102], [0.07, 1.11, -0.39, 0.094], [0.045, 1.04, -0.365, 0.066]], 7, 0.01, 1),
      lock([[0.0, 1.46, -0.25, 0.078], [-0.015, 1.36, -0.32, 0.088], [-0.015, 1.24, -0.34, 0.09], [0.0, 1.12, -0.36, 0.08], [0.03, 1.03, -0.36, 0.062], [0.06, 0.96, -0.375, 0.036], [0.08, 0.925, -0.395, 0.014]], 6, 0.009, 0.8));
    const hair: Shape = (x, y, z) => {
      const a = abs(atan2(x, z + 0.02));
      const line = a < 1.35 ? 1.389 - 0.014 * ease(0.16, 0, a) - 0.02 * ease(0.3, 0.7, a) - 0.135 * ease(0.72, 1.12, a) : 1.217 + 0.05 * ease(1.35, 1.5, a) - 0.16 * ease(1.6, 2.1, a);
      return edge(skull(x, y, z) - 0.03 * (0.45 + 0.55 * ease(0, 0.05, y - line)), (line - y) * 0.7, 0.018);
    };
    return [
      { color, fine: 0.65, shape: combed(hair, (x, y, z) => (atan2(x, hypot(y - 1.42, z + 0.16)) * 0.24) / 0.063, 0.005) },
      { color, fine: 0.55, shape: mirror(lock([[0.163, 1.349, 0.093, 0.031], [0.196, 1.275, 0.089, 0.022], [0.188, 1.21, 0.112, 0.016], [0.201, 1.18, 0.101, 0.005]], 3, 0.003, 0.14)) },
      { color, fine: 0.72, shape: tail },
      { color: '#e8693f', stuff: 'cloth', fine: 0.45, shape: put((x, y, z) => hypot(hypot(x, z) - 0.058, y) - 0.021, [0.002, 1.432, -0.165], [-0.95, 0, 0]) },
    ];
  }),
  wool: (color: string): Part[] => fitted(1.155, 0.232, () => [{ color, fine: 0.62, shape: mirror(balls([[0.234, 1.2, 0.0, 0.05], [0.246, 1.14, -0.035, 0.058], [0.236, 1.2, -0.07, 0.06], [0.232, 1.1, -0.095, 0.066], [0.205, 1.185, -0.135, 0.066], [0.17, 1.075, -0.155, 0.07], [0.135, 1.16, -0.185, 0.066], [0.075, 1.065, -0.2, 0.072], [0.043, 1.14, -0.215, 0.069], [0.016, 1.082, -0.21, 0.059]], 0.012)) }]),
  brush: (color: string): Part[] => {
    // Short and thick, brushed up and forwards in tufts.
    const tuft = (x: number, y: number, z: number, dx: number, dy: number, dz: number, r: number) => lock([[x, y, z, r], [x + dx * 0.5, y + dy * 0.7, z + dz * 0.5, r * 0.86], [x + dx, y + dy, z + dz, r * 0.22]], 4, 0.005, 0.2);
    return [
      { color, stuff: 'hair', on: 'head', fine: 0.65, shape: melt(0.012,
        combed(shell(SKULL, 0.034, 1.39, 1.194, 1.09, 0.035), (x, y, z) => (atan2(x, z + 0.05) * 0.2 + y * 0.12) / 0.045, 0.006),
        tuft(-0.1, 1.41, 0.1, -0.035, 0.06, 0.07, 0.058), tuft(-0.03, 1.43, 0.11, -0.015, 0.075, 0.07, 0.062), tuft(0.045, 1.43, 0.105, 0.01, 0.07, 0.075, 0.062), tuft(0.115, 1.4, 0.085, 0.04, 0.055, 0.06, 0.056),
        tuft(-0.07, 1.45, 0.02, -0.04, 0.065, 0.03, 0.062), tuft(0.01, 1.46, 0.03, 0.01, 0.075, 0.035, 0.064), tuft(0.085, 1.445, 0.015, 0.045, 0.06, 0.03, 0.06), tuft(-0.035, 1.455, -0.06, -0.02, 0.055, -0.035, 0.062), tuft(0.05, 1.45, -0.07, 0.025, 0.055, -0.04, 0.06), tuft(0.0, 1.41, -0.135, 0, 0.045, -0.06, 0.06)) },
    ];
  },
  bob: (color: string): Part[] => {
    const bowl = melt(0.05, egg([0, 1.262, -0.012], [0.262, 0.243, 0.252]), loft([[1.05, 0.232, 0.205, 0, -0.03], [1.12, 0.256, 0.235, 0, -0.022], [1.22, 0.262, 0.248, 0, -0.014], [1.3, 0.235, 0.23, 0, -0.012]], 2, 0.03));
    const ends: Shape = (_x, y, z) => (1.074 + 0.024 * ease(-0.1, 0.12, z) + 0.008 * cos(atan2(_x, z) * 9) - y) * 0.95;
    const face: Shape = (x, y, z) => max(abs(x) - 0.176 - 0.02 * ease(1.2, 1.1, y), y - 1.326 + x * x * 0.46 - 0.023 * ease(0.038, 0, abs(x - 0.07)), 0.03 - z);
    const cap = (x: number, y: number, z: number) => edge(edge(bowl(x, y, z), ends(x, y, z), 0.02), -face(x, y, z), 0.018);
    // It falls from a parting on the left.
    const strands = (x: number, y: number, z: number) => (atan2(x - 0.075 * ease(1.25, 1.45, y) + 0.017 * cos(16 * y), z + 0.01) * 0.24) / 0.067;
    return [{ color, stuff: 'hair', on: 'head', fine: 0.62, shape: combed(cap, strands, 0.0075, 2) }];
  },
  locs: (color: string): Part[] => {
    const rows: number[][][] = [];
    const beads: Shape[] = [];
    for (let i = 0; i < 38; i++) {
      const outer = i < 21, n = outer ? 21 : 17, k = outer ? i : i - 21;
      const a = ((k + (outer ? 0 : 0.5)) / n) * 2 * Math.PI, off = abs(atan2(Math.sin(a), cos(a)));
      const wob = 0.5 + 0.5 * Math.sin(i * 7.3), r = 0.0265 + 0.003 * wob;
      const at = (out: number, y: number, turn = 0) => [Math.sin(a + turn) * out, y, cos(a + turn) * out * 0.97 - 0.008, r];
      // Over the face they are short and lie to the sides.
      const short = off < 0.92, side = Math.sin(a) >= 0 ? 1 : -1, low = short ? 1.355 + 0.02 * wob : outer ? 1.09 + 0.05 * wob : 1.17 + 0.04 * wob;
      const lift = outer ? 0 : 0.02;
      const line = short ? [at(0.05, 1.462 + lift), at(0.145, 1.447 + lift), at(0.212, 1.405 + lift, side * 0.08), at(0.243 + lift * 0.5, low, side * 0.18)]
        : [at(0.05, 1.462 + lift), at(0.15, 1.44 + lift), at(0.228 + lift, 1.36), at(0.25 + lift, 1.255), at(0.246 + lift, low)];
      line[line.length - 1][3] = r * 0.8;
      rows.push(line);
      if (outer && !short && k % 4 === 1) { const [x, y, z] = line[line.length - 1]; beads.push(limb([x, y + 0.012, z], [x, y - 0.014, z], r * 1.02)); }
    }
    // Each is twisted: a little thicker and thinner all the way down.
    const locs = rows.map((line) => { const t = tube(line, 7); return ((x, y, z) => { const d = t(x, y, z); return d > 0.03 ? d : (d + 0.0026 * (0.5 + 0.5 * cos(y * 300 + x * 60))) * 0.9; }) as Shape; });
    return [
      { color, stuff: 'hair', on: 'head', fine: 0.62, shape: join(shell(SKULL, 0.02, 1.4, 1.24, 1.12, 0.03), ...locs) },
      { color: '#dfa238', stuff: 'metal', on: 'head', fine: 0.42, shape: join(...beads) },
    ];
  },
  // Overlapping sweeps, with the ends turned up separately around the crown and nape.
  messy: (color: string): Part[] => {
    const sweep = (line: number[][]) => lock(line, 4, 0.0045, 0.23);
    const fringe = [
      sweep([[-0.135, 1.418, 0.085, 0.061], [-0.08, 1.447, 0.137, 0.078], [0.002, 1.415, 0.19, 0.061], [0.038, 1.368, 0.209, 0.034], [0.005, 1.319, 0.212, 0.007]]),
      sweep([[-0.084, 1.46, 0.08, 0.062], [0.029, 1.465, 0.136, 0.081], [0.119, 1.411, 0.173, 0.064], [0.165, 1.352, 0.165, 0.03], [0.205, 1.343, 0.146, 0.007]]),
      sweep([[-0.032, 1.426, 0.114, 0.06], [-0.115, 1.409, 0.169, 0.063], [-0.176, 1.355, 0.149, 0.049], [-0.227, 1.34, 0.128, 0.012]]),
      sweep([[0.068, 1.45, 0.129, 0.051], [0.149, 1.441, 0.1, 0.061], [0.207, 1.418, 0.057, 0.038], [0.25, 1.446, 0.03, 0.008]]),
      sweep([[0.015, 1.47, 0.03, 0.067], [-0.074, 1.499, 0.03, 0.064], [-0.14, 1.501, 0.014, 0.038], [-0.202, 1.491, 0, 0.01]]),
      sweep([[-0.032, 1.475, 0, 0.058], [0.036, 1.512, 0.013, 0.053], [0.092, 1.555, 0.007, 0.039], [0.139, 1.546, -0.019, 0.019]]),
      sweep([[0.054, 1.474, -0.03, 0.052], [-0.007, 1.52, -0.047, 0.047], [-0.075, 1.544, -0.067, 0.031], [-0.123, 1.533, -0.073, 0.018]]),
    ];
    const sides = mirror(melt(0.013,
      sweep([[0.11, 1.43, 0.021, 0.067], [0.207, 1.364, 0.06, 0.068], [0.226, 1.282, 0.086, 0.043], [0.208, 1.212, 0.093, 0.009]]),
      sweep([[0.175, 1.39, -0.02, 0.053], [0.227, 1.326, -0.039, 0.061], [0.249, 1.28, -0.075, 0.042], [0.296, 1.266, -0.1, 0.008]]),
      sweep([[0.182, 1.325, -0.117, 0.061], [0.211, 1.213, -0.115, 0.058], [0.243, 1.164, -0.124, 0.031], [0.271, 1.162, -0.145, 0.009]])));
    const back = Array.from({ length: 7 }, (_, i) => {
      const a = (i - 3) * 0.39;
      const at = (out: number, y: number, turn: number, r: number) => [Math.sin(a + turn) * out, y, -cos(a + turn) * out, r];
      return sweep([at(0.109, 1.439, -0.31, 0.069), at(0.208, 1.346, -0.13, 0.072), at(0.226, 1.218, 0.06, 0.06), at(0.193, 1.139, 0.01, 0.046), at(0.184, 1.088 + 0.013 * cos(i * 3), -0.16, 0.009)]);
    });
    return [{ color, stuff: 'hair', on: 'head', fine: 0.68, shape: melt(0.009, shell(SKULL, 0.032, 1.395, 1.252, 1.118, 0.045), sides, ...back, ...fringe) }];
  },
  // A soft off-centre part. Two front sections tuck back, the rest falls in waves to the shoulders.
  waves: (color: string): Part[] => {
    const wave = (rows: number[][]) => lock(rows, 4, 0.007, 0.43);
    const sides = [-1, 1].map((s) => {
      const side = (rows: number[][]) => wave(rows.map(([x, y, z, r]) => [s * x, y, z, r]));
      return melt(0.016,
        side([[s * 0.047, 1.464, 0.072, 0.045], [s * 0.05 + 0.064, 1.457 - s * 0.014, 0.122, 0.069], [0.173, 1.388 - s * 0.021, 0.128, 0.068], [0.224, 1.287, 0.086, 0.059], [0.222, 1.181, 0.095, 0.049], [0.235, 1.097, 0.119, 0.042], [0.211, 1.015 + s * 0.029, 0.136, 0.031], [0.168, 0.987 + s * 0.033, 0.144, 0.015]]),
        side([[0.112, 1.419, 0.025, 0.074], [0.2, 1.349, 0.004, 0.075], [0.229, 1.244, -0.002, 0.066], [0.218, 1.133, -0.016, 0.069], [0.245, 1.059, 0.002, 0.045], [0.27, 1.031 - s * 0.017, 0.031, 0.026]]));
    });
    // Three loose waves roll under at the nape, the outer sections falling just behind the ears.
    const back = [-2, -1, 0, 1, 2].map((i) => {
      const a = i * 0.56, bend = 0.073 * cos(i * 2.4);
      const at = (out: number, y: number, turn: number, r: number) => [Math.sin(a + turn) * out, y, -cos(a + turn) * out, r];
      const end = 0.938 + 0.019 * abs(i) + 0.012 * Math.sin(i * 2.1);
      return wave([at(0.094, 1.425, 0.19, 0.08), at(0.175, 1.342, 0.06, 0.09), at(0.208, 1.222, -bend, 0.083),
        at(0.209, 1.125, bend, 0.079), at(0.223, end + 0.095, 0.05, 0.074), at(0.225, end + 0.038, -0.05, 0.062),
        at(0.198, end + 0.016, -0.14, 0.043 - abs(i) * 0.007)]);
    });
    const cap = combed(shell(SKULL, 0.032, 1.405, 1.242, 1.112), (x, y, z) => (x - 0.055 + 0.24 * z - y * 0.08) / 0.078, 0.004);
    return [{ color, stuff: 'hair', on: 'head', fine: 0.7, shape: melt(0.014, cap, ...back, ...sides) }];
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
      { color, fine: 0.5, shape: mirror(lock([lip(0.004, 1.186, 0.021, 0.012), lip(0.042, 1.184, 0.03, 0.015), lip(0.084, 1.168, 0.026, 0.015), lip(0.118, 1.17, 0.017, 0.013), lip(0.14, 1.19, 0.008, 0.011)], 6, 0.004, 0.4)) },
    ];
  }),
  glasses: (color: string): Part[] => {
    const face = (x: number, y: number, out: number) => on(SKULL, x, y, out)[2];
    const brow = [[0.032, 1.312, 0.009], [0.06, 1.327, 0.0145], [0.095, 1.328, 0.0145], [0.127, 1.306, 0.008]].map(([x, y, r]) => [x, y, face(x, y, 0.006), r]);
    const glass = put((x, y, z) => hypot(hypot(x, y * 0.94) - 0.0605, z * 0.8) - 0.0068, [0.079, 1.236, face(0.079, 1.236, 0.02)], [0, 0.34, 0]);
    const [edge0, z] = [0.136, face(0.136, 1.24, 0.024)];
    return [
      { color, stuff: 'hair', on: 'head', fine: 0.5, shape: mirror(lock(brow, 5, 0.003, 0.3)) },
      { color: '#3a2c2a', stuff: 'gloss', on: 'head', fine: 0.4, shape: melt(0.004, mirror(glass), tube([[-0.024, 1.246, face(0.024, 1.246, 0.018), 0.006], [0, 1.254, face(0, 1.254, 0.018), 0.006], [0.024, 1.246, face(0.024, 1.246, 0.018), 0.006]], 5), mirror(tube([[edge0, 1.243, z, 0.0062], [0.193, 1.24, 0.13, 0.0058], [0.232, 1.232, 0.04, 0.0058], [0.236, 1.215, -0.02, 0.0056]], 6))) },
    ];
  },
  beard: (color: string): Part[] => {
    // The beard goes up to the ears and leaves the mouth free.
    const chin = melt(0.045, (x, y, z) => SKULL(x, y, z) - 0.026, egg([0, 1.045, 0.125], [0.125, 0.085, 0.095]), egg([0, 0.99, 0.15], [0.07, 0.055, 0.055]));
    const top: Shape = (x, y, z) => (y - (1.111 + 0.119 * ease(0.07, 0.2, abs(x)))) * 0.72 + 0.4 * max(0, -0.005 - z);
    const beard = combed((x, y, z) => edge(chin(x, y, z), top(x, y, z), 0.022), (x, y, z) => (atan2(x, z + 0.06) * 0.2 + (y - 1.1) * x * 0.5) / 0.047, 0.0045);
    const lip = ([[0.004, 1.158, 0.018], [0.034, 1.158, 0.025], [0.07, 1.146, 0.024], [0.102, 1.134, 0.018], [0.128, 1.14, 0.009]]).map(([x, y, r]) => [...on(SKULL, x, y, 0.012), r]);
    return [
      { color, stuff: 'hair', on: 'head', fine: 0.62, shape: beard },
      { color, stuff: 'hair', on: 'head', fine: 0.5, shape: mirror(lock(lip, 5, 0.004, 0.3)) },
    ];
  },
};
export type Extra = keyof typeof EXTRAS;

function features({ color, extra, brow, freckles }: Someone): Part[] {
  const parts = extra ? EXTRAS[extra](color) : [];
  if (brow) {
    const weight = brow === 'bold' ? 0.011 : brow === 'straight' ? 0.008 : 0.0075;
    const rise = brow === 'straight' ? 0.004 : brow === 'arched' ? 0.014 : 0.009;
    const y = brow === 'fine' ? 1.307 : 1.314;
    const line = [[0.048, brow === 'straight' ? y + 0.001 : y, 0.76], [0.074, y + rise, 1], [0.097, y + rise, 0.84], [0.117, brow === 'straight' ? y + 0.003 : y - 0.002, 0.42]];
    parts.push({ color, stuff: 'hair', on: 'head', fine: 0.38, shape: mirror(tube(line.map(([x, h, k]) => [...on(SKULL, x, h, 0.002), weight * k]))) });
  }
  if (freckles) {
    const spots = [[0.098, 1.166], [0.126, 1.177], [0.134, 1.151]];
    parts.push({ color: freckles, stuff: 'plain', on: 'head', fine: 0.35, shape: mirror(join(...spots.map(([x, y]) => egg(on(SKULL, x, y, -0.003), [0.008, 0.008, 0.008])))) });
  }
  return parts;
}

/** The head everybody has, in somebody's skin. */
const headOf = (skin: string): Part => ({ color: skin, stuff: 'skin', on: 'head', fine: 0.9, shape: melt(0.014, SKULL, egg([0, 1.209, 0.219], [0.017, 0.014, 0.013]), ear(HEAD_R - 0.001, 1.195, 0.88)) });

// --- What they wear --------------------------------------------------------------------------------------------

interface Clothes { parts: Part[]; paint: (c: Brush, back: boolean) => void }
/** Marks in baked clothes: the colour of whoever wears them, and a darker one. */
const [MAIN, DEEP] = ['#ff00ff', '#00ffff'];
const WHITE = '#ffffff';

/** A hoodie, plain trousers and trainers. */
const plaza = ({ main, deep, trousers: low }: Tint, print: Print): Clothes => {
  const f = BASE;
  const body = loft([[0.6, 0.158, 0.132, 0, 0.004], [0.66, 0.178, 0.151, 0, 0.005], [0.72, 0.172, 0.148, 0, 0.006], [0.82, 0.168, 0.142, 0, 0.004], [0.89, 0.156, 0.124], [0.95, 0.122, 0.102], [1.0, 0.086, 0.086], [1.03, 0.076, 0.08]], 2.2, 0.018);
  const s = sleeve(f, ARM, 1.88, [0.024, 0.024, 0.03, 0.035, 0.041, 0.026]);
  const whole = melt(0.045, body, mirror(s.shape));
  const cloth = folds(whole, [...tucked(0.61, 0.165, 0.145, 0.02), ...elbows(f, 0.085, 0.019)]);
  // Unwrap each arm away from the torso to give it its own pair of bands.
  const jersey = (x: number, y: number, z: number): [number, number] => {
    const [u] = topWrap(x, y, z);
    return abs(x) > 0.115 && s.shape(abs(x), y, z) < body(x, y, z)
      ? [u + Math.sign(x) * 0.39, y + 0.39 * (abs(x) - 0.19)] : [u, y];
  };
  const neck = egg([0, 1.035, 0.03], [0.078, 0.07, 0.1]);
  // The hood lies round the neck and hangs down behind, with its opening showing as a deep fold.
  const roll = mirror(tube([[0.004, 0.94, on(whole, 0, 0.94, 0.008)[2], 0.02], [0.05, 0.968, on(whole, 0.05, 0.968, 0.014)[2], 0.025], [0.096, 1.004, 0.062, 0.031], [0.119, 1.022, 0.0, 0.036], [0.104, 1.022, -0.066, 0.04], [0.05, 1.016, -0.114, 0.044], [0, 1.013, -0.126, 0.044]]));
  const bag = melt(0.03, egg([0, 0.965, -0.122], [0.128, 0.07, 0.05]), egg([0, 0.915, -0.132], [0.09, 0.07, 0.036]));
  const hood = folds(melt(0.022, roll, bag), [{ at: [-0.1, 0.985, -0.14], to: [0, 0.955, -0.185], wide: 0.011, deep: -0.009 }, { at: [0.1, 0.985, -0.14], to: [0, 0.955, -0.185], wide: 0.011, deep: -0.009 }, { at: [0, 0.945, -0.17], to: [0, 0.86, -0.165], wide: 0.005, deep: -0.004 }]);
  // One pocket for both hands, open at its slanted sides.
  const pocketAt: Shape = (x, y) => max(abs(x) - 0.104 + 0.75 * max(0, y - 0.7), y - 0.768, 0.648 - y);
  const pocket: Shape = (x, y, z) => { const flat = pocketAt(x, y, z); return z < 0 ? 0.15 - z : flat > 0.04 ? flat : edge(abs(cloth(x, y, z) - 0.008) - 0.009, flat, 0.012); };
  const string = (x: number, long: number) => tube([0, 0.33, 0.66, 1].map((t) => [...on(cloth, x + 0.006 * Math.sin(t * 5), 0.945 - long * t, 0.008), 0.0062]));
  const tip = (x: number, long: number) => { const [a, b] = [on(cloth, x + 0.006 * Math.sin(5), 0.945 - long, 0.008), on(cloth, x + 0.0055, 0.925 - long, 0.009)]; return limb(a, b, 0.0085, 0.0078); };
  // Knitted ribs round the hem and the wrists.
  const rib = (a: Shape, turn: Shape, n: number): Shape => (x, y, z) => { const d = a(x, y, z); return d > 0.03 || d < -0.03 ? d : (d + 0.0026 * (0.5 + 0.5 * cos(turn(x, y, z) * n)) ** 2) * 0.92; };
  const hem = rib((x, y, z) => { const off = abs(y - 0.611) - 0.03; return off > 0.04 ? off : edge(body(x, y, z) - 0.015, off, 0.017); }, (x, _y, z) => atan2(x, z), 64);
  const [e, w] = [f.elbow, ARM[5]];
  const wrist = rib(cuff(s, -0.009, 0.049, 0.013, 0.017), (x, y, z) => atan2(z - e[2] - ((e[1] - y) / (e[1] - w[1])) * (w[2] - e[2]), x - e[0] - ((e[1] - y) / (e[1] - w[1])) * (w[0] - e[0])), 26);
  const legs = worn(trousers([[0.46, 0.125, 0.11], [0.53, 0.162, 0.138], [0.61, 0.156, 0.132], [0.66, 0.146, 0.122]],
    [[0.105, 0.078, 0.086, 0.103, -0.002], [0.25, 0.083, 0.092, 0.099], [0.4, 0.09, 0.104, 0.092], [0.52, 0.094, 0.116, 0.084], [0.6, 0.074, 0.106, 0.075]], 0.025), 0.47, 0.158, 0.125, f.knee, 0.102, 0.088, 0.105);
  return {
    parts: [
      ...flesh(WHITE, SKULL, f, 0.066, ARM, HAND).slice(1),
      { color: WHITE, stuff: 'cloth', painted: true, wrap: jersey, fine: 0.58, shape: above(cut(cloth, neck), 0.6) },
      { color: main, on: 'chest', fine: 0.55, shape: hood },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: topWrap, on: 'body', fine: 0.5, shape: pocket },
      { color: deep, on: 'body', fine: 0.42, shape: above(hem, 0.586) },
      { color: deep, on: 'arms', fine: 0.42, shape: mirror(wrist) },
      { color: '#f4efe6', stuff: 'leather', on: 'chest', fine: 0.4, shape: join(string(0.034, 0.12), string(-0.034, 0.105)) },
      { color: '#d9dade', stuff: 'metal', on: 'chest', fine: 0.36, shape: join(tip(0.034, 0.12), tip(-0.034, 0.105)) },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', fine: 0.78, shape: turned(legs, [level(0.105)], 0.0045) },
      ...trainers('#e4ded2', '#f3e9d8', main, '#fffbef', 0.107, 0.98),
      { color: deep, stuff: 'plain', on: 'legs', fine: 0.62, shape: feet(sole(0.002, 0.018, 0.096, 0.078, 0.1, 0.007), 0.107, 0, 0.22, 0.98) },
    ],
    paint: (c, back) => {
      rect(c, main, -1, 0, 1, RAISED);
      const stripe = print === 'hibiscus' ? '#fff1b7' : '#f8ead1';
      for (const sign of [-1, 1]) {
        c.save(); c.scale(sign, 1);
        for (const y of [0.792, 0.841]) {
          rect(c, print === 'hibiscus' && y < 0.8 ? '#599651' : stripe, 0.38, y, 0.9, y + 0.031);
          stitch(c, y + 0.004, '#d7cabe', 0.38, 0.9);
        }
        if (!back && (print === 'orchids' || print === 'blossom')) {
          c.translate(0.691, 0.831); flower(c, 0.065, '#ffdccf', '#ffbc28');
        }
        c.restore();
      }
      if (!back) {
        thread(c, [[[-0.098, 0.699], [-0.052, 0.761], [0.052, 0.761], [0.098, 0.699]], [[-0.1, 0.656], [0.1, 0.656]]], deep, 0.004);
        if (print === 'surf' || print === 'gold' || print === 'sails' || print === 'daisies') {
          rect(c, '#90552f', 0.023, 0.67, 0.084, 0.73);
          rect(c, '#dc9f56', 0.028, 0.675, 0.079, 0.725);
          thread(c, [[[0.034, 0.716], [0.054, 0.683], [0.074, 0.716], [0.034, 0.716]]], '#71432c', 0.005);
        }
      }
      // Where sleeves are sewn on, and down the sides of the pocket.
      thread(c, [-1, 1].flatMap((k) => onto(cloth, topWrap, Array.from({ length: 9 }, (_, i) => { const a = -0.9 + (i / 8) * 2.1; return [k * (0.14 - cos(a) * 0.028), 0.912 + Math.sin(a) * 0.09]; }), back)), deep);
      stitch(c, 0.644, deep, -0.75, 0.75);
      rect(c, low, -1, RAISED, 1, 2);
      for (const sign of [-1, 1]) {
        c.save(); c.scale(sign, 1);
        rect(c, deep, 0.213, RAISED + 0.12, 0.262, RAISED + 0.59);
        rect(c, stripe, 0.219, RAISED + 0.12, 0.242, RAISED + 0.59);
        c.restore();
      }
      sewTrousers(c, back, legs, 0.62, 0.47, 0.158, 0.127, 'rgba(255,255,255,0.28)');
    },
  };
};

/** What is printed on somebody's holiday shirt: it only needs painting, so each has their own. */
const PRINTS = {
  hibiscus: (c, _main, deep) => scatter(c, 0.105, -0.5, 0.5, 0.55, 1.1, (i) => (i % 3 ? flower(c, 0.036, '#fff3dc', '#d8492f') : leaf(c, 0.05, deep)), 6),
  palms: (c, _main, deep) => scatter(c, 0.15, -0.5, 0.5, 0.55, 1.1, (i) => palm(c, 0.075, i % 2 ? '#ffe2b0' : deep), 0.6),
  orchids: (c, _main, deep) => scatter(c, 0.125, -0.5, 0.5, 0.55, 1.1, (i) => (i % 2 ? flower(c, 0.052, '#f3c9ef', '#ffd34d') : leaf(c, 0.05, deep)), 6),
  leaves: (c, _main, deep) => scatter(c, 0.095, -0.5, 0.5, 0.55, 1.1, (i) => leaf(c, 0.062, i % 2 ? '#d8f0c8' : deep), 6),
  pineapples: (c) => scatter(c, 0.14, -0.5, 0.5, 0.55, 1.12, () => pineapple(c, 0.062), 1.2),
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
  gold: (c, _main, deep) => scatter(c, 0.135, -0.5, 0.5, 0.55, 1.1, (i) => (i % 2 ? flower(c, 0.05, '#ffe9a8', deep) : palm(c, 0.06, '#8a3d2a')), 0.8),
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

/** An open-necked holiday shirt, shorts and flip-flops, and a shell on a string. */
const island = ({ main, deep, trousers: low }: Tint, print: Print): Clothes => {
  const f = BASE;
  const trunk = loft([[0.5, 0.12, 0.1], [0.6, 0.14, 0.116], [0.72, 0.15, 0.126], [0.82, 0.15, 0.124], [0.89, 0.142, 0.112], [0.95, 0.114, 0.094], [1.0, 0.076, 0.076]], 2.1, 0.02);
  const body = loft([[0.55, 0.19, 0.163, 0, 0.004], [0.62, 0.18, 0.153, 0, 0.005], [0.72, 0.169, 0.144, 0, 0.006], [0.82, 0.166, 0.139, 0, 0.004], [0.89, 0.154, 0.122], [0.95, 0.122, 0.102], [1.0, 0.086, 0.086], [1.03, 0.076, 0.08]], 2.2, 0.018);
  const s = sleeve(f, ARM, 0.76, [0.016, 0.022, 0.03, 0.034, 0.034, 0.03]);
  const whole = melt(0.04, body, mirror(s.shape));
  const cloth = folds(whole, [
    { at: [-0.16, 0.69, 0.08], to: [-0.03, 0.62, 0.15], wide: 0.02, deep: 0.015 }, { at: [0.16, 0.74, 0.07], to: [0.05, 0.64, 0.15], wide: 0.02, deep: 0.015 }, { at: [0.15, 0.7, -0.08], to: [-0.03, 0.6, -0.15], wide: 0.024, deep: 0.015 }, { at: [-0.15, 0.78, -0.07], to: [-0.02, 0.7, -0.15], wide: 0.022, deep: 0.011 },
    { at: [0.13, 0.82, 0.09], to: [0.19, 0.93, 0.06], wide: 0.015, deep: -0.011 }, { at: [-0.13, 0.82, 0.09], to: [-0.19, 0.93, 0.06], wide: 0.015, deep: -0.011 },
  ]);
  const open = 0.15;
  const neck = join(vee(0.985 - open, 1.03, 0.1), egg([0, 1.04, 0.0], [0.074, 0.05, 0.08]));
  // Hollow below, so that the shorts are seen to go in under it.
  const shirt = cut(cut(above(cloth, 0.563), below(grow(body, -0.014), 0.6)), neck);
  const flaps = collar(cloth, 0.985, 0.078, open, 0.066, 0.002);
  const placket = patch(cloth, [[-0.017, 0.57], [0.017, 0.57], [0.017, 0.838], [-0.017, 0.838]], 0.001, 0.005);
  const pocket = patch(cloth, [[0.045, 0.795], [0.118, 0.795], [0.118, 0.725], [0.082, 0.706], [0.045, 0.725]], 0.002, 0.005);
  const skinChest = (x: number, y: number, out: number) => on(trunk, x, y, out)[2];
  const string = mirror(tube([[0, 0.9, skinChest(0, 0.9, 0.006), 0.0052], [0.03, 0.94, skinChest(0.03, 0.94, 0.006), 0.0052], [0.057, 0.99, 0.052, 0.0048], [0.07, 1.012, 0.0, 0.0048]], 6));
  const shell = put(egg([0, 0, 0], [0.016, 0.022, 0.01]), [0, 0.884, skinChest(0, 0.884, 0.012)], [-0.35, 0, 0]);
  const legs = worn(trousers([[0.45, 0.13, 0.112], [0.53, 0.156, 0.132], [0.59, 0.146, 0.122], [0.66, 0.138, 0.114]],
    [[0.3, 0.091, 0.088, 0.111], [0.4, 0.087, 0.095, 0.104], [0.52, 0.092, 0.108, 0.09], [0.6, 0.074, 0.106, 0.075]], 0.025), 0.47, 0.158, 0.125, f.knee, 0.1, 0.095, 0.29);
  const cuffed = mirror(band(loft([[0.28, 0.092, 0.089, 0.1115], [0.4, 0.087, 0.096, 0.104]], 2.25, 0.012), 0.322, 0.019, 0.006, 0.01));
  const inside = mirror(egg([0.104, 0.285, 0], [0.074, 0.045, 0.078]));
  const foot = feet(bareFoot, 0.107, -0.004, 0.29, 0.94);
  const shin = mirror(loft([[0.05, 0.046, 0.05, 0.105, -0.012], [0.1, 0.05, 0.054, 0.104, -0.01], [0.2, 0.061, 0.066, 0.101, -0.006], [0.31, 0.063, 0.067, 0.099, 0.002], [0.42, 0.069, 0.078, 0.1], [0.52, 0.07, 0.08, 0.092]], 2.05, 0.02));
  return {
    parts: [
      ...flesh(WHITE, SKULL, f, 0.066, ARM, HAND, [trunk]).slice(1),
      { color: WHITE, stuff: 'skin', on: 'legs', fine: 0.72, shape: melt(0.03, shin, foot) },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: topWrap, fine: 0.58, shape: shirt },
      { color: main, on: 'chest', fine: 0.5, shape: flaps },
      { color: main, on: 'body', fine: 0.5, shape: placket },
      { color: main, on: 'chest', fine: 0.5, shape: pocket },
      { color: '#fbf4e4', stuff: 'gloss', on: 'body', fine: 0.36, shape: buttons(cloth, [[0, 0.812], [0, 0.75], [0, 0.69], [0, 0.634]], 0.0105, 0.009) },
      { color: '#4c3524', stuff: 'leather', on: 'chest', fine: 0.36, shape: string },
      { color: '#fff1da', stuff: 'gloss', on: 'chest', fine: 0.36, shape: shell },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', fine: 0.72, shape: cut(above(legs, 0.306), inside) },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', fine: 0.55, shape: cut(cuffed, inside) },
      // Bellows pockets, with a folded flap, and a bead bracelet on the bare wrist.
      { color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', fine: 0.55, shape: mirror(put(brick([0, 0, 0], [0.022, 0.068, 0.063], 0.014), [0.179, 0.433, 0.031], [0, -0.37, 0])) },
      { color: WHITE, stuff: 'cloth', painted: true, wrap: lowWrap, on: 'legs', fine: 0.5, shape: mirror(put(brick([0, 0, 0], [0.021, 0.024, 0.067], 0.011), [0.19, 0.479, 0.036], [0, -0.37, 0])) },
      { color: deep, stuff: 'gloss', on: 'arms', fine: 0.44, shape: balls(Array.from({ length: 14 }, (_, i) => { const a = i * Math.PI / 7; return [0.257 + 0.047 * cos(a), 0.611 + 0.01 * cos(a), 0.019 + 0.047 * Math.sin(a), 0.013]; })) },
      ...sandals('#3f3631', '#c79a63', deep, 0.107, 0.94),
    ],
    paint: (c, back) => {
      rect(c, main, -1, 0, 1, RAISED);
      PRINTS[print](c, main, deep);
      // The hem, and where the sleeves are sewn on.
      stitch(c, 0.583, deep, -0.75, 0.75);
      thread(c, [-1, 1].flatMap((k) => onto(cloth, topWrap, Array.from({ length: 9 }, (_, i) => { const a = -0.9 + (i / 8) * 2.1; return [k * (0.142 - cos(a) * 0.026), 0.912 + Math.sin(a) * 0.085]; }), back)), deep);
      rect(c, low, -1, RAISED, 1, 2);
      rect(c, 'rgba(255,235,214,.24)', -0.75, RAISED + 0.29, 0.75, RAISED + 0.345);
      stitch(c, RAISED + 0.464, '#d4c3a9');
      sewTrousers(c, back, legs, 0.62, 0.47, 0.158, 0.337, 'rgba(255,255,255,0.3)');
    },
  };
};
const night = (wear: keyof typeof cuts) => (tint: Tint, _print: Print, look: number) =>
  evening(cuts[wear](look), tint, BASE, SKULL, ARM, HAND);
const CLOTHES = { plaza, island, casino: night('casino'), guest: night('guest'), staff: night('staff') };
export type Wear = keyof typeof CLOTHES;
export const WEARS = Object.keys(CLOTHES) as Wear[];

// --- Putting them together -------------------------------------------------------------------------------------

/** The name of somebody in some clothes, as bodies.ts and all that asks it wants it. */
export const wearing = (wear: Wear, look: number): string => `${wear}${((look % PEOPLE.length) + PEOPLE.length) % PEOPLE.length}`;
/** The files such a name is made of. */
function pattern(wear: Wear, look: number): string {
  return wear in cuts ? eveningFile(wear as keyof typeof cuts, look) : wear;
}
export function filesOf(key: string): { wear: Wear; clothes: string; head: string; who: Someone } | undefined {
  const [, wear, n] = /^([a-z]+)(\d+)$/.exec(key) ?? [];
  if (!WEARS.includes(wear as Wear) || !PEOPLE[Number(n)]) return undefined;
  const clothes = pattern(wear as Wear, Number(n));
  const head = headKey(wear as Wear, Number(n));
  const person = PEOPLE[Number(n)];
  const who = head === 'personHouselender' ? { ...person, skin: '#e69a54' } : person;
  return { wear: wear as Wear, clothes, head, who };
}
/** What tools/people.mjs bakes. */
const headKey = (wear: Wear, look: number) => wear === 'staff' || wear === 'guest' ? `personHouse${houseHead(wear, look)}` : `person${look}`;
const heads = new Set<string>();
const patterns = new Map<string, { wear: Wear; look: number }>();
for (const wear of WEARS) PEOPLE.forEach((_, look) => {
  heads.add(headKey(wear, look));
  const name = pattern(wear, look);
  if (!patterns.has(name)) patterns.set(name, { wear, look });
});
export const BAKED = [...patterns.keys(), ...heads];

/** Only combinations made in this wardrobe can reuse an unpacked piece. */
export function pieceUses(wears: readonly Wear[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const wear of wears) PEOPLE.forEach((_, look) => {
    for (const name of [headKey(wear, look), pattern(wear, look)]) counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  return counts;
}
const plain = { frame: BASE, build: BUILD, rough: 0.7, eyes: EYES };
/** An outfit for a dressed person, or for one of the two halves. The other half only throws its shade then. */
export function castOutfit(key: string): Outfit | undefined {
  const marks: Tint = { main: MAIN, deep: DEEP, trousers: '#808080' };
  const n = /^person(\d+)$/.exec(key)?.[1];
  const role = key.startsWith('personHouse') ? house[key.slice('personHouse'.length) as keyof typeof house] : undefined;
  if (role || (n !== undefined && PEOPLE[Number(n)])) {
    const chest = loft([[0.8, 0.17, 0.14], [0.89, 0.156, 0.124], [0.95, 0.122, 0.1], [1.0, 0.084, 0.084], [1.06, 0.066, 0.066]]);
    const who = role ? { ...PEOPLE[role.look], gear: undefined, color: role.color } : PEOPLE[Number(n)];
    if (role === house.lender) return { ...plain, most: 11500, eyes: LENDER_EYES, parts: sharkFace() };
    const hair = hairOf(who);
    if (role) for (const part of hair) part.shape = below(part.shape, role.crown);
    return { ...plain, most: role ? 9800 : 23500, parts: [headOf(who.skin), ...hair, ...features(who), ...(who.gear ? GEAR[who.gear]() : []), { color: WHITE, ghost: true, shape: chest }] };
  }
  const cut = patterns.get(key);
  if (cut) {
    const { parts, paint, ...cutDetails } = CLOTHES[cut.wear](marks, PEOPLE[cut.look].print, cut.look);
    return { ...plain, ...cutDetails, most: cut.wear in cuts ? 13500 : 34000, paint, parts: [...parts, { color: WHITE, ghost: true, on: 'head', shape: SKULL }] };
  }
  const files = filesOf(key);
  if (!files) return undefined;
  const { parts, paint } = CLOTHES[files.wear](files.who.tint, files.who.print, Number(key.slice(files.wear.length)));
  return { ...plain, eyes: files.clothes === 'staffshark' ? LENDER_EYES : EYES, paint, parts: [...parts, headOf(files.who.skin)] };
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
    // Warm the cheekbones in the same pass. Keep the pigment at the lids, neckline and wrists untouched.
    if (to === skin && i >= count * 4) {
      const n = (i / 4 - count) * 3;
      const x = (abs(head.position[n]) - 0.151) / 0.08;
      const y = (head.position[n + 1] - 1.217) / 0.05;
      const flush = head.position[n + 2] > 0.07 ? max(0, 1 - x * x - y * y) ** 2 : 0;
      color[i] += (1 - skin[0]) * 0.16 * flush;
      color[i + 1] *= 1 - 0.19 * flush;
      color[i + 2] *= 1 - 0.09 * flush;
    }
  }
  const index = new Uint32Array(clothes.index.length + head.index.length);
  index.set(clothes.index);
  for (let i = 0; i < head.index.length; i++) index[clothes.index.length + i] = head.index[i] + count;
  return {
    position: all(clothes.position, head.position), normal: all(clothes.normal, head.normal), color, uv: all(clothes.uv!, head.uv!),
    skinIndex: all(clothes.skinIndex!, head.skinIndex!), skinWeight: all(clothes.skinWeight!, head.skinWeight!), index,
  };
}

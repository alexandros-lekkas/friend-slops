import { Group, type Mesh } from 'three';
import { bench, box, lamp, rand, roof, shape, windowFrame, type Vec3 } from '../../render/kit';
import { BRICKS, CANVAS, GLASS, GLOW, GROUND, IRON, METAL, PLASTER, SHINGLES, SMOOTH, TILES, TRUNK, WOOD_X, WOOD_Z } from '../../render/patterns';
import { bush, tree, tuft } from '../../render/plants';
import { DOORS, FLIGHTS, FLOORS, height, JAMBS, OPENING, PROPS, VAN } from './course';
import { Bench, carton, cupboard, picture, shelves } from './woodwork';

const [UP, MID, LOW] = FLOORS;
const oak = '#a06a3f', dark = '#5b3825', cream = '#eadbb9', teal = '#2f706b', brick = '#a5573f', brass = '#d2a452';
const papers = { rose: '#d89a7f', sage: '#8fa888', honey: '#dfb467' };

/** Boards of uneven length, along x or z. The top is the floor. */
function boards(b: Bench, x1: number, z1: number, x2: number, z2: number, y: number, tint: string[], along = true) {
  const [a1, a2, c1, c2] = along ? [x1, x2, z1, z2] : [z1, z2, x1, x2];
  const rows = Math.round((c2 - c1) / 0.3), wide = (c2 - c1) / rows;
  for (let r = 0; r < rows; r++) {
    let a = a1, i = r * 7;
    while (a < a2 - 0.01) {
      const end = Math.min(a2, a + 1.1 + rand(i++) * 1.7), to = a2 - end < 0.5 ? a2 : end;
      const c = c1 + (r + 0.5) * wide, m = (a + to) / 2, long = to - a - 0.012;
      b.put(tint[Math.floor(rand(i + r * 3) * tint.length)], along ? WOOD_X : WOOD_Z, along ? [m, y - 0.06, c] : [c, y - 0.06, m], along ? [long, 0.12, wide - 0.012] : [wide - 0.012, 0.12, long]);
      a = to;
    }
  }
  b.put('#38241a', SMOOTH, [(x1 + x2) / 2, y - 0.12, (z1 + z2) / 2], [x2 - x1, 0.1, z2 - z1]);
}

/** A strip along z that follows the stairs in straight lines: a wall, a rail or a skirting. */
function strip(b: Bench, color: string, pattern: number, x: number, wide: number, z1: number, z2: number, foot: number, top: number, inside: number) {
  const cuts = [z1, ...FLIGHTS.filter((f) => Math.abs(inside - f.x) < 3).flatMap((f) => [f.top, f.foot]).filter((z) => z > z1 && z < z2).sort((p, q) => p - q), z2];
  for (let i = 1; i < cuts.length; i++) {
    const [a, c] = [cuts[i - 1], cuts[i]], ya = height(inside, a + 1e-4), yc = height(inside, c - 1e-4);
    const g = box(wide, top - foot, c - a), p = g.attributes.position;
    for (let v = 0; v < p.count; v++) p.setY(v, p.getY(v) + ya + (yc - ya) * (p.getZ(v) / (c - a) + 0.5));
    g.computeVertexNormals();
    b.parts.push(shape(g, color, pattern, { at: [x, (foot + top) / 2, (a + c) / 2] }));
  }
}
/** Panelling, paper and a rail on the inner face of a wall along z. `face` is the way it looks. */
function papered(b: Bench, x: number, z1: number, z2: number, h: number, inside: number, face: number, paper: string) {
  strip(b, paper, PLASTER, x, 0.22, z1, z2, -0.3, h, inside);
  strip(b, teal, WOOD_Z, x + face * 0.12, 0.05, z1, z2, 0, 0.78, inside);
  strip(b, cream, WOOD_Z, x + face * 0.14, 0.08, z1, z2, 0.78, 0.86, inside);
  strip(b, cream, WOOD_Z, x + face * 0.14, 0.07, z1, z2, 0, 0.14, inside);
  strip(b, dark, WOOD_Z, x, 0.3, z1, z2, h, h + 0.08, inside);
  for (let z = z1 + 0.35; z < z2 - 0.2; z += 0.7) b.put('#25605c', WOOD_X, [x + face * 0.15, height(inside, z) + 0.46, z], [0.02, 0.44, 0.05]);
}
/** The same along x, looking to +z. */
function backWall(b: Bench, x1: number, x2: number, z: number, y: number, h: number, paper: string) {
  const x = (x1 + x2) / 2, w = x2 - x1;
  b.put(paper, PLASTER, [x, y + h / 2 - 0.15, z], [w, h + 0.3, 0.22]).put(teal, WOOD_X, [x, y + 0.39, z + 0.12], [w, 0.78, 0.05]);
  b.put(cream, WOOD_X, [x, y + 0.82, z + 0.14], [w, 0.08, 0.08]).put(cream, WOOD_X, [x, y + 0.07, z + 0.14], [w, 0.14, 0.07]).put(dark, WOOD_X, [x, y + h + 0.04, z], [w, 0.08, 0.3]);
}
/** Turned posts and a rail beside the stairs, or before a drop. */
function railing(b: Bench, x: number, z1: number, z2: number, inside: number) {
  strip(b, cream, PLASTER, x, 0.2, z1, z2, -0.25, 0.1, inside);
  strip(b, oak, WOOD_Z, x, 0.17, z1, z2, 0.72, 0.82, inside);
  for (let z = z1 + 0.14; z < z2; z += 0.3) b.turned(cream, TRUNK, [x, height(inside, z) + 0.08, z], 0.035, 0.05, 0.66, undefined, 7);
}
function flat(b: Bench, x1: number, x2: number, z: number, y: number) {
  const x = (x1 + x2) / 2, w = x2 - x1;
  b.put(cream, WOOD_X, [x, y - 0.05, z], [w, 0.3, 0.2]).put(oak, WOOD_X, [x, y + 0.77, z], [w, 0.1, 0.17], 0.03);
  for (let i = x1 + 0.14; i < x2; i += 0.3) b.turned(cream, TRUNK, [i, y + 0.08, z], 0.035, 0.05, 0.66, undefined, 7);
}
function pane(b: Bench, x: number, y: number, z: number, w: number, h: number, lit = false, turn = 0) {
  b.add(windowFrame(w, h, lit, cream), [x, y, z], turn);
}
/** Curtains to both sides of a window on the back wall. */
function curtains(b: Bench, x: number, y: number, z: number, w: number, h: number, color: string) {
  b.turned(brass, IRON, [x, y + h + 0.16, z + 0.16], 0.025, 0.025, w + 0.7, [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.put(color, CANVAS, [x + s * (w / 2 + 0.02 + i * 0.1), y + h / 2 + 0.02, z + 0.15 + (i % 2) * 0.04], [0.12, h + 0.3, 0.1], 0.045);
}
function rug(b: Bench, x: number, z: number, w: number, d: number, y: number, color: string, edge: string) {
  b.put(edge, CANVAS, [x, y + 0.012, z], [w, 0.024, d]).put(color, CANVAS, [x, y + 0.02, z], [w - 0.24, 0.024, d - 0.24]).put(edge, CANVAS, [x, y + 0.026, z], [w * 0.4, 0.022, d * 0.4]);
}
function plant(b: Bench, at: Vec3, size: number, pot = '#b5623f') {
  b.turned(pot, PLASTER, at, 0.21 * size, 0.15 * size, 0.34 * size).add(bush(true), [at[0], at[1] + 0.3 * size, at[2]], at[0], 0.42 * size);
}
/** A few blossoms over the leaves. */
function blooms(b: Bench, [x, y, z]: Vec3, seed: number, n = 5, spread = 0.24) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed, r = spread * Math.sqrt((i + 0.5) / n), c = ['#f4ead2', '#e58a6a', '#f0c75e', '#c96a86'][(seed + (i % 3 ? 0 : 1)) % 4];
    b.put(c, SMOOTH, [x + Math.cos(a) * r, y + rand(i + seed) * 0.12, z + Math.sin(a) * r], [0.12, 0.08, 0.12], 0.036, [rand(i) * 0.5, a, 0]);
  }
}
function standard(b: Bench, [x, y, z]: Vec3) {
  b.turned(dark, IRON, [x, y, z], 0.16, 0.2, 0.05).turned(brass, IRON, [x, y, z], 0.02, 0.025, 1.45).turned('#ffdf9c', GLOW, [x, y + 1.38, z], 0.17, 0.3, 0.32);
}

function stairs(b: Bench) {
  for (const { x, top, foot, from, to, steps } of FLIGHTS) {
    const w = x ? 3.8 : 4.04, cx = x ? 6.1 : 0, run = (foot - top) / steps, base = to - 0.3;
    for (let i = 0; i < steps; i++) {
      const z = top + (i + 0.5) * run, y = from + (to - from) * (i + 0.5) / steps;
      b.put('#d9c8a4', PLASTER, [cx, (y + base) / 2 - 0.03, z], [w, y - base - 0.06, Math.abs(run)]);
      b.put(i % 2 ? '#9a6239' : '#a56b40', WOOD_X, [cx, y - 0.035, z + Math.sign(run) * 0.03], [w, 0.07, Math.abs(run) + 0.05], 0.02);
      // The runner, held by brass rods.
      b.put('#9c3a30', CANVAS, [x, y + 0.012, z + Math.sign(run) * 0.03], [2.1, 0.03, Math.abs(run) + 0.075]);
      for (const s of [-1, 1]) b.put('#e0b765', CANVAS, [x + s * 0.93, y + 0.016, z + Math.sign(run) * 0.03], [0.09, 0.032, Math.abs(run) + 0.078]);
      b.turned(brass, IRON, [x, y + 0.035, z - Math.sign(run) * (Math.abs(run) / 2 - 0.02)], 0.014, 0.014, 2.24, [0, 0, Math.PI / 2], 6);
    }
  }
}

function bedroom(b: Bench) {
  boards(b, -4.4, -0.9, 2.1, 3.7, UP, ['#a8714a', '#b57d53', '#9d6841', '#ad7649']);
  strip(b, papers.rose, PLASTER, -4.4, 0.22, -0.8, 3.7, -0.3, 2.1, -4);
  strip(b, cream, WOOD_Z, -4.27, 0.06, -0.8, 3.7, 0, 0.16, -4);
  strip(b, dark, WOOD_Z, -4.4, 0.3, -0.8, 3.7, 2.1, 2.18, -4);
  b.put(papers.rose, PLASTER, [-3.2, 0.95, -0.82], [2.4, 2.3, 0.2]).put(dark, WOOD_X, [-3.2, 2.14, -0.82], [2.5, 0.08, 0.28]).put(cream, WOOD_X, [-3.2, 0.08, -0.7], [2.3, 0.16, 0.06]);
  b.place(picture(0.7, 0.55, 2), [-3.5, 1.45, -0.69]);
  // The bed, stripped but for one blanket.
  b.put(dark, WOOD_Z, [-3.25, 0.28, 1.5], [2.1, 0.22, 1.7], 0.03).put('#f2e9d2', CANVAS, [-3.25, 0.5, 1.5], [2.05, 0.28, 1.62], 0.1);
  b.put(oak, WOOD_Z, [-4.2, 0.72, 1.5], [0.12, 1.25, 1.8], 0.05).put(oak, WOOD_Z, [-2.18, 0.45, 1.5], [0.1, 0.8, 1.8], 0.04);
  b.put('#3f7873', CANVAS, [-2.85, 0.62, 1.5], [1.15, 0.14, 1.68], 0.06).put('#e7ba62', CANVAS, [-2.72, 0.7, 1.5], [0.28, 0.03, 1.69]);
  for (const z of [1.1, 1.9]) b.put('#fbf4e2', CANVAS, [-3.92, 0.72, z], [0.42, 0.18, 0.62], 0.085, [0, 0, 0.18]);
  b.place(cupboard(0.95, 1.75, 0.6, '#7d9c8a'), [-2.65, 0, -0.35]).place(cupboard(0.6, 0.5, 0.5, '#8a5637', 1), [-4, 0, 0.2]);
  b.turned('#ffdf9c', GLOW, [-4, 0.74, 0.2], 0.11, 0.18, 0.22).turned(brass, IRON, [-4, 0.55, 0.2], 0.03, 0.08, 0.2);
  b.place(carton(0.8, 0.5, 0.6), [-2.6, 0, 2.95], 0.1).place(carton(0.6, 0.42, 0.5, '#cda06a'), [-2.6, 0.5, 2.95], -0.2).place(carton(0.7, 0.5, 0.6, '#c39458'), [-3.5, 0, 3.1], -0.15);
  rug(b, 0, 1.55, 2.6, 2.3, UP, '#3f7873', '#e7cf98');
  strip(b, cream, PLASTER, 2.12, 0.2, -0.8, 3.72, -0.3, 0.42, 1.8);
  strip(b, dark, WOOD_Z, 2.12, 0.28, -0.8, 3.72, 0.42, 0.5, 1.8);
  b.put(cream, PLASTER, [-1.1, 0.05, 3.72], [6.7, 0.65, 0.2]).put(dark, WOOD_X, [-1.1, 0.41, 3.72], [6.8, 0.08, 0.28]);
  plant(b, [1.68, 0, 3.25], 1.15);
}

function living(b: Bench) {
  boards(b, -2.1, -11.2, 3.05, -5.7, MID, ['#9b6540', '#8f5b39', '#a46d46', '#96613d']);
  // The kitchen is tiled.
  for (let i = 0; i < 10; i++) for (let j = 0; j < 11; j++) b.put((i + j) % 2 ? '#e8dcc0' : '#6e9890', TILES, [3.31 + i * 0.5, MID - 0.05, -10.95 + j * 0.5], [0.49, 0.1, 0.49]);
  b.put('#5c5148', SMOOTH, [5.6, MID - 0.12, -8.45], [5.1, 0.1, 5.5]);
  papered(b, -2.12, -11.2, -5.7, 2.35, -1.5, 1, papers.sage);
  papered(b, -2.12, -5.7, -0.9, 2.1, -1.5, 1, papers.honey);
  papered(b, 8.12, -11.2, -5.7, 2.35, 7.5, -1, papers.honey);
  papered(b, 8.12, -5.7, -1, 2.35, 7.5, -1, papers.honey);
  backWall(b, -2.2, 3.05, -11.25, MID, 2.35, papers.sage);
  backWall(b, 3.05, 8.2, -11.25, MID, 2.35, papers.honey);
  strip(b, papers.sage, PLASTER, 3.05, 0.2, -11.2, -9.9, 0, 2.35, 3.6);
  // Fireplace between shelves.
  b.put(brick, BRICKS, [0.45, MID + 0.62, -10.6], [1.7, 1.24, 0.8]).put('#241b18', SMOOTH, [0.45, MID + 0.44, -10.19], [0.86, 0.74, 0.03]).put(oak, WOOD_X, [0.45, MID + 1.28, -10.55], [1.95, 0.12, 0.95], 0.03);
  b.put('#ffb45a', GLOW, [0.45, MID + 0.2, -10.17], [0.42, 0.14, 0.03], 0.012).put('#4a3024', WOOD_X, [0.45, MID + 0.13, -10.14], [0.6, 0.1, 0.09], 0.03);
  b.place(picture(1.05, 0.7, 0), [0.45, MID + 1.86, -11.1]).turned('#d6a045', SMOOTH, [-0.2, MID + 1.34, -10.5], 0.06, 0.09, 0.26).put('#5f3a26', WOOD_X, [1.05, MID + 1.48, -10.5], [0.28, 0.28, 0.14], 0.06).put('#f7ecd0', SMOOTH, [1.05, MID + 1.48, -10.42], [0.18, 0.18, 0.02], 0.009);
  b.place(shelves(1.25, 1.95, 0.42, 1), [-1.25, MID, -10.85]).place(shelves(1.05, 1.95, 0.42, 2), [2.1, MID, -10.85]);
  // An armchair already in its dust sheet.
  b.put('#efe6d0', CANVAS, [-1.35, MID + 0.3, -10.42], [0.7, 0.58, 0.4], 0.14).put('#efe6d0', CANVAS, [-1.35, MID + 0.75, -10.55], [0.66, 0.6, 0.2], 0.09);
  standard(b, [2.72, MID, -10.45]);
  rug(b, 0.3, -8.1, 3, 2.3, MID, '#b34f38', '#efd8a2');
  for (const [z, i] of [[-6.7, 1], [-8.1, 3], [-9.3, 2], [-1.9, 0], [-3.2, 4], [-4.6, 5]]) b.place(picture(i % 2 ? 0.6 : 0.75, i % 2 ? 0.75 : 0.56, i), [-1.98, height(-1.5, z) + 1.5, z], Math.PI / 2);
  // The kitchen along the back.
  b.place(cupboard(1.5, 0.86, 0.85, '#d9cba4', 3, '#e9e3d2'), [3.95, MID, -10.65]).place(cupboard(1.55, 0.86, 0.85, '#d9cba4', 3, '#e9e3d2'), [6.42, MID, -10.65]);
  b.put('#f0ead9', METAL, [5.18, MID + 0.45, -10.63], [0.88, 0.9, 0.86], 0.05).put('#2b2a2c', GLASS, [5.18, MID + 0.42, -10.19], [0.62, 0.42, 0.02]).turned(brass, IRON, [5.18, MID + 0.7, -10.16], 0.02, 0.02, 0.66, [0, 0, Math.PI / 2]);
  for (const x of [4.98, 5.4]) b.turned('#2b2a2c', IRON, [x, MID + 0.9, -10.6], 0.14, 0.14, 0.025);
  b.turned('#c4543a', METAL, [4.98, MID + 0.93, -10.6], 0.13, 0.15, 0.2).turned('#c4543a', METAL, [4.98, MID + 1.13, -10.6], 0.03, 0.12, 0.06);
  b.put('#94a9ab', METAL, [6.42, MID + 0.9, -10.62], [0.66, 0.06, 0.46], 0.02).turned(brass, IRON, [6.42, MID + 0.92, -10.92], 0.025, 0.03, 0.3).put(brass, IRON, [6.42, MID + 1.2, -10.8], [0.04, 0.04, 0.26], 0.015);
  b.put('#9fc4b8', METAL, [7.66, MID + 0.95, -10.65], [0.78, 1.9, 0.8], 0.09).put(brass, IRON, [7.36, MID + 1.25, -10.23], [0.04, 0.4, 0.05], 0.015).put('#8bb2a6', METAL, [7.66, MID + 0.68, -10.24], [0.74, 0.02, 0.02]);
  for (const [i, x] of [3.6, 3.86, 4.12].entries()) b.turned(['#d6a045', '#b34f38', '#3f7873'][i], SMOOTH, [x, MID + 0.91, -10.75], 0.09, 0.09, 0.26 - i * 0.04).turned('#f0e4c6', SMOOTH, [x, MID + 1.17 - i * 0.04, -10.75], 0.05, 0.095, 0.05);
  for (let i = 0; i < 4; i++) b.put('#f4ead2', SMOOTH, [5.85, MID + 0.92 + i * 0.025, -10.6], [0.26, 0.02, 0.26], 0.009);
  pane(b, 6.42, MID + 1.22, -11.14, 1.05, 0.95); curtains(b, 6.42, MID + 1.22, -11.14, 1.05, 0.95, '#c4543a');
  pane(b, 4.05, MID + 1.32, -11.14, 0.85, 0.85); curtains(b, 4.05, MID + 1.32, -11.14, 0.85, 0.85, '#c4543a');
  for (const [z, i] of [[-8.9, 4], [-7.2, 1], [-4.2, 2], [-2.7, 3]]) b.place(picture(0.7, 0.56, i), [7.98, height(7.5, z) + 1.5, z], -Math.PI / 2);
  // What waits on the landings.
  b.place(carton(0.7, 0.5, 0.55), [2.55, MID, -6.4], 0.2).place(carton(0.5, 0.36, 0.42, '#cda06a'), [2.55, MID + 0.5, -6.4], -0.3).place(carton(0.6, 0.44, 0.5), [7.62, MID, -9.75], 0.12);
  flat(b, 2.1, 4.1, -5.88, MID);
  railing(b, 2.12, -5.78, -0.8, 1.8);
  railing(b, 4.1, -5.78, -1.1, 4.5);
}

function hall(b: Bench) {
  for (let i = 0; i < 20; i++) for (let j = 0; j < 8; j++) b.put((i + j) % 2 ? '#efe4ca' : '#4b6a68', TILES, [4.35 + i * 0.5, LOW - 0.05, -0.8 + j * 0.5], [0.49, 0.1, 0.49]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) b.put((i + j) % 2 ? '#efe4ca' : '#4b6a68', TILES, [10.35 + i * 0.5, LOW - 0.05, -3.3 + j * 0.5], [0.49, 0.1, 0.49]);
  b.put('#5c5148', SMOOTH, [9.1, LOW - 0.15, 0.95], [10.1, 0.12, 4.3]).put('#5c5148', SMOOTH, [12.1, LOW - 0.15, -2.4], [4.1, 0.12, 2.6]);
  backWall(b, 8.1, 10.2, -1.15, LOW, 2.5, papers.rose);
  papered(b, 10.1, -3.6, -1.1, 2.5, 11, 1, papers.rose);
  papered(b, 14.12, -3.6, 3.2, 2.5, 13, -1, papers.rose);
  strip(b, cream, PLASTER, 4.1, 0.2, -1.1, 3.2, -0.2, 0.42, 4.5);
  strip(b, dark, WOOD_Z, 4.1, 0.28, -1.1, 3.2, 0.42, 0.5, 4.5);
  b.put(cream, PLASTER, [9.1, LOW + 0.15, 3.1], [10.2, 0.6, 0.2]).put(dark, WOOD_X, [9.1, LOW + 0.46, 3.1], [10.3, 0.08, 0.28]);
  // Coats, a mirror and the clock that is always late.
  b.put(oak, WOOD_X, [8.95, LOW + 1.62, -1], [1.1, 0.12, 0.05], 0.02);
  for (const [i, c] of ['#d6a045', '#3f6670', '#b34f38'].entries()) b.put(c, CANVAS, [8.6 + i * 0.35, LOW + 1.18, -0.93], [0.28, 0.86, 0.13], 0.055).put(brass, IRON, [8.6 + i * 0.35, LOW + 1.64, -0.93], [0.04, 0.05, 0.12], 0.015);
  b.put(oak, WOOD_X, [10.24, LOW + 1.5, -2.35], [0.05, 0.85, 0.65], 0.02).put('#a9c7c9', GLASS, [10.275, LOW + 1.5, -2.35], [0.02, 0.72, 0.52]);
  for (const [z, i] of [[-1.9, 5], [0.1, 0], [1.5, 2]]) b.place(picture(0.75, 0.6, i), [13.97, LOW + 1.55, z], -Math.PI / 2);
  rug(b, 6.4, 1, 3.2, 1.9, LOW, '#3f7873', '#e7cf98');
  rug(b, 12, -1.1, 1.7, 3.4, LOW, '#b34f38', '#efd8a2');
  b.place(carton(0.8, 0.55, 0.6), [10.9, LOW, 2.55], 0.1).place(carton(0.62, 0.42, 0.5, '#cda06a'), [10.85, LOW + 0.55, 2.55], -0.25).place(carton(0.6, 0.45, 0.5, '#c39458'), [8.45, LOW, 2.6], -0.1);
  // Rolled carpet, umbrella stand, wellingtons.
  b.turned('#b34f38', CANVAS, [6.6, LOW + 0.17, 2.78], 0.17, 0.17, 1.9, [0, 0, Math.PI / 2]);
  for (const x of [6, 7.2]) b.turned('#e7cf98', CANVAS, [x, LOW + 0.17, 2.78], 0.178, 0.178, 0.07, [0, 0, Math.PI / 2]);
  for (const x of [8.4, 8.62]) b.put('#d6a045', SMOOTH, [x, LOW + 0.16, -0.72], [0.13, 0.32, 0.15], 0.05).put('#d6a045', SMOOTH, [x, LOW + 0.06, -0.63], [0.13, 0.12, 0.26], 0.05);
}

/** Outside walls and what the rooms stand on. */
function shell(b: Bench) {
  b.put(brick, BRICKS, [-1.13, -2.92, 1.5], [6.7, 5.4, 4.62]).put(brick, BRICKS, [0, -4.2, -3.2], [4.4, 2.8, 5]).put(brick, BRICKS, [3, -4.1, -8.5], [10.42, 2.9, 5.7]).put(brick, BRICKS, [6.1, -5.5, -3.4], [4.2, 0.2, 4.8]);
  for (const [x, z1, z2, inside, h] of [[-2.28, -11.3, -0.9, -1.5, 2.1], [8.27, -11.3, -1.2, 7.5, 2.35], [-4.55, -0.8, 3.7, -4, 2.1]]) strip(b, brick, BRICKS, x, 0.1, z1, z2, -0.4, h, inside);
  b.put(brick, BRICKS, [14.27, LOW + 1.2, -0.2], [0.1, 2.6, 6.8]).put(brick, BRICKS, [9.98, LOW + 1.2, -2.4], [0.08, 2.6, 2.4]);
  // The side towards the front garden.
  b.put(brick, BRICKS, [8.27, LOW + 1.1, -6.25], [0.1, 2.8, 10.2]);
  for (const z of [-7.2, -9.4]) for (const [y, lit] of [[MID + 0.75, z < -8], [LOW + 0.75, z > -8]] as const) pane(b, 8.34, y, z, 0.95, 1.2, lit, Math.PI / 2);
  // The light well between the flights has a glass roof and somebody's herbs.
  b.put('#4c5a5c', SHINGLES, [3.11, -2.95, -1.2], [1.76, 0.12, 9.2]).put(brick, BRICKS, [3.11, -4.3, -1.2], [1.74, 2.6, 9.1]);
  for (const z of [-4.2, -2.4, 0.2]) b.put(cream, WOOD_X, [3.11, -2.86, z], [1.1, 0.12, 1.2], 0.03).put('#b7d3d2', GLASS, [3.11, -2.79, z], [0.94, 0.03, 1.04]);
  for (const z of [-3.3, -1.3, 1.5]) plant(b, [3.1, -2.89, z], 1.1, z < -2 ? '#3f7873' : '#b5623f');
  for (const x of [-3, -0.4]) { pane(b, x, -2.1, 3.82, 1, 1.25); pane(b, x, -4.7, 3.82, 1, 1.3); }
  // The street front, which is what the lobby looks at.
  const z = -11.42;
  b.put(brick, BRICKS, [3, -3.45, z], [10.5, 4.4, 0.16]).put('#d8c7a2', PLASTER, [3, -5.3, z - 0.06], [10.6, 0.5, 0.24], 0.03).put(cream, PLASTER, [3, -1.2, z - 0.05], [10.7, 0.2, 0.34], 0.04).put(cream, PLASTER, [3, -2.95, z - 0.04], [10.5, 0.13, 0.22], 0.03);
  for (const x of [-0.9, 1.4, 3.7, 6.4]) {
    pane(b, x, -2.6, z - 0.08, 1, 1.15, x === 3.7, Math.PI); pane(b, x, -4.7, z - 0.08, 1, 1.35, x === 1.4, Math.PI);
    b.put('#7a4a30', WOOD_X, [x, -4.72, z - 0.32], [1.15, 0.2, 0.26], 0.03);
    for (let i = 0; i < 4; i++) b.add(bush(true), [x - 0.4 + i * 0.27, -4.62, z - 0.32], i, 0.24);
    blooms(b, [x, -4.36, z - 0.38], Math.round(x) + 2, 6, 0.4);
  }
  // Front door side: brick to both sides of the frame.
  for (const x of [10.55, 13.55]) b.put(brick, BRICKS, [x, LOW + 1.3, -3.68], [1.1, 2.9, 0.12]);
}

function lawn(b: Bench, x1: number, z1: number, x2: number, z2: number, seed: number, thick = 0.9) {
  const blade = tuft(5, 3), w = x2 - x1, d = z2 - z1;
  b.put('#6f8445', GROUND, [(x1 + x2) / 2, LOW - 0.17, (z1 + z2) / 2], [w, 0.1, d]);
  for (let i = 0; i < w * d * thick; i++) {
    const at: Vec3 = [x1 + rand(i * 3 + seed) * w, LOW - 0.13, z1 + rand(i * 3 + seed + 1) * d];
    b.add(blade.clone(), at, i, 0.5 + rand(i) * 0.6);
    if (i % 23 === 0) blooms(b, [at[0], LOW, at[2]], i % 4, 3, 0.16);
  }
}

function garden(b: Bench) {
  b.put('#5f6b40', GROUND, [2, LOW - 0.24, 3], [70, 0.1, 29]);
  lawn(b, -12, 3.4, 20, 13, 3);
  lawn(b, 14.4, -10.6, 24, 3.4, 5);
  lawn(b, 8.35, -10.6, 9.8, -1.3, 7, 2);
  lawn(b, -14, -10.6, -2.4, 3.4, 9);
  // Flagstones from the door to the pavement.
  for (let j = 0; j < 9; j++) for (let i = 0; i < 5; i++) {
    const w = 0.76, x = 10.6 + i * 0.75, z = -4.05 - j * 0.62;
    b.put(['#b8a88c', '#a99a80', '#c4b496', '#9f927c'][Math.floor(rand(i * 5 + j * 9) * 4)], PLASTER, [x + (rand(i + j * 3) - 0.5) * 0.03, LOW - 0.05, z], [w - 0.06, 0.1, 0.57], 0.03);
  }
  b.put('#6b7048', GROUND, [12.1, LOW - 0.1, -6.4], [4, 0.1, 5.6]);
  for (const x of [10.05, 14.15]) for (let i = 0; i < 9; i++) {
    const z = -4.75 - i * 0.52;
    b.add(bush(true), [x + (rand(i + x) - 0.5) * 0.14, LOW - 0.05, z], i * 1.7, 0.52 + rand(i * 3 + x) * 0.12);
    if (i % 2) blooms(b, [x, LOW + 0.5, z], i + Math.round(x), 6, 0.32);
  }
  for (const x of [10.05, 14.15]) b.put(brick, BRICKS, [x, LOW + 0.55, -9.15], [0.4, 1.2, 0.4]).put(cream, PLASTER, [x, LOW + 1.2, -9.15], [0.54, 0.13, 0.54], 0.03).add(lamp(), [x, LOW + 1.26, -9.15], 0, 0.8);
  // The front step and door, hooked open.
  b.put('#cbb99b', PLASTER, [12.1, LOW - 0.03, -3.75], [2.5, 0.1, 0.5], 0.02).put(teal, WOOD_Z, [10.87, LOW + 1.08, -4.75], [0.09, 2.12, 1.06], 0.02).put(brass, IRON, [10.94, LOW + 1.05, -5.1], [0.05, 0.08, 0.08], 0.02);
  for (const [x, z, s, r] of [[17.3, -4.4, 0.5, 1], [-8, -4, 0.6, 2], [17.4, 5.8, 0.55, 4], [-9.5, 8, 0.62, 3]]) b.add(tree(0.8), [x, LOW - 0.2, z], r, s);
  for (const [x, z, s] of [[5, 5.2, 0.9], [8.2, 4.4, 0.7], [11.7, 5.4, 1], [15.4, 3.2, 0.9], [15.3, -0.9, 0.8], [16.2, -7.6, 0.8], [-6, 1.2, 1], [-5.6, -6.4, 0.9]]) b.add(bush(true), [x, LOW - 0.1, z], x, s * 0.8);
  b.add(bench(), [9.4, LOW - 0.1, 6.2], 2.9);
}

function street(b: Bench) {
  b.put('#6a6c6b', PLASTER, [4, LOW - 0.27, -17.2], [70, 0.2, 6.4]).put('#8f836f', PLASTER, [4, LOW - 0.17, -12.2], [70, 0.16, 3.7]);
  b.put('#d8ccb0', PLASTER, [4, LOW - 0.12, -14.05], [70, 0.22, 0.22], 0.03);
  for (let i = 0; i < 46; i++) for (let j = 0; j < 5; j++) {
    const x = -14 + i * 0.86 + (j % 2) * 0.43;
    if (x > -2.6 && x < 8.6 && j > 3) continue;
    b.put(['#b9ab91', '#ac9f87', '#c3b598', '#b2a48a'][Math.floor(rand(i * 3 + j * 17) * 4)], PLASTER, [x, LOW - 0.07, -13.58 + j * 0.68], [0.84, 0.1, 0.66]);
  }
  for (let i = 0; i < 14; i++) b.put('#e6dcbc', SMOOTH, [-20 + i * 3.4, LOW - 0.165, -17.2], [1.5, 0.02, 0.13]);
  for (const x of [-7, 9.4, 18]) b.turned('#2f3a3c', IRON, [x, LOW, -13.7], 0.05, 0.09, 3.3, undefined, 8).add(lamp(), [x, LOW + 3.25, -13.7], 0, 1.35);
  b.turned('#b9372c', METAL, [15.6, LOW - 0.02, -11.5], 0.26, 0.26, 1.15).turned('#b9372c', METAL, [15.6, LOW + 1.13, -11.5], 0.12, 0.31, 0.16).put('#241b18', SMOOTH, [15.6, LOW + 0.9, -11.24], [0.24, 0.05, 0.03]);
  for (const x of [-3.6, -4.3]) b.turned('#5d6d6b', METAL, [x, LOW, -11.2], 0.27, 0.22, 0.75).turned('#6f807d', METAL, [x, LOW + 0.75, -11.2], 0.08, 0.3, 0.1);
}

/** The houses over the road. The lobby's camera stands there, so they step aside for it. */
function opposite(b: Bench) {
  b.put('#b2a48a', PLASTER, [4, LOW - 0.14, -21.3], [70, 0.24, 2.2]);
  const faces = ['#a5573f', '#d3b483', '#7f9a90', '#c98465', '#b9a27c', '#8c5b48'];
  for (let i = 0; i < 9; i++) {
    const x = -19 + i * 5.3, h = 5 + (i * 5 % 3) * 0.45, z = -24, front = z + 1.75;
    b.put(faces[i % 6], i % 3 ? PLASTER : BRICKS, [x, LOW + h / 2 - 0.1, z], [5.2, h, 3.4]).put('#d8c7a2', PLASTER, [x, LOW + 0.2, front], [5.22, 0.5, 0.12], 0.03).put(cream, PLASTER, [x, LOW + h * 0.52, front], [5.2, 0.13, 0.16], 0.03);
    b.add(roof(3.9, 5.3, 1.5, i % 2 ? '#8f4a38' : '#566063').rotateY(Math.PI / 2), [x, LOW + h, z]);
    b.put(brick, BRICKS, [x + 1.7, LOW + h + 1.3, z - 0.3], [0.5, 1.5, 0.5]).turned('#c98465', PLASTER, [x + 1.7, LOW + h + 2.02, z - 0.3], 0.12, 0.14, 0.34);
    for (const j of [-1.6, 0, 1.6]) {
      pane(b, x + j, LOW + h * 0.6, front, 0.85, 1.25, (i * 3 + Math.round(j)) % 4 === 0);
      if (j !== (i % 2 ? 1.6 : -1.6)) pane(b, x + j, LOW + 0.95, front, 0.85, 1.3, (i + Math.round(j)) % 5 === 0);
      else b.put(cream, WOOD_X, [x + j, LOW + 1.1, front], [1.14, 2.2, 0.14], 0.03).put(['#2f706b', '#b34f38', '#d6a045'][i % 3], WOOD_X, [x + j, LOW + 1.05, front + 0.07], [0.88, 2.04, 0.1], 0.02).put('#cbb99b', PLASTER, [x + j, LOW + 0.02, front + 0.35], [1.2, 0.2, 0.6], 0.03);
      if ((i + Math.round(j)) % 2) b.add(bush(true), [x + j, LOW + h * 0.6 + 0.03, front + 0.2], i, 0.28);
    }
  }
  for (const x of [-12, 1, 22]) b.add(tree(0.8), [x, LOW - 0.1, -20.9], x, 0.36);
}

function van(): Mesh {
  const b = new Bench(), yellow = '#e0a636', white = '#f4ead0', floor = 0.42;
  const wood = '#a67a4c';
  b.put('#33363a', IRON, [0, 0.36, -0.6], [2.5, 0.16, 5.4]).put(yellow, METAL, [0, floor, -0.35], [2.84, 0.16, 3.7], 0.05).put(wood, WOOD_Z, [0, floor + 0.09, -0.3], [2.6, 0.03, 3.5]);
  for (const x of [-1.38, 1.38]) {
    b.put(yellow, METAL, [x, 1.42, -0.35], [0.12, 1.95, 3.7], 0.04).put(white, METAL, [x * 1.047, 1.45, -0.35], [0.02, 0.62, 3.3]).put('#b34f38', SMOOTH, [x * 1.055, 1.45, -0.5], [0.02, 0.16, 1.5]).put('#b34f38', SMOOTH, [x * 1.055, 1.62, -1.05], [0.02, 0.3, 0.3]).put('#b34f38', SMOOTH, [x * 1.055, 1.62, 0.05], [0.02, 0.3, 0.3]);
    b.put('#33363a', SMOOTH, [x, 0.5, 1.48], [0.2, 0.2, 0.1], 0.03).put('#e2492f', GLOW, [x, 0.74, 1.5], [0.13, 0.18, 0.06], 0.02);
    for (const z of [-2.85, 0.7]) b.turned('#26282a', SMOOTH, [x * 0.97, 0.4, z], 0.42, 0.42, 0.28, [0, 0, Math.PI / 2], 18).turned(white, METAL, [x * 1.04, 0.4, z], 0.2, 0.22, 0.25, [0, 0, Math.PI / 2], 12);
    b.put(yellow, METAL, [x * 1.02 + Math.sign(x) * 0.42, 1.4, 1.78], [0.09, 1.85, 1.15], 0.03, [0, Math.sign(x) * 0.85, 0]);
  }
  b.put(yellow, METAL, [0, 1.42, -2.16], [2.84, 1.95, 0.12], 0.04).put(yellow, METAL, [0, 0.95, -2.95], [2.6, 1.15, 1.55], 0.2).put(yellow, METAL, [0, 1.75, -2.75], [2.45, 0.75, 1.05], 0.16);
  b.put('#89aeb5', GLASS, [0, 1.76, -3.28], [2.1, 0.5, 0.06], 0.02).put(white, METAL, [0, 0.72, -3.74], [2.2, 0.2, 0.08], 0.03);
  for (const x of [-0.95, 0.95]) b.put('#fff0bd', GLOW, [x, 0.98, -3.73], [0.28, 0.24, 0.06], 0.02);
  // Blankets and a box are in already.
  b.place(carton(0.7, 0.5, 0.55), [-0.9, floor + 0.1, -1.7], 0.2).put('#3f7873', CANVAS, [0.75, floor + 0.22, -1.65], [0.8, 0.24, 0.6], 0.08).put('#e7cf98', CANVAS, [0.75, floor + 0.4, -1.65], [0.76, 0.14, 0.56], 0.06);
  // The ramp.
  b.put(wood, WOOD_Z, [0, 0.21, 2.12], [2.1, 0.07, 1.35], 0, [0.34, 0, 0]);
  for (let i = 0; i < 4; i++) b.put(dark, WOOD_X, [0, 0.42 - i * 0.105, 1.68 + i * 0.3], [2.1, 0.04, 0.06], 0, [0.34, 0, 0]);
  const mesh = b.mesh();
  mesh.position.set(VAN.x, LOW - 0.02, VAN.z - 0.9);
  return mesh;
}

/** What stands in the way: five things one would rather not hear fall. */
function treasure(i: number): Bench {
  const b = new Bench(), glaze = ['#3f7f8a', '#c4543a', '#d6a045'][i % 3];
  if (i % 5 === 4) {
    // Dinner plates, a wobbling pile.
    b.put(oak, WOOD_X, [0, 0.42, 0], [0.5, 0.05, 0.46], 0.015);
    for (const x of [-0.19, 0.19]) for (const z of [-0.17, 0.17]) b.turned(dark, TRUNK, [x, 0, z], 0.025, 0.03, 0.42, undefined, 7);
    for (let n = 0; n < 9; n++) b.turned(n % 3 ? '#f4ecd8' : glaze, SMOOTH, [Math.sin(n * 1.3) * 0.025, 0.45 + n * 0.042, Math.cos(n) * 0.02], 0.19, 0.11, 0.035);
    return b;
  }
  b.turned(dark, TRUNK, [0, 0, 0], 0.05, 0.05, 0.5, undefined, 8).turned(dark, TRUNK, [0, 0, 0], 0.06, 0.2, 0.06).turned(oak, WOOD_X, [0, 0.5, 0], 0.23, 0.2, 0.05);
  if (i % 5 === 1) b.turned('#9fd0d4', GLASS, [0, 0.55, 0], 0.17, 0.12, 0.25).turned('#c9e6e6', GLASS, [0, 0.8, 0], 0.2, 0.17, 0.03).put('#e2672c', SMOOTH, [0.05, 0.72, 0.15], [0.12, 0.07, 0.04], 0.018).put('#e2672c', SMOOTH, [-0.03, 0.72, 0.155], [0.05, 0.09, 0.03], 0.012);
  else if (i % 5 === 3) b.turned(brass, IRON, [0, 0.55, 0], 0.04, 0.09, 0.2).turned('#ffdf9c', GLOW, [0, 0.72, 0], 0.13, 0.22, 0.24);
  else {
    b.turned(glaze, SMOOTH, [0, 0.55, 0], 0.17, 0.1, 0.18).turned(glaze, SMOOTH, [0, 0.73, 0], 0.08, 0.17, 0.13).turned('#f4ecd8', SMOOTH, [0, 0.7, 0], 0.174, 0.174, 0.03).turned(glaze, SMOOTH, [0, 0.86, 0], 0.12, 0.08, 0.05);
    if (i % 5 === 0) b.add(bush(true), [0, 0.86, 0], i, 0.24);
    else for (const [n, c] of ['#e2672c', '#f1d060', '#d86a80'].entries()) b.turned('#4f7044', SMOOTH, [n * 0.06 - 0.06, 0.88, (n % 2) * 0.05], 0.012, 0.012, 0.26, undefined, 5).put(c, SMOOTH, [n * 0.07 - 0.07, 1.16 - n * 0.03, (n % 2) * 0.06], [0.12, 0.11, 0.12], 0.05);
  }
  return b;
}
function pieces(i: number): Bench {
  const b = new Bench(), tint = i % 5 === 4 ? '#f4ecd8' : ['#3f7f8a', '#c4543a', '#d6a045'][i % 3];
  for (let n = 0; n < 11; n++) {
    const a = n * 2.4, r = 0.1 + n * 0.045;
    b.put(n % 4 ? tint : oak, n % 4 ? SMOOTH : WOOD_X, [Math.cos(a) * r, 0.035, Math.sin(a) * r], [0.06 + rand(n + i) * 0.1, 0.03, 0.06 + rand(n * 3 + i) * 0.06], 0, [rand(n) * 0.6, a, 0.3]);
  }
  return b.put(dark, TRUNK, [0.1, 0.05, 0.02], [0.5, 0.06, 0.06], 0.02, [0, 0.6, 0]);
}

export function house() {
  const root = new Group();
  const [across] = [opposite, bedroom, living, hall, stairs, shell, garden, street].map((build) => {
    const b = new Bench(), mesh = (build(b), b.mesh());
    root.add(mesh);
    return mesh;
  });
  root.add(van());
  const posts = new Bench();
  for (const { x, z, w, d } of JAMBS) {
    const y = height(x, z);
    posts.put(cream, PLASTER, [x, y + 1.05, z], [w, 2.2, d]).put(teal, WOOD_X, [x, y + 0.39, z], [w + 0.03, 0.78, d + 0.05]).put(dark, WOOD_X, [x, y + 2.18, z], [w + 0.05, 0.08, d + 0.1]);
  }
  // Over the head of whoever has passed through, a lintel would only be in the picture's way.
  const lintels = DOORS.map(({ x, z, across }) => {
    const y = height(x, z), b = new Bench(), at = (side: number, up: number): Vec3 => across ? [x + side, y + up, z] : [x, y + up, z + side];
    const size = (l: number, h: number, t: number): Vec3 => across ? [l, h, t] : [t, h, l];
    const grain = across ? WOOD_X : WOOD_Z;
    for (const s of [-1, 1]) posts.put(teal, TRUNK, at(s * (OPENING / 2 + 0.05), 1.07), size(0.14, 2.24, 0.4), 0.03).put(oak, TRUNK, at(s * (OPENING / 2 + 0.06), 0.16), size(0.18, 0.34, 0.46), 0.03);
    posts.put(oak, grain, at(0, 0.012), size(OPENING, 0.04, 0.3), 0.01);
    b.put(teal, grain, at(0, 2.27), size(OPENING + 0.38, 0.2, 0.42), 0.03).put(oak, grain, at(0, 2.41), size(OPENING + 0.56, 0.08, 0.5), 0.025);
    const mesh = b.mesh();
    root.add(mesh);
    return { mesh, x, z, across };
  });
  root.add(posts.mesh());
  const props = PROPS.map(({ x, z }, i) => {
    const intact = treasure(i).mesh(), shards = pieces(i).mesh();
    for (const m of [intact, shards]) { m.position.set(x, height(x, z), z); m.rotation.y = i * 1.3; root.add(m); }
    shards.visible = false;
    return { intact, shards };
  });
  return { root, props, lintels, across };
}

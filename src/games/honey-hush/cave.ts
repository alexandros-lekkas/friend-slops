import { Group, IcosahedronGeometry, Mesh, type BufferGeometry } from 'three';
import { ball, block, box, join, rope, shape, smooth, solid, surface, tube, type Vec3 } from '../../render/kit';
import { GLOW, GROUND, SMOOTH, SNOW, STONE, WOOD_X, WOOD_Z } from '../../render/patterns';
import { both, cut, grow, rand, sculpt, type Shape, type V } from '../../render/sculpt';
import { den, hill, rock } from './rock';
import { HOME, POTS } from './rules';

const { sin, cos, PI, min, max, hypot } = Math;
const AMBER = '#f2a52c', WAX = '#d98a2b';
const ell = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, worn?: number) => shape(ball(1, 14), color, worn, { at: [x, y, z], size: [sx, sy, sz] });

/** Clay with a waxed rim that has been dipped too often. Feet at y = 0. */
export const jarParts = (big = false) => [
  shape(ball(1, 16), big ? '#a9532c' : '#c07a45', 0.25, { at: [0, 0.27, 0], size: [0.31, 0.27, 0.31] }),
  shape(tube(0.21, 0.24, 0.12, 14), '#8e5230', 0.25, { at: [0, 0.5, 0] }),
  shape(tube(0.255, 0.255, 0.06, 14), '#ead3a2', 0.25, { at: [0, 0.57, 0] }),
  shape(box(0.24, 0.17, 0.02), '#f1ddb0', undefined, { at: [0, 0.27, 0.305] }),
  shape(tube(0.215, 0.215, 0.03, 14), AMBER, SMOOTH, { at: [0, 0.595, 0] }),
  ...[0.7, 2.3, 4.1, 5.4].map((a, i) => ell(sin(a) * 0.265, 0.5 - i % 3 * 0.04, cos(a) * 0.265, 0.05, 0.13 + i % 3 * 0.04, 0.035, AMBER, SMOOTH)),
  ell(0, 0.275, 0.317, 0.055, 0.05, 0.012, AMBER, SMOOTH),
  ...(big ? [shape(tube(0.29, 0.29, 0.035, 16), '#eac067', SMOOTH, { at: [0, 0.4, 0] })] : []),
];
const molds = new Map<boolean, BufferGeometry>();
export function jar(big = false) {
  if (!molds.has(big)) molds.set(big, join(jarParts(big)));
  const mesh = new Mesh(molds.get(big)!, smooth), g = new Group();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.scale.setScalar(big ? 1.5 : 1);
  g.add(mesh);
  return g;
}

/** Six-sided cells on a wall, some of them full of light. */
function comb(at: Vec3, turn: number, rows: number, seed: number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = -rows; i <= rows; i++) for (let j = -rows; j <= rows; j++) {
    const x = (i + (j % 2 ? 0.5 : 0)) * 0.3, y = j * 0.26, n = rand(seed + i * 17 + j * 5);
    if (hypot(x, y) > rows * 0.3 * (0.75 + n * 0.35)) continue;
    const d = 0.22 + 0.16 * (1 - hypot(x, y) / (rows * 0.4)) + n * 0.06;
    const cell = [shape(tube(0.17, 0.165, d, 6), WAX, SMOOTH, { turn: [PI / 2, 0, 0] }), shape(tube(0.125, 0.125, 0.02, 6), n > 0.62 ? '#f08a14' : n > 0.3 ? '#c9660c' : '#4d2810', n > 0.3 ? GLOW : SMOOTH, { at: [0, 0, d / 2 + 0.004], turn: [PI / 2, 0, 0] })];
    for (const p of cell) parts.push(p.translate(x, y, d / 2).rotateY(turn).translate(...at));
  }
  for (let i = 0; i < rows + 1; i++) parts.push(shape(ball(1, 9), AMBER, SMOOTH, { size: [0.055, 0.2 + rand(seed + i) * 0.3, 0.05] }).translate((i - rows / 2) * 0.3, -rows * 0.26 - 0.12, 0.2).rotateY(turn).translate(...at));
  return parts;
}

/** Somebody was here before. Strokes of ochre laid on whatever wall is behind them. */
function painting(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  const stroke = (color: string, r: number, ...points: [number, number][]) => points.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = points[i], n = Math.ceil(hypot(x1 - x0, y1 - y0) / (r * 1.1));
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n, w = r * (0.75 + rand(x * 31 + y * 17) * 0.5);
      let z = -6; while (z > -14 && rock(x, y, z) > 0) z -= 0.05;
      parts.push(shape(ball(1, 6), color, undefined, { at: [x, y, z + 0.03], size: [w, w, 0.05] }));
    }
  });
  const friend = (x: number, y: number, k: number) => {
    const c = '#f0d6a8';
    stroke(c, 0.13, [x, y + 0.72], [x + 0.01, y + 0.72]);
    stroke(c, 0.06, [x, y + 0.5], [x - k * 0.06, y + 0.05], [x + 0.2, y - 0.3]); stroke(c, 0.06, [x - k * 0.06, y + 0.05], [x - 0.27, y - 0.26]);
    stroke(c, 0.05, [x - 0.33, y + 0.66], [x, y + 0.36], [x + 0.33, y + 0.62]);
  };
  const bear = '#c4552a';
  for (const y of [3.45, 3.68, 3.9]) stroke(bear, 0.17, [-3.5 + (y - 3.45) * 0.4, y], [-2.3, y]);
  stroke(bear, 0.2, [-2.15, 3.95], [-1.95, 3.95]); stroke(bear, 0.08, [-2.2, 4.17], [-2.2, 4.24]); stroke(bear, 0.08, [-1.92, 4.15], [-1.92, 4.22]);
  for (const x of [-3.45, -3.1, -2.6, -2.25]) stroke(bear, 0.1, [x, 3.3], [x + 0.03, 2.9]);
  friend(1.75, 3.6, 1); friend(2.6, 3.75, -1); friend(3.4, 3.45, 1);
  stroke('#ffb93e', 0.12, [2.6, 4.75], [2.61, 4.75]);
  return parts;
}

/** One hill of rock with a den dug into it, snow on its back and a row of icicles for teeth. */
export function cave(): Group {
  const g = new Group();
  const lo: V = [-15, -0.6, -14.5], hi: V = [15, 11, 5.6];
  const stone = sculpt([{ shape: rock, color: '#ffffff', worn: STONE }], lo, hi, 0.42, 0.6);
  // Cold grey outside, and further in the colour of toast.
  const { position: p, color: c, normal: n } = stone.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), inside = max(0, min(1, (0.5 - den(x, y, z)) / 0.5)) * max(0, min(1, (2.8 - z) / 3.5));
    const seam = sin(y * 5.2 + sin(x * 0.8 + z * 0.6) * 1.8), band = 0.74 + 0.3 * max(-0.5, min(0.7, seam * 2)) + 0.12 * n.getY(i) + 0.12 * sin(x * 3.1 + z * 2.3) * sin(y * 2.7 + x);
    const mix = (a: number, b: number) => (a + (b - a) * inside) * band;
    c.setXYZ(i, c.getX(i) * mix(0.155, 0.25), c.getY(i) * mix(0.175, 0.158), c.getZ(i) * mix(0.215, 0.098));
  }
  const walls = solid([stone], surface);
  g.add(walls);
  const line: Shape = (x, y, z) => 3.6 + 0.8 * sin(x * 0.9) * cos(z * 0.6) + 0.35 * sin(x * 2.3 + z) - y;
  const coat = grow(hill, (x, y, z) => 0.34 * max(0, min(1, (y - 3.1) / 1.6)) + 0.05 * sin(x * 3) * sin(z * 2.4));
  g.add(solid([sculpt([{ shape: cut(both(coat, line), grow(den, 0.32)), color: '#dfeaf4', worn: SNOW }], [-15, 2, -14.5], [15, 11.4, 5.6], 0.46, 0.4)], surface));

  const ice: BufferGeometry[] = [];
  for (let i = 0; i < 17; i++) {
    const x = (i - 8) * 0.68 + sin(i * 5) * 0.2, l = 0.35 + rand(i + 3) * 0.95;
    // Find the lip from below.
    let y = 3; while (y < 8 && rock(x, y, 1.3) > 0) y += 0.1;
    if (y < 7.9) ice.push(shape(tube(0.12, 0.008, l, 7), '#c9e2ee', SMOOTH, { at: [x, y - l / 2 + 0.12, 1.3] }));
  }
  g.add(solid(ice, smooth));

  // What grows and hangs in there.
  const deco: BufferGeometry[] = [], wax: BufferGeometry[] = [];
  wax.push(...comb([-4.9, 2.5, -7.4], 0.75, 3, 2), ...comb([4.9, 2.7, -7.2], -0.75, 3, 9), ...comb([-6, 1.9, -3], 1.25, 2, 21), ...comb([6, 2.3, -2.6], -1.25, 2, 33));
  for (let i = 0; i < 16; i++) {
    const x = sin(i * 2.4) * (1.6 + i * 0.27), z = -8.6 + rand(i) * 8.5, l = 0.5 + rand(i + 40) * 1.2;
    let y = 2.5; while (y < 7 && rock(x, y, z) > 0) y += 0.1;
    if (y > 6.9) continue;
    if (i % 3) deco.push(rope([x, y + 0.2, z], [x + sin(i * 7) * 1.3, y - 0.15, z + 0.5], l, 0.035 + rand(i) * 0.03));
    else wax.push(ell(x, y - 0.1, z, 0.09, l * 0.7, 0.09, AMBER, SMOOTH), ell(x, y - l * 0.75, z, 0.1, 0.13, 0.1, AMBER, SMOOTH));
  }
  deco.push(...painting());
  // Straw, pressed down by the winter's sleep.
  for (let i = 0; i < 190; i++) {
    const a = i * 2.39996, r = 1.6 + rand(i) * 2.1, tone = ['#b98f4c', '#d0a75f', '#94703a'][i % 3];
    deco.push(shape(tube(0.018, 0.03, 0.7 + rand(i + 9) * 0.6, 4), tone, WOOD_X, { at: [sin(a) * r * 1.05, 0.05 + rand(i + 5) * 0.12, -8 + cos(a) * r * 1.2], turn: [PI / 2 - 0.1 + rand(i + 2) * 0.3, 0, a + 1.2 + rand(i) * 0.8] }));
  }
  // Shelves of root and flat stone for its stores.
  for (const x of POTS) {
    deco.push(shape(new IcosahedronGeometry(1, 2), '#8c7358', undefined, { at: [x, 0.05, -5.35], size: [1.45, 0.3, 0.75] }));
    wax.push(ell(x, 0.012, -4.4, 1.15, 0.018, 0.8, '#b56a12', SMOOTH), ell(x + 0.7, 0.014, -3.8, 0.35, 0.018, 0.25, '#b56a12', SMOOTH));
  }
  wax.push(ell(0.05, 0.012, -4.3, 0.75, 0.018, 0.5, '#b56a12', SMOOTH));
  for (const x of POTS) [-0.75, 0, 0.75].forEach((dx, i) => {
    const k = 1.12 + (i % 2) * 0.16;
    wax.push(...jarParts().map((p) => p.scale(k, k, k).rotateY(i * 2 - 1.5).translate(x + dx, 0.24, -5.25 - (i % 2) * 0.22)));
  });
  // Picnics that were never found again.
  deco.push(block(1.25, 0.09, 0.95, '#a04132', undefined, 0.04, { at: [-5, 0.08, -0.9], turn: [0, 0.35, 0] }),
    ...[-0.4, -0.13, 0.13, 0.4].map((k) => shape(box(0.1, 0.012, 0.95), '#e6c9a5', undefined, { at: [-5 + cos(0.35) * k, 0.13, -0.9 - sin(0.35) * k], turn: [0, 0.35, 0] })),
    ell(-4.75, 0.26, -0.8, 0.17, 0.15, 0.17, '#b4452f'), ell(-5.2, 0.24, -1.05, 0.15, 0.13, 0.15, '#c97f33'),
    block(0.95, 0.5, 0.65, '#a9743f', WOOD_X, 0.09, { at: [5.05, 0.27, -1.2], turn: [0, -0.4, 0.12] }),
    rope([4.6, 0.5, -1.4], [5.5, 0.55, -1], -0.35, 0.04),
    shape(tube(0.36, 0.3, 0.09, 16), '#3d5674', undefined, { at: [4.35, 0.09, -0.4], turn: [0.35, 0, 0.2] }));
  for (let i = 0; i < 9; i++) {
    const s = i % 2 ? 1 : -1, x = s * (4.9 + rand(i) * 0.8), z = 1.6 - i * 0.62, h = 0.2 + rand(i + 7) * 0.22;
    deco.push(shape(tube(0.035, 0.055, h, 7), '#e4cda2', undefined, { at: [x, h / 2, z] }), shape(ball(1, 10), i % 3 ? '#3f9c95' : '#b4653a', i % 3 ? GLOW : undefined, { at: [x, h, z], size: [0.15, 0.085, 0.15] }));
  }
  g.add(solid(deco, surface), solid(wax, smooth));
  return g;
}

/** Trodden earth going in, snow outside, and the way everybody came. */
export function ground(): Group {
  const g = new Group();
  const floor: BufferGeometry[] = [shape(box(110, 0.5, 110), '#cfdce8', SNOW, { at: [0, -0.33, 0] }), ell(0, -0.1, -5, 7.6, 0.105, 7.9, '#6f5b48', GROUND)];
  for (let i = 0; i < 70; i++) {
    const x = sin(i * 2.39) * (2.2 + i % 5 * 0.85), z = cos(i * 1.71) * 5 - 2.4, r = 0.04 + rand(i) ** 3 * 0.13;
    floor.push(shape(new IcosahedronGeometry(1, 1), i % 3 ? '#85705d' : '#5b4a3e', undefined, { at: [x, r * 0.3, z], size: [r * 1.2, r * 0.7, r], turn: [0, i, 0] }));
  }
  // Drifts, blown in under the lip.
  for (let i = 0; i < 26; i++) {
    const x = (i / 25 - 0.5) * 14;
    floor.push(shape(ball(1, 26), '#dfe9f2', SNOW, { at: [x, -0.05, 3.5 + sin(i * 4) * 0.4 + x * x * 0.012], size: [0.95, 0.075 + 0.012 * x * x, 0.9 + rand(i) * 0.6] }));
  }
  g.add(solid(floor, surface));
  const mounds: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) mounds.push(ell(-2.4 + i, -0.05, 7.35 + i % 3 * 0.35, 0.95, 0.42, 0.75, '#e3edf5', SNOW));
  for (let i = 0; i < 34; i++) {
    const a = i * 2.1, r = 9.5 + i % 5 * 2;
    if (cos(a) > -0.1) mounds.push(ell(sin(a) * r, -0.2, 5 + cos(a) * r, 2.1, 0.55 + rand(i) * 0.5, 1.7, '#d3e0ec', SNOW));
  }
  g.add(solid(mounds, surface));
  const bits: BufferGeometry[] = [];
  // The log at home. Over it, it is yours.
  for (let i = 0; i < 7; i++) bits.push(shape(tube(0.09, 0.115, 1.62, 9), i % 2 ? '#80573a' : '#6c4830', WOOD_X, { at: [(i - 3) * 1.66, 0.035, HOME + sin(i * 3) * 0.05], turn: [0, sin(i * 5) * 0.03, PI / 2] }));
  for (let i = 0; i < 40; i++) {
    const z = 8.6 + i * 0.42, x = -1.3 + sin(i * 0.14) * 2;
    bits.push(ell(x + (i % 2 ? -0.17 : 0.17), -0.075, z, 0.11, 0.02, 0.2, '#8fa8c4', SNOW));
  }
  for (const s of [-1, 1]) bits.push(shape(tube(0.05, 0.05, 2.1, 8), '#5b3b2a', WOOD_Z, { at: [-4.5 + s * 0.55, 0.1, 6.3], turn: [PI / 2, 0, 0] }), shape(tube(0.05, 0.05, 0.5, 8), '#5b3b2a', WOOD_Z, { at: [-4.5 + s * 0.55, 0.26, 5.15], turn: [0.9, 0, 0] }));
  for (let i = 0; i < 6; i++) bits.push(block(1.45, 0.08, 0.27, i % 2 ? '#b98449' : '#a5713c', WOOD_X, 0.02, { at: [-4.5, 0.27, 5.5 + i * 0.31] }));
  g.add(solid(bits, surface));
  const forest: BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1, x = i < 20 ? s * (11 + i % 5 * 2.7) : (i - 30) * 3, z = i < 20 ? 8 + Math.floor(i / 2) * 2.4 : 30 + i % 4 * 2.4, h = 5 + rand(i) * 4;
    forest.push(shape(tube(0.1, 0.26, h, 7), '#5d4a3c', WOOD_Z, { at: [x, h / 2, z] }));
    for (let j = 0; j < 5; j++) {
      const y = h * (0.3 + j * 0.155), r = (1 - j / 6) * 1.9;
      forest.push(shape(tube(0.03, r, 1.9, 9), '#2f4a4f', undefined, { at: [x, y, z], turn: [0, i + j, 0] }), shape(tube(0.02, r * 0.8, 1.35, 9), '#c7d8e6', SNOW, { at: [x, y + 0.36, z], turn: [0, i + j, 0] }));
    }
  }
  g.add(solid(forest, surface));
  return g;
}

/** A lantern on a crook at home, so the way out is a light as well. */
export function lantern(): Group {
  const g = new Group();
  g.add(solid([
    shape(tube(0.05, 0.075, 2.3, 8), '#6a4630', WOOD_Z, { at: [0, 1.15, 0] }), rope([0, 2.25, 0], [0.55, 2.15, 0], -0.16, 0.045),
    shape(tube(0.05, 0.17, 0.12, 8), '#4a4048', undefined, { at: [0.55, 1.98, 0] }), shape(tube(0.15, 0.17, 0.06, 8), '#4a4048', undefined, { at: [0.55, 1.6, 0] }),
    shape(tube(0.12, 0.12, 0.3, 8), '#ffc05a', GLOW, { at: [0.55, 1.78, 0] }),
  ], surface));
  return g;
}

/** What the room is fitted with: panelling, lamps, sofas, plants and the doors. */
import * as THREE from 'three';
import { detail, type Kit } from '../party/kit';
import { fabric as sheet, frond, drape, swag } from '../../../render/finery';
import { board, crease, pane } from './deco';

export const WALNUT = 0x4f3527, DEEP = 0x34221a, BRASS = 0xd9ae5e, HIDE = 0x74172c, IVORY = 0xf3e6c8;

/** How finely to bend something: weak phones get the second number. */
export const fine = (full: number, low: number) => detail.low ? low : full;

export { sheet };

/** A stuffed cushion: round edges and a top that swells by `crown`. */
export function cushion(w: number, h: number, d: number, r = 0.07, crown = 0.05, inner = 4, edge = 2): THREE.BufferGeometry {
  const line = (long: number) => {
    const half = long / 2, flat = half - r, out = Array.from({ length: edge }, (_, i) => flat + r * Math.tan(((i + 1) / edge) * Math.PI / 4));
    return [...out.map((x) => -x).reverse(), ...Array.from({ length: inner + 1 }, (_, i) => -flat + (2 * flat * i) / inner), ...out];
  };
  const lines = [line(w), line(h), line(d)], n = lines[0].length - 1;
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n);
  const p = g.attributes.position, nor = g.attributes.normal, size = [w, h, d];
  const q = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    q.set(...([0, 1, 2].map((a) => lines[a][Math.round(((p.getComponent(i, a) + 1) / 2) * n)]) as [number, number, number]));
    c.set(...([0, 1, 2].map((a) => THREE.MathUtils.clamp(q.getComponent(a), r - size[a] / 2, size[a] / 2 - r)) as [number, number, number]));
    q.sub(c).normalize();
    const swell = q.y > 0 ? crown * (1 - (2 * c.x / w) ** 2) * (1 - (2 * c.z / d) ** 2) * q.y : 0;
    p.setXYZ(i, c.x + q.x * r, c.y + q.y * r + swell, c.z + q.z * r);
    const lean = q.y > 0.5 ? crown * 4 : 0;
    q.x += lean * 2 * c.x / w / w; q.z += lean * 2 * c.z / d / d;
    q.normalize();
    nor.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
}

/**
 * Buttoned leather: `n` diamonds `w` by `h` side by side, up to `tall`. The folds run along the edges of the mesh, so they stay
 * crisp with few triangles. Buttons belong at every multiple of w / 2 by h / 2 whose sum is even.
 */
function tufts(n: number, w: number, h: number, tall: number, deep: number): THREE.BufferGeometry {
  const cut = 6, nx = n * cut, ny = Math.ceil((tall / h) * cut), dx = w / cut, dy = h / cut, pos: number[] = [];
  const at = (i: number, j: number) => {
    const x = (i - nx / 2) * dx, y = Math.min(tall, j * dy), a = x / w + y / h, b = x / w - y / h;
    const puff = Math.abs(Math.sin(a * Math.PI) * Math.sin(b * Math.PI)) ** 0.42, edge = Math.min(1, (nx * dx / 2 - Math.abs(x)) / 0.12, (tall - y) / 0.05 + 0.15);
    return [x, y, deep * puff * Math.max(0, edge) ** 0.5];
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1);
    pos.push(...((((i - nx / 2 + j + 1) % cut) + cut) % cut === 0 ? [p, q, s, q, r, s] : [p, q, r, p, r, s]).flat());
  }
  return crease(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), 0.75);
}

/** A raised panel with sloping edges, its back at z = 0. */
export function fielded(w: number, h: number, deep: number, slope: number): THREE.BufferGeometry {
  const x = w / 2, y = h / 2, a = x - slope, b = y - slope;
  const back = [[-x, -y, 0], [x, -y, 0], [x, y, 0], [-x, y, 0]], top = [[-a, -b, deep], [a, -b, deep], [a, b, deep], [-a, b, deep]];
  const pos: number[] = [];
  const quad = (p: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...p[i]); };
  quad(top);
  for (let i = 0; i < 4; i++) quad([back[i], back[(i + 1) % 4], top[(i + 1) % 4], top[i]]);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
/** A raised panel in a dark groove. Its groove lies at `z`. */
export function panel(k: Kit, x: number, y: number, z: number, w: number, h: number, color = WALNUT, slope = 0.045): void {
  k.box('wood', 0x1e120c, w, h, 0.012, { x, y, z }, 0);
  k.add('wood', color, fielded(w - 0.03, h - 0.03, 0.034, slope), { x, y, z: z + 0.004 });
}

const cup: [number, number][] = [[0.1, 0.015], [0.155, 0.1], [0.205, 0.3], [0, 0.25]];
/** A lamp on a pillar, its back at z. */
export function sconce(k: Kit, x: number, y: number, z: number): void {
  k.box('metal', BRASS, 0.13, 0.34, 0.03, { x, y: y - 0.02, z: z + 0.015 }, 0);
  k.box('metal', BRASS, 0.05, 0.04, 0.15, { x, y: y - 0.05, z: z + 0.09 }, 0);
  k.turned('metal', BRASS, [[0, -0.15], [0.022, -0.13], [0.012, -0.1], [0.06, -0.06], [0.13, 0.035], [0.12, 0.055]], { x, y, z: z + 0.2 }, 12);
  k.turned('metal', BRASS, [[0.21, 0.312], [0.217, 0.34], [0.2, 0.342]], { x, y, z: z + 0.2 }, 12);
  k.turned('glow', 0xffbd72, cup, { x, y: y + 0.03, z: z + 0.2, bright: 1.05 }, 12);
}

/** A chesterfield for three. Its back is towards -z. */
export function sofa(k: Kit): void {
  k.box('wood', DEEP, 3.84, 0.1, 1.2, { y: 0.13 }, 0.02);
  k.box('leather', HIDE, 3.8, 0.2, 1.22, { y: 0.26, z: 0.01 }, 0.05);
  k.box('metal', BRASS, 3.6, 0.018, 0.02, { y: 0.185, z: 0.61 }, 0);
  for (const x of [-1.8, 1.8]) for (const z of [-0.5, 0.52]) k.turned('metal', BRASS, [[0.03, 0], [0.055, 0.015], [0.065, 0.05], [0.04, 0.085], [0.05, 0.1], [0, 0.1]], { x, z }, 12);
  for (let i = -1; i <= 1; i++) k.add('leather', 0x80192f, cushion(1.1, 0.22, 0.98, 0.075, 0.055, fine(4, 2), fine(2, 1)), { x: i * 1.115, y: 0.44, z: 0.13 });
  // The back: a stuffed board with round corners, buttoned in diamonds.
  k.add('leather', HIDE, board(pane(3.56, 0.86, 0.19), 0.3, 0.1, fine(7, 4)), { y: 0.68, z: -0.64 });
  const wide = 0.46, up = 0.36, low = 0.5;
  k.add('leather', HIDE, tufts(7, wide, up, 0.5, 0.085), { y: low, z: -0.352 });
  for (let i = -6; i <= 6; i++) k.ball('metal', BRASS, 0.024, { x: i * wide / 2, y: low + (Math.abs(i) % 2 ? 0.5 : 1) * up, z: -0.33 }, 9);
  // Rolled arms, each closed by a brass boss.
  const arm = new THREE.Shape();
  arm.moveTo(-0.1, 0.12); arm.lineTo(0.1, 0.12); arm.lineTo(0.1, 0.47);
  arm.absarc(0, 0.6, 0.165, -0.9, Math.PI + 0.9, false);
  arm.lineTo(-0.1, 0.12);
  for (const s of [-1, 1]) {
    k.add('leather', HIDE, board(arm, 1.26, 0.035, fine(9, 5)), { x: s * 1.83, z: -0.6 });
    k.turned('leather', 0x4e1020, [[0.115, 0], [0.115, 0.012], [0.07, 0.022], [0, 0.024]], { x: s * 1.83, y: 0.6, z: 0.655, rx: Math.PI / 2 }, 20);
    k.turned('metal', BRASS, [[0.036, 0], [0.03, 0.016], [0, 0.022]], { x: s * 1.83, y: 0.6, z: 0.675, rx: Math.PI / 2 }, 12);
  }
}

/** A blade that grows from the origin, leans towards +x and droops at the tip. */
const blade = (long: number, wide: number, out: number, droop: number) => sheet(2, fine(8, 5), (u, t) => {
  const v = 1 - (1 - t) ** 1.7;
  const w = wide * Math.sin(Math.PI * Math.min(1, 0.05 + v * 0.95) ** 1.35) ** 0.6, s = u * 2 - 1;
  const lift = v - droop * v * v * v, x = out * v ** 1.7;
  return [x + Math.abs(s) * w * 0.22, lift * long, s * w];
}, true);
const leaves = () => [blade(1.2, 0.17, 0.16, 0.04), blade(1.02, 0.18, 0.38, 0.12), blade(0.8, 0.22, 0.5, 0.22), blade(0.6, 0.21, 0.52, 0.32)];
export function plant(k: Kit, turn = 0): void {
  const LEAVES = leaves();
  k.turned('metal', BRASS, [[0, 0], [0.21, 0], [0.225, 0.03], [0.215, 0.05], [0.28, 0.4], [0.31, 0.415], [0.325, 0.44], [0.325, 0.49], [0.31, 0.51], [0.275, 0.505], [0.265, 0.45]], {}, 20);
  k.turned('matte', 0x24130d, [[0.27, 0.455], [0.12, 0.485], [0, 0.49]], {}, 14);
  [[0, 3], [1, 5], [2, 5], [3, 3]].forEach(([kind, n], ring) => {
    for (let i = 0; i < n; i++) {
      const a = turn + ring * 1.1 + (i / n) * Math.PI * 2, r = 0.03 + ring * 0.035, size = 1 - ((i * 7 + ring) % 4) * 0.05;
      k.add('satin', [0x27703f, 0x2f7f47, 0x47934c, 0x72a850][ring] + (i % 2) * 0x040a04, LEAVES[kind], { x: Math.cos(a) * r, y: 0.44, z: -Math.sin(a) * r, ry: a, sx: size, sy: size, sz: size });
    }
  });
}

export function palm(k: Kit, seed: number, tall: number): void {
  for (let i = 0; i < 11; i++) {
    const a = seed + i * 2.4, r = 0.08 + 0.033 * i, h = tall - 0.095 * i;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    k.tube('matte', 0x607632, 0.014, 0.032, Math.hypot(h, r), { x: x / 2, y: 0.46 + h / 2, z: z / 2, ry: a, rx: Math.atan2(r, h) }, 6);
    k.add('matte', [0x77a033, 0x377034, 0x88aa3b, 0x5d9238][i % 4], frond(a).rotateX(-0.66 + 0.092 * i).rotateY(a), { x, y: 0.45 + h, z });
  }
}

/** Drapes framing the machines, with their own pulls. The space in the middle stays clear for play. */
export function velvet(k: Kit, span: number, h: number, width: number): void {
  for (const side of [-1, 1]) {
    const x = side * span / 2;
    k.add('felt', 0x89132c, drape(side, width, h, detail.low), { x });
    k.add('felt', 0x751027, swag(width * 1.26, 0.72, detail.low), { x: x - side * width * 0.52, y: h, z: 0.22 });
    const grip = x - side * width * 0.15;
    k.tube('metal', BRASS, 0.033, 0.033, width * 0.56, { x: grip, y: h / 3, z: 0.18, rz: Math.PI / 2 + side * 0.29 }, 7);
    k.tube('metal', BRASS, 0.025, 0.025, 0.28, { x: grip, y: h / 3 - 0.13, z: 0.2 }, 6);
    k.turned('metal', BRASS, [[0.106, -0.5], [0.05, -0.29], [0.08, -0.235], [0, -0.16]], { x: grip, y: h / 3, z: 0.2 }, 9);
  }
  k.box('wood', WALNUT, span + 0.42, 0.16, 0.42, { y: h, z: 0.08 }, 0);
  k.box('metal', BRASS, span + 0.5, 0.04, 0.47, { y: h + 0.05, z: 0.1 }, 0);
}

/** The way in: padded doors in a stepped surround. */
export function doors(k: Kit): void {
  k.box('wood', DEEP, 4.3, 3.02, 0.2, { y: 1.51, z: 0.1 }, 0.02);
  k.box('wood', WALNUT, 3.86, 3.22, 0.27, { y: 1.61, z: 0.135 }, 0.02);
  k.box('metal', BRASS, 3.42, 3.18, 0.3, { y: 1.59, z: 0.15 }, 0.02);
  k.box('satin', 0x12080a, 3.18, 3.02, 0.02, { y: 1.52, z: 0.3 }, 0);
  for (const s of [-1, 1]) {
    // Upright flutes on the surround.
    for (let i = 0; i < 3; i++) k.box('metal', BRASS, 0.035, 2.5 - i * 0.24, 0.03, { x: s * (1.78 + i * 0.07), y: 1.5, z: 0.28 }, 0.01);
    const x = s * 0.795;
    k.add('leather', HIDE, board(pane(1.56, 2.96, 0.04), 0.06, 0.02), { x, y: 1.5, z: 0.3 });
    for (let i = 0; i < 6; i++) k.add('leather', 0x80192f, cushion(0.215, 0.07, 1.36, 0.032, 0, 1, 1), { x: x + (i - 2.5) * 0.226, y: 1.08, z: 0.36, rx: Math.PI / 2 });
    k.box('metal', BRASS, 1.42, 0.24, 0.02, { x, y: 0.2, z: 0.365 }, 0.008);
    // A porthole.
    k.turned('gloss', 0x0b2a2c, [[0.3, 0], [0, 0.03]], { x, y: 2.28, z: 0.362, rx: Math.PI / 2 }, 28);
    k.turned('metal', BRASS, [[0.39, 0], [0.39, 0.03], [0.36, 0.05], [0.31, 0.045], [0.285, 0.01]], { x, y: 2.28, z: 0.355, rx: Math.PI / 2 }, 32);
    // A long pull.
    const at = s * 0.14;
    k.tube('metal', BRASS, 0.024, 0.024, 0.9, { x: at, y: 1.2, z: 0.45 }, 12);
    for (const y of [0.78, 1.62]) { k.tube('metal', BRASS, 0.016, 0.022, 0.1, { x: at, y, z: 0.4, rx: Math.PI / 2 }, 10); k.ball('metal', BRASS, 0.034, { x: at, y: y + Math.sign(y - 1.2) * 0.04, z: 0.45 }, 10); }
  }
}

/** A drape in deep folds, held back by a cord, on a brass rail. */
export function curtain(k: Kit, w: number, h: number): void {
  k.add('felt', 0x8a1c36, sheet(fine(66, 36), 5, (u, v) => {
    // Gathered to one side at the cord, full above and flaring again below.
    const tie = 0.36, held = v < tie ? 0.5 + 0.12 * (1 - v / tie) : 0.5 + 0.5 * ((v - tie) / (1 - tie)) ** 0.8;
    return [(u * held - 0.5) * w, 0.03 + v * (h - 0.03), 0.14 + Math.sin(u * Math.PI * 22) * 0.055 * (0.5 + held * 0.5)];
  }));
  k.tube('metal', BRASS, 0.025, 0.025, w + 0.3, { y: h + 0.02, z: 0.14, rz: Math.PI / 2 }, 10);
  for (const s of [-1, 1]) k.ball('metal', BRASS, 0.055, { x: s * (w / 2 + 0.16), y: h + 0.02, z: 0.14 }, 10);
  k.box('metal', BRASS, w * 0.52, 0.05, 0.27, { x: -w * 0.25, y: 0.03 + 0.36 * h, z: 0.14 }, 0.02);
}

/** A framed picture from the sheet of posters. Gives back the picture's own plane, to be merged. */
export function framed(k: Kit, which: number, x: number, y: number, h = 1.7, rz = 0): THREE.BufferGeometry {
  const w = h * 0.75;
  k.box('metal', BRASS, w + 0.2, h + 0.2, 0.05, { x, y, z: 0.03, rz }, 0);
  k.box('wood', DEEP, w + 0.12, h + 0.12, 0.02, { x, y, z: 0.06, rz }, 0);
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setX(i, (which + uv.getX(i)) / 3);
  return g.rotateZ(rz).translate(x, y, 0.075);
}

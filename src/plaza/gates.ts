/** The doors face +z in their own coordinates. */
import * as THREE from 'three';
import { GLOW, MOSSY, PLASTER, STONE, WORN } from '../render/patterns';
import { hanging, bundle, stem, mixed, crown } from '../render/leaf';
import { PLAIN } from '../render/surface';
import { daylight } from './day';
import { Bed, DARK, GOLD, MILK, TAU, type Point } from './garden-kit';

const { sin, cos, PI } = Math;
const brass = '#bb894e',
  green = '#174332',
  velvet = '#7e1724',
  walnut = '#432918';

function vines(root: THREE.Group, height: number, z: number, r: number) {
  const leaves = Array.from({ length: 14 }, (_, i) => {
    const a = sin(i * 1.72);
    return hanging([r * a, height + 0.12 - 0.42 * Math.abs(a), z - 0.35 * a * a], 0.61 + 0.83 * ((i % 3) / 2), i * 2);
  });
  root.add(new THREE.Mesh(bundle(leaves), daylight));
}

export function jungle() {
  const b = new Bed(),
    root = new THREE.Group();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (4.15 + 0.65 * i),
        z = 3.46 - i * 1.62,
        h = 1.86 + i * 1.38;
      for (let j = 0; j < 3; j++) b.box(x, (h * (j + 0.5)) / 3 - 0.24, z, 1.61, h / 3 - 0.03, 1.7, '#72694f', MOSSY, 0.07 * j, 0.04 * s);
      b.box(x, h - 0.09, z, 1.91, 0.42, 1.92, '#8e8262', STONE, 0.15 * s);
    }
    for (let i = 0; i < 7; i++) {
      const x = s * (2.68 + 0.09 * i),
        z = 4.64 + i * 0.55;
      b.box(x, -0.09, z, 0.64, 0.43, 0.53, '#796e58', MOSSY, s * 0.13 * i);
    }
  }
  for (let i = 0; i < 3; i++) b.box(0, 0.03 + i * 0.13, 4.2 - i * 0.46, 4 - i * 0.23, 0.21, 0.57, '#a1937d', MOSSY);
  root.add(b.mesh());
  vines(root, 7.53, 2.25, 2.96);
  return root;
}

/** Parted drapery, the loan shark's tank and a table seen from the path. */
export function midnight() {
  const root = new THREE.Group(),
    b = new Bed();
  b.box(0, 2.5, -2.62, 9, 6.6, 0.42, '#11251a', PLASTER);
  b.box(0, -0.05, 0, 9, 0.24, 8, walnut);
  b.box(0, 4.4, -1, 9, 0.52, 6, walnut);
  b.box(0, 0.08, 1.44, 4.8, 0.053, 5.74, velvet, WORN);
  for (let i = 0; i < 3; i++) b.box(0, -0.1 + 0.066 * i, 4.37 - i * 0.47, 5.38 - i * 0.32, 0.21, 0.54, '#988467', STONE);
  for (const s of [-1, 1]) {
    b.box(s * 3.48, 2.17, 0, 2.62, 4.58, 5.95, green, PLASTER);
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) b.box(s * (2.48 + i * 0.36), 0.86 + j * 0.51, 2.987, 0.15, 0.15, 0.025, '#315435', WORN, 0, PI / 4);
    for (const x of [2.26, 4.4]) {
      b.box(x * s, 2.14, 3.05, 0.42, 4.52, 0.38, walnut);
      for (const k of [-1, 0, 1]) b.beam([s * x + 0.126 * k, 0, 3.23], [s * x + 0.126 * k, 4.31, 3.23], 0.051, brass);
      for (const y of [0.34, 0.61, 3.82, 4.06]) b.box(x * s, y, 3.08, 0.59, 0.16, 0.49, brass);
    }
    const x = s * 3.35;
    b.box(x, 0.26, 3.03, 1.87, 0.56, 0.24, walnut);
    b.box(x, 2.32, 3.17, 0.32, 0.83, 0.22, brass);
    b.beam([x, 2.08, 3.48], [x, 2.61, 3.48], 0.16, '#ffc361', GLOW, 0.25, 8);
    b.beam([x, 2.61, 3.48], [x, 2.88, 3.48], 0.33, walnut, 2, 0.06, 8);
    // Drapes, drawn back with cord.
    for (let i = 0; i < 8; i++) {
      const u = i / 8,
        z = 3 + sin(i * 2.9) * 0.07;
      const knot: Point = [s * (1.88 + u * 0.23), 1.48, z];
      b.beam([s * (0.78 + u * 1.31), 4.09, z], knot, 0.16, i % 2 ? velvet : '#591021', WORN, 0.081);
      b.beam(knot, [s * (1.44 + u * 0.71), 0.14, z], 0.089, velvet, WORN, 0.15);
    }
    b.box(s * 1.96, 1.51, 3.16, 0.52, 0.11, 0.17, brass);
    b.beam([s * 1.81, 1.49, 3.16], [s * 1.72, 1.13, 3.16], 0.022, GOLD);
    b.box(s * 2.51, 0.12, 2.56, 0.052, 0.03, 3.74, brass);
    // A solid panelled door, hinged out into the roots.
    const plank = (u: number, y: number, d: number, w: number, h: number, thick: number, col: string) =>
      b.box(s * (2.14 + u * 0.6 - d * 0.8), y, 3.2 + u * 0.8 + d * 0.6, w, h, thick, col, WORN, -s * 0.927);
    plank(0.86, 2.04, 0, 1.7, 4.08, 0.14, walnut);
    for (const v of [0.15, 1.56]) plank(v, 2.04, 0.094, 0.082, 3.86, 0.074, brass);
    for (const v of [0.15, 1.46, 3.92]) plank(0.86, v, 0.094, 1.44, 0.084, 0.074, brass);
    for (const [v, h] of [
      [0.77, 1],
      [2.67, 2.06],
    ])
      plank(0.86, v, 0.081, 1.09, h, 0.074, '#633b25');
    plank(1.43, 1.77, 0.22, 0.11, 0.46, 0.13, brass);
    for (let i = 0; i < 8; i++) {
      const point = (j: number): Point => [s * 2.29 * sin((PI * j) / 16), 3.97 + 0.85 * cos((PI * j) / 16), 3.39];
      b.beam(point(i), point(i + 1), 0.177, walnut, WORN);
    }
  }
  b.box(0, 4.91, 2.86, 5.51, 1.81, 0.8, walnut);
  for (const [i, r] of [1.035, 0.957, 0.855].entries())
    b.beam([0, 4.88, 3.2 + i * 0.18], [0, 4.88, 3.42 + i * 0.18], r, [walnut, brass, '#e1ba7d'][i], PLASTER, r, 36);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    b.box(0.7 * sin(a), 4.88 + 0.7 * cos(a), 3.81, 0.043, i % 3 ? 0.12 : 0.21, 0.044, walnut, PLASTER, 0, -a);
  }
  for (const a of [-0.86, 0.84]) b.box(-sin(a) * 0.31, 4.88 + cos(a) * 0.31, 3.86, 0.095, 0.69, 0.074, walnut, PLASTER, 0, a);
  b.oval(0, 4.88, 3.94, 0.092, 0.092, 0.06, brass);
  b.beam([0, 0, -0.3], [0, 1, -0.3], 0.48, walnut);
  b.beam([0, 1, -0.3], [0, 1.17, -0.3], 1.39, brass);
  b.beam([0, 1.17, -0.3], [0, 1.21, -0.3], 1.31, green);
  for (const x of [-1, 1]) {
    b.beam([x, 0.05, 1], [x, 0.68, 1], 0.12, brass);
    b.oval(x, 0.73, 1, 0.36, 0.12, 0.36, velvet);
  }
  b.box(0, 2.3, -2.37, 3.3, 1.38, 0.32, brass);
  b.box(0, 2.3, -2.17, 3.17, 1.25, 0.09, '#133a37', GLOW);
  for(const s of [-1,1]){
    const x=s*1.22;
    b.beam([x,1.23,-.27],[x,1.86,-.27],.056,brass);
    b.beam([x,1.71,-.27],[x,2.04,-.27],.27,'#ed9335',GLOW,.15,9);
    b.oval(x,2.11,-.27,.064,.073,.064,brass);
  }
  for(let i=0;i<3;i++)b.box(.46*i-.52,1.227,.18+.1*sin(i),.18,.023,.24,MILK,WORN,.41*i);
  root.add(b.mesh());
  const fish = new Bed();
  fish.oval(0, 0, 0, 0.84, 0.26, 0.16, '#354554', PLASTER);
  fish.oval(0, -0.095, 0.026, 0.79, 0.168, 0.16, MILK, PLASTER);
  fish.face([0.13, 0, 0], [-0.26, 0.54, 0], [-0.22, 0, 0], '#40505d', PLASTER);
  for (const s of [-1, 1]) fish.face([-0.6, 0, 0], [-1.11, 0.37 * s, 0], [-0.94, 0, 0], '#475863', PLASTER);
  fish.oval(0.56, 0.04, 0.132, 0.043, 0.047, 0.032, DARK);
  const shark = fish.mesh(false);
  root.add(shark);
  root.add(banyan());
  return {
    root,
    update(time: number) {
      shark.position.set(0.74 * sin(time * 0.83), 2.26 + sin(time * 2.1) * 0.13, -1.83);
      shark.rotation.y = 1.57 * (1 - Math.tanh(5 * cos(time * 0.83)));
    },
  };
}

/** Fluted columns on either side leave a hollow in the trunk for the club.
 * Rope-thin aerial roots hang down from the great horizontal limbs. */
function banyan() {
  const parts: THREE.BufferGeometry[] = [];
  const limb = (path: Point[], r: number, end: number, i: number) => {
    parts.push(
      stem(
        path,
        (t, a) => (r + (end - r) * t) * (1 + 0.084 * cos(6 * a + t * 4 + i) + 0.046 * sin(11 * a + i - t * 6)),
        (t, a) => mixed('#30231e', '#95633d', 0.5 + 0.24 * cos(a * 6 + t * 4 + i) + 0.15 * sin(a * 11 + i - t * 6)),
        { sides: r > 1 ? 16 : 9, rows: PLAIN ? 8 : 13, more: (t, a) => 0.23 + 0.22 * cos(t * 3 + a) }
      )
    );
  };
  for (const s of [-1, 1]) {
    limb(
      [
        [s * 4.68, -1, 1.5],
        [s * 4.19, 4.7, 0.88],
        [s * 2.46, 7.36, 0.98],
        [s * 1.46, 11, 0],
        [s * 2, 15, -0.5],
      ],
      2.97,
      1.35,
      s
    );
    for (let i = 0; i < 5; i++) {
      const a = i / 4;
      limb(
        [
          [s * (2.31 + i * 0.6), -0.38, 9.23 + a * 3],
          [s * (3.28 + 2.7 * a), 0.37, 7.53 - a * 2],
          [s * (3.93 + 1.79 * a), 1.25, 4.31 - a],
          [s * (4.15 + 0.62 * a), 4.51, 3.34 - a],
          [s * (0.87 + 0.82 * a), 7.92 + i * 0.22, 2.71 - a],
        ],
        0.32 + a * 0.15,
        1.12,
        i
      );
    }
    limb(
      [
        [s * 1.6, 8.8, 0.85],
        [s * 4.66, 9.5, 3],
        [s * 7.9, 10.36, 4.7],
        [s * 10.56, 12.41, 6.3],
      ],
      1.61,
      0.38,
      s
    );
    for (let i = 0; i < 8; i++) {
      const x = s * (4.05 + i * 0.74),
        z = 3.24 + i * 0.35;
      limb(
        [
          [x, 10.1 + i * 0.11, z],
          [x + 0.25, 8.68, z + 0.24],
          [x - 0.1, 5.91 + sin(i * 4) * 1.84, z + 0.4],
        ],
        0.095,
        0.032,
        i
      );
      if (i % 2 === 0) parts.push(hanging([x, 9.89, z + 0.3], 2.65 + i * 0.17, i, i === 0 ? '#405623' : '#2e4920', '#87a64b', 0.26));
    }
    parts.push(
      ...crown(
        [
          [
            [s * 6, 11.06, 5.3],
            [5.3, 2.21, 3.54],
          ],
          [
            [s * 9.3, 12.9, 6],
            [3.82, 3.05, 4.42],
          ],
        ],
        { leaves: PLAIN ? 23 : 51, seed: 90 + s, long: 1.75, wide: 0.54, dark: '#132a14', light: '#63833f' }
      )
    );
  }
  return new THREE.Mesh(bundle(parts), daylight);
}

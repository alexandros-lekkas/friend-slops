/** The ferry ties up here. The two booths are the bandstand's flower and picnic tents. */
import * as THREE from 'three';
import { CANVAS, GLOW, PLASTER, TRUNK, WOOD_X, WOOD_Z } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { DECK, LEVEL, QUAY, STALLS, STEPS, TREAD } from './layout';
import { BLUE, BRASS, Batch, INK, PAPER, RED, TAU, TEAL, WOOD, luck, sides, type Point } from './workshop';

export function cord(b: Batch, a: Point, end: Point, sag: number, flags = false) {
  const at = (u: number): Point => [a[0] + (end[0] - a[0]) * u, a[1] + (end[1] - a[1]) * u - 4 * u * (1 - u) * sag, a[2] + (end[2] - a[2]) * u];
  const n = flags ? Math.round(Math.hypot(end[0] - a[0], end[2] - a[2]) * 1.18) : 6;
  for (let i = 0; i < n; i++) {
    b.pole(at(i / n), at((i + 1) / n), flags ? 0.02 : 0.038, flags ? INK : '#d8a75e');
    if (!flags) continue;
    const [x, y, z] = at((i + 0.5) / n);
    if (i % 3 === 1) {
      b.drum([x, y - 0.1, z], 0.073, 0.17, BRASS);
      b.oval([x, y - 0.26, z], [0.115, 0.15, 0.115], '#ffe076', GLOW, undefined, 6);
    } else b.face([at((i + 0.12) / n), at((i + 0.88) / n), [x + 0.07, y - 0.57, z + 0.12]], [RED, PAPER, TEAL, BRASS, BLUE][i % 5], CANVAS);
  }
}

/** Small enough to fit on a mooring post. One has been made harbourmaster. */
export function gull(b: Batch, captain = false) {
  b.oval([0, 0.26, 0], [0.2, 0.2, 0.34], PAPER);
  b.oval([0, 0.45, 0.2], [0.185, 0.19, 0.175], '#fffefa');
  b.oval([0, 0.41, 0.39], [0.11, 0.068, 0.148], '#ff980c');
  for (const s of sides) {
    b.oval([s * 0.12, 0.49, 0.335], [0.027, 0.038, 0.027], INK, undefined, undefined, 5);
    b.oval([s * 0.16, 0.26, -0.07], [0.085, 0.135, 0.34], '#86a8b8', undefined, [-0.38, 0, 0]);
    b.box([s * 0.09, 0.05, 0], [0.07, 0.13, 0.11], BRASS);
  }
  if (captain) {
    b.drum([0, 0.62, 0.23], 0.18, 0.1, INK);
    b.drum([0, 0.7, 0.23], 0.18, 0.12, PAPER, undefined, 0.22);
    b.box([0, 0.68, 0.44], [0.08, 0.1, 0.02], BRASS);
  }
}

function lantern(b: Batch, x: number, z: number, bottom: number) {
  const top = 5.95;
  b.drum([x, (bottom + top) / 2, z], 0.113, top - bottom, '#215266', undefined, 0.063);
  for (const h of [0.3, 0.85, 3.2]) b.drum([x, bottom + h, z], 0.165, 0.14, BRASS);
  b.drum([x, bottom + 0.37, z], 0.22, 0.75, INK, undefined, 0.16);
  b.drum([x, top, z], 0.16, 0.5, BRASS, undefined, 0.02);
  const side = -Math.sign(x), e = x + side * 0.68;
  b.pole([x, top - 1.2, z], [e, top - 0.57, z], 0.035, INK);
  b.pole([x - side * 0.3, top - 0.57, z], [e + 0.27 * side, top - 0.57, z], 0.07, INK);
  b.drum([e, top - 0.78, z], 0.04, 0.44, BRASS);
  b.drum([e, top - 1.3, z], 0.235, 0.65, '#ffdc72', GLOW, 0.32, 6);
  b.drum([e, top - 0.93, z], 0.42, 0.22, TEAL, undefined, 0.1, 6);
  b.drum([e, top - 1.66, z], 0.225, 0.18, INK, undefined, 0.31, 6);
  for (let i = 0; i < 6; i++) {
    const dx = Math.sin(i * TAU / 6), dz = Math.cos(i * TAU / 6);
    b.pole([e + dx * 0.235, top - 1.6, z + dz * 0.235], [e + dx * 0.32, top - 1, z + dz * 0.32], 0.023, INK);
  }
}

export function pier() {
  const b = new Batch();
  for (let i = 0; i < STEPS; i++) {
    const z = QUAY - TREAD * (i + 0.5), y = LEVEL * (i + 1) / STEPS;
    b.box([0, y - 0.22, z], [DECK * 2, 0.44, TREAD], '#d39663', PLASTER);
    b.box([0, y - 0.045, z], [DECK * 2, 0.09, TREAD + 0.055], PAPER, PLASTER);
  }
  for (let j = 0; j < 17; j++) {
    const z = QUAY + 0.38 * (j + 0.5);
    b.box([0, -0.12, z], [6.65 + 0.13 * luck(j), 0.24, 0.368], ['#bc7946', '#d09055', '#d99a63', '#c68551'][j % 4], WOOD_X);
    for (const x of [-3, -1.35, 1.35, 3]) b.drum([x, 0, z], 0.035, 0.018, INK, undefined, 0.035, 6);
  }
  for (const s of sides) {
    b.box([s * 2.85, -0.34, 18], [0.34, 0.28, 6.8], WOOD, WOOD_Z);
    for (let j = 0; j < 4; j++) {
      const x = s * 3.17, z = 15.32 + j * 1.94;
      b.drum([x, -0.3, z], 0.215, 2.7, WOOD, TRUNK);
      b.drum([x, 1.04, z], 0.242, 0.09, '#efbc7c', WOOD_X);
      for (let k = 0; k < 3; k++) b.drum([x, 0.71 + k * 0.079, z], 0.242, 0.071, '#eab56f');
      if (j && !(s > 0 && j === 2)) cord(b, [x, 0.8, z], [x, 0.8, z - 1.94], 0.32);
      if (s < 0 && j === 1 || s > 0 && j === 3) b.at([x, 1.08, z], -s * 0.8, () => gull(b, s < 0), 1.22);
    }
    for (let i = 0; i < 10; i++) {
      const x = s * (DECK + 0.62 + i * 1.23);
      b.box([x, 0, 14.85], [1.22, 2.03, 0.58], '#a26e56', PLASTER);
      b.box([x, 1.07, 14.85], [1.2, 0.21, 0.8], '#ebbb85', PLASTER);
      if (i % 2 === 0) {
        b.box([x, 1.56, 14.87], [0.28, 0.95, 0.27], PAPER);
        if (i) cord(b, [x, 1.9, 14.87], [x - s * 2.46, 1.9, 14.87], 0.3);
      }
    }
    lantern(b, s * 2.8, 14.85, 0);
    lantern(b, s * 2.65, 7.5, LEVEL);
    cord(b, [s * 2.8, 5.82, 14.85], [s * 2.65, 5.82, 7.5], 0.72, true);
  }
  cord(b, [-2.65, 5.82, 7.5], [2.65, 5.82, 7.5], 0.46, true);
  return b.mesh('Landing');
}

export function tents() {
  const b = new Batch();
  for (const x of STALLS) b.at([x, LEVEL, 10.1], -Math.sign(x) * 1.21, () => {
    const paint = x > 0 ? TEAL : RED;
    b.box([0, 0.51, 0], [3.31, 1.07, 1.9], WOOD, WOOD_X);
    for (const s of sides) for (const end of sides) b.box([s * 1.59, 1.56, end * 0.92], [0.14, 3.12, 0.14], '#8f4931', TRUNK);
    for (let i = 0; i < 11; i++) {
      const px = (i - 5) * 0.37, c = i % 2 ? PAPER : paint;
      for (const s of sides) {
        b.box([px, 3.01, s * 0.79], [0.37, 0.08, 1.88], c, CANVAS, [s * 0.56, 0, 0]);
        b.oval([px, 2.47, 1.57 * s], [0.193, 0.24, 0.046], c, CANVAS);
      }
      b.box([px * 0.79, 0.54, 0.97], [0.29, 0.81, 0.07], c, WOOD_X);
    }
    b.box([0, 1.07, 0], [3.58, 0.16, 2.22], '#f4c884', WOOD_X);
    for (let i = -2; i <= 2; i++) {
      const px = i * 0.56;
      b.drum([px, 1.28, 0.68], 0.16, 0.34, '#ba6534', undefined, 0.24);
      b.drum([px, 1.44, 0.68], 0.25, 0.07, BRASS);
      for (let n = 0; n < 6; n++) {
        const a = n * 2.4, xx = px + Math.sin(a) * 0.21, zz = 0.68 + Math.cos(a) * 0.21, y = 1.55 + luck(i + n) * (x < 0 ? 0.36 : 0.08);
        if (x < 0) b.pole([px, 1.43, 0.68], [xx, y, zz], 0.026, '#57a73b');
        b.rock([xx, y, zz], [0.15, 0.16, 0.15], (x < 0 ? ['#ffcc39', '#e64462', PAPER, '#ff846f', '#b26ad1'] : [RED, '#80bd3b', '#fc9b20', '#ffe040', RED])[i + 2]);
      }
    }
  });
  return b.mesh('Striped tents');
}

/** A wooden launch below a striped silk envelope. */
export function ferry() {
  const b = new Batch();
  for (const [y, size, c] of [[-0.18, 1.33, '#933d28'], [0.12, 1.46, PAPER], [0.31, 1.55, BLUE], [0.48, 1.59, BRASS]] as const) {
    b.oval([0, y, 0], [size, 0.68, size * 2.6], c, WOOD_Z, undefined, 20);
  }
  b.box([0, 1.36, 0.6], [1.86, 1.25, 2], PAPER, WOOD_X);
  b.box([0, 2.04, 0.6], [2.18, 0.2, 2.37], RED, WOOD_X);
  b.drum([0, 2.53, 1.13], 0.26, 0.9, INK);
  b.drum([0, 2.88, 1.13], 0.3, 0.11, BRASS);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) b.box([0.94 * s, 1.59, i * 0.56], [0.07, 0.57, 0.46], '#285770');
    for (const t of sides) {
      b.pole([s * 1.09, 0.73, t * 1.81], [s * 1.99, 5, t * 2.41], 0.044, WOOD);
      b.oval([s * 1.3, 0.74, t * 1.35], [0.21, 0.23, 0.23], INK);
    }
    b.rim([s * 1.15, 1.37, 0.64], 0.36, 0.11, RED, [0, Math.PI / 2, 0]);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    b.shape(new THREE.SphereGeometry(1, 3, 12, a, TAU / 16), [0, 5.98, 0], i % 2 ? PAPER : i % 4 ? RED : '#ea4934', CANVAS, [2.56, 5.2, 2.56], [Math.PI / 2, 0, 0]);
  }
  for (const s of sides) {
    b.rim([0, 5.98, s * 2.62], 2.21, 0.07, BRASS, undefined, 36);
    b.oval([0, 5.98, s * 5.04], [0.71, 0.71, 0.34], BRASS);
    b.oval([0, 5.98 + s * 1.3, 4.33], [0.14, 1.24, 0.91], TEAL, undefined, [s * 0.5, 0, 0]);
  }
  b.at([0.4, 2.14, -0.24], -1, () => gull(b, true));
  const mesh = b.mesh('Sky ferry', !PLAIN);
  mesh.position.set(5.35, 0, 20.25);
  return mesh;
}

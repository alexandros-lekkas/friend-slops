/** Low, finely divided fronds and patches of clover beside the worn earth. */
import * as THREE from 'three';
import type { Clay, P3 } from '../render/clay';
import { land } from './layout';
import { bow, bundle, leaf, oval, spun } from '../render/leaf';
import { FOLIAGE, LIVING, SMOOTH, WOOD_X } from '../render/patterns';
import { PLAIN } from '../render/surface';

const { sin, cos } = Math;

export function bracken() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (PLAIN ? 4 : 5); i++) {
    const a = i * 2.4, h = 0.75 + i * 0.094;
    parts.push(leaf(bow(a, 1.04 - i * 0.075, h * 0.72, h * 0.34), oval(0.152), i % 2 ? '#49682b' : '#385424',
      { splits: PLAIN ? 4 : 6, deep: 0.95, sweep: 0.52, fold: 0.36, root: 0.48, tip: '#a4be46' }));
  }
  return bundle(parts);
}

export function blossom() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const x = 0.26 * cos(i * 2.4), z = 0.29 * sin(i * 2.4), y = 0.29 + 0.08 * i;
    parts.push(spun([[0.016, -0.07, '#42552b'], [0.009, y, '#a2a034']], FOLIAGE, 3, [x, 0, z]));
    for (let j = 0; j < 5; j++) {
      const a = j * 1.257, dx = 0.101 * cos(a), dz = 0.101 * sin(a);
      parts.push(leaf([[x, y, z], [x + dx, y + 0.054 + dz * 0.39, z + dz]], oval(0.058), i === 1 ? '#e49914' : '#e2dcc5',
        { root: 0.94, rows: 2, shoulder: 0.028, fold: 0.12, sway: [0.02, 0.07] }));
    }
    parts.push(spun([[0.047, y, '#f89928'], [0.031, y + 0.041, '#ffd63d'], [0, y + 0.048, '#f6c43e']], SMOOTH, 5, [x, 0, z]));
    for (let j = 0; j < 3; j++) parts.push(leaf(bow(j * 2.09 + i, 0.21, 0.16, 0.034, [x, 0, z]), oval(0.11), '#789533', { rows: 2, shoulder: 0.079, tip: '#9eae46', sway: [0, 0.13] }));
  }
  return bundle(parts);
}

/** One storm-felled oak above the skiff. Its hollow, split end faces up the beach. */
export function deadfall(c: Clay) {
  c.at([-3.56, 0.77, 11.45], [0, -0.24, 0.02], () => {
    const end = (a: number) => 1.03 + 0.035 * sin(a * 7) + 0.021 * cos(a * 13);
    const shell = (u: number, x: number, radius: number): P3 => {
      const a = u * Math.PI * 2;
      const r = radius * (1 + 0.034 * cos(8 * a + x) + 0.027 * sin(13 * a));
      return [x, r * cos(a), r * sin(a)];
    };
    c.sheet((u, v) => shell(u, (1 - v) * -1.32 + v * end(u * Math.PI * 2), 0.46 - 0.087 * v), 32, 6,
      { color: '#765036', pattern: WOOD_X, round: true, light: (u) => 0.83 + 0.17 * cos(u * 57) });
    c.sheet((u, v) => shell(u, end(u * Math.PI * 2), 0.373 - v * 0.126), 32, 2,
      { color: '#b98351', pattern: WOOD_X, round: true, flip: true });
    c.sheet((u, v) => shell(u, end(u * Math.PI * 2) - v * 1.12, 0.247 - 0.24 * v), 32, 3,
      { color: '#45271a', round: true, light: (_, v) => 0.75 - 0.73 * v });
    c.tube([[-0.58, 0.14, 0.29], [-0.74, 0.45, 0.44], [-0.81, 0.67, 0.39]], (t) => 0.18 - 0.11 * t, { color: '#74442b', pattern: LIVING });
    for (let i = 0; i < 8; i++) {
      const t = i * 0.23 - 0.98;
      c.blob([t, 0.36 - 0.06 * t, 0.19 + 0.064 * sin(i)], [0.26, 0.093, 0.17], { color: '#819135', fine: 6 });
    }
    for (let i = 0; i < 6; i++) {
      const u = 0.12 + i * 0.041;
      c.tube([shell(u, -1.17, 0.45), shell(u + 0.02, -0.31, 0.423), shell(u, 0.91, 0.381)], 0.027,
        { color: i % 2 ? '#67402b' : '#865938', sides: 4, steps: 5, pattern: WOOD_X });
    }
    c.moss([-1, 0.42, 0.015], [0.87, 0.37, 0.012], 0.14, 0.09);
    c.moss([-0.5, 0.3, 0.28], [0.51, 0.29, 0.27], 0.14);
  });
  for (const [x, z] of [[1.99, 11.77], [-2.57, 8.53], [-2.27, 11.8], [3.71, 2.61]]) {
    c.at([x, land(x, z), z], x, () => {
      for (let j = 0; j < 3; j++) {
        const a = 2.41 * j, u = 0.18 * cos(a), v = 0.21 * sin(a), h = 0.11 + 0.05 * j;
        c.lathe([u, h, v], [[0.003, -0.11], [0.079, -0.03], [0.092, 0.036], [0.05, 0.066], [0, 0.071]], 8, { color: '#cb3122', pattern: SMOOTH });
        c.blob([u, h + 0.064, v], [0.082, 0.025, 0.078], { color: '#53832a', fine: 5 });
        c.tube([[u, h + 0.08, v], [0, h + 0.16, 0], [0, 0, 0]], 0.01, { color: '#659537', steps: 2, sides: 3 });
      }
    });
  }
}

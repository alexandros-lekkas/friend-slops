/** Low, finely divided fronds and patches of clover beside the worn earth. */
import * as THREE from 'three';
import { bow, bundle, leaf, oval, spun } from '../render/leaf';
import { FOLIAGE, SMOOTH } from '../render/patterns';
import { PLAIN } from '../render/surface';

const { sin, cos } = Math;

export function bracken() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (PLAIN ? 5 : 8); i++) {
    const a = i * 2.4, h = 0.63 + i * 0.074;
    parts.push(leaf(bow(a, 1.3 - i * 0.085, h, h * 0.48), oval(0.18), i % 2 ? '#49682b' : '#385424',
      { splits: PLAIN ? 6 : 11, deep: 0.89, sweep: 0.96, fold: 0.36, root: 0.48, tip: '#a4be46' }));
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

import { expect, it } from 'vitest';
import { boxAt, nextBox } from './boxat';

const rows = [{ x: 0, z: 0.5, w: 2, d: 0.3 }, { x: 0, z: 0.1, w: 1.6, d: 0.2 }];
const halves = [{ x: 0.7, z: 0, w: 1.2, d: 0.3 }, { x: -0.7, z: 0, w: 1.2, d: 0.3 }];

it('finds the box under a finger, with a little room round it', () => {
  expect([[0.9, 0.6], [0, 0.12], [1.03, 0.5], [0, 0.23], [0, 0.32]].map(([x, z]) => boxAt(rows, x, z))).toEqual([0, 1, 0, 1, 0]);
  expect([[1.2, 0.5], [0, -0.3], [0, 0.9]].map(([x, z]) => boxAt(rows, x, z))).toEqual([-1, -1, -1]);
});

it('goes to the box an arrow points at, and stays with the others', () => {
  expect([nextBox(rows, -1, 'ArrowUp'), nextBox(rows, -1, 'ArrowDown'), nextBox(halves, -1, 'ArrowLeft'), nextBox(halves, -1, 'ArrowRight')]).toEqual([1, 0, 1, 0]);
  expect(['ArrowUp', 'ArrowDown', 'ArrowLeft'].map((k) => nextBox(rows, 0, k))).toEqual([1, 0, 0]);
  expect(['ArrowLeft', 'ArrowRight', 'ArrowUp'].map((k) => nextBox(halves, 0, k))).toEqual([1, 0, 0]);
});

/** Two names never lie on one another: friends in a row on the pier. */
import { expect, it } from 'vitest';
import { apart, oneName, type NameBox } from '../src/render/onename';

const at = (id: number, x: number, y: number, far: number): NameBox => ({ id, x, y, w: 80, h: 12, far });

it('of names on one spot only the nearest stays', () => {
  const row = [at(1, 640, 300, 9), at(2, 645, 304, 5), at(3, 640, 298, 7)];
  const gone = new Set<number>();
  oneName(row, gone);
  expect([...gone].sort()).toEqual([1, 3]);
});

it('names beside or above each other all stay', () => {
  const gone = new Set<number>();
  oneName([at(1, 400, 300, 5), at(2, 580, 300, 6), at(3, 400, 330, 7)], gone);
  expect(gone.size).toBe(0);
});

it('does not flicker while people sway, and comes back once there is room', () => {
  const gone = new Set<number>();
  oneName([at(1, 640, 300, 5), at(2, 640, 304, 7)], gone);
  let turns = 0;
  for (let i = 0; i < 60; i++) {
    const was = gone.has(2);
    // Round the very edge at which it had to go.
    oneName([at(1, 640, 300, 5), at(2, 640, 316 + Math.sin(i) * 2, 7)], gone);
    turns += +(was !== gone.has(2));
  }
  expect(turns).toBe(0);
  oneName([at(1, 640, 300, 5), at(2, 640, 335, 7)], gone);
  expect(gone.size).toBe(0);
  // Who has no name on screen any more is forgotten.
  gone.add(4);
  oneName([], gone);
  expect(gone.size).toBe(0);
});

const hangs = (names: NameBox[]) => Object.fromEntries(names.map((n) => [n.id, n.y]));

it('on the plaza the one behind rises a row, and comes down once there is room', () => {
  const rows = new Map<number, number>();
  expect(hangs(apart([], [at(1, 400, 300, 5), at(2, 500, 300, 6)], rows))).toEqual({ 1: 300, 2: 271 });
  // Not at the very edge, or it would hop while they sway.
  expect(hangs(apart([], [at(1, 400, 300, 5), at(2, 563, 300, 6)], rows))).toEqual({ 1: 300, 2: 271 });
  expect(hangs(apart([], [at(1, 400, 300, 5), at(2, 570, 300, 6)], rows))).toEqual({ 1: 300, 2: 300 });
});

it('no name lies on a button or on what Slop says, nor over the top of the screen', () => {
  const rows = new Map<number, number>();
  const bubble = { x: 400, y: 300, w: 60, h: 20 };
  expect(hangs(apart([bubble], [at(1, 420, 300, 5)], rows))).toEqual({ 1: 242 });
  expect(apart([{ ...bubble, h: 90 }], [at(1, 420, 300, 5)], rows)).toEqual([]);
  expect(apart([{ ...bubble, y: 30 }], [at(2, 420, 30, 5)], rows)).toEqual([]);
  expect(hangs(apart([], [at(1, 420, 300, 5)], rows))).toEqual({ 1: 300 });
});

import { expect, it } from 'vitest';
import { TILES } from './rules';
import { across, step, tileAt, up } from './touch';

it('finds every tile where it is drawn, and nothing beside the board', () => {
  for (let i = 0; i < TILES; i++) {
    for (const [x, y] of [[0, 0], [0.09, 0.07], [-0.09, -0.07]]) expect(tileAt(across(i) + x, up(i) + y)).toBe(i);
  }
  expect([tileAt(0.6, up(0)), tileAt(-0.6, up(0)), tileAt(0, up(0) + 0.2), tileAt(0, up(24) - 0.2)]).toEqual([-1, -1, -1, -1]);
});

it('walks over the board with the arrow keys and stays on it', () => {
  expect(step(-1, 'ArrowUp')).toBe(12);
  expect([step(12, 'ArrowUp'), step(12, 'ArrowDown'), step(12, 'ArrowLeft'), step(12, 'ArrowRight')]).toEqual([7, 17, 11, 13]);
  expect([step(0, 'ArrowUp'), step(0, 'ArrowLeft'), step(24, 'ArrowDown'), step(24, 'ArrowRight')]).toEqual([0, 0, 24, 24]);
});

import { expect, it } from 'vitest';
import { CELLS, LONG, SPOTS, WIDE, next, nameOf, pickAt } from './layout';
import { BETS, COLUMN, DOZEN, LINES, RED } from './rules';

it('finds every bet where its chip lies', () => {
  SPOTS.forEach(([u, v], pick) => expect(pickAt(u, v), `${BETS[pick]}`).toBe(pick));
  expect(new Set(SPOTS.map(String)).size).toBe(BETS.length);
});
it('lets a thumb land off-centre without losing the splits or corners', () => {
  for (const [pick, [u, v]] of SPOTS.entries()) expect(pickAt(u, v, true)).toBe(pick);
  for (let pick = 1; pick <= 36; pick++) {
    const [u, v] = SPOTS[pick];
    for (const dy of [-0.3, 0.3]) for (const dx of [-0.3, 0.3]) {
      expect(pickAt(u + dx, v + dy, true)).toBe(pick);
    }
  }
  expect(pickAt(2.2, 0.5)).toBe(pickAt(2, 0.5));
  expect(pickAt(2.2, 0.5, true)).toBe(6);
});
it('puts a chip on a line between exactly the numbers it covers', () => {
  SPOTS.slice(LINES).forEach(([u, v], i) => {
    for (const n of BETS[LINES + i]) {
      const c = CELLS[n], far = Math.max(c.u - u, u - c.u - c.w, c.v - v, v - c.v - c.h);
      expect(far, `${BETS[LINES + i]}`).toBeLessThanOrEqual(BETS[LINES + i].length > 2 ? 2 : 0);
    }
  });
});
it('has no dead spot on the felt, and the middle of a number is that number', () => {
  for (let u = 0.02; u < LONG; u += 0.05) for (let v = 0.02; v < WIDE; v += 0.05) {
    const empty = v > 3 && (u < 1 || u > 13);
    if (!empty) expect(pickAt(u, v), `${u} ${v}`).toBeGreaterThanOrEqual(0);
  }
  for (let n = 1; n <= 36; n++) for (const [a, b] of [[0.3, 0.3], [0.7, 0.7], [0.5, 0.5]]) expect(pickAt(CELLS[n].u + a, CELLS[n].v + b)).toBe(n);
  expect(pickAt(-1, 1)).toBe(-1);
});
it('reaches every bet with the arrow keys', () => {
  const seen = new Set([17]), todo = [17];
  while (todo.length) for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const to = next(todo[0], du, dv);
    if (!seen.has(to)) { seen.add(to); todo.push(to); }
    if (dv < 0) todo.shift();
  }
  expect(seen.size).toBe(BETS.length);
});
it('names a bet by its numbers', () => {
  expect([17, RED, DOZEN + 2, COLUMN].map(nameOf)).toEqual(['17', 'Red', '25-36', '1st col']);
  expect(nameOf(pickAt(2, 0.5))).toBe('3 6');
  expect(nameOf(pickAt(1.5, 3))).toBe('1-3');
  expect(nameOf(pickAt(2, 3))).toBe('1-6');
});

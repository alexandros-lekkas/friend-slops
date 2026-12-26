import { expect, it } from 'vitest';
import { ballAt, pocketAt, wheelAt } from './ball';
import { FALL, ROLL, SPIN } from './rules';

const off = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

it('lies still in the pocket of its number, whenever it was thrown', () => {
  for (const since of [0, 3.3, 1234.56]) for (let n = 0; n <= 36; n++) for (const t of [ROLL + FALL, SPIN, SPIN + 3]) {
    const b = ballAt(since, n, since + t);
    expect(off(b.a - wheelAt(since + t), pocketAt(n))).toBeLessThan(1e-6);
    expect(b).toMatchObject({ up: 0, fall: 1 });
    expect(b.r).toBeCloseTo(0.495);
  }
});
it('never jumps or speeds up on its way', () => {
  for (const since of [0, 7.7]) for (let n = 0; n <= 36; n++) {
    let before = ballAt(since, n, since), step = Infinity;
    for (let t = 1 / 60; t < SPIN; t += 1 / 60) {
      const now = ballAt(since, n, since + t), turned = off(now.a - wheelAt(since + t), before.a - wheelAt(since + t - 1 / 60));
      // One check by hand: expect() for every picture takes seconds.
      if (turned > step + 1e-6 || Math.abs(now.r - before.r) >= 0.02 || Math.abs(now.up - before.up) >= 0.05 || now.knocks < before.knocks) expect.fail(`${n} at ${t}: ${JSON.stringify([before, now, step, turned])}`);
      [before, step] = [now, turned];
    }
    expect(before.knocks).toBeGreaterThan(8);
  }
});
it('goes on quietly when the number reaches a friend a moment late', () => {
  for (let n = 0; n <= 36; n++) {
    const t = ROLL + 0.12;
    expect(off(ballAt(5, undefined, 5 + t).a, ballAt(5, n, 5 + t).a)).toBeLessThan(0.06);
  }
});

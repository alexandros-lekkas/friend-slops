import { expect, it } from 'vitest';
import * as THREE from 'three';
import { HITS, LATE, SIZE, Throw, faces, standing } from './dice';
import { CRAPS_ROLL } from './rules';

const pairs = Array.from({ length: 36 }, (_, i) => [1 + (i % 6), 1 + Math.floor(i / 6)]);
const hand = new THREE.Vector2(1.4, 0.6);
/** Which number is on top. */
const top = (q: THREE.Quaternion) => 1 + faces.map(([x, z]) => new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(x, 0, z)).applyQuaternion(q).y).reduce((best, y, i, all) => (y > all[best] ? i : best), 0);

it('comes to rest in time, flat, with the rolled numbers on top', () => {
  expect(HITS[4] + LATE).toBeLessThan(CRAPS_ROLL);
  for (const roll of pairs) for (const i of [0, 1]) {
    const { at, q } = new Throw(i, roll, hand).rest;
    expect(top(q)).toBe(roll[i]);
    expect(standing(q)).toBeCloseTo(SIZE / 2, 5);
    expect(at.y).toBeCloseTo(SIZE / 2, 5);
  }
});

it.each([[1.4, 0.6], [-1.4, 0.6], [0, -0.65], [-1, -0.65], [1, -0.65]])('never jumps, sinks or crosses the wall or the other die from (%s, %s)', (x, z) => {
  const hand = new THREE.Vector2(x, z);
  for (const roll of pairs) {
    const both = [0, 1].map((i) => new Throw(i, roll, hand));
    let last = both.map((d) => d.at(0, both[0].rest));
    for (let t = 0.01; t < CRAPS_ROLL; t += 0.01) {
      const now = both.map((d) => d.at(t, both[0].rest));
      now.forEach(({ at, q }, i) => {
        if (t > 0.19 + LATE) {
          expect(at.distanceTo(last[i].at)).toBeLessThan(0.075);
          expect(at.y).toBeGreaterThan(standing(q) - 1e-6);
          expect(at.z).toBeGreaterThan(-0.71 + SIZE / 2 - 1e-6);
        }
      });
      if (t > 0.3) expect(now[0].at.distanceTo(now[1].at)).toBeGreaterThan(SIZE);
      last = now;
    }
  }
});

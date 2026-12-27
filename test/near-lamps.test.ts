import { expect, test } from 'vitest';
import { NearLamps } from '../src/render/near-lamps';

test('mist keeps the same six lamps and fade distance as a full stable sort when the camera moves', () => {
  const near = new NearLamps();
  const lamps = Array.from({ length: 32 }, (_, i) => ({ x: (i * 13) % 31, y: 2, z: 0 }));
  const sparks = [1, 2, 8, 3].map((power) => ({ x: 1, y: 2, z: 0, power, color: power === 3 }));
  for (const x of [1, 100, -75, 12]) for (const hunts of [false, true]) {
    const camera = { x, y: 2, z: 0 };
    near.pick(camera, lamps, sparks, hunts);
    const all = [...lamps.map((p) => ({ ...p, power: 14 })), ...sparks.filter((s) => !hunts && !s.color && s.power < 8)];
    const expected = all.map(({ x, y, z, power }) => ({ x, y, z, power, d: Math.abs(x - camera.x) }))
      .filter((p) => p.d < 75).sort((a, b) => a.d - b.d).slice(0, 7);
    expect(near.list.filter((p) => p.d < 75)).toEqual(expected);
  }
});

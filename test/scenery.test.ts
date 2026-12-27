import { expect, test } from 'vitest';
import { barrel, bench, crate, glass, join, lamp, metal, roof, rope, snow, stairs, table, tiles, wall, water, windowFrame } from '../src/render/kit';
import { cliff, meadow } from '../src/render/plants';
import { GLASS, GLOW, METAL, SNOW, TILES, WATER } from '../src/render/patterns';

test('scenery batches with the island plants and preserves its surface numbers', () => {
  const scene = join([wall(4, 3), wall(4, 3, 'brick'), wall(4, 3, 'planks'), windowFrame(), roof(5, 4),
    stairs(2, 4), bench(), table(), barrel(), crate(), lamp(), rope([0, 1, 0], [2, 1, 0]),
    glass(1, 1), metal(1, 1, 1), tiles(3, 3), snow(2, 2), water(20, 10), cliff(), meadow(3, 3)]);
  const { position, normal, color } = scene.attributes;
  expect(color.itemSize).toBe(4);
  expect(color.count).toBe(position.count);
  const patterns = new Set<number>();
  for (let i = 0; i < position.count; i++) patterns.add(color.getW(i));
  for (const kind of [GLASS, GLOW, METAL, SNOW, TILES, WATER]) expect(patterns.has(kind)).toBe(true);
  for (const a of [position, normal, color]) expect(a.array.every(Number.isFinite)).toBe(true);
  expect(position.count / 3).toBeLessThan(30000);
});

test('stairs end at the landing and water sits on the waterline', () => {
  const steps = stairs(2, 4, 0.2);
  steps.computeBoundingBox();
  expect(steps.boundingBox!.max.y).toBeCloseTo(0.8);
  expect(steps.boundingBox!.min.y).toBeCloseTo(0);
  const pond = water(10, 10);
  pond.computeBoundingBox();
  expect(pond.boundingBox!.max.y).toBeCloseTo(0);
});

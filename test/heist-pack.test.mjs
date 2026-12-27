import { expect, it } from 'vitest';
import { packs } from '../tools/packs.mjs';

it('keeps the museum entrance and its style in its own offline pack', () => {
  const files = ['index.html', 'assets/entrance-hash.js', 'assets/entrance-hash.css'];
  const owners = new Map(files.slice(1).map(file => [file, 'heist']));
  const result = packs(files, new Map(), file => Buffer.from(file), owners);
  expect(result.groups.heist).toEqual(files.slice(1).map(file => '/' + file).sort());
  expect(result.groups['broke-by-midnight']).toEqual([]);
});

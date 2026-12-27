import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { castLimit, firstLimit, games, packs, roomVersion, sizeCheck } from '../tools/packs.mjs';
import { fastEnough } from '../src/games/load';

it('keeps the room version on index and changes it for both a lazy game and its art', async () => {
  const root = mkdtempSync(join(tmpdir(), 'room-'));
  try {
    mkdirSync(join(root, 'src'));
    mkdirSync(join(root, 'public'));
    writeFileSync(join(root, 'index.html'), '<script type="module" src="/src/main.js"></script>');
    writeFileSync(join(root, 'src/main.js'), "window.game = () => import('./game.js')");
    const entry = async (code, picture) => {
      writeFileSync(join(root, 'src/game.js'), 'export default ' + code);
      writeFileSync(join(root, 'public/art.webp'), picture);
      const { output } = await build({ configFile: false, root, logLevel: 'silent', plugins: [roomVersion(root)], build: { write: false } });
      const name = output.find((chunk) => chunk.isEntry).fileName;
      expect(name).toMatch(/^assets\/index-[\w-]+\.js$/);
      return name;
    };
    const first = await entry(1, 'old');
    const second = await entry(2, 'old');
    expect(first).not.toBe(second);
    expect(second).not.toBe(await entry(2, 'new'));
    expect(first).toBe(await entry(1, 'old'));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

it('charges static dependencies to the page, keeps versioned packs independent and enforces every budget', () => {
  const graph = new Map([['assets/index-1.js', ['assets/session-1.js']]]);
  const split = (image) => packs(['index.html', 'assets/index-1.js', 'assets/plaza-1.js', 'assets/session-1.js', 'art/house.webp'], graph,
    (file) => Buffer.from(file === 'art/house.webp' ? image : file));
  const a = split('one'), b = split('two');
  expect(a.groups.page).toContain('/assets/session-1.js');
  expect(a.versions.page).toBe(b.versions.page);
  expect(a.versions.plaza).toBe(b.versions.plaza);
  expect(a.versions['hungry-totem']).not.toBe(b.versions['hungry-totem']);
  expect(() => sizeCheck('first', firstLimit + 1, firstLimit)).toThrow(/limit/);
  for (const [id, { limit }] of Object.entries(games)) expect(() => sizeCheck(id, limit + 1, limit)).toThrow(/limit/);
});

it('does not speculate on slow, unknown or metered connections', () => {
  const fast = { effectiveType: '4g', rtt: 20, downlink: 10 };
  expect(fastEnough(fast)).toBe(true);
  for (const line of [undefined, { ...fast, saveData: true }, { ...fast, downlink: 1.6 }, { ...fast, rtt: 150 }, { ...fast, effectiveType: '3g' }]) expect(fastEnough(line)).toBe(false);
});

it('counts one outfit on the plaza, and all the shared outfits for offline games', () => {
  const names = ['plaza', 'island', 'daytrack', 'dayopen'].map((cut) => 'assets/' + cut + '-v1.bin');
  const split = (size) => packs([...names, 'assets/person2-a.bin'], new Map(),
    (file) => Buffer.alloc(file.includes('daytrack') ? size : 50));
  const { groups, sizes, first } = split(200);
  expect(groups.people).toEqual(expect.arrayContaining(names.map((f) => '/' + f)));
  expect(sizes.people).toBe(400);
  expect(first).toBe(250);
  expect(() => split(castLimit)).toThrow(/Whole shared cast/);
  expect(() => split(firstLimit)).toThrow(/First page/);
});

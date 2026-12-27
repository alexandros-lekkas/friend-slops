import { globSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gameFiles, gameLimit, games, listed, packs } from '../tools/packs.mjs';
import { gamesAt, GATES } from '../src/games/load';

it('keeps the light maps, uniforms, head variants and entrance behind the casino gate', () => {
  const owner = (asset) => Object.entries(packs(['assets/' + asset], new Map(), () => Buffer.from(''),
    new Map([['broke-by-midnight', new Set(['assets/entrance-hash.js'])]])).groups).find(([, files]) => files.length)?.[0];
  const gate = 'broke-by-midnight';
  expect(GATES.find((g) => g.game === gate)?.load).toBeTypeOf('function');
  const models = globSync('src/people/{casino,staff,guest,personHouse,personBare}*.bin');
  expect(models.length).toBeGreaterThan(0);
  for (const model of models) expect(owner(model.slice(11, -4) + '-hash.bin'), model).toBe(gate);
  for (const file of ['entrance-hash.js', 'air-hash.webp', 'floor-hash.webp']) expect(owner(file), file).toBe(gate);
  for (const file of ['index-hash.js', 'person8-hash.bin', 'plaza-hash.bin', 'island-hash.bin']) expect(owner(file), file).not.toBe(gate);
});

it('knows every game by its one line, in the order of the rooms', () => {
  expect(listed().map((g) => g.name)).toEqual(GATES.map((g) => g.game));
  expect(Object.keys(gamesAt)).toEqual(GATES.map((g) => g.game));
  expect(new Set(GATES.map((g) => g.game)).size).toBe(GATES.length);
  expect(Object.keys(games).slice(0, 2)).toEqual(['hungry-totem', 'broke-by-midnight']);
  for (const load of Object.values(gamesAt)) expect(load).toBeTypeOf('function');
  const list = (line) => () => listed(`const GAMES = [\n${line}\n] as const`);
  expect(list("  { game: 'race', load: () => import('./race/entrance') },\n  // Append")()).toEqual([{ name: 'race', code: 'src/games/race/entrance', model: undefined }]);
  expect(list("  { game: 'race',")).toThrow(/one line/);
  expect(list("  { game: 'people', load: () => import('./race/entrance') },")).toThrow(/something else/);
});

it('gives each game what only it needs, whatever its files are called, and shares what two need', () => {
  const chunk = (fileName, imports = [], dynamicImports = [], more = {}) => ({ type: 'chunk', fileName, imports, dynamicImports, ...more });
  const src = (name) => ({ facadeModuleId: '/repo/src/games/' + name + '.ts' });
  const bundle = Object.fromEntries([
    chunk('assets/index-1.js', ['assets/shared-1.js'], ['assets/gate-1.js', 'assets/gate-2.js', 'assets/entrance-1.js', 'assets/start-2.js', 'assets/rapier-1.js'], { isEntry: true }),
    chunk('assets/gate-1.js', [], [], src('race/gate')), chunk('assets/gate-2.js', [], [], src('boats/gate')),
    chunk('assets/entrance-1.js', ['assets/kit-1.js', 'assets/shared-1.js'], ['assets/effects-1.js'],
      { ...src('race/entrance'), viteMetadata: { importedCss: ['assets/entrance-1.css'], importedAssets: ['assets/track-1.webp'] } }),
    chunk('assets/start-2.js', ['assets/kit-1.js', 'assets/rapier-1.js', 'assets/index-1.js'], [], src('boats/start')),
    chunk('assets/kit-1.js'), chunk('assets/effects-1.js'),
    chunk('assets/shared-1.js', [], [], { viteMetadata: { importedAssets: ['assets/junkman-1.bin'] } }),
    chunk('assets/rapier-1.js', [], [], { viteMetadata: { importedAssets: ['assets/physics-1.wasm'] } }),
    { type: 'asset', fileName: 'assets/race-1.webp', originalFileNames: ['src/games/gates/race.webp'] },
  ].map((file) => [file.fileName, file]));
  const list = [{ name: 'race', code: 'src/games/race/entrance', model: 'src/games/race/gate' }, { name: 'boats', code: 'src/games/boats/start', model: 'src/games/boats/gate' }];
  const files = [...Object.keys(bundle), 'assets/entrance-1.css', 'assets/track-1.webp', 'assets/junkman-1.bin', 'assets/physics-1.wasm'];
  const imports = new Map(Object.values(bundle).map((c) => [c.fileName, c.imports ?? []]));
  const { groups } = packs(files, imports, (file) => Buffer.from(file), gameFiles(bundle, list));
  const named = (...names) => names.map((name) => '/assets/' + name).sort();
  expect(groups.page).toEqual(named('index-1.js', 'shared-1.js'));
  expect(groups.race).toEqual(named('gate-1.js', 'entrance-1.js', 'entrance-1.css', 'effects-1.js', 'kit-1.js', 'race-1.webp', 'track-1.webp'));
  expect(groups.boats).toEqual(named('gate-2.js', 'start-2.js', 'kit-1.js', 'rapier-1.js', 'physics-1.wasm'));
  expect(groups['hungry-totem']).toEqual(named('junkman-1.bin', 'physics-1.wasm', 'rapier-1.js'));
  expect(groups['broke-by-midnight']).toEqual([]);
  const heavy = (file) => file === 'assets/track-1.webp' ? Buffer.alloc(gameLimit) : Buffer.from(file);
  expect(() => packs(files, imports, heavy, gameFiles(bundle, list))).toThrow(/^race is/);
  bundle['assets/index-1.js'].moduleIds = ['/repo/src/games/boats/start.ts'];
  delete bundle['assets/start-2.js'];
  expect(() => gameFiles(bundle, list)).toThrow(/everybody downloads/);
});

import { globSync } from 'node:fs';
import { expect, it } from 'vitest';
import { games, gateFiles } from '../tools/packs.mjs';
import { GATES } from '../src/games/load';

it('keeps the light maps, uniforms, head variants and entrance behind the casino gate', () => {
  const owner = (asset) => Object.keys(games).find((game) => games[game].files.some((pattern) => pattern.test('assets/' + asset)));
  const gate = 'broke-by-midnight';
  expect(GATES.find((g) => g.game === gate)?.load).toBeTypeOf('function');
  const models = globSync('src/people/{casino,staff,guest,personHouse,personBare}*.bin');
  expect(models.length).toBeGreaterThan(0);
  for (const model of models) expect(owner(model.slice(11, -4) + '-hash.bin'), model).toBe(gate);
  for (const file of ['entrance-hash.js', 'air-hash.webp', 'floor-hash.webp']) expect(owner(file), file).toBe(gate);
  for (const file of ['index-hash.js', 'person8-hash.bin', 'plaza-hash.bin', 'island-hash.bin']) expect(owner(file), file).not.toBe(gate);
});

it('discovers a new gate’s private dependencies while keeping the model and shared code offline', () => {
  const chunk = (imports = [], dynamicImports = []) => ({ type: 'chunk', imports, dynamicImports });
  const files = gateFiles({
    page: { ...chunk(['shared'], ['model', 'race']), isEntry: true, fileName: 'page' },
    race: { ...chunk(['bridge', 'model', 'shared'], ['effects']), facadeModuleId: '/repo/src/games/race/entrance.ts',
      viteMetadata: { importedCss: ['race.css'], importedAssets: ['race.webp', 'banner.webp'] } },
    bridge: chunk(['shared']), shared: chunk(), effects: chunk(),
    model: { ...chunk(), viteMetadata: { importedAssets: ['banner.webp'] } },
  });
  expect([...files].sort()).toEqual(['bridge', 'effects', 'race', 'race.css', 'race.webp']);
});

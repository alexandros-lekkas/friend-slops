/**
 * Takes the packed models, the ground and what the original build worked out about the world over from a finished build of Athens Racing.
 * They change only when its course, its models or the code that builds its world do.
 *   (in its checkout) npm --prefix game run build
 *   node tools/athens-racing/bring.mjs <its checkout>/game/dist/index.html
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const page = readFileSync(process.argv[2], 'utf8');
const out = new URL('../../src/games/athens-racing/race/Packed/', import.meta.url);
mkdirSync(out, { recursive: true });
const NAMES = { 'model-0': 'road', 'model-1': 'car', 'model-2': 'hands', 'model-3': 'boats', 'model-4': 'wheels', 'late-Terrain': 'terrain', tyre: 'tyre', bakes: 'bakes' };
for (const [id, name] of Object.entries(NAMES)) {
  const found = new RegExp(`<script type="application/octet-stream" id="${id}">([^<]+)</script>`).exec(page);
  if (!found) throw new Error(`No ${id} in that page`);
  writeFileSync(new URL(`${name}.bin`, out), Buffer.from(found[1], 'base64'));
}
const told = (name) => JSON.parse(new RegExp(`window\\.${name}=(.+?);(?:window\\.|</script>)`).exec(page)[1]);
writeFileSync(new URL('packed.json', out), JSON.stringify({ models: told('models'), bakes: told('bakes'), late: told('late') }, null, 1) + '\n');

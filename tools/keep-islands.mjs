/**
 * Test files are processes of their own, and between them they built 500 different islands 1600 times: a quarter of the suite.
 * An island hangs only on its number and size, so in one run each is built once, by the game's own code, and read again by whoever
 * needs it next. This adds the reading and writing to island.ts for tests only. The game knows nothing of it, and nothing is kept
 * from one run to another. A file that has to see one built says `fresh.islands = true` on `globalThis` (test/same.test.ts).
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** What a file remembers at its top. Of island.ts that is the island, but for how far the building has come. */
export const lets = (code) => [...code.matchAll(/^(?:export )?let (\w+)/gm)].map((m) => m[1]);
const PROGRESS = ['going', 'whole', 'builds'];
const BUILT = 'for (const _ of making(map, size));';

/** Only a run from start to end keeps them: while somebody works on the island, `vitest` alone builds every one. */
export function keepIslands() {
  if (process.argv.includes('run')) {
    // Told to the test files like this, because vitest remembers what a file was turned into from run to run.
    const dir = process.env.KEPT_ISLANDS = mkdtempSync(join(tmpdir(), 'islands-'));
    process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  }
  return [{
    name: 'keep-islands',
    enforce: 'pre',
    transform(code, id) {
      // The two things that building an island leaves in other files.
      if (id.endsWith('/src/sim/prizes.ts')) return { code: `${code}\nexport const putStands = (all: Prize[]) => void (STANDS = all);\n`, map: null };
      if (!id.endsWith('/src/sim/island.ts')) return;
      if (code.split(BUILT).length !== 2) throw new Error('tools/keep-islands.mjs does not know buildIsland any more');
      const names = lets(code).filter((n) => !PROGRESS.includes(n)).join(', ');
      return { map: null, code: `${code.replace(BUILT, `if (!recall(map, size)) { ${BUILT} keep(map, size); }`)}
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { deserialize, serialize } from 'node:v8';
import { putStands, STANDS as stands_ } from './prizes';
import { CRAGS as crags_ } from './landmarks';
const dir_ = process.env.KEPT_ISLANDS;
const anew = () => !dir_ || (globalThis as any).fresh?.islands;
const at = (map: number, size: number) => dir_ + '/' + map + '-' + size;
/** In one piece, so that what two lists share is still one thing afterwards. */
export const kept = () => ({ ${names} });
export const packed = (): Uint8Array => serialize([kept(), stands_, crags_]);
export function unpack(bytes: Uint8Array): void {
  let stands: any, crags: any;
  [{ ${names} }, stands, crags] = deserialize(bytes);
  putStands(stands);
  crags_.splice(0, Infinity, ...crags);
}
function keep(map: number, size: number): void {
  if (anew()) return;
  // Under another name first: somebody else may be reading.
  const half = at(map, size) + '.' + process.pid;
  writeFileSync(half, packed());
  renameSync(half, at(map, size));
}
function recall(map: number, size: number): boolean {
  if (anew() || !existsSync(at(map, size))) return false;
  whole = false;
  unpack(readFileSync(at(map, size)));
  return (whole = true);
}
` };
    },
  }];
}

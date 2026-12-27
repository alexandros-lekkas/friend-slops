/** Other test files get islands that were built once in this run (tools/keep-islands.mjs). They have to be the very same. */
import { expect, it } from 'vitest';
import * as island from '../src/sim/island';
import { CRAGS } from '../src/sim/landmarks';
import { STANDS } from '../src/sim/prizes';
import { LOCKED, buildIsland, sizeFor } from '../src/sim/island';
// @ts-expect-error Plain JavaScript, read by vitest.config.ts.
import { lets } from '../tools/keep-islands.mjs';

const { kept, packed, unpack } = island as unknown as { kept(): object; packed(): Uint8Array; unpack(bytes: Uint8Array): void };
/** All of it in one row. What was there before is only pointed at, so it shows when two lists no longer share a thing. */
function laidOut(): unknown[] {
  const [row, seen] = [[] as unknown[], new Map<unknown, number>()];
  const lay = (v: unknown): void => {
    if (!v || typeof v !== 'object') return void row.push(v);
    if (seen.has(v)) return void row.push(`as ${seen.get(v)}`);
    seen.set(v, seen.size);
    row.push(v.constructor.name);
    if (ArrayBuffer.isView(v)) for (const n of v as Float32Array) row.push(n);
    else for (const [key, o] of v instanceof Map ? v : v instanceof Set ? [...v].entries() : Object.entries(v)) lay(key), lay(o);
  };
  lay([kept(), STANDS, CRAGS]);
  return row;
}
const same = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

it('an island that was kept is the one that was built, with everything that belongs together', () => {
  Object.assign(globalThis, { fresh: { islands: true } });
  for (const [map, n] of [[3, 5], [89, 3], [2 * LOCKED + 7, 8], [7 * LOCKED + 5, 4]]) {
    buildIsland(map, sizeFor(n));
    const [built, bytes] = [laidOut(), packed().slice()];
    buildIsland(map + 1, sizeFor(n));
    expect(same(laidOut(), built)).toBe(false);
    unpack(bytes);
    expect([island.MAP, island.SIZE]).toEqual([map, sizeFor(n)]);
    expect(same(laidOut(), built), `${map}`).toBe(true);
  }
});

it('no other file it is built with remembers anything of it', () => {
  const files = import.meta.glob<string>('../src/sim/*.ts', { query: '?raw', import: 'default', eager: true });
  const builders = [...files['../src/sim/island.ts'].matchAll(/^import (?!type )[^;]*? from '\.\/([\w-]+)';/gm)].map((m) => m[1]);
  expect(builders).toContain('vaulthouse');
  const remembers = builders.flatMap((name) => {
    const code = files[`../src/sim/${name}.ts`];
    const filled = [...code.matchAll(/^(?:export )?const (\w+)(?:: [^=\n]+)? = (?:\[\]|new (?:Weak)?(?:Map|Set)\b[^\n]*\(\));/gm)].map((m) => m[1]);
    return [...lets(code), ...filled].map((what) => `${name}.${what}`);
  });
  // Something new here, filled while an island is built? Then it has to be kept as well: see tools/keep-islands.mjs.
  expect(remembers.sort()).toEqual(['landmarks.CRAGS', 'prizes.STANDS']);
});

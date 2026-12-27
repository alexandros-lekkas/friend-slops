/** Abort before upload if either direction loses a hashed dependency or changes the original Worker identity. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const [original, next, candidate = '.'] = process.argv.slice(2);
const config = (dir) => JSON.parse(readFileSync(join(dir, 'wrangler.jsonc'), 'utf8')
  .replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
const legacy = config(original), current = config(candidate), moved = current.env.cutover;
assert.equal(legacy.name, 'hungry-totem');
for (const key of ['name', 'routes', 'triggers', 'durable_objects', 'ratelimits']) {
  assert.deepEqual(moved[key], legacy[key], 'Changed ' + key);
}
assert.deepEqual(current.migrations, legacy.migrations);
assert.equal(current.assets.binding, legacy.assets.binding);

const old = join(original, 'dist');
for (const [from, to] of [[old, next], [next, old]]) {
  const page = readFileSync(join(from, 'index.html'), 'utf8');
  const entry = /src="(\/assets\/index-[\w-]+\.js)"/.exec(page)?.[1];
  assert(entry && readFileSync(join(from, entry), 'utf8').includes('hungry-totem.aflekkas.com/15'), 'Missing original discovery application');
  const files = readdirSync(from, { recursive: true }).filter((file) => statSync(join(from, file)).isFile());
  assert(files.length <= 20000, 'Too many files');
  const kept = new Set(JSON.parse(readFileSync(join(from, 'kept.json'), 'utf8')).map(([path]) => path));
  for (const path of files) {
    assert(statSync(join(from, path)).size <= 25 * 1024 ** 2, 'Oversized file ' + path);
    if (!path.startsWith('assets/') || kept.has('/' + path)) continue;
    assert(readFileSync(join(from, path)).equals(readFileSync(join(to, path))), 'Different asset ' + path);
  }
  console.log(files.length, 'files in', from, 'with this release’s hashed assets also in', to);
}

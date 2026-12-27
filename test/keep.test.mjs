/** Pages that are open during a release still find their files (deploy/keep.mjs). */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { choose, keep } from '../deploy/keep.mjs';

const NOW = 1e12, HOUR = 3600_000;
const worker = (...files) => `const FILES = ${JSON.stringify(['/', ...files])};\nself.x = 1;`;
let dir = '';
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  dir = mkdtempSync(join(tmpdir(), 'keep-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'assets/same-1.js'), 'mine');
  writeFileSync(join(dir, 'sw.js'), worker('/assets/same-1.js'));
});
afterEach(() => { rmSync(dir, { recursive: true }); vi.restoreAllMocks(); });
const site = (files) => async (url) => {
  const body = files[url.replace('https://x', '')];
  return new Response(body ?? 'no', { status: body === undefined ? 404 : 200 });
};

it('takes the files of the version before, and those it kept, for a day', async () => {
  const kept = JSON.stringify([['/assets/older-3.js', NOW + HOUR], ['/assets/gone-4.js', NOW - 1]]);
  const files = { '/sw.js': worker('/assets/same-1.js', '/assets/before-2.wasm', '/art/menu.webp'), '/kept.json': kept, '/assets/before-2.wasm': 'before', '/assets/older-3.js': 'older', '/assets/gone-4.js': 'gone', '/assets/same-1.js': 'live' };
  expect(await keep(dir, 'https://x', site(files), NOW)).toBe(2);
  expect(readdirSync(join(dir, 'assets')).sort()).toEqual(['before-2.wasm', 'older-3.js', 'same-1.js']);
  expect(readFileSync(join(dir, 'assets/same-1.js'), 'utf8')).toBe('mine');
  expect(JSON.parse(readFileSync(join(dir, 'kept.json'), 'utf8'))).toEqual([['/assets/before-2.wasm', NOW + 24 * HOUR], ['/assets/older-3.js', NOW + HOUR]]);
});
it('refuses a cutover without the previous page or a deferred chunk, and keeps Ultra too', async () => {
  const files = { '/sw.js': worker('/assets/index-before.js'), '/assets/index-before.js': 'import("./ultra-abc.js")' };
  await expect(keep(dir, 'https://x', site({ '/sw.js': 'oops' }), NOW, true)).rejects.toThrow('entry script');
  await expect(keep(dir, 'https://x', site(files), NOW, true)).rejects.toThrow('Missing assets');
  files['/assets/ultra-abc.js'] = 'hi';
  expect(await keep(dir, 'https://x', site(files), NOW, true)).toBe(2);
});
it('does not expire the lazy file that both builds still need', async () => {
  const shared = 'import("./ultra-abc.js")';
  writeFileSync(join(dir, 'sw.js'), worker('/assets/index-after.js'));
  writeFileSync(join(dir, 'assets/index-after.js'), shared);
  writeFileSync(join(dir, 'assets/ultra-abc.js'), 'mine');
  const files = { '/sw.js': worker('/assets/index-before.js'), '/assets/index-before.js': shared };
  expect(await keep(dir, 'https://x', site(files), NOW, true)).toBe(1);
  expect(JSON.parse(readFileSync(join(dir, 'kept.json'), 'utf8'))[0][0]).toBe('/assets/index-before.js');
});
it('keeps what the page before would fetch only at a gate', async () => {
  writeFileSync(join(dir, 'assets.json'), '["/assets/same-1.js","/assets/floor-same.webp"]');
  const files = { '/sw.js': worker('/assets/index-before.js'), '/assets.json': '["/assets/index-before.js","/assets/entrance-before.js","/assets/floor-same.webp"]', '/assets/index-before.js': 'a', '/assets/entrance-before.js': 'b' };
  expect(await keep(dir, 'https://x', site(files), NOW, true)).toBe(2);
  expect(readFileSync(join(dir, 'assets/entrance-before.js'), 'utf8')).toBe('b');
});
it('goes on without a file it cannot get, and without a list of kept ones', async () => {
  expect(await keep(dir, 'https://x', site({ '/sw.js': worker('/assets/a-1.js', '/assets/b-1.js'), '/assets/b-1.js': 'b' }), NOW)).toBe(1);
});
it('writes nowhere but among the built files', () => {
  expect(choose(['/assets/../sw.js', '/index.html', '/assets/x/y.js', '/assets/..', '//evil/assets/a.js'], [['/assets/../../a.js', NOW + HOUR]], new Set(), NOW)).toEqual([]);
});
it('also keeps a lazy game chunk for a page that has yet to walk to its gate', async () => {
  const packs = { totem: { version: 'one', files: ['/assets/camp-1.js'] } };
  const files = { '/sw.js': worker() + '\nconst PACKS = ' + JSON.stringify(packs) + ';', '/assets/camp-1.js': 'camp' };
  expect(await keep(dir, 'https://x', site(files), NOW)).toBe(1);
  expect(readFileSync(join(dir, 'assets/camp-1.js'), 'utf8')).toBe('camp');
});

it('stages both directions from local builds, including lazy chunks absent from sw.js', async () => {
  const { carryBoth } = await import('../deploy/keep.mjs');
  const previous = join(dir, 'previous');
  mkdirSync(join(previous, 'assets'), { recursive: true });
  writeFileSync(join(previous, 'assets/ultra-old.js'), 'before');
  writeFileSync(join(previous, 'sw.js'), worker('/assets/ultra-old.js'));
  writeFileSync(join(dir, 'assets/plaza-new.js'), 'after');
  for (const [folder, entry] of [[previous, 'index-before.js'], [dir, 'index-after.js']]) {
    writeFileSync(join(folder, 'index.html'), `<script src="/assets/${entry}"></script>`);
    writeFileSync(join(folder, 'assets', entry), 'entry');
    writeFileSync(join(folder, 'sw.js'), worker('/assets/' + entry));
  }
  carryBoth(dir, previous, NOW);
  expect(readFileSync(join(dir, 'assets/ultra-old.js'), 'utf8')).toBe('before');
  expect(readFileSync(join(previous, 'assets/plaza-new.js'), 'utf8')).toBe('after');
  expect(readFileSync(join(previous, 'sw.js'), 'utf8')).toBe(worker('/assets/index-before.js'));
  expect(JSON.parse(readFileSync(join(dir, 'kept.json'), 'utf8'))).toContainEqual(['/assets/ultra-old.js', NOW + 24 * HOUR]);
});

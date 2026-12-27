/**
 * node tools/cutover-check.mjs URL [--dist dist] [--old] [--retry]
 * Read the public site as a browser would. No room or log is posted. Never print a room or TURN credential.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { namedTitle } from './cutover-title.mjs';
import { games } from './packs.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  dist: { type: 'string' }, old: { type: 'boolean' }, baseline: { type: 'boolean' }, retry: { type: 'boolean' },
} });
assert.equal(positionals.length, 1, 'Give the game address, e.g. http://127.0.0.1:8787');
const site = new URL(positionals[0]).origin;
if (values.baseline) assert(!values.old && new URL(site).hostname === '127.0.0.1', 'The pre-cutover baseline is local only');
const name = values.old ? 'Hungry Totem' : 'Friend Slops';
const index = (page) => /src="(\/assets\/index-[\w-]+\.js)"/.exec(page)?.[1];
const hash = () => createHash('sha256');

async function get(path, status = 200, headers = {}) {
  const answer = await fetch(site + path, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(60000), headers });
  assert.equal(answer.status, status, path + ' returned ' + answer.status + ', expected ' + status);
  return answer;
}
const noStore = (r) => assert.match(r.headers.get('cache-control') ?? '', /no-store/);
const safe = (path) => {
  assert(/^\/(?!\/)[\w./-]+(?:\?v=\d+)?$/.test(path) && !path.includes('..') && !path.includes('//'), 'Unexpected asset path');
  return path;
};
async function file(path) {
  // Workers canonicalizes the offline 404 page. Only permit this exact same-site redirect.
  if (path === '/404.html') {
    const redirect = await get(path, 307);
    assert.equal(new URL(redirect.headers.get('location'), site).href, site + '/404');
    const page = await get('/404');
    assert.match(page.headers.get('content-type') ?? '', /text\/html/);
    return Buffer.from(await page.arrayBuffer());
  }
  const r = await get(safe(path));
  const type = r.headers.get('content-type') ?? '';
  assert(!type.includes('text/html'), 'HTML instead of ' + path);
  if (path.endsWith('.js')) assert.match(type, /javascript/);
  if (path.endsWith('.css')) assert.match(type, /text\/css/);
  if (path.endsWith('.wasm')) assert.match(type, /application\/wasm/);
  if (path.startsWith('/assets/')) assert.match(r.headers.get('cache-control') ?? '', /immutable/);
  const bytes = Buffer.from(await r.arrayBuffer());
  assert(bytes.length, 'Empty file ' + path);
  return bytes;
}

async function check() {
  const home = await get('/');
  const page = await home.text(), entry = index(page);
  const title = /<title>([^<]*)<\/title>/.exec(page)?.[1];
  assert(namedTitle(title, name) && entry, 'Wrong game or missing entry script');
  if (values.dist) assert.equal(entry, index(readFileSync(join(values.dist, 'index.html'), 'utf8')), 'Different build');
  for (const [header, rule] of Object.entries({
    'content-type': /text\/html/, 'x-content-type-options': /nosniff/, 'x-frame-options': /DENY/,
    'referrer-policy': /same-origin/, 'cross-origin-opener-policy': /same-origin/,
    'permissions-policy': /camera=\(\)/, 'strict-transport-security': /max-age=\d+/,
  })) assert.match(home.headers.get(header) ?? '', rule, header);
  const policy = home.headers.get('content-security-policy') ?? '';
  for (const part of ["default-src 'none'", "frame-ancestors 'none'", "connect-src 'self' data: blob: wss://", "worker-src 'self' blob:"]) assert(policy.includes(part), 'Missing CSP ' + part);
  for (const [, script] of page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
    assert(policy.includes("'sha256-" + hash().update(script).digest('base64') + "'"), 'Inline script blocked by CSP');
  }

  // Fragments stay in the browser. A room link must still load this exact page without a redirect.
  const invite = '/?test#ABCDE';
  assert.equal(index(await (await get(invite)).text()), entry, 'Invite loads a different page');
  const sw = (await file('/sw.js')).toString();
  if (values.dist) assert(sw === readFileSync(join(values.dist, 'sw.js'), 'utf8'), 'Wrong service worker');
  const version = /(?:hungry-totem|friend-slops)-\$\{"([a-f0-9]{12}|[a-f0-9]{16})"\}/.exec(sw)?.[1];
  const first = JSON.parse(/const FILES = (\[.*?\]);/.exec(sw)?.[1] ?? '[]');
  // Since 27 December 2026 the page, the plaza, the people and each game are packs with a version each (tools/packs.mjs).
  // A site from before, also the one `back` returns to, has one list and one hash.
  const packs = JSON.parse(/const PACKS = (\{.*\});/.exec(sw)?.[1] ?? 'null');
  if (packs) for (const id of ['plaza', 'people', ...values.dist ? Object.keys(games) : []]) assert(packs[id]?.files.length && /^[a-f0-9]{16}$/.test(packs[id].version), 'No pack ' + id);
  else assert(first[0] === '/', 'The page is not first in the list');
  // Two games may share a file, and then it is in the pack of each.
  const files = [...first, ...new Set(Object.values(packs ?? {}).flatMap((pack) => pack.files))];
  assert(version && first.includes('/') && first.includes(entry) && first.includes('/playlog.js') && first.includes('/manifest.webmanifest'), 'Incomplete service worker');
  assert(files.length < 2000 && files.length === new Set(files).size && files.some((f) => f.endsWith('.wasm')), 'Bad offline file list');
  for (const [, path] of page.matchAll(/(?:href|src)="(\/assets\/[^"]+)"/g)) assert(first.includes(path) || packs?.plaza.files.includes(path), 'Missing offline file ' + path);
  // Fetch everything, then replay the build's hashes, including the order of the files.
  const got = new Map([['/', Buffer.from(page)]]);
  let bytes = Buffer.byteLength(page), manifest;
  const rest = files.filter((path) => path !== '/');
  for (let i = 0; i < rest.length; i += 8) {
    const batch = rest.slice(i, i + 8);
    const bodies = await Promise.all(batch.map(file));
    for (const [j, body] of bodies.entries()) {
      got.set(batch[j], body);
      bytes += body.length;
      if (batch[j] === '/manifest.webmanifest') manifest = JSON.parse(body);
    }
  }
  // In the page's own script or in one it shares with the straight door of a game.
  const app = values.old || new URL(site).hostname === 'hungry-totem.aflekkas.com' ? 'hungry-totem.aflekkas.com/15' : 'friend-slop-collection/1';
  assert(first.some((path) => /\.js$/.test(path) && got.get(path)?.includes(app)), 'Missing discovery ID for this origin');
  if (packs) for (const [id, pack] of Object.entries({ page: { version, files: first }, ...packs })) {
    const digest = hash();
    for (const path of pack.files) digest.update(path === '/' ? 'index.html' : path.slice(1)).update('\0').update(got.get(path));
    assert.equal(digest.digest('hex').slice(0, 16), pack.version, 'Mixed or modified assets in ' + id);
  } else {
    const digest = hash();
    for (const path of rest) digest.update(got.get(path));
    assert.equal(digest.update(page).digest('hex').slice(0, 12), version, 'Mixed or modified assets');
  }
  // Cloudflare may add its own lines to robots.txt. The file is not in the offline copy, and our lines must still be there.
  if (!values.old) {
    if (values.dist) assert(!files.includes('/robots.txt'), 'robots.txt is in the offline copy');
    const robots = await (await get('/robots.txt')).text();
    const ours = values.dist ? readFileSync(join(values.dist, 'robots.txt'), 'utf8') : 'User-agent: *\nAllow: /\nSitemap: https://friend-slops.aflekkas.com/sitemap.xml\n';
    for (const line of ours.split(/\n/).map((line) => line.trim()).filter(Boolean)) assert(robots.includes(line), 'robots.txt lost our lines');
  }
  assert.equal(manifest.name, name);
  for (const key of ['id', 'scope', 'start_url']) assert.equal(manifest[key], '/');
  for (const path of [...manifest.icons.map((i) => i.src), '/art/share.jpg', '/apple-touch-icon.png']) await file(path);
  if (values.old) {
    const clip = await get('/art/cover.mp4', 206, { range: 'bytes=0-15' });
    assert.match(clip.headers.get('content-range') ?? '', /^bytes 0-15\/\d+$/);
    assert.equal((await clip.arrayBuffer()).byteLength, 16);
  } else if (values.baseline) {
    // Exact pre-cutover main has no transfer page and still links to the original home.
    assert(page.includes('property="og:url" content="https://hungry-totem.aflekkas.com/"'));
    await file('/art/share-v2.jpg');
  } else {
    const image = /property="og:image" content="https:\/\/friend-slops\.aflekkas\.com(\/art\/share(?:-v\d+)?\.jpg)"/.exec(page);
    assert(image && page.includes('property="og:url" content="https://friend-slops.aflekkas.com/"'), 'Wrong link preview');
    await file(image[1]);
    const transfer = await get('/carry/');
    assert(!transfer.headers.has('x-frame-options'), 'Transfer frame blocked');
    const csp = transfer.headers.get('content-security-policy') ?? '';
    assert(csp.includes('frame-ancestors https://friend-slops.aflekkas.com') && !csp.includes("frame-ancestors 'none'"), 'Incorrect transfer policy');
    const script = /src="(\/assets\/carry-[\w-]+\.js)"/.exec(await transfer.text())?.[1];
    assert(files.includes(script), 'Missing transfer script');
    assert.match((await get('/art/cover.mp4')).headers.get('content-type') ?? '', /video\/mp4/);
  }

  // The casino is not in the first page's pack and must still be there at its gate.
  if (!values.old && !values.baseline) {
    const assets = JSON.parse(await file('/assets.json')), gate = assets.filter((path) => !first.includes(path));
    assert(gate.some((path) => /^\/assets\/entrance-[\w-]+\.js$/.test(path)), 'No casino files');
    assert(!page.includes('/assets/entrance-'), 'The start screen links the casino');
    for (const path of gate) {
      const body = await file(path);
      if (values.dist) assert(body.equals(readFileSync(join(values.dist, path))), 'Different ' + path);
    }
    console.log(gate.length, 'files only at a gate or on demand');
  }

  const request = { 'sec-fetch-site': 'same-origin' };
  const list = await get('/rooms?v=' + entry.split('/').pop(), 200, request);
  noStore(list);
  const { rooms, wait } = await list.json();
  assert(Array.isArray(rooms) && rooms.length <= 50 && rooms.every((r) => /^[A-HJ-NP-Z]{5}$/.test(r.code) && typeof r.host === 'string' && r.most === 8 && typeof r.playing === 'boolean'), 'Invalid room list');
  assert([5, 10, 20].includes(wait), 'Room store unavailable or over quota');
  await get('/rooms', 403, { 'sec-fetch-site': 'cross-site' });
  await get('/log', 405);
  await get('/logs', 404);
  await get('/ice', 403, { 'sec-fetch-site': 'cross-site' });
  // A same-origin GET on the legacy Worker could consume a grant and issue a real TURN credential.
  if (!values.old) {
    const ice = await get('/ice', 200, request);
    noStore(ice);
    const { iceServers } = await ice.json();
    assert(Array.isArray(iceServers) && !iceServers.length, 'Unexpected metered relay access');
  }
  console.log(name, site, entry, 'cache', version, files.length, 'files', bytes, 'bytes', rooms.length, 'rooms', 'TURN', values.old ? 'legacy (skipped)' : 'off');
}

for (let attempt = 1; ; attempt++) {
  try { await check(); break; }
  catch (e) {
    if (!values.retry || attempt >= 20) throw e;
    console.error('Attempt', attempt, e.message);
    await sleep(6000);
  }
}

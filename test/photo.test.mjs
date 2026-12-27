import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, test } from 'vitest';

const AT = 'https://game.test';

/** The real public/sw.js, with a browser made of maps. `web`: what the server has. `had`: what the browser has downloaded before. */
function browser() {
  const stores = new Map();
  const web = new Map([['/', 'page']]);
  const had = new Set();
  const asked = [];
  const line = { on: true };
  const path = (r) => new URL(typeof r === 'string' ? r : r.url, AT).pathname;
  const open = (name) => {
    const kept = stores.get(name) ?? stores.set(name, new Map()).get(name);
    return {
      put: async (r, file) => void kept.set(path(r), file),
      match: async (r) => kept.get(path(r))?.clone(),
      delete: async (r) => kept.delete(path(r)),
      keys: async () => [...kept.keys()].map((p) => new Request(AT + p)),
      addAll: async (files) => { for (const f of files) kept.set(f, new Response(web.get(f))); },
    };
  };
  const caches = {
    open: async (name) => open(name),
    keys: async () => [...stores.keys()],
    has: async (name) => stores.has(name),
    delete: async (name) => stores.delete(name),
    match: async (r) => { for (const name of stores.keys()) { const it = await open(name).match(r); if (it) return it; } },
  };
  const get = async (r, how) => {
    const p = path(r);
    if (how?.cache === 'only-if-cached') { if (!had.has(p)) throw new TypeError('not here'); return new Response(web.get(p)); }
    if (!line.on) throw new TypeError('no line');
    asked.push(p);
    had.add(p);
    return web.has(p) ? new Response(web.get(p)) : new Response('', { status: 404 });
  };
  /** A worker of this version. */
  const worker = (version, packs = {}) => {
    const on = {};
    const self = { addEventListener: (kind, f) => void (on[kind] = f), skipWaiting: async () => undefined, clients: { claim: async () => undefined } };
    runInNewContext(readFileSync('public/sw.js', 'utf8').replace("'BUILD'", JSON.stringify(version)).replace('const PACKS = {};', 'const PACKS = ' + JSON.stringify(packs) + ';'), { self, caches, fetch: get, URL, Response, location: { origin: AT } });
    const tell = async (kind, more = {}) => {
      const waits = [];
      let answer;
      on[kind]?.({ ...more, waitUntil: (p) => void waits.push(p), respondWith: (p) => void (answer = p) });
      const text = await answer?.then((r) => r.text(), () => 'broken');
      await Promise.all(waits);
      return text;
    };
    return { renew: () => tell('message', { data: { again: true } }), keep: (game, seen) => tell('message', { data: { game, seen } }), start: async () => { await tell('install'); await tell('activate'); }, say: (photo) => tell('message', { data: { photo } }), get: (p) => tell('fetch', { request: new Request(AT + p) }) };
  };
  const photos = () => [...stores.values()].flatMap((s) => [...s.keys()]).filter((p) => p.includes('/home-'));
  for (const kind of ['half', 'wide', 'plain', 'tall']) for (const n of [0, 3]) web.set(`/art/home-${kind}-${n}.webp`, `${kind} ${n}`);
  return { web, had, asked, line, worker, photos, get, stores };
}

describe("the menu's photograph without a line", () => {
  test('one visit is enough, and nothing more is downloaded', async () => {
    const b = browser();
    await b.get('/art/home-half-3.webp');
    const w = b.worker('1');
    await w.start();
    b.asked.length = 0;
    await w.say('/art/home-half-3.webp');
    expect(b.asked).toEqual([]);
    b.line.on = false;
    expect(await w.get('/art/home-half-3.webp')).toBe('half 3');
  });
  test('what the browser no longer has is not downloaded for it, and nothing else can be asked for', async () => {
    const b = browser();
    const w = b.worker('1');
    await w.start();
    await w.say('/art/home-half-3.webp');
    await w.say('/art/cover.mp4');
    await w.say(undefined);
    expect(b.asked).toEqual([]);
    expect(b.photos()).toEqual([]);
  });
  test('only the last one shown is kept', async () => {
    const b = browser();
    const w = b.worker('1');
    await w.start();
    for (const p of ['half-3', 'half-0', 'tall-0', 'wide-3']) await w.get(`/art/home-${p}.webp`);
    expect(b.photos()).toEqual(['/art/home-wide-3.webp']);
  });
  test('another size of the same picture will do; another person or the other way up will not', async () => {
    const b = browser();
    const w = b.worker('1');
    await w.start();
    await w.get('/art/home-half-3.webp');
    b.line.on = false;
    expect(await w.get('/art/home-plain-3.webp')).toBe('half 3');
    expect(await w.get('/art/home-tall-3.webp')).toBe('broken');
    expect(await w.get('/art/home-half-0.webp')).toBe('broken');
  });
  test('it goes along into the next version', async () => {
    const b = browser();
    const old = b.worker('1');
    await old.start();
    await old.get('/art/home-half-3.webp');
    const w = b.worker('2');
    await w.start();
    b.line.on = false;
    expect(b.photos()).toEqual(['/art/home-half-3.webp']);
    expect(await w.get('/art/home-half-3.webp')).toBe('half 3');
  });
  test('a missing one is not kept', async () => {
    const b = browser();
    const w = b.worker('1');
    await w.start();
    b.web.delete('/art/home-half-3.webp');
    await w.get('/art/home-half-3.webp');
    expect(b.photos()).toEqual([]);
  });
});

test('a plaza saves the outfit seen there, and a game saves the rest for offline bots', async () => {
  const b = browser();
  const one = '/assets/daytrack-1.bin', other = '/assets/dayopen-1.bin', game = '/assets/hungry-totem-1.js';
  const packs = {
    people: { version: '1', files: [one, other] },
    plaza: { version: '1', files: [] },
    'hungry-totem': { version: '1', files: [game] },
  };
  for (const file of [one, other, game]) b.web.set(file, file);
  b.stores.set('other-app', new Map([[one, new Response('unrelated')]]));
  const w = b.worker('1', packs);
  await w.start();
  await w.keep('plaza', [one]);
  expect(b.asked).toEqual([one]);
  b.line.on = false;
  expect(await w.get(one)).toBe(one);
  expect(await w.get(other)).toBe('broken');
  b.line.on = true;
  await w.keep('hungry-totem');
  expect(b.asked).toEqual([one, other, game]);
  b.line.on = false;
  const next = b.worker('2', { ...packs, people: { version: '2', files: [other] } });
  await next.start();
  // The new page can reuse an unchanged piece. The old page can still load its own.
  for (const file of [other, one, game]) expect(await next.get(file)).toBe(file);
  expect(b.stores.has('other-app')).toBe(true);
});

test('after a release the games you have been in are renewed, and the others never fetched', async () => {
  const b = browser();
  const release = (n) => {
    const packs = Object.fromEntries(['people', 'plaza', 'hungry-totem', 'race', 'boats'].map((id) => [id, { version: n, files: [`/assets/${id}-${n}.js`] }]));
    for (const id of ['race', 'boats']) packs[id].files.push('/assets/kit-1.js');
    for (const { files } of Object.values(packs)) for (const file of files) b.web.set(file, file);
    return packs;
  };
  const one = b.worker('1', release('1'));
  await one.start();
  // Walked past: only what was looked at came.
  await one.get('/assets/boats-1.js');
  await one.keep('race');
  await one.renew();
  expect(b.asked).toEqual(['/assets/boats-1.js', '/assets/people-1.js', '/assets/race-1.js', '/assets/kit-1.js']);
  b.asked.length = 0;
  const two = b.worker('2', release('2'));
  await two.start();
  await two.renew();
  expect(b.asked).toEqual(['/assets/people-2.js', '/assets/race-2.js']);
  b.line.on = false;
  // The piece two games share is there whichever of them was kept.
  for (const file of ['/assets/race-2.js', '/assets/kit-1.js']) expect(await two.get(file)).toBe(file);
  expect(await two.get('/assets/boats-2.js')).toBe('broken');
});

test('a game kept by a release before the list of visits stays kept', async () => {
  const b = browser();
  b.stores.set('slops/hungry-totem/0', new Map([['/assets/hungry-totem-0.js', new Response('old')]]));
  b.stores.set('slops/broke-by-midnight/0', new Map([['/assets/floor-0.webp', new Response('seen only')]]));
  const packs = Object.fromEntries(['hungry-totem', 'broke-by-midnight'].map((id) => [id, { version: '1', files: [`/assets/${id}-1.js`] }]));
  for (const { files } of Object.values(packs)) b.web.set(files[0], files[0]);
  const w = b.worker('1', packs);
  await w.start();
  await w.renew();
  expect(b.asked).toEqual(['/assets/hungry-totem-1.js']);
});

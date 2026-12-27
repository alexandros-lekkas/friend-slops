// Keeps a copy of the game so Practice works offline and it can be installed.
// The build fills in the version and the file list (see vite.config.ts).
const CACHE = `friend-slops-${'BUILD'}`;
const FILES = ['/'];
const PACKS = {};
const packName = (id) => 'slops/' + id + '/' + PACKS[id].version;
const saving = new Map();
// Two low-priority transfers at a time. Share an in-flight request with a real
// visit, including the first visit before the worker took control.
const pending = new Map();
async function get(cache, path) {
  const saved = await cache.match(path);
  if (saved) return saved;
  if (!pending.has(path)) pending.set(path, (async () => {
    const file = (path.startsWith('/assets/') && await previous(path))
      || await fetch(path, { cache: path.startsWith('/assets/') ? 'force-cache' : 'default', priority: 'low' });
    if (file.ok) await cache.put(path, file.clone()).catch(() => undefined);
    return file;
  })().finally(() => pending.delete(path)));
  return (await pending.get(path)).clone();
}
async function fill(id) {
  const cache = await caches.open(packName(id));
  const files = PACKS[id].files.values();
  const next = async () => { for (const path of files) await get(cache, path); };
  await Promise.all([next(), next()]);
}
function keep(id) {
  if (!saving.has(id)) saving.set(id, fill(id).finally(() => saving.delete(id)));
  return saving.get(id);
}
// The games this player has been in. Only these are kept, and renewed after a release.
const VISITED = 'slops/visited';
const isGame = (id) => id !== 'plaza' && id !== 'people' && Object.hasOwn(PACKS, id);
async function visit(id) {
  await (await caches.open(VISITED)).put('/' + id, new Response(''));
}
/** Releases before this list kept a game without writing it down: its code is in its pack. */
async function remember() {
  if (await caches.has(VISITED)) return;
  await caches.open(VISITED);
  for (const name of await caches.keys()) {
    const id = name.split('/')[1];
    if (!pack(name) || !isGame(id)) continue;
    const files = await (await caches.open(name)).keys();
    if (files.some((file) => /^\/assets\/(entrance|hungry-totem)-.*\.js$/.test(pathOf(file)))) await visit(id);
  }
}
async function renew() {
  const games = (await (await caches.open(VISITED)).keys()).map((file) => pathOf(file).slice(1)).filter(isGame);
  if (games.length && PACKS.people) await keep('people');
  for (const id of games) await keep(id);
}
// Resume pages only belong to the main cache. Hashed assets can also live
// in the current or previous pack of a game, even after a rollback.
// Copies from before the name changed are ours too: they are used up and cleared the same way.
const ours = (name) => /^(friend-slops|hungry-totem)-/.test(name);
const pack = (name) => Object.keys(PACKS).some((id) => name.startsWith('slops/' + id + '/'));
async function previous(request, options, consume = false) {
  for (const name of (await caches.keys()).reverse()) {
    if (!ours(name) && (consume || !pack(name))) continue;
    if (name === CACHE && !consume) continue;
    const cache = await caches.open(name);
    const match = await cache.match(request, options);
    if (match) {
      if (consume) await cache.delete(request, options);
      return match;
    }
  }
}
// The photograph behind the menu. There are many, and a device shows one: only that one is kept.
const PHOTO = /^\/art\/home-[a-z]+-\d+\.webp$/;
const pathOf = (request) => new URL(request.url).pathname;
async function keepPhoto(path, file) {
  const cache = await caches.open(CACHE);
  await cache.put(path, file);
  for (const old of await cache.keys()) if (PHOTO.test(pathOf(old)) && pathOf(old) !== path) await cache.delete(old);
}
/** The same picture in another size will do, but not one cut for the other way up. */
async function likePhoto(path) {
  const plain = (name) => name.replace(/half|plain/, 'wide');
  const cache = await caches.open(CACHE);
  for (const one of await cache.keys()) if (PHOTO.test(pathOf(one)) && plain(pathOf(one)) === plain(path)) return cache.match(one);
}

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await (await caches.open(CACHE)).addAll(FILES);
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await remember().catch(() => undefined);
  const keys = await caches.keys();
  const [last, ...older] = keys.filter((name) => ours(name) && name !== CACHE).reverse();
  // A release of one game never evicts another. Keep the previous generation
  // of each for an open room and the one-use resume page below.
  for (const id of Object.keys(PACKS)) {
    const old = keys.filter((name) => name.startsWith('slops/' + id + '/') && name !== packName(id));
    for (const name of old.slice(0, -1)) await caches.delete(name);
  }
  for (const name of older) await caches.delete(name);
  // A page of the version before may be open still. It may ask for more of its code, which the server no longer has.
  const before = last && await caches.open(last);
  for (const file of before ? await before.keys() : []) if (PHOTO.test(pathOf(file))) await keepPhoto(pathOf(file), await before.match(file)).catch(() => undefined);
  for (const file of before ? await before.keys() : []) if (pathOf(file) !== '/' && !pathOf(file).startsWith('/assets/')) await before.delete(file);
  await self.clients.claim();
})()));
// The first page came before this worker and says which photograph it shows. The browser has it already: nothing is downloaded.
self.addEventListener('message', (e) => {
  if (e.data?.again) return e.waitUntil(renew().catch(() => undefined));
  const id = e.data?.game;
  if (Object.hasOwn(PACKS, id)) {
    e.waitUntil((async () => {
      // Save only the faces, heads and outfits that appeared here. Joining a game needs the whole cast for bots.
      if (id === 'plaza' && PACKS.people) {
        const cache = await caches.open(packName('people'));
        for (const path of PACKS.people.files) if (e.data.seen?.includes(path)) await get(cache, path);
      } else {
        await visit(id);
        if (PACKS.people) await keep('people');
      }
      await keep(id);
    })().catch(() => undefined));
    return;
  }
  const path = e.data?.photo;
  if (PHOTO.test(path)) e.waitUntil(fetch(path, { cache: 'only-if-cached', mode: 'same-origin' }).then((file) => file.ok && keepPhoto(path, file)).catch(() => undefined));
  // Everybody has their own pictures on the wheel of emotes. Kept are those of who you are, and of the killer you were last.
  const kind = /^\/art\/emotes-(\d+|[a-z]+)\.webp$/.exec(e.data?.keep)?.[1];
  if (!kind) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    if (!await cache.match(e.data.keep)) await cache.add(e.data.keep);
    for (const { url } of await cache.keys()) {
      const other = /\/art\/emotes-(\d+|[a-z]+)\.webp$/.exec(url)?.[1];
      if (other && other !== kind && /^\d+$/.test(other) === /^\d+$/.test(kind)) await cache.delete(url);
    }
  })().catch(() => undefined));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    // A returning player left a one-use copy of the page that ran their match.
    if (e.request.mode === 'navigate' && url.pathname === '/' && url.searchParams.has('resume')) {
      const match = await previous(e.request, { ignoreVary: true }, true);
      if (match) return match;
    }
    // Games may share a file. A copy in any of their packs will do.
    const ids = Object.keys(PACKS).filter((name) => PACKS[name].files.includes(url.pathname));
    for (const id of ids.slice(1)) {
      const copy = await (await caches.open(packName(id))).match(url.pathname);
      if (copy) return copy;
    }
    const [id] = ids;
    if (id) return get(await caches.open(packName(id)), url.pathname);
    const as = { ignoreSearch: true, ignoreVary: true };
    const saved = await (await caches.open(CACHE)).match(e.request, as) ?? await previous(e.request, as);
    // Built files have a hash in their name, so a saved copy is never out of date.
    if (saved && url.pathname.startsWith('/assets/')) return saved;
    try {
      const file = await fetch(e.request);
      if (file.ok && PHOTO.test(url.pathname)) e.waitUntil(keepPhoto(url.pathname, file.clone()).catch(() => undefined));
      return file;
    } catch (error) {
      const like = saved ?? (PHOTO.test(url.pathname) ? await likePhoto(url.pathname) : undefined);
      if (like) return like;
      throw error;
    }
  })());
});

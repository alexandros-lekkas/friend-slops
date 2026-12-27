/**
 * Give this the two loopback wrangler dev ports (old, new). Keep both running.
 * A local proxy changes the site underneath the same real Chrome, including the open tabs.
 * No public signalling, no real profile, no calls to either live game.
 */
import assert from 'node:assert/strict';
import { blind, browser, close, publish, site } from './cutover-browser.mjs';
import { namedTitle } from './cutover-title.mjs';

const game = site + '/?test&quality=low&step=10&map=7&seed=13&players=5';
const state = (p) => p.evaluate(() => ['name', 'look', 'settings', 'school', 'evenings'].map((key) => localStorage.getItem(key)));

await browser.routeWebSocket(/^wss:/, (ws) => ws.close());
await browser.addInitScript(blind);

async function open(p, title, offline = false) {
  const at = Date.now();
  await p.goto(game, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!window.game, null, { polling: 150 });
  assert(namedTitle(await p.title(), title));
  console.log(title, offline ? 'offline' : 'online', 'ready in', Date.now() - at, 'ms');
}

/**
 * Moving must keep the open page in the browser. Going back may not: the old game's worker keeps only the newest other cache,
 * and since the packs that is a pack. The server then has to answer for every file of the page that is still open.
 */
async function activate(p, previous, back = false) {
  const version = await p.evaluate(async ([previous, back]) => {
    const text = await (await fetch('/sw.js', { cache: 'no-store' })).text();
    const [, prefix, version] = /(hungry-totem|friend-slops)-\$\{"(\w+)"/.exec(text);
    const name = prefix + '-' + version;
    const files = JSON.parse(/const FILES = (\[.*?\]);/.exec(text)[1]);
    const packs = JSON.parse(/const PACKS = (\{.*\});/.exec(text)?.[1] ?? '{}');
    const entry = files.find((path) => /^\/assets\/index-[\w-]+\.js$/.test(path));
    const sw = navigator.serviceWorker;
    const r = await sw.register('/sw.js');
    if (!r.installing) await r.update();
    const end = Date.now() + 360000;
    while (Date.now() < end) {
      if (sw.controller && r.active === sw.controller && r.active.state === 'activated' && !r.installing && !r.waiting && await caches.has(name)) {
        const cache = await caches.open(name);
        const page = await cache.match('/');
        if (page && (await page.text()).includes(entry) && await cache.match(entry) && (await cache.keys()).length >= files.length) {
          if (previous && back) {
            const own = previous.list.filter((path) => path.startsWith('/assets/'));
            const got = await Promise.all(own.map(async (path) => {
              const file = await fetch(path, { cache: 'no-store' });
              return file.ok && !(file.headers.get('content-type') ?? '').includes('text/html');
            }));
            if (!own.includes(previous.entry) || got.includes(false)) throw Error('The open page lost its files: ' + own.filter((_, i) => !got[i]));
          } else if (previous) {
            const before = await caches.open(previous.name);
            if (!await before.match(previous.entry) || !await before.match('/')) throw Error('Open page was evicted');
          }
          return { name, entry, files: files.length, list: [...files, ...Object.values(packs).flatMap((pack) => pack.files)] };
        }
      }
      await new Promise((done) => setTimeout(done, 250));
    }
    throw Error('Missing active cache ' + name);
  }, [previous, back]);
  console.log('active', version.name, version.entry, version.files);
  return version;
}

try {
  const first = browser.pages()[0];
  await first.goto(site + '/manifest.webmanifest');
  await first.evaluate(() => {
    Object.assign(localStorage, { name: 'Demo', look: '3', settings: '{"since":3,"music":0.25,"sounds":0.6}',
      school: '["first"]', taught: '1', nights: '5' });
    const picture = document.createElement('canvas');
    picture.getContext('2d').fillText('Evening', 10, 30);
    localStorage.evenings = JSON.stringify([{ at: Date.now() - 86400000, friends: ['Friend'], picture: picture.toDataURL('image/jpeg') }]);
  });
  const saved = await state(first);
  await open(first, 'Hungry Totem');
  const before = await activate(first);
  await first.evaluate(() => { document.querySelector('#practice').click(); document.querySelector('[data-role=survivor]').click(); });
  await first.waitForFunction(() => game().doing === 'match' && game().session.world.time > 0.5);
  const x = await first.evaluate(() => {
    const g = game();
    g.session.game.world.phase = 'play';
    g.controls.read = () => ({ ...g.idleInput(0), mx: 1, here: true });
    return g.session.world.players[g.session.me].x;
  });
  await first.waitForFunction((x) => game().session.world.players[game().session.me].x !== x, x);
  assert.deepEqual(await state(first), saved);
  console.log('Old practice match moved. Leaving the tab open.');
  let current = before;
  for (const [target, title] of [[true, 'Friend Slops'], [false, 'Hungry Totem']]) {
    const at = Date.now();
    publish(target);
    const p = await browser.newPage();
    const time = await first.evaluate(() => game().session.world.time);
    await open(p, title);
    current = await activate(p, current, !target);
    assert.deepEqual(await state(p), saved);
    if (target) {
      await first.waitForFunction((time) => game().session.world.time > time, time);
      console.log('Old match still running after publishing Friend Slops.');
    }
    const elapsed = Date.now() - at;
    if (!target) assert.deepEqual(current, before);
    await browser.setOffline(true);
    await open(p, title, true);
    assert.deepEqual(await state(p), saved);
    await browser.setOffline(false);
    assert(namedTitle(await first.title(), 'Hungry Totem'));
    assert.equal(await first.evaluate(() => !!window.game), true);
    console.log('Online switch', elapsed, 'ms. Name, person, settings, school and album intact. Open tabs',
      await Promise.all(browser.pages().map((p) => p.title())));
  }
} finally {
  await close();
}

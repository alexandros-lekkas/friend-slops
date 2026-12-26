/**
 * Give this the two loopback wrangler dev ports (old, new). Keep both running.
 * A local proxy changes the site underneath the same real Chrome, including the open tabs.
 * No public signalling, no real profile, no calls to either live game.
 */
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(process.env.PLAYWRIGHT_AT ?? '/usr/local/lib/node_modules/')('playwright');
const [old, next] = process.argv.slice(2).map(Number);
assert(old > 5300 && next > 5300 && old !== next, 'Give two different local ports above 5300, old first');
let port = old;
const host = '127.0.0.1';
const proxy = createServer((req, res) => {
  const to = request({ host, port, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  to.on('error', (e) => res.destroy(e));
  req.pipe(to);
}).listen(0, host);
await once(proxy, 'listening');
const site = 'http://' + host + ':' + proxy.address().port;
const game = site + '/?test&quality=low&step=10&map=7&seed=13&players=5';
const browser = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'cutover-')), {
  channel: 'chrome', headless: true, viewport: { width: 640, height: 400 },
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio',
    '--disable-background-networking', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
});
browser.setDefaultTimeout(360000);
const state = (p) => p.evaluate(() => ['name', 'look', 'settings', 'school', 'evenings'].map((key) => localStorage.getItem(key)));

// As in tools/diary.mjs, exercise the real game loop without drawing thousands of frames on a software renderer.
await browser.routeWebSocket(/^wss:/, (ws) => ws.close());
await browser.addInitScript(() => {
  let game;
  Object.defineProperty(window, 'game', { get: () => game, set(f) {
    game = f;
    Object.defineProperty(f().view, 'ready', { value: true });
    Object.assign(f().view, { render() {}, async begin(world) { this.items = world.items.map(() => new this.match.constructor()); } });
    Object.assign(f().portrait, { async begin() {} });
    Object.assign(f().stage, { render: () => false, show() {}, spots: () => [] });
  } });
});

async function open(p, title, offline = false) {
  const at = Date.now();
  await p.goto(game, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!window.game, null, { polling: 150 });
  assert.equal(await p.title(), title);
  console.log(title, offline ? 'offline' : 'online', 'ready in', Date.now() - at, 'ms');
}

async function activate(p, previous) {
  const version = await p.evaluate(async (previous) => {
    const text = await (await fetch('/sw.js', { cache: 'no-store' })).text();
    const name = 'hungry-totem-' + /hungry-totem-\$\{"(\w+)"/.exec(text)[1];
    const files = JSON.parse(/const FILES = (\[.*?\]);/.exec(text)[1]);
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
          if (previous) {
            const before = await caches.open(previous.name);
            if (!await before.match(previous.entry) || !await before.match('/')) throw Error('Open page was evicted');
          }
          return { name, entry, files: files.length };
        }
      }
      await new Promise((done) => setTimeout(done, 250));
    }
    throw Error('Missing active cache ' + name);
  }, previous);
  console.log('active', version);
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
  for (const [target, title] of [[next, 'Friend Slops'], [old, 'Hungry Totem']]) {
    const at = Date.now();
    port = target;
    const p = await browser.newPage();
    await open(p, title);
    current = await activate(p, current);
    assert.deepEqual(await state(p), saved);
    const elapsed = Date.now() - at;
    if (target === old) assert.deepEqual(current, before);
    await browser.setOffline(true);
    await open(p, title, true);
    assert.deepEqual(await state(p), saved);
    await browser.setOffline(false);
    assert.equal(await first.title(), 'Hungry Totem');
    assert.equal(await first.evaluate(() => !!window.game), true);
    console.log('Online switch', elapsed, 'ms. Name, person, settings, school and album intact. Open tabs',
      await Promise.all(browser.pages().map((p) => p.title())));
  }
} finally {
  await browser.close();
  proxy.close();
  proxy.closeAllConnections();
}

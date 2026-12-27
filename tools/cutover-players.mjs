/** Extra rehearsal for the in-place move. Pass the same two local ports as cutover-rehearse.mjs. */
import assert from 'node:assert/strict';
import { blind, browser, close, publish, site } from './cutover-browser.mjs';
import { namedTitle } from './cutover-title.mjs';

const game = site + '/?test&quality=low&step=10';
const people = [0, 1, 2, 3, 4, 7, 6, 5];
const ready = (page) => page.waitForFunction(() => !!window.game);
const saved = (page) => page.evaluate(() => ['look', 'friend-slops person', 'name'].map((key) => localStorage.getItem(key)));

async function seed(page, slot) {
  publish(false);
  await page.goto(site + '/manifest.webmanifest');
  // Each player starts in a fresh test browser.
  await page.evaluate((slot) => Object.assign(localStorage, { name: 'Demo', look: String(slot), taught: '1', nights: '4' }), slot);
}

async function cycle(page, slot, installed = false) {
  for (const next of [false, true, false, true]) {
    publish(next);
    if (installed) await page.reload({ waitUntil: 'domcontentloaded' });
    else await page.goto(game, { waitUntil: 'domcontentloaded' });
    await ready(page);
    assert(namedTitle(await page.title(), next ? 'Friend Slops' : 'Hungry Totem'));
    const [old, person, name] = await saved(page);
    assert.equal(name, 'Demo');
    assert.equal(old, String(slot));
    if (next) assert.equal(person, String(people[slot]));
    if (installed) assert(await page.evaluate(() => ['standalone', 'fullscreen'].some((m) => matchMedia('(display-mode: ' + m + ')').matches)));
    console.log(installed ? 'app' : 'browser', await page.title(), old, person);
  }
}

async function install() {
  await browser.addInitScript(blind);
  await browser.routeWebSocket(/^wss:/, (ws) => ws.close());
  const page = browser.pages()[0], manifestId = site + '/';
  await seed(page, 5);
  const client = await browser.browser().newBrowserCDPSession();
  await client.send('PWA.install', { manifestId, installUrlOrBundleUrl: manifestId });
  try {
    await page.goto(game);
    await ready(page);
    const tab = await browser.newCDPSession(page);
    await tab.send('PWA.openCurrentPageInApp', { manifestId });
    await cycle(page, 5, true);
  } finally {
    await client.send('PWA.uninstall', { manifestId });
  }
}

// As in tools/diary.mjs. Only exchange signalling messages inside this test. Chrome connects the peers itself.
const asked = new Set();
const relay = (ws) => {
  const mine = new Map();
  const put = (to, message) => { try { to.send(JSON.stringify(message)); } catch { /* They left. */ } };
  ws.onMessage((raw) => {
    const [type, a, filter] = JSON.parse(raw);
    if (type === 'REQ' || type === 'CLOSE') { asked.delete(mine.get(a)); mine.delete(a); }
    if (type === 'REQ') { const ask = { ws, id: a, filter, url: ws.url() }; mine.set(a, ask); asked.add(ask); put(ws, ['EOSE', a]); }
    if (type !== 'EVENT') return;
    put(ws, ['OK', a.id, true, '']);
    const topic = a.tags.find((t) => t[0] === 'x')?.[1];
    for (const q of asked) if (q.url === ws.url() && q.filter.kinds.includes(a.kind) && q.filter['#x'].includes(topic)) put(q.ws, ['EVENT', q.id, a]);
  });
  ws.onClose(() => { for (const q of mine.values()) asked.delete(q); });
};

async function player() {
  const context = await browser.browser().newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: 'block' });
  context.setDefaultTimeout(180000);
  await context.addInitScript(blind);
  await context.addInitScript(() => {
    const Peer = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Peer { constructor(c) { super({ ...c, iceServers: [] }); } };
  });
  await context.routeWebSocket(/^wss:/, relay);
  return context.newPage();
}

async function mixed(oldHost) {
  const earlier = await player(), later = await player();
  async function open(page, next, name) {
    publish(next);
    await page.addInitScript((name) => Object.assign(localStorage, { name, taught: '1', nights: '9', listed: 'no' }), name);
    await page.goto(game);
    await ready(page);
    assert(namedTitle(await page.title(), next ? 'Friend Slops' : 'Hungry Totem'));
  }
  async function host(page) {
    await page.evaluate(() => { document.querySelector('#host').click(); document.querySelector('#make').click(); });
    await page.waitForFunction(() => game().lobby?.hosting);
    return page.evaluate(() => game().lobby.code);
  }
  try {
    await open(earlier, false, 'Earlier');
    let code = oldHost ? await host(earlier) : undefined;
    await open(later, true, 'Later');
    code ??= await host(later);
    const guest = oldHost ? later : earlier;
    await guest.evaluate((code) => location.hash = code, code);
    for (const p of [earlier, later]) {
      await p.waitForFunction(() => window.game?.().lobby?.who?.length === 2);
      assert(namedTitle(await p.title(), 'Friend Slops'));
      assert.equal(await p.evaluate(() => game().lobby.code), code);
      assert.equal(await p.evaluate(() => game().lobby.hosting), p !== guest);
    }
    console.log('Two players in one room after upgrading the', oldHost ? 'host' : 'guest');
  } finally {
    await earlier.context().close();
    await later.context().close();
  }
}

try {
  await install();
  await mixed(false);
  await mixed(true);
  for (const slot of people.keys()) {
    const p = await player();
    try {
      await seed(p, slot);
      await cycle(p, slot);
    } finally { await p.context().close(); }
  }
} finally { await close(); }

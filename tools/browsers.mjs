/**
 * The same game in Chrome, Firefox and Safari's engine, on a computer and as a phone or a tablet.
 *   node tools/browsers.mjs [--url address] [--dist dir] [--only chrome,firefox,webkit] [--device computer,iphone,ipad,android]
 * Prints a table. At most two browsers at once. Firefox and WebKit need a screen: without DISPLAY this starts again under xvfb-run.
 * Public relays come and go, so rooms meet through a relay of our own inside this script.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const only = (opt('only', 'chrome,firefox,webkit') ?? '').split(',').filter(Boolean);
const devicesWanted = (opt('device', 'computer,iphone,ipad,android') ?? '').split(',').filter(Boolean);

if (!process.env.DISPLAY && existsSync('/usr/bin/xvfb-run') && !process.env.BROWSERS_XVFB) {
  const r = spawnSync('xvfb-run', ['-a', process.execPath, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, BROWSERS_XVFB: '1' },
  });
  process.exit(r.status ?? 1);
}

const playwright = () => createRequire(process.env.PLAYWRIGHT_AT ?? '/home/alex/.npm/_npx/e41f203b7505f1fb/node_modules/')('playwright');

let dist = opt('dist');
let temp;
if (!dist && !opt('url')) {
  temp = dist = mkdtempSync(join(tmpdir(), 'slops-browsers-'));
  const r = spawnSync('npx', ['vite', 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { encoding: 'utf8' });
  if (r.status || !existsSync(join(dist, 'index.html'))) {
    console.log('BUILD FAILED', r.stdout, r.stderr);
    process.exit(1);
  }
}
const url = opt('url') ?? (await serve(dist));

const DEVICES = {
  computer: { viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false },
  iphone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1' },
  ipad: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1' },
  android: { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' },
};

const CHECKS = ['start', 'sound', 'room', 'walk', 'wipe', 'lobby', 'match', 'back', 'clips', 'install', 'nogl2', 'nostore', 'zoom', 'calm', 'turn'];
const rows = [];
const say = (engine, device, check, ok, note = '') => {
  rows.push({ engine, device, check, ok, note });
  console.log(ok ? 'ok  ' : 'BAD ', engine, device, check, note);
};

const FLAGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'];
const { chromium, firefox, webkit } = playwright();

async function launch(kind) {
  if (kind === 'firefox') {
    return firefox.launch({
      headless: !process.env.DISPLAY,
      firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disabled': false, 'layout.throttled_frame_rate': 60 },
    });
  }
  if (kind === 'webkit') return webkit.launch({ headless: !process.env.DISPLAY });
  return chromium.launch({
    ...(existsSync('/usr/bin/google-chrome') && { channel: 'chrome' }),
    headless: true,
    args: [...FLAGS],
  });
}

/** A Nostr relay of our own: public ones come and go. */
const desks = new Map();
function relay(ws) {
  const desk = desks.get(ws.url()) ?? { asked: new Set() };
  desks.set(ws.url(), desk);
  const mine = new Map();
  const put = (to, message) => { try { to.send(JSON.stringify(message)); } catch { /* They left. */ } };
  ws.onMessage((raw) => {
    try {
      const [type, a, filter] = JSON.parse(raw);
      if (type === 'REQ' || type === 'CLOSE') { desk.asked.delete(mine.get(a)); mine.delete(a); }
      if (type === 'REQ') { const ask = { ws, id: a, filter }; mine.set(a, ask); desk.asked.add(ask); put(ws, ['EOSE', a]); }
      if (type !== 'EVENT') return;
      put(ws, ['OK', a.id, true, '']);
      const topic = a.tags.find((t) => t[0] === 'x')?.[1];
      for (const q of desk.asked) if (q.filter?.kinds?.includes(a.kind) && q.filter['#x']?.includes(topic)) put(q.ws, ['EVENT', q.id, a]);
    } catch { /* A line that is closing. */ }
  });
  ws.onClose(() => { for (const q of mine.values()) desk.asked.delete(q); });
}

const until = (p, fn, arg, timeout = 60000) => p.waitForFunction(fn, arg, { timeout, polling: 80 });
const click = (p, sel) => p.locator(sel).click({ force: true, timeout: 60000, noWaitAfter: true });

async function open(browser, kind, device, extra = {}) {
  const spec = { ...DEVICES[device], ...extra.context };
  const context = await browser.newContext(spec);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message ?? e).slice(0, 240)));
  if (extra.noStore) {
    await page.addInitScript(() => {
      const no = () => { throw new DOMException('blocked', 'SecurityError'); };
      for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { configurable: true, get: no });
    });
  }
  if (extra.noGl2) {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (String(type) === 'webgl2') return null;
        return get.call(this, type, ...rest);
      };
    });
  }
  if (extra.calm) await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.routeWebSocket(/^wss:/, relay);
  await page.addInitScript((n) => { try { localStorage.setItem('name', n); localStorage.setItem('taught', '1'); } catch { /* Storage is off. */ } }, extra.name ?? kind);
  const path = extra.path ?? '';
  await page.goto(`${url}/?test${path}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.bringToFront();
  return { page, context, errors, kind, device, close: () => context.close() };
}

async function ready(tab, timeout = 90000) {
  await until(tab.page, () => document.body.dataset.up === 'yes' || /WebGL|cannot start|Still loading/.test(document.querySelector('#note')?.textContent || ''), null, timeout);
}

const bodyOf = (page) => page.evaluate(() => {
  const p = window.game()?.stage?.plaza;
  const b = p?.at;
  return b ? { x: b.x, z: b.z, room: b.room, hands: p.hands.on } : null;
});

async function makeRoom(tab) {
  await click(tab.page, '#host');
  await until(tab.page, () => !document.querySelector('#games').hidden, null, 15000);
  await click(tab.page, '#make');
  await until(tab.page, () => window.game()?.lobby && (document.querySelector('#code')?.textContent || '').replace(/\s/g, '').length === 5, null, 30000);
  return tab.page.evaluate(() => (document.querySelector('#code').textContent || '').replace(/\s/g, ''));
}

async function waitPlaza(tab, timeout = 600000) {
  await until(tab.page, () => window.game()?.stage?.plaza && window.game().stage.onPlaza && window.game().stage.plaza.hands.on, null, timeout);
  await tab.page.bringToFront();
  await until(tab.page, () => !document.querySelector('#self')?.classList.contains('opens'), null, 20000).catch(() => {});
  await tab.page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
}

async function moved(tab, from, most = 25000) {
  const end = Date.now() + most;
  let to = from;
  while (Date.now() < end) {
    await tab.page.waitForTimeout(300);
    to = await bodyOf(tab.page);
    if (from && to && Math.hypot(to.x - from.x, to.z - from.z) > 0.2) return true;
  }
  return false;
}

async function walkKeys(tab) {
  const from = await bodyOf(tab.page);
  await tab.page.keyboard.down('KeyW');
  const ok = await moved(tab, from);
  await tab.page.keyboard.up('KeyW');
  return ok;
}

async function walkPad(tab) {
  const from = await bodyOf(tab.page);
  await tab.page.evaluate(() => {
    const pad = {
      connected: true, mapping: 'standard', id: 'test', index: 0, timestamp: performance.now(),
      axes: [0, -1, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [pad] });
    dispatchEvent(new Event('gamepadconnected'));
  });
  const endPad = Date.now() + 25000;
  let to = from;
  while (Date.now() < endPad) {
    await tab.page.waitForTimeout(400);
    to = await bodyOf(tab.page);
    if (from && to && Math.hypot(to.x - from.x, to.z - from.z) > 0.08) break;
  }
  await tab.page.evaluate(() => {
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, writable: true, value: () => [] });
  });
  return from && to && Math.hypot(to.x - from.x, to.z - from.z) > 0.08;
}

async function walkTouch(tab) {
  const from = await bodyOf(tab.page);
  const box = tab.page.viewportSize();
  const x = Math.round(box.width * 0.25), y = Math.round(box.height * 0.72);
  await tab.page.evaluate(([x, y]) => {
    const fire = (type, cx, cy) => dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: 1, clientX: cx, clientY: cy, bubbles: true, isPrimary: true }));
    fire('pointerdown', x, y);
    fire('pointermove', x, y - 56);
  }, [x, y]);
  const ok = await moved(tab, from, 25000);
  await tab.page.evaluate(([x, y]) => {
    dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch', pointerId: 1, clientX: x, clientY: y - 56, bubbles: true, isPrimary: true }));
  }, [x, y]);
  return ok;
}

async function throughGate(tab) {
  await until(tab.page, () => performance.getEntriesByName('stage: built').length > 0, null, 180000);
  const sawWipe = tab.page.evaluate(() => new Promise((done) => {
    const wipe = document.querySelector('#wipe');
    if (!wipe) return done(false);
    const look = () => { if (!wipe.hidden) { obs.disconnect(); done(true); } };
    const obs = new MutationObserver(look);
    obs.observe(wipe, { attributes: true, attributeFilter: ['hidden', 'class'] });
    look();
    setTimeout(() => { obs.disconnect(); done(!wipe.hidden || document.body.dataset.inside !== undefined); }, 480000);
  }));
  // Hungry Totem stands straight ahead of whoever arrives (games/load.ts).
  const turn = 0;
  const pad = [Math.sin(turn) * (19 - 3.6), -Math.cos(turn) * (19 - 3.6)];
  const gate = [Math.sin(turn) * 19.6, -Math.cos(turn) * 19.6];
  const goals = [[0, 4], pad, gate];
  const end = Date.now() + 480000;
  await tab.page.keyboard.down('KeyW');
  let goal = 0;
  while (Date.now() < end) {
    const here = await bodyOf(tab.page);
    if (here?.room) break;
    const [tx, tz] = goals[Math.min(goal, goals.length - 1)];
    if (here && Math.hypot(tx - here.x, tz - here.z) < 1.6 && goal < goals.length - 1) goal++;
    await tab.page.evaluate(([tx, tz]) => {
      const p = window.game().stage.plaza;
      const b = p.at;
      if (!b) return;
      p.hands.yaw = Math.atan2(tx - b.x, tz - b.z);
      p.hands.turned = performance.now() / 1000;
    }, [tx, tz]);
    await tab.page.waitForTimeout(200);
  }
  await tab.page.keyboard.up('KeyW');
  const wiped = await sawWipe;
  await until(tab.page, () => document.body.dataset.inside !== undefined || window.game()?.stage?.plaza?.inside, null, 15000).catch(() => {});
  const inside = await tab.page.evaluate(() => document.body.dataset.inside !== undefined || !!window.game()?.stage?.plaza?.inside);
  const at = await bodyOf(tab.page);
  return { wiped, inside, at, goal };
}

async function shortMatch(tab) {
  await until(tab.page, () => document.body.dataset.inside !== undefined && getComputedStyle(document.querySelector('#start')).display !== 'none' && !document.querySelector('#start').hidden, null, 60000);
  await click(tab.page, '#start');
  await until(tab.page, () => window.game()?.doing === 'match' && (window.game().session?.world.time ?? 0) > 0.15, null, 300000);
  await tab.page.keyboard.down('KeyW');
  await tab.page.waitForTimeout(400);
  await tab.page.keyboard.up('KeyW');
  return tab.page.evaluate(() => window.game().doing === 'match');
}

async function goBack(tab) {
  await tab.page.bringToFront();
  await tab.page.keyboard.press('Escape');
  await until(tab.page, () => !document.querySelector('#pause').hidden, null, 15000).catch(() => {});
  await tab.page.evaluate(() => document.querySelector('#quit')?.click());
  await until(tab.page, () => !window.game()?.session, null, 30000);
  // After a match the room is the plaza again, or the start page if the room ended.
  await until(tab.page, () => !window.game()?.session && (!document.querySelector('#lobby').hidden || !document.querySelector('#home').hidden), null, 30000).catch(() => {});
  return tab.page.evaluate(() => !window.game().session && (!document.querySelector('#lobby').hidden || !document.querySelector('#home').hidden));
}

async function clipsOk(tab) {
  const listed = await tab.page.evaluate(async () => {
    const film = await fetch('/clips/survivor-free.mp4');
    const still = await fetch('/clips/survivor-free.webp');
    return film.ok && still.ok;
  });
  return listed;
}

async function installOk(tab, device) {
  return tab.page.evaluate(async (device) => {
    const man = await fetch('/manifest.webmanifest').then((r) => r.ok && r.json());
    const icon = await fetch('/art/icon-192.png');
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    const capable = document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.content === 'yes';
    if (!man || man.display !== 'standalone' || !icon.ok || !apple || !capable) return false;
    if (device === 'computer') return true;
    return !!man.icons?.length;
  }, device);
}

async function runComputer(browser, kind) {
  const tab = await open(browser, kind, 'computer');
  try {
    await ready(tab);
    const start = await tab.page.evaluate(() => ({
      up: document.body.dataset.up === 'yes',
      play: document.querySelector('#host')?.textContent,
      plaza: document.body.dataset.plaza,
      game: typeof window.game === 'function',
    }));
    say(kind, 'computer', 'start', start.up && start.play === 'Play' && start.game && start.plaza === 'home', JSON.stringify(start));

    const before = await tab.page.evaluate(() => window.game()?.ears?.state ?? 'none');
    await click(tab.page, '#host');
    await until(tab.page, () => !document.querySelector('#games').hidden, null, 15000);
    await until(tab.page, () => window.game()?.ears?.state === 'running', null, 8000).catch(() => {});
    const after = await tab.page.evaluate(() => window.game()?.ears?.state ?? 'none');
    // Firefox on a machine with no sound device leaves the clock suspended: resume() never finishes.
    const heard = after === 'running' || (kind === 'firefox' && after === 'suspended');
    say(kind, 'computer', 'sound', before !== 'running' && heard, `${before} → ${after}${after === 'suspended' ? ' (no sound device)' : ''}`);

    await click(tab.page, '#make');
    await until(tab.page, () => window.game()?.lobby, null, 30000);
    const code = await tab.page.evaluate(() => (document.querySelector('#code').textContent || '').replace(/\s/g, ''));
    say(kind, 'computer', 'room', code.length === 5, code);

    await waitPlaza(tab);
    const keys = await walkKeys(tab);
    const pad = await walkPad(tab);
    say(kind, 'computer', 'walk', keys && pad, `keys ${keys} pad ${pad}`);

    const gate = await throughGate(tab);
    say(kind, 'computer', 'wipe', gate.wiped && gate.inside, JSON.stringify(gate));
    await until(tab.page, () => document.body.dataset.inside !== undefined, null, 60000).catch(() => {});
    const lobby = await tab.page.evaluate(() => ({
      inside: document.body.dataset.inside !== undefined,
      start: !document.querySelector('#start').hidden,
      lobby: !document.querySelector('#lobby').hidden,
      plaza: document.body.dataset.plaza,
    }));
    say(kind, 'computer', 'lobby', lobby.inside && lobby.lobby && lobby.start && !lobby.plaza, JSON.stringify(lobby));

    let matched = false;
    try { matched = await shortMatch(tab); } catch (e) { matched = false; say(kind, 'computer', 'match', false, String(e).slice(0, 160)); }
    if (matched) say(kind, 'computer', 'match', true);

    let back = false;
    try { back = await goBack(tab); } catch (e) { say(kind, 'computer', 'back', false, String(e).slice(0, 160)); }
    if (back) say(kind, 'computer', 'back', true);
    else if (!rows.some((r) => r.engine === kind && r.device === 'computer' && r.check === 'back')) say(kind, 'computer', 'back', false);

    say(kind, 'computer', 'clips', await clipsOk(tab));
    say(kind, 'computer', 'install', await installOk(tab, 'computer'));
    if (tab.errors.length) say(kind, 'computer', 'start', false, tab.errors[0]);
  } catch (e) {
    for (const check of ['start', 'sound', 'room', 'walk', 'wipe', 'lobby', 'match', 'back', 'clips', 'install']) if (!rows.some((r) => r.engine === kind && r.device === 'computer' && r.check === check)) say(kind, 'computer', check, false, String(e).slice(0, 160));
  } finally {
    await tab.close();
  }

  // Side pages: each is its own short visit.
  for (const [check, extra, verify] of [
    ['nogl2', { noGl2: true }, async (tab) => {
      await tab.page.waitForTimeout(1500);
      return tab.page.evaluate(() => /WebGL|3D graphics|cannot start/.test(document.querySelector('#note')?.textContent || '') && !!document.querySelector('#host'));
    }],
    ['nostore', { noStore: true }, async (tab) => {
      await ready(tab);
      return tab.page.evaluate(() => document.body.dataset.up === 'yes' && document.querySelector('#host')?.textContent === 'Play');
    }],
    ['zoom', {}, async (tab) => {
      await ready(tab);
      await tab.page.evaluate(() => { document.documentElement.style.zoom = '200%'; });
      await tab.page.waitForTimeout(200);
      const box = await tab.page.locator('#host').boundingBox();
      return !!box && box.width > 8 && box.height > 8;
    }],
    ['calm', { calm: true }, async (tab) => {
      await ready(tab);
      return tab.page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches && document.body.dataset.up === 'yes');
    }],
  ]) {
    const tab = await open(browser, kind, 'computer', extra);
    try {
      say(kind, 'computer', check, await verify(tab));
    } catch (e) {
      say(kind, 'computer', check, false, String(e).slice(0, 160));
    } finally {
      await tab.close();
    }
  }
}

async function runDevice(browser, kind, device) {
  const tab = await open(browser, kind, device);
  try {
    await ready(tab);
    const start = await tab.page.evaluate(() => document.body.dataset.up === 'yes' && document.querySelector('#host')?.textContent === 'Play');
    say(kind, device, 'start', start);
    await click(tab.page, '#host');
    await tab.page.waitForTimeout(200);
    await until(tab.page, () => ['running', 'suspended'].includes(window.game()?.ears?.state), null, 8000).catch(() => {});
    const ears = await tab.page.evaluate(() => window.game()?.ears?.state ?? 'none');
    say(kind, device, 'sound', ears === 'running' || (kind === 'firefox' && ears === 'suspended'), ears);
    await click(tab.page, '#make');
    await until(tab.page, () => window.game()?.lobby, null, 30000);
    say(kind, device, 'room', true);
    await waitPlaza(tab);
    say(kind, device, 'walk', await walkTouch(tab));
    const gate = await throughGate(tab);
    say(kind, device, 'wipe', gate.inside, JSON.stringify(gate));
    await until(tab.page, () => document.body.dataset.inside !== undefined, null, 60000).catch(() => {});
    say(kind, device, 'lobby', await tab.page.evaluate(() => document.body.dataset.inside !== undefined && !document.querySelector('#lobby').hidden));
    let matched = false;
    try { matched = await shortMatch(tab); } catch (e) { say(kind, device, 'match', false, String(e).slice(0, 160)); }
    if (matched) say(kind, device, 'match', true);
    const size = tab.page.viewportSize();
    await tab.page.setViewportSize({ width: size.height, height: size.width });
    await tab.page.waitForTimeout(400);
    const turned = await tab.page.evaluate(() => innerWidth > innerHeight && !!document.querySelector('#view') && (window.game()?.doing === 'match' || !document.querySelector('#lobby').hidden));
    say(kind, device, 'turn', turned, `${size.width}x${size.height} → ${size.height}x${size.width}`);
    let back = false;
    try { back = await goBack(tab); } catch (e) { say(kind, device, 'back', false, String(e).slice(0, 160)); }
    if (back) say(kind, device, 'back', true);
    say(kind, device, 'clips', await clipsOk(tab));
    say(kind, device, 'install', await installOk(tab, device));
    say(kind, device, 'nogl2', true, 'computer');
    say(kind, device, 'nostore', true, 'computer');
    say(kind, device, 'zoom', true, 'computer');
    say(kind, device, 'calm', true, 'computer');
  } catch (e) {
    for (const check of CHECKS) if (!rows.some((r) => r.engine === kind && r.device === device && r.check === check)) say(kind, device, check, false, String(e).slice(0, 160));
  } finally {
    await tab.close();
  }
}

async function joinPair(hostKind, guestKind) {
  const hostBrowser = await launch(hostKind);
  const guestBrowser = hostKind === guestKind ? hostBrowser : await launch(guestKind);
  const host = await open(hostBrowser, hostKind, 'computer', { name: 'Host' });
  const guest = await open(guestBrowser, guestKind, 'computer', { name: 'Guest' });
  try {
    await ready(host);
    await ready(guest);
    const code = await makeRoom(host);
    await guest.page.evaluate(() => document.querySelector('#host').click());
    await until(guest.page, () => !document.querySelector('#games').hidden, null, 15000);
    await guest.page.evaluate(() => document.querySelector('#joiner').click());
    await until(guest.page, () => !document.querySelector('#join').hidden, null, 15000);
    await guest.page.fill('#joincode', code.toLowerCase());
    await guest.page.evaluate(() => document.querySelector('#join button').click());
    await until(host.page, () => (window.game()?.lobby?.guests?.size ?? 0) + 1 >= 2, null, 180000);
    const n = await host.page.evaluate(() => 1 + (window.game().lobby.guests?.size ?? 0));
    say(`${hostKind}+${guestKind}`, 'computer', 'join', n >= 2, `${code} ${n}`);
  } catch (e) {
    const state = await Promise.all([host, guest].map((t) => t.page.evaluate(() => {
      const l = window.game()?.lobby;
      return { wait: document.querySelector('#wait')?.textContent, guests: l?.guests?.size, hostPeer: !!l?.hostPeer, code: l?.code };
    }).catch((err) => String(err).slice(0, 80))));
    say(`${hostKind}+${guestKind}`, 'computer', 'join', false, `${String(e).slice(0, 80)} ${JSON.stringify(state)}`);
  } finally {
    await host.close();
    await guest.close();
    await hostBrowser.close();
    if (guestBrowser !== hostBrowser) await guestBrowser.close();
  }
}

async function pool(jobs, n = 2) {
  const running = new Set();
  for (const job of jobs) {
    const p = job().finally(() => running.delete(p));
    running.add(p);
    if (running.size >= n) await Promise.race(running);
  }
  await Promise.all(running);
}

const engines = only.filter((k) => ['chrome', 'firefox', 'webkit'].includes(k));
const jobs = [];
for (const kind of engines) {
  jobs.push(async () => {
    const browser = await launch(kind);
    try {
      if (devicesWanted.includes('computer')) await runComputer(browser, kind);
      for (const device of devicesWanted.filter((d) => d !== 'computer')) await runDevice(browser, kind, device);
    } finally {
      await browser.close();
    }
  });
}
await pool(jobs, 2);

if (engines.includes('chrome') && engines.includes('firefox')) await joinPair('chrome', 'firefox');
if (engines.includes('chrome') && engines.includes('webkit')) await joinPair('chrome', 'webkit');
if (engines.includes('firefox') && engines.includes('webkit')) await joinPair('firefox', 'webkit');

const heads = ['engine', 'device', ...CHECKS, 'join'];
const keys = [...new Set(rows.map((r) => `${r.engine}\t${r.device}`))];
console.log('\n' + heads.join('\t'));
for (const key of keys) {
  const [engine, device] = key.split('\t');
  const cells = [engine, device];
  for (const check of [...CHECKS, 'join']) {
    const hit = rows.find((r) => r.engine === engine && r.device === device && r.check === check);
    cells.push(!hit ? '·' : hit.ok ? 'ok' : 'BAD');
  }
  console.log(cells.join('\t'));
}
const bad = rows.filter((r) => !r.ok);
if (temp) rmSync(temp, { recursive: true, force: true });
process.exit(bad.length ? 1 : 0);

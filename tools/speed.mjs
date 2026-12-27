// npm run build && node tools/speed.mjs [dist]   (Chrome and Playwright, as in party.mjs)
// Times in ms. paintB, plazaB and allB include the worker and partial responses.
// blocked sums the part of every long task beyond 50 ms through the first step.
// mb0/1/5 are live JS heap + backing stores in MiB at the plaza, after GC.
// SPEED_OUT is an optional path prefix for captures. SPEED_OFFLINE=1 tries Practice too.
// Cold link to the first rendered step in a private room. No relays or other players.
// The phone's slowdown ends after walking. Both then play five short rounds at full speed.
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { headersOf } from './serve.mjs';
import { runnerImport } from 'vite';

const { module: { GATES, RADIUS, along } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });

const { chromium } = createRequire(process.env.PLAYWRIGHT_AT ?? import.meta.url)('playwright');
const dir = process.argv[2] ?? 'dist';
const headers = headersOf(dir);
readFileSync(join(dir, 'index.html'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp' };
const files = new Map();
function read(path) {
  if (files.has(path)) return files.get(path);
  const raw = path === '/ice' ? Buffer.from('{"iceServers":[]}') : readFileSync(join(dir, path === '/' ? 'index.html' : path));
  const br = /\.(js|css|svg|webmanifest|wasm)$/.test(path) || path === '/';
  const body = br ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) : raw;
  const type = path === '/ice' ? 'application/json' : types[extname(path)] ?? 'application/octet-stream';
  const file = { body, headers: { ...headers(path), 'content-type': path === '/' ? 'text/html' : type, 'content-length': body.length, ...(br && { 'content-encoding': 'br' }) } };
  files.set(path, file);
  return file;
}

// One shared 200,000 byte/s link, including workers and the offline copy. Count compressed
// response bytes as sent, including partial transfers, never memory or disk cache hits.
async function serve(phone) {
  const sent = [], pending = [];
  let slow = phone, last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    let left = slow ? Math.floor((now - last) * 200) : Infinity;
    last = now;
    while (left && pending.length) {
      const item = pending.shift();
      const { res, path, body } = item;
      if (res.destroyed) continue;
      const n = Math.min(left, 2000, body.length - item.at);
      res.write(body.subarray(item.at, item.at + n));
      item.at += n;
      sent.push([Date.now(), path, n]);
      left -= n;
      if (item.at === body.length) res.end();
      else pending.push(item);
    }
  }, 10);
  const server = createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/log') return void res.writeHead(204).end();
    try {
      const { body, headers } = read(path);
      setTimeout(() => {
        res.writeHead(200, headers);
        pending.push({ res, body, path, at: 0 });
      }, slow ? 150 : 0);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    fast() { slow = false; },
    close() { clearInterval(timer); server.close(); },
    bytes: (through = Infinity) => sent.reduce((sum, [time, , n]) => sum + (time <= through ? n : 0), 0),
    sent,
  };
}

const gate = GATES.find((g) => g.game === 'hungry-totem');
const pad = along(gate.turn, RADIUS - 1.6);
const shot = process.env.SPEED_OUT;
const log = (...args) => { if (shot) console.log(new Date().toISOString(), ...args); };
async function measure(phone) {
  const kind = phone ? 'phone' : 'laptop';
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
  const link = await serve(phone);
  try {
    const page = await browser.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => { console.error(e); errors.push(e); });
    page.setDefaultTimeout(240000);
    await page.routeWebSocket(/.*/, () => {});
    const cdp = await page.context().newCDPSession(page);
    if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript((slow) => {
      if (slow) Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g', rtt: 150, downlink: 1.6 } });
      localStorage.setItem('listed', 'no');
      localStorage.setItem('friend-slops person', '0');
      localStorage.setItem('name', 'Sam');
      window.blocks = [];
      new PerformanceObserver((l) => window.blocks.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true });
    }, phone);
    log(kind, 'start');
    await page.goto(link.url + '/?test&quality=auto&seed=3', { waitUntil: 'commit' });
    await page.waitForFunction(() => !!window.game);
    log(kind, 'app ready');
    await page.evaluate(() => { document.getElementById('host').click(); document.getElementById('make').click(); });
    // Capture both frames in the page. Waiting for a CDP round trip to push W
    // can add several software-rendered frames between readiness and input.
    const { origin, paint, first, walk, blocks, calls, triangles, frame, marks } = await page.evaluate(async () => {
      const next = () => new Promise(requestAnimationFrame);
      const key = (type) => dispatchEvent(new KeyboardEvent(type, { key: 'w', code: 'KeyW', cancelable: true }));
      const until = async (what) => {
        while (!what()) {
          if (performance.now() > 120000) throw Error('Plaza did not become walkable');
          await next();
        }
        return performance.now();
      };
      const first = await until(() => window.game().stage.plaza?.hands.on);
      key('keydown');
      const walk = await until(() => window.game().stage.plaza.bodies[0].speed > 0);
      key('keyup');
      const start = await next();
      let end, calls = 0, triangles = 0;
      for (let i = 0; i < 5; i++) {
        end = await next();
        const stats = window.game().view.renderer.info.render;
        calls += stats.calls;
        triangles += stats.triangles;
      }
      return { origin: performance.timeOrigin, paint: performance.getEntriesByName('first-contentful-paint')[0].startTime,
        first, walk, calls: Math.round(calls / 5), triangles: Math.round(triangles / 5),
        frame: Math.round((end - start) / 5), blocks: window.blocks, marks: performance.getEntriesByType('mark') };
    });
    const stalls = blocks.filter(([at]) => at <= walk).map(([, d]) => d);
    const result = { device: kind, paint: Math.round(paint), paintB: link.bytes(origin + paint), plaza: Math.round(first), plazaB: link.bytes(origin + first), walk: Math.round(walk), blocked: stalls.reduce((n, d) => n + d - 50, 0), worst: Math.max(0, ...stalls), frame, calls, triangles };
    log(result);
    link.fast();
    if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    if (shot) {
      writeFileSync(shot + '-' + kind + '.json', JSON.stringify({ origin, blocks, marks, sent: link.sent }));
      await page.screenshot({ path: shot + '-' + kind + '.png' });
    }
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage');
      return Math.round((usedSize + backingStorageSize) / 1048576);
    };
    result.mb0 = await heap();
    if (process.env.SPEED_WALK) return result;
    // The CPU renderer can spend seconds shading a single frame. Keep the scenes,
    // draw calls and buffers for the heap test but skip rasterizing the five loops.
    await page.evaluate(() => {
      const gl = window.game().view.renderer.getContext();
      gl.enable(gl.RASTERIZER_DISCARD);
    });
    for (let i = 1; i <= 5; i++) {
      await page.evaluate(([x, z]) => { Object.assign(window.game().stage.plaza.bodies[0], { x, z, vx: 0, vz: 0 }); }, pad);
      await page.waitForFunction(() => document.body.hasAttribute('data-inside') && !window.game().stage.plaza.wipe.busy);
      log(kind, i, 'camp');
      await page.evaluate(() => document.getElementById('start').click());
      await page.waitForFunction(() => window.game().doing === 'match');
      log(kind, i, 'match');
      await page.evaluate(() => document.getElementById('quit').click());
      await page.waitForFunction(() => window.game().stage.onPlaza && !window.game().lobby);
      await page.evaluate(() => { document.getElementById('host').click(); document.getElementById('make').click(); });
      await page.waitForFunction(() => window.game().stage.plaza.hands.on && window.game().lobby?.hosting);
      if (i === 1 || i === 5) result['mb' + i] = await heap();
      log(kind, i, 'returned');
    }
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
    result.allB = link.bytes();
    if (process.env.SPEED_OFFLINE && !phone) {
      // A new page without a connection must be able to open the cached plaza and start Practice.
      await page.context().setOffline(true);
      await page.goto(link.url + '/?test&quality=auto&seed=3', { waitUntil: 'commit' });
      await page.waitForFunction(() => window.game?.().stage.onPlaza);
      log(kind, 'offline plaza');
      await page.evaluate(() => {
        document.getElementById('practice').click();
        document.querySelector('[data-role=survivor]').click();
      });
      await page.waitForFunction(() => window.game().doing === 'match');
      log(kind, 'offline match');
    }
    if (errors.length) throw errors[0];
    return result;
  } finally { link.close(); await browser.close(); }
}
console.table(await Promise.all([measure(false), measure(true)]));

/**
 * What a first visit on a phone waits for: an empty cache, 200 kB a second, 150 ms to the server, a processor four times slower.
 *   node tools/first-visit.mjs DIST[,DIST…] [RUNS]     one round of all of them at once, so that a busy machine is busy for each
 * photo: the title is seen. play: its button works. plaza: you can walk. gate: from the casino's threshold to its lobby, straight away.
 * The numbers are the middle of all rounds. Needs a graphics card.
 */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createSecureServer } from 'node:http2';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';
import { chromium } from 'playwright';
import { headersOf } from './serve.mjs';

const dirs = (process.argv[2] ?? 'dist').split(','), rounds = Number(process.argv[3] ?? 3);
const RATE = 200, LAG = 150;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp' };
const packed = new Map();

function read(dir, path) {
  const file = join(dir, path === '/' ? 'index.html' : path);
  if (!packed.has(file)) {
    const raw = readFileSync(file), small = /\.(html|js|css|svg|webmanifest|wasm)$/.test(file);
    packed.set(file, { small, body: small ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }) : raw });
  }
  return packed.get(file);
}

/** HTTP/2 as on the live site, which wants a certificate. Nobody checks this one. */
const own = mkdtempSync(join(tmpdir(), 'first-visit-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-keyout', join(own, 'key'), '-out', join(own, 'cert')], { stdio: 'ignore' });
const keys = { key: readFileSync(join(own, 'key')), cert: readFileSync(join(own, 'cert')) };
rmSync(own, { recursive: true });

/** One line for everything. What the browser calls urgent goes first, the rest shares evenly. */
async function line(dir) {
  const headers = headersOf(dir), waiting = [];
  const files = [];
  let sent = 0, last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    let left = Math.floor((now - last) * RATE);
    last = now;
    while (left > 0 && waiting.length) {
      const next = waiting.reduce((best, item, i) => item.urgent < waiting[best].urgent ? i : best, 0);
      const [item] = waiting.splice(next, 1);
      if (item.res.destroyed) continue;
      const n = Math.min(left, 2000, item.body.length - item.at);
      item.res.write(item.body.subarray(item.at, item.at += n));
      sent += n;
      left -= n;
      if (item.at >= item.body.length) { item.res.end(); files.push([Date.now(), item.path, item.body.length, item.urgent]); }
      else waiting.push(item);
    }
  }, 10);
  const server = createSecureServer(keys, (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    if (path === '/log') return void res.writeHead(204).end();
    if (path === '/ice') return void res.writeHead(200, { 'content-type': 'application/json' }).end('{"iceServers":[]}');
    try {
      const { body, small } = read(dir, path);
      setTimeout(() => {
        res.writeHead(200, { ...headers(path), 'content-type': path === '/' ? 'text/html' : TYPES[extname(path)] ?? 'application/octet-stream', ...(small && { 'content-encoding': 'br' }) });
        waiting.push({ res, body, path, at: 0, urgent: Number(/u=(\d)/.exec(req.headers.priority)?.[1] ?? 3) });
      }, LAG);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { url: `https://127.0.0.1:${server.address().port}`, files, kb: () => Math.round(sent / 1000), close() { clearInterval(timer); server.close(); } };
}

async function visit(dir) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
  const net = await line(dir);
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
    page.setDefaultTimeout(90000);
    await page.routeWebSocket(/.*/, () => {});
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      localStorage.setItem('friend-slops person', '0');
      localStorage.setItem('name', 'Sam');
      window.seen = {};
      const look = () => {
        const photo = document.getElementById('photo'), g = window.game?.();
        if (photo?.complete && photo.naturalWidth) seen.photo ??= performance.now();
        if (g) seen.play ??= performance.now();
        if (g && !seen.pressed) { seen.pressed = true; document.getElementById('host').click(); document.getElementById('make').click(); }
        if (g?.stage.onPlaza && g.stage.plaza?.hands.on && !g.stage.plaza.title) seen.plaza ??= performance.now();
        if (g?.casino?.visible) seen.gate ??= performance.now();
        if (!seen.gate) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    const out = {};
    await page.goto(net.url + '/?test', { waitUntil: 'commit' });
    for (const what of ['photo', 'play', 'plaza']) {
      await page.waitForFunction((what) => window.seen[what], what);
      out[what + 'KB'] = net.kb();
    }
    const mark = Date.now();
    const from = await page.evaluate(() => {
      const plaza = window.game().stage.plaza, body = plaza.bodies[plaza.me];
      body.x = Math.sin(0.84) * 18;
      body.z = -Math.cos(0.84) * 18;
      return performance.now();
    });
    await page.waitForFunction(() => window.seen.gate);
    out.gateKB = net.kb();
    const seen = await page.evaluate(() => window.seen);
    if (process.env.FILES) console.log(net.files.map(([at, path, size, urgent]) => `${((at - mark) / 1000).toFixed(1)}s u${urgent} ${Math.round(size / 1000)}k ${path}`).join('\n'));
    return { photo: seen.photo, play: seen.play, plaza: seen.plaza, gate: seen.gate - from, ...out };
  } finally { net.close(); await browser.close(); }
}

const all = dirs.map(() => []);
for (let i = 0; i < rounds; i++) (await Promise.all(dirs.map(visit))).forEach((r, k) => all[k].push(r));
const middle = (list) => Math.round(list.sort((a, b) => a - b)[list.length >> 1]);
console.table(Object.fromEntries(dirs.map((dir, k) => [dir.split('/').at(-1), Object.fromEntries(Object.keys(all[k][0]).map((key) => [key, middle(all[k].map((r) => r[key]))]))])));

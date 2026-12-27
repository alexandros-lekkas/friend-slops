/**
 * What the party effects cost in a game, on a phone: node tools/juice.mjs OUT [--film]. Run from the project root, on a machine with a graphics card.
 * Three ways take turns in one page: off, as in play (eight people running and landing) and a storm (bursts, shakes and kicks all the time).
 * --film saves a round instead, 15 pictures a second, from the countdown to the results.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const out = process.argv[2], film = process.argv.includes('--film');
mkdirSync(out, { recursive: true });
const html = readFileSync('index.html', 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');

async function setup(film) {
  const { Drawing } = await import('/src/render/drawing.ts');
  const { Juice } = await import('/src/games/juice.ts');
  await import('/src/ui.css');
  const { default: open } = await import('/test/hop/entrance.ts');
  const drawing = new Drawing(document.getElementById('view'));
  for (const _ of drawing.buildSteps()) { /* build post */ }
  drawing.begin();
  const who = Array.from({ length: film ? 1 : 8 }, (_, look) => ({ peer: look ? 'p' + look : '', name: 'Ada Ben Cleo Dan Eve Finn Gus Hana'.split(' ')[look], look }));
  const room = { hosting: true, who, gate() {}, playerKey: (id) => id || 'me' };
  const keys = { seq: 0, mx: 0, mz: 0, yaw: Math.PI, pitch: 0, sprint: false, jump: false };
  const app = {
    id: 'hop', drawing, room: () => room, tuning: () => false, speaking: () => false, talking: () => new Set(), finish() {}, outside() {}, leave() {}, invite() {}, settings() {}, mic() {},
    sound: { effect() {}, need() {}, call() {} },
    controls: { yaw: Math.PI, pitch: 0.08, touch: true, active: true, lock: async () => {}, unlock() {}, tapped: () => false, read: () => ({ ...keys, yaw: app.controls.yaw }) },
  };
  document.body.removeAttribute('data-plaza');
  document.body.dataset.inside = 'hop';
  // Only the game itself, none of the menus around it.
  const view = document.getElementById('view');
  document.body.replaceChildren(view);
  Object.assign(view.style, { visibility: 'visible', opacity: 1 });
  const visit = open(app);
  visit.start(room);
  for (const f of who.slice(1)) visit.match.receive(f.peer, { t: 'here', game: 'hop', round: visit.match.round });
  const DT = 1 / 60;
  let index = 0;
  const step = () => { visit.tick(); visit.frame(DT, 10 + index++ * DT); };
  step();
  // People and shaders come a little later.
  for (let i = 0; i < 40; i++) { visit.frame(DT, 10); await new Promise((r) => setTimeout(r, 50)); }
  window.step = step;
  window.keys = keys;
  window.where = () => ({ screen: document.querySelector('.gate-play').dataset.screen, clock: visit.current?.world.clock, card: drawing.canvas?.dataset.card });
  const { begin, end, burst, foot } = Juice.prototype, gl = drawing.renderer.getContext(), pixel = new Uint8Array(4);
  // Everybody runs round and hops, for as long as it takes.
  const run = () => {
    const { world } = visit.current, t = index * DT;
    world.clock = 1;
    for (const p of world.players) {
      const a = t * 1.2 + p.id * Math.PI / 4;
      Object.assign(p, { x: Math.cos(a) * 3, z: 1 + Math.sin(a) * 2.4, vx: -Math.sin(a) * 3.6, vz: Math.cos(a) * 3.6, y: Math.max(0, Math.sin(t * 5 + p.id)) * 0.6, yaw: -a });
    }
    visit.current.frame(1);
  };
  window.measure = (way, count) => {
    const off = way === 'off', { juice } = visit;
    Object.assign(Juice.prototype, off ? { begin() {}, burst() {}, foot() {}, end() { this.particles.mesh.visible = this.prints.visible = false; } } : { begin, end, burst, foot });
    const samples = [];
    for (let i = -8; i < count; i++) {
      run();
      if (way === 'storm' && index % 6 === 0) {
        for (const kind of ['confetti', 'splash', 'sparks']) juice.burst(kind, Math.sin(index) * 3, 0.5, Math.cos(index), 2);
        juice.shake();
        juice.kick();
      }
      const from = performance.now();
      visit.frame(DT, 10 + index++ * DT);
      const sent = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i >= 0) samples.push([sent - from, performance.now() - from, drawing.renderer.info.render.calls, drawing.renderer.info.render.triangles]);
    }
    return samples;
  };
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  return { card: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER), size: [gl.drawingBufferWidth, gl.drawingBufferHeight] };
}

const server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 0, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const median = (v) => v.sort((a, b) => a - b)[v.length >> 1];
try {
  const page = await browser.newPage(film ? { viewport: { width: 720, height: 405 } } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page.on('pageerror', (e) => console.error(e.message));
  const url = server.resolvedUrls.local[0];
  await page.route(url + 'juice', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  await page.goto(url + 'juice');
  const about = await page.evaluate(setup, film);
  console.log(about);
  if (/swiftshader|llvmpipe/i.test(about.card)) throw Error('Needs a graphics card.');
  if (film) {
    for (let i = 0, after = 0; i < 400 && after < 24; i++) {
      const { screen, clock } = await page.evaluate(() => {
        for (let k = 0; k < 4; k++) {
          const { clock } = window.where();
          Object.assign(window.keys, { mz: clock > 0.1 ? -1 : 0, jump: clock > 0.5 });
          window.step();
        }
        return window.where();
      });
      if (screen === 'results') after++;
      await page.screenshot({ path: join(out, `f-${String(i).padStart(3, '0')}.png`) });
      if (i % 20 === 0) console.log(i, screen, clock);
    }
  } else {
    const session = await page.context().newCDPSession(page), all = {};
    for (const rate of [1, 4]) {
      await session.send('Emulation.setCPUThrottlingRate', { rate });
      const rows = { off: [], play: [], storm: [] };
      for (let i = 0; i < 8; i++) for (const way of i % 2 ? ['storm', 'play', 'off'] : ['off', 'play', 'storm']) rows[way].push(await page.evaluate(([w, n]) => window.measure(w, n), [way, 24]));
      for (const [way, trials] of Object.entries(rows)) {
        const s = trials.flat(), at = (i) => +median(s.map((x) => x[i])).toFixed(2);
        // Each turn against the one without effects beside it.
        const more = +median(trials.map((t, i) => median(t.map((x) => x[1])) - median(rows.off[i].map((x) => x[1])))).toFixed(2);
        console.log(`CPU ${rate}x ${way}`, all[rate + way] = { submit: at(0), frame: at(1), more, calls: Math.max(...s.map((x) => x[2])), triangles: Math.max(...s.map((x) => x[3])) });
      }
    }
    writeFileSync(join(out, 'cost.json'), JSON.stringify({ about, all }, null, 1));
  }
} finally {
  await browser.close();
  await server.close();
}

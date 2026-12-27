/**
 * An evening in another browser, together with one Chrome in a room.
 *   node tools/other-browsers.mjs <webkit|iphone|iphoneside|firefox> <plaza|offline|again|games,with,commas> [--dist dir] [--out dir]
 * plaza: walk, wave, microphone refused and given, settings, leave. offline: a first visit, a second one and one without a line.
 * again: into the first game named after it and out again five times, with what the page holds. Build first: npm run build.
 *
 * Firefox without a screen has no WebGL. On the graphics card it needs a compositor, for example
 *   weston --backend=headless --renderer=gl --socket=other   and here WAYLAND_DISPLAY=other MOZ_ENABLE_WAYLAND=1
 * WebKit on Linux needs GStreamer's plugins and a sound server (a silent one will do), or its page dies when it is asked for microphones.
 * It is not Safari: the bars, the notch, the memory limit, the ringer switch and real fingers are only on a real iPhone.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, firefox, webkit } from 'playwright';
import { runnerImport } from 'vite';
import { serve } from './serve.mjs';

const args = process.argv.slice(2), opt = (name, other) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : other);
const dist = opt('--dist', 'dist'), out = opt('--out', join(tmpdir(), 'other-browsers')), [kind = 'iphone', part = 'plaza', again = 'broke-by-midnight'] = args;
mkdirSync(out, { recursive: true });
const { module: { GATES, RADIUS, gatePoint } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });
const pads = Object.fromEntries(GATES.map((g) => [g.game, gatePoint(g, RADIUS - 1.6)]));

/** Between browser and server, so that the line can be cut. page.route() would keep the service worker out of it. */
const behind = await serve(dist);
const line = createServer((q, r) => {
  const on = request(behind + q.url, { method: q.method, headers: q.headers }, (a) => { r.writeHead(a.statusCode, a.headers); a.pipe(r); });
  on.on('error', () => r.destroy());
  q.pipe(on);
}).listen(0, '127.0.0.1');
await new Promise((done) => line.once('listening', done));
const url = `http://127.0.0.1:${line.address().port}`;

const began = Date.now();
setTimeout(() => { console.log('Five minutes are up.'); process.exit(1); }, 300000).unref();
let bad = 0;
const log = (...a) => console.log(((Date.now() - began) / 1000).toFixed(1).padStart(6), ...a);
/** Every step has its own fault, and the evening goes on. */
async function step(name, fn) {
  try { const r = await fn(); log('ok ', name, r === undefined ? '' : JSON.stringify(r)); } catch (e) { bad++; log('BAD', name, String(e.message ?? e).split('\n')[0]); }
}
const until = (p, fn, arg, timeout = 40000) => p.waitForFunction(fn, arg, { timeout, polling: 100 });

const phone = kind.startsWith('iphone');
const KINDS = {
  chrome: { viewport: { width: 900, height: 600 } }, webkit: { viewport: { width: 1280, height: 720 } }, firefox: { viewport: { width: 1280, height: 720 } },
  iphone: devices['iPhone 15'], iphoneside: devices['iPhone 15 landscape'],
};
const launch = (name) => name === 'chrome' ? chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns'] })
  : name === 'firefox' ? firefox.launch({ headless: !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY, firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.peerconnection.ice.obfuscate_host_addresses': false, 'media.peerconnection.ice.loopback': true } })
    : webkit.launch();

/** A relay of our own: public ones come and go. */
const asked = new Set();
function relay(ws) {
  const mine = new Map(), put = (to, m) => { try { to.send(JSON.stringify(m)); } catch { /* They left. */ } };
  ws.onMessage((raw) => {
    const [type, a, filter] = JSON.parse(raw);
    if (type === 'REQ' || type === 'CLOSE') { asked.delete(mine.get(a)); mine.delete(a); }
    if (type === 'REQ') { const q = { ws, id: a, filter }; mine.set(a, q); asked.add(q); put(ws, ['EOSE', a]); }
    if (type !== 'EVENT') return;
    put(ws, ['OK', a.id, true, '']);
    const topic = a.tags.find((t) => t[0] === 'x')?.[1];
    for (const q of asked) if (q.ws.url() === ws.url() && q.filter?.kinds?.includes(a.kind) && q.filter['#x']?.includes(topic)) put(q.ws, ['EVENT', q.id, a]);
  });
  ws.onClose(() => { for (const q of mine.values()) asked.delete(q); });
}

async function open(browser, name, context) {
  context ??= await browser.newContext(KINDS[name]);
  const p = await context.newPage(), said = new Set();
  p.setDefaultTimeout(12000);
  p.on('pageerror', (e) => { bad++; log(name, 'PAGE ERROR', e.message); });
  p.on('crash', () => { bad++; log(name, 'CRASHED'); });
  p.on('console', (m) => { const t = m.text().slice(0, 240); if (m.type() === 'error' && !said.has(t)) { said.add(t); log(name, 'says', t); } });
  await p.routeWebSocket(/^wss:/, relay);
  await p.addInitScript((n) => {
    localStorage.setItem('name', n); localStorage.setItem('taught', '1'); localStorage.setItem('listed', 'no');
    // Firefox dies of a mouse lock on a compositor without a screen, on an empty page too.
    if (n === 'firefox') Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('not here', 'NotSupportedError'));
  }, name);
  await p.goto(`${url}/?test`, { waitUntil: 'domcontentloaded' });
  await until(p, () => document.body.dataset.up === 'yes', null, 60000);
  return p;
}
const tap = (p, what) => (p.touch ? p.locator(what).tap() : p.locator(what).click());
const shot = (p, name) => p.screenshot({ path: join(out, `${kind}-${name}.png`), scale: 'css', timeout: 20000 }).catch((e) => log('no picture', name, e.message.split('\n')[0]));

/** Buttons outside the picture or under something else. Under a notch or Safari's bars only a real one shows. */
const covered = async (p) => {
  const out = await p.evaluate(() => {
    const out = [];
    const go = (root) => {
      for (const b of root.querySelectorAll('button, input, [role=button]')) {
        const r = b.getBoundingClientRect(), name = b.id || b.className || b.textContent.slice(0, 20);
        if (b.id === 'star' || b.disabled || r.width < 4 || getComputedStyle(b).pointerEvents === 'none' || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (r.x < -2 || r.y < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2) { out.push(name + ' outside'); continue; }
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), over = top?.shadowRoot && root !== document ? root.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : top;
        if (over && !b.contains(over) && !over.contains(b)) out.push(`${name} under ${over.id || over.closest('[id]')?.id || over.tagName}`);
      }
      for (const e of root.querySelectorAll('*')) if (e.shadowRoot) go(e.shadowRoot);
    };
    go(document);
    if (scrollX || scrollY || visualViewport.scale !== 1) out.push(`scrolled or zoomed ${[scrollX, scrollY, visualViewport.scale]}`);
    return out;
  });
  if (out.length) throw Error(out.join('; '));
};
const held = async (p) => {
  await p.requestGC().catch(() => {});
  const memory = spawnSync('ps', ['-eo', 'rss=,args='], { encoding: 'utf8' }).stdout.split('\n').filter((l) => /WPEWebProcess|-contentproc.* tab/.test(l)).map((l) => Math.round(parseInt(l) / 1024)).sort((a, b) => b - a)[0];
  return p.evaluate((mb) => { const { memory: m, programs } = window.game().view.renderer.info; return { mb, textures: m.textures, shapes: m.geometries, programs: programs.length }; }, memory);
};

async function make(p) {
  await tap(p, '#host');
  await tap(p, '#make');
  await until(p, () => window.game()?.lobby && window.game().stage.plaza?.hands.on);
  return p.evaluate(() => document.querySelector('#code').textContent.replace(/\s/g, ''));
}
async function enter(p, game) {
  await p.evaluate(([x, z]) => { const l = window.game().stage.plaza; Object.assign(l.bodies[l.me], { x, z, vx: 0, vz: 0 }); }, pads[game]);
  await until(p, () => document.body.dataset.inside !== undefined && !window.game().stage.plaza?.wipe?.busy);
  if (game === 'athens-racing') await until(p, () => document.querySelector('iframe')?.contentDocument?.body?.dataset.ready === '1', null, 90000);
}
const begin = (p) => p.evaluate(() => (document.querySelector('iframe')?.contentDocument?.getElementById('peer-action') ?? document.querySelector('#gate-menu .main') ?? document.querySelector('#casino')?.shadowRoot.querySelector('#front .main') ?? document.querySelector('#start')).click());
/** The round ends without a winner, and everybody goes out to the plaza. */
async function home(host, all) {
  if (await host.evaluate(() => !!window.game().session)) {
    await until(host, () => window.game().session.world.phase === 'play');
    await host.evaluate(() => window.game().session.endHere());
    await until(host, () => document.querySelector('#again').checkVisibility());
    await host.evaluate(() => document.querySelector('#again').click());
  } else await host.evaluate(() => window.game().gate?.end());
  for (const p of all) await until(p, () => !window.game().session && !window.game().gate?.current);
  await host.waitForTimeout(1500);
  for (const p of all) await p.evaluate(() => { const { gate } = window.game(); const out = document.querySelector('#outside'); if (out.checkVisibility()) out.click(); else gate?.back(); });
  for (const p of all) await until(p, () => document.body.dataset.plaza === 'on' && window.game().stage.plaza?.hands.on);
}

const browsers = [];
const start = async (name) => { const b = await launch(name); browsers.push(b); return b; };
try {
  const mine = await start(kind);
  if (part === 'offline') {
    const context = await mine.newContext(KINDS[kind]);
    let p = await open(mine, kind, context);
    p.touch = phone;
    await step('first visit', async () => { await make(p); await enter(p, 'broke-by-midnight'); await p.waitForTimeout(9000); });
    await p.close();
    await step('second visit', async () => { p = await open(mine, kind, context); await p.close(); });
    line.close();
    line.closeAllConnections();
    await step('without a line', async () => { p = await open(mine, kind, context); p.touch = phone; await make(p); await enter(p, 'broke-by-midnight'); await p.waitForTimeout(1500); await shot(p, 'offline'); });
  } else if (part === 'again') {
    const p = await open(mine, kind);
    p.touch = phone;
    await make(p);
    for (let i = 0; i < 5; i++) await step(`${again} ${i + 1}`, async () => { await enter(p, again); await begin(p); await p.waitForTimeout(5000); await home(p, [p]); await p.waitForTimeout(2000); return held(p); });
  } else {
    const host = await open(await start('chrome'), 'chrome'), guest = await open(mine, kind);
    guest.touch = phone;
    await step('home', async () => { await shot(guest, 'home'); await covered(guest); });
    await step('together', async () => {
      const code = await make(host);
      await tap(guest, '#host');
      await tap(guest, '#joiner');
      await guest.fill('#joincode', code.toLowerCase());
      if (await guest.locator('#join button.main').isVisible()) await tap(guest, '#join button.main').catch(() => {});
      for (const p of [host, guest]) await until(p, () => window.game().lobby?.who?.length === 2 && window.game().stage.plaza?.hands.on);
      await guest.waitForTimeout(1500);
      await shot(guest, 'plaza');
      await covered(guest);
      const ears = await guest.evaluate(() => window.game().ears?.state);
      if (ears !== 'running') throw Error('sound is ' + ears);
    });
    if (bad) log('Not together, so there is no evening.');
    else if (part === 'plaza') {
      const at = (p, who) => p.evaluate((who) => { const { bodies, me } = window.game().stage.plaza, b = bodies[who ?? me]; return [b.x, b.z]; }, who);
      await step('walk', async () => {
        const from = await at(guest), { width, height } = guest.viewportSize();
        const finger = (type, dy) => guest.evaluate(([type, x, y]) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { pointerType: 'touch', pointerId: 7, clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true })), [type, width * 0.2, height * 0.72 + dy]);
        if (phone) { await finger('pointerdown', 0); await finger('pointermove', -56); } else await guest.keyboard.down('KeyW');
        await guest.waitForTimeout(1500);
        if (phone) await finger('pointerup', -56); else await guest.keyboard.up('KeyW');
        await guest.waitForTimeout(700);
        const to = await at(guest), seen = await at(host, 1);
        if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1) throw Error('stood still');
        if (Math.hypot(to[0] - seen[0], to[1] - seen[1]) > 0.3) throw Error('the friend sees them elsewhere');
      });
      await step('wave', async () => { await tap(guest, 'button.wave:visible'); await until(host, () => window.game().stage.plaza.bodies[1].actor.p.emote > 0, null, 5000); });
      for (const given of [false, true]) await step(given ? 'microphone given' : 'microphone refused', async () => {
        await guest.evaluate((given) => {
          navigator.mediaDevices.getUserMedia = async () => {
            if (!given) throw new DOMException('no', 'NotAllowedError');
            const x = new AudioContext(), o = x.createOscillator(), to = x.createMediaStreamDestination();
            o.connect(to); o.start();
            return to.stream;
          };
        }, given);
        const mic = guest.getByRole('button', { name: /^(voice|mute|unmute|microphone)/i }).first();
        await (phone ? mic.tap() : mic.click());
        await until(guest, (given) => given ? !!window.game().voice.mic : window.game().voice.problem === 'refused', given, 8000);
        await covered(guest);
      });
      await step('settings', async () => { await tap(guest, '#gear'); await guest.waitForTimeout(900); await shot(guest, 'settings'); await covered(guest); await guest.keyboard.press('Escape'); await guest.waitForTimeout(500); });
      await step('leave', async () => { await tap(guest, '#leave'); await until(guest, () => !window.game().lobby); await guest.waitForTimeout(1500); await covered(guest); });
    } else for (const game of part.split(',')) {
      await step(game + ' lobby', async () => { await enter(host, game); await enter(guest, game); await guest.waitForTimeout(800); await shot(guest, game + '-lobby'); await covered(guest); });
      await step(game + ' play', async () => {
        await begin(host);
        for (const p of [host, guest]) await until(p, () => window.game().doing === 'match' || !!window.game().gate?.current, null, 60000);
        await guest.waitForTimeout(8000);
        await shot(guest, game);
        await covered(guest);
      });
      await step(game + ' back', async () => { await home(host, [host, guest]); await guest.waitForTimeout(1500); await shot(guest, game + '-after'); });
    }
  }
} finally { for (const b of browsers) await b.close(); }
log(bad ? `${bad} faults` : 'all good', out);
process.exit(bad ? 1 : 0);

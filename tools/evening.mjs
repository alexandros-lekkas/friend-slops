/**
 * One short evening with three friends: plaza, Hungry Totem, back, the casino with somebody who comes late, results, the next game together.
 *   node tools/evening.mjs DIST OUT     films the first two in OUT and prints the longest wait between two pictures for each stretch
 * Real Chrome windows with a graphics card. The relays are answered from here.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { relay } from './relay.mjs';
import { serve } from './serve.mjs';

const [dist = 'dist', out] = process.argv.slice(2);
if (!out) throw new Error('Pass a directory for the films.');
const url = await serve(dist), browsers = [], friends = [], began = Date.now();
const until = (f, fn, arg) => f.p.waitForFunction(fn, arg, { timeout: 40000, polling: 50 }).catch((error) => { throw new Error(`${f.name}, ${f.now}: ${fn}`, { cause: error }); });
const all = (fn, arg) => Promise.all(friends.map((f) => until(f, fn, arg)));
const nap = (ms) => new Promise((done) => setTimeout(done, ms));
let wrong = 0;

async function join_(name, hash = '', size = { width: 1280, height: 720 }) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
  browsers.push(browser);
  const p = await browser.newPage({ viewport: size, ...(size.width < 500 && { isMobile: true, hasTouch: true }) });
  const f = { name, p, now: 'start', stretches: [] };
  p.on('pageerror', (e) => { wrong++; console.log(name, f.now, 'PAGE ERROR', String(e.stack ?? e).slice(0, 400)); });
  p.on('console', (m) => m.type() === 'error' && !/WebSocket|wss:|Failed to load/.test(m.text()) && console.log(name, f.now, m.text().slice(0, 200)));
  await p.routeWebSocket(/^wss:/, relay);
  await p.addInitScript((name) => {
    localStorage.setItem('name', name);
    let last = performance.now();
    window.gap = 0;
    const tick = (now) => { window.gap = Math.max(window.gap, now - last); last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, name);
  const cdp = await p.context().newCDPSession(p), dir = join(out, name);
  mkdirSync(dir, { recursive: true });
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    writeFileSync(join(dir, `${String(Date.now() - began).padStart(6, '0')}-${f.now}.jpg`), Buffer.from(data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 70, maxWidth: 800, maxHeight: 800, everyNthFrame: 4 });
  friends.push(f);
  await p.goto(`${url}/?test${hash}`);
  await until(f, () => window.game);
  return f;
}
/** What happens from here on belongs to this stretch. */
async function stretch(name) {
  for (const f of friends) {
    f.stretches.push([f.now, await f.p.evaluate(() => { const { gap } = window; window.gap = 0; return Math.round(gap); }), Date.now()]);
    f.now = name;
  }
  console.log(`${((Date.now() - began) / 1000).toFixed(1)} s  ${name}`);
}
const walk = (f, turn) => f.p.evaluate((turn) => {
  const plaza = window.game().stage.plaza, b = plaza.bodies[plaza.me];
  b.x = Math.sin(turn) * 18; b.z = -Math.cos(turn) * 18;
}, turn);
const pick = (f, name) => f.p.locator('#next-game').getByRole('button', { name, exact: true }).click();
const onPlaza = () => window.game().stage.onPlaza && window.game().stage.plaza?.hands.on && !window.game().stage.plaza.wipe.busy;
const inCamp = () => document.body.hasAttribute('data-inside') && !window.game().casino?.visible && !document.querySelector('#lobby').hidden && !window.game().stage.plaza.wipe.busy;
const inCasino = () => window.game().stage.plaza?.inside?.game === 'broke-by-midnight' && window.game().casino?.visible;

try {
  const host = await join_('Host');
  await host.p.evaluate(() => { document.querySelector('#host').click(); document.querySelector('#make').click(); });
  await until(host, onPlaza);
  const code = await host.p.evaluate(() => window.game().lobby.code);
  const guest = await join_('Guest', '#' + code);
  await all(onPlaza);
  await until(host, () => window.game().lobby.guests.size === 1);
  await stretch('plaza');
  await nap(1500);
  await stretch('to-totem');
  await Promise.all([walk(host, 0), walk(guest, 0)]);
  await all(inCamp);
  await nap(1500);
  await stretch('totem-start');
  await host.p.evaluate(() => document.querySelector('#start').click());
  await all(() => window.game().doing === 'match' && window.game().session?.world.phase === 'play');
  await stretch('totem');
  await nap(3000);
  await stretch('totem-end');
  await host.p.evaluate(() => { window.game().session.game.world.phase = 'over'; });
  await all(() => !document.querySelector('#end').hidden && document.querySelector('#next-match').checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  await nap(1000);
  await stretch('vote-casino');
  await guest.p.click('#end #next-match');
  await pick(guest, 'Casino');
  await until(host, () => document.querySelector('#next-game').open);
  await nap(600);
  await pick(host, 'Casino');
  await all(inCasino);
  await nap(1000);
  await stretch('casino-start');
  await until(host, () => !document.querySelector('#casino').shadowRoot?.querySelector('#front .main')?.disabled);
  await host.p.locator('#front .main').click();
  await all(() => window.game().casino?.current?.world.phase === 'day');
  await nap(2500);
  await stretch('late');
  await join_('Late', '#' + code, { width: 390, height: 844 });
  await all(() => window.game().casino?.visible && window.game().casino.current?.world.phase === 'day' && window.game().casino.current.world.players.length === 3);
  await nap(2500);
  await stretch('casino-end');
  await host.p.evaluate(() => { const { world } = window.game().casino.current; world.day = 99; world.until = world.clock; world.phase = 'over'; });
  await all(() => window.game().casino?.current?.finished);
  await nap(3000);
  await stretch('vote-totem');
  await friends[2].p.locator('#next-match').last().click();
  await pick(friends[2], 'Totem');
  await until(host, () => document.querySelector('#next-game').open);
  await pick(host, 'Totem');
  await until(guest, () => document.querySelector('#next-game').open);
  await pick(guest, 'Surprise us');
  await all(inCamp);
  await nap(2000);
  await stretch('totem-again');
  await until(host, () => !document.querySelector('#start').disabled);
  await host.p.evaluate(() => document.querySelector('#start').click());
  await all(() => window.game().doing === 'match' && window.game().session?.world.players.length >= 3);
  await stretch('done');
} catch (error) {
  wrong++;
  console.log('STOPPED', error.message);
  for (const f of friends) await f.p.screenshot({ path: join(out, `stopped-${f.name}.png`) }).catch(() => undefined);
} finally {
  for (const b of browsers) await b.close();
}
console.log('Longest wait between two pictures, ms');
console.table(Object.fromEntries(friends.map((f) => [f.name, Object.fromEntries(f.stretches.map(([name, gap]) => [name, gap]))])));
process.exit(wrong ? 1 : 0);

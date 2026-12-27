// npm run build && node tools/totem.mjs [picture-directory]
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { relay } from './relay.mjs';

const url = await serve('dist');
const began = Date.now();
const errors = [];
const browsers = [];
const pages = [];
const log = (...args) => console.log(Math.round(process.uptime()), ...args);
const all = (fn) => Promise.all(pages.map(fn));
const wait = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 20000, polling: 120 });
const shot = async (p, name) => {
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '/' + name + '.png' });
};
async function open(name, hash = '') {
  const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
  browsers.push(browser);
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  pages.push(p);
  p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push([name, e.stack]));
  p.on('response', r => { if (r.status() >= 400) errors.push([name, r.status(), r.url()]); });
  p.on('console', m => { if (m.type() === 'error') log(name, m.text().slice(0, 160)); });
  await p.routeWebSocket(/^wss:/, relay);
  await p.addInitScript(n => {
    window.sounds = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) { window.sounds++; return start.apply(this, args); };
    localStorage.setItem('name', n);
    localStorage.setItem('house', '{"bots":5}');
  }, name);
  await p.goto(url + '/?test' + hash);
  await wait(p, () => window.game);
  return p;
}
const plaza = () => all(p => wait(p, () => window.game().stage.plaza?.at?.room === 0 && window.game().stage.plaza.walking));
async function enter(turn) {
  await plaza();
  await all(p => wait(p, t => {
    const plaza = window.game().stage.plaza;
    if (plaza.inside) return true;
    // Joining can replace the plaza's initial body while its first roster arrives.
    if (plaza.walking) Object.assign(plaza.walking, { x: 17 * Math.sin(t), z: -17 * Math.cos(t) });
    return false;
  }, turn));
}
const playing = p => wait(p, () => window.game?.().doing === 'match' && window.game().session.world.phase === 'play');
async function start(host) {
  await host.click('#start');
  await all(playing);
  await all(p => p.keyboard.press('Space'));
  await all(p => wait(p, () => !window.game().opening.on));
  log('playing', await host.evaluate(() => window.game().session.world.players.map(q => [q.name, q.role, q.bot])));
}
async function finish(host, escape) {
  await host.evaluate(away => {
    const { session: { game }, boat } = window.game();
    const w = game.world;
    if (away) { w.engine = 1; w.sailing = 0.05; }
    for (const q of w.players) if (q.role === 'survivor') {
      if (away) Object.assign(q, { x: boat.x, z: boat.z });
      else {
        Object.assign(q, { hp: 1, safe: 0 });
        game.hurt(q, game.killer);
        q.bleed = 0;
      }
    }
  }, escape);
  await all(p => wait(p, () => window.game().doing === 'results' && !document.querySelector('#end').hidden));
  const results = await all(p => p.evaluate(() => ({ role: window.game().session.world.players[window.game().session.me].role, title: document.querySelector('#end h2').textContent })));
  for (const r of results) assert.equal(r.title, escape ? (r.role === 'survivor' ? 'You got away' : 'They got away') : ({ survivor: 'You are stuck here', traitor: 'Nobody got away', killer: 'You got them all' })[r.role]);
  log('results', results);
  await all(p => wait(p, () => window.game().ending));
  await host.waitForTimeout(1200);
  assert.equal(await host.evaluate(() => window.game().session.world.players.some(q => q.status === 'escaped')), escape);
  if (!escape) assert.ok(await host.evaluate(() => window.game().session.world.players.some(q => q.status === 'ghost')));
  await shot(host, escape ? 'crew' : 'killer');
  await host.click('#again');
  await all(p => wait(p, () => window.game().doing === 'menu'));
}
try {
  const h = await open('Red');
  await h.click('#host');
  await h.click('#make');
  await wait(h, () => window.game().lobby?.code);
  const hash = '#' + await h.evaluate(() => window.game().lobby.code);
  const [a, b] = await Promise.all([open('Blue', hash), open('Gold', hash)]);
  await wait(h, () => window.game().lobby.guests.size === 2);
  log('joined');
  await enter(0);
  await start(h);
  await h.evaluate(() => {
    const { game } = window.game().session;
    game.world.hunger = 100;
    const q = game.world.players.find(q => !q.bot && q.role === 'survivor' && q.id !== window.game().session.me);
    Object.assign(q, { deal: 1, dealTime: 3 });
    game.weight.answer(q, { feed: true });
    if (q.role !== 'traitor') throw new Error('The accepted deal did not create a traitor');
  });
  await all(p => wait(p, () => window.game().session.world.bloodMoon));
  await h.waitForTimeout(1000);
  await shot(h, 'moon');
  const seat = await a.evaluate(() => window.game().session.me);
  await a.reload();
  await playing(a);
  assert.equal(await a.evaluate(() => window.game().session.me), seat);
  log('guest returned in the same body');
  await finish(h, false);
  await start(h);
  const seats = await Promise.all([a, b].map(p => p.evaluate(() => window.game().session.me)));
  await h.evaluate(() => document.querySelector('#quit').click());
  await Promise.any([a, b].map(p => wait(p, () => window.game().lobby?.hosting && window.game().lobby.guests.size === 1 && !window.game().lobby.awaited)));
  assert.deepEqual(await Promise.all([a, b].map(p => p.evaluate(() => window.game().session.me))), seats);
  const heir = await a.evaluate(() => window.game().lobby.hosting) ? a : b;
  log('handoff before return', await all(p => p.evaluate(() => { const { lobby: l } = window.game(); return { host: l?.hosting, guests: l?.guests.size, secret: !!sessionStorage.getItem('room'), own: Object.keys(localStorage).filter(k => k.startsWith('own ')), rejoin: !document.querySelector('#rejoin').hidden }; })));
  await h.goto(url + '/?test' + hash);
  await playing(h);
  await wait(heir, () => window.game().lobby.guests.size === 2);
  log('host handed over and returned');
  await finish(heir, true);
  await all(async p => {
    if (await p.evaluate(() => !!window.game().stage.plaza.inside)) await p.click('#outside');
  });
  await enter(0.84);
  await all(p => wait(p, () => window.game().casino?.visible));
  await all(p => wait(p, () => !window.game().session && document.querySelector('#end').hidden));
  const names = await all(p => p.evaluate(() => window.game().lobby.who.map(q => q.name).sort()));
  for (const n of names) assert.deepEqual(n, ['Blue', 'Gold', 'Red']);
  const audio = await all(p => p.evaluate(() => ({ ...window.game().ears, sounds: window.sounds })));
  for (const a of audio) { assert.equal(a.state, 'running'); assert.ok(a.sounds > 0); }
  log('audio', audio);
  await h.waitForTimeout(1000);
  await shot(h, 'casino');
  if (process.argv[2]) {
    for (let i = 0; i < 16; i++) {
      await shot(h, `film-${String(i).padStart(2, '0')}`);
      await h.waitForTimeout(200);
    }
  }
  log('passed in', ((Date.now() - began) / 1000).toFixed(1), 'seconds');
} catch (e) {
  log(await all(p => p.evaluate(() => {
    const g = window.game?.();
    return [g?.doing, { hosting: g?.lobby?.hosting, guests: g?.lobby?.guests.size, closed: g?.lobby?.closed, hostPeer: g?.lobby?.hostPeer, proved: g?.lobby?.proved, found: g?.lobby?.found, resting: g?.lobby?.resting }, g?.where, g?.stage.plaza?.at, g?.ears, g?.session?.world.players.map(q => [q.role, q.status]), document.body.innerText.slice(0, 200)];
  }).catch(String)));
  throw e;
} finally {
  log('errors', errors.slice(0, 5));
  await Promise.all(browsers.map(b => b.close()));
}
assert.deepEqual(errors, []);

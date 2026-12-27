// npm run build && node tools/welcome-back.mjs
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { relay } from './relay.mjs';

const url = await serve('dist');
const browsers = [];
const pages = [];
const errors = [];
const wait = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 20000, polling: 120 });
const all = (fn) => Promise.all(pages.map(fn));
async function open(name, hash = '') {
  const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
  browsers.push(browser);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  pages.push(page);
  page.setDefaultTimeout(15000);
  page.on('pageerror', (error) => errors.push([name, error.stack]));
  page.on('response', (response) => { if (response.status() >= 400) errors.push([name, response.status(), response.url()]); });
  page.on('console', (message) => { if (message.type() === 'error') errors.push([name, message.text()]); });
  await page.routeWebSocket(/^wss:/, relay);
  await page.addInitScript((player) => {
    localStorage.setItem('name', player);
    localStorage.setItem('house', '{"bots":5}');
  }, name);
  await page.goto(`${url}/?test${hash}`);
  await wait(page, () => window.game);
  return page;
}
const plaza = () => all((page) => wait(page, () => window.game().stage.plaza?.at?.room === 0 && window.game().stage.plaza.walking));
async function enter(turn) {
  await plaza();
  await all((page) => wait(page, (t) => {
    const place = window.game().stage.plaza;
    if (place.inside) return true;
    if (place.walking) Object.assign(place.walking, { x: 17 * Math.sin(t), z: -17 * Math.cos(t) });
    return false;
  }, turn));
}
const playing = (page) => wait(page, () => window.game?.().doing === 'match' && window.game().session.world.phase === 'play');
async function start(host) {
  await host.click('#start');
  await all(playing);
  await all((page) => page.keyboard.press('Space'));
  await all((page) => wait(page, () => !window.game().opening.on));
}
async function finish(host) {
  await host.evaluate(() => {
    const { session: { game } } = window.game();
    const world = game.world;
    for (const player of world.players) if (player.role === 'survivor') {
      Object.assign(player, { hp: 1, safe: 0 });
      game.hurt(player, game.killer);
      player.bleed = 0;
    }
  });
  await all((page) => wait(page, () => window.game().doing === 'results' && !document.querySelector('#end').hidden));
  await all((page) => wait(page, () => window.game().ending));
  await host.waitForTimeout(1200);
  await host.click('#again');
  await all((page) => wait(page, () => window.game().doing === 'menu'));
}
try {
  const host = await open('Red');
  await host.click('#host');
  await host.click('#make');
  await wait(host, () => window.game().lobby?.code);
  const hash = `#${await host.evaluate(() => window.game().lobby.code)}`;
  const [first, second] = await Promise.all([open('Blue', hash), open('Gold', hash)]);
  await wait(host, () => window.game().lobby.guests.size === 2);
  await enter(0);
  await start(host);
  await finish(host);
  await start(host);
  const seats = await Promise.all([first, second].map((page) => page.evaluate(() => window.game().session.me)));

  await host.evaluate(() => document.querySelector('#quit').click());
  await Promise.any([first, second].map((page) => wait(page, () => window.game().lobby?.hosting && window.game().lobby.guests.size === 1 && !window.game().lobby.awaited)));
  const heir = await first.evaluate(() => window.game().lobby.hosting) ? first : second;
  await host.evaluate((roomHash) => { location.hash = roomHash; }, hash);
  await playing(host);
  await wait(heir, () => window.game().lobby.guests.size === 2);
  await host.waitForTimeout(15000);

  assert.equal(await host.evaluate(() => window.game().lobby.hosting), false, 'the former host rejoined as a guest');
  assert.equal(await host.evaluate(() => window.game().lobby.code), hash.slice(1));
  assert.equal(await heir.evaluate(() => window.game().lobby.guests.size), 2, 'the heir still sees both guests');
  assert.deepEqual(await Promise.all([first, second].map((page) => page.evaluate(() => window.game().session.me))), seats);
  assert.deepEqual(errors, []);
  console.log('same-tab return stayed in the heir’s room for 15 seconds');
} finally {
  await Promise.all(browsers.map((browser) => browser.close()));
}

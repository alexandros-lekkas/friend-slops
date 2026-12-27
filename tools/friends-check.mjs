/**
 * node tools/friends-check.mjs URL [--shots folder] [--gpu]
 * Two separate Chromes meet at this address over the public relays, look at both gates and leave.
 * The casino must not be fetched before somebody stands at its gate. Uses `?test`. The room is not listed.
 */
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { shots: { type: 'string' }, gpu: { type: 'boolean' } } });
const site = new URL(positionals[0]).origin;
if (values.shots) mkdirSync(values.shots, { recursive: true });
const CASINO = /\/assets\/(entrance-|(air|floor)-.*\.webp|(casino|guest|staff|personHouse|personBare)\w+-.*\.bin)/;
const at = Date.now(), since = () => ((Date.now() - at) / 1000).toFixed(1) + ' s';
const browsers = [];
async function friend(name) {
  const b = await chromium.launch({ channel: 'chrome', args: [...(values.gpu ? ['--use-angle=vulkan'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--mute-audio'] });
  browsers.push(b);
  const page = await (await b.newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: 'block' })).newPage();
  page.setDefaultTimeout(150_000);
  const seen = { casino: [], relays: new Set(), bad: [] };
  page.on('request', (r) => { if (CASINO.test(r.url())) seen.casino.push(new URL(r.url()).pathname); });
  page.on('response', (r) => { if (r.url().startsWith(site) && r.status() >= 400) seen.bad.push(r.status() + ' ' + new URL(r.url()).pathname); });
  page.on('websocket', (ws) => ws.on('framereceived', () => seen.relays.add(new URL(ws.url()).hostname)));
  page.on('pageerror', (e) => seen.bad.push(String(e).slice(0, 200)));
  await page.addInitScript((name) => Object.assign(localStorage, { name, taught: '1', nights: '9', listed: 'no' }), name);
  await page.goto(site + '/?test&quality=low', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game?.().stage.plaza?.bodies);
  assert.equal(await page.title(), 'Friend Slops');
  return { page, seen };
}
const shot = async (f, name) => { if (values.shots) await f.page.screenshot({ path: join(values.shots, name + '.png'), timeout: 60_000 }); };
/** Stand here on the plaza, as if walked. */
const stand = (f, turn, far) => f.page.evaluate(([turn, far]) => {
  const p = game().stage.plaza, b = p.bodies[p.me];
  b.x = Math.sin(turn) * far; b.z = -Math.cos(turn) * far;
}, [turn, far]);
const inside = (f, name) => f.page.waitForFunction((name) => document.body.dataset.inside === name || game().stage.plaza.inside?.game === name, name);

try {
  const [one, two] = await Promise.all([friend('One'), friend('Two')]);
  console.log('start screen in both', since());
  await shot(one, 'start');
  await one.page.evaluate(() => { document.querySelector('#host').click(); document.querySelector('#make').click(); });
  await one.page.waitForFunction(() => game().lobby?.hosting && game().lobby.code);
  await two.page.evaluate((code) => { location.hash = code; }, await one.page.evaluate(() => game().lobby.code));
  for (const f of [one, two]) await f.page.waitForFunction(() => game().lobby?.who?.length === 2);
  console.log('two in one room', since(), 'relays heard', [...one.seen.relays].filter((r) => two.seen.relays.has(r)).length);
  for (const f of [one, two]) await f.page.waitForFunction(() => game().stage.plaza.bodies.length === 2 && !game().stage.plaza.title);
  await shot(one, 'plaza');
  assert.deepEqual([...one.seen.casino, ...two.seen.casino], [], 'Casino files before its gate');
  await stand(two, 0, 18);
  await stand(one, 0.84, 18);
  await Promise.all([inside(two, 'hungry-totem'), inside(one, 'broke-by-midnight')]);
  await one.page.waitForFunction(() => game().casino?.visible);
  console.log('one in each gate', since(), one.seen.casino.length, 'casino files for the one at its gate');
  assert(one.seen.casino.length > 0);
  assert.deepEqual(two.seen.casino, [], 'Casino files at the other gate');
  await Promise.all([shot(one, 'casino'), shot(two, 'totem')]);
  for (const f of [one, two]) assert.equal(await f.page.evaluate(() => game().lobby.who.length), 2);
  assert.deepEqual([...one.seen.bad, ...two.seen.bad], []);
  console.log('passed', since());
} finally { await Promise.all(browsers.map((b) => b.close())); }

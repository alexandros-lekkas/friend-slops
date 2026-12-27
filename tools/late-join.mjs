// What a late friend costs, them and the others. SLOW=4 slows the newcomer's processor. Build with npm run bundle first.
// node tools/late-join.mjs casino|totem|<name in load.ts> DIST OUTPUT [RUNS]
// MEASURE_ONLY=1 records without enforcing the budget.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { serve } from './serve.mjs';
import { runnerImport } from 'vite';

const [game = 'casino', dist = 'dist', output, count = '5'] = process.argv.slice(2);
assert(output, 'Pass a scenario, build directory and output directory.');
await mkdir(output, { recursive: true });
const url = await serve(dist);
const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const selector = { casino: 'broke-by-midnight', totem: 'hungry-totem' }[game] ?? game;
const { module: { GATES, RADIUS, gatePoint } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });
const place = gatePoint(GATES.find((g) => g.game === selector), RADIUS - 1);
/** The other games take nobody once the clock runs. There a friend stands on the plaza when the host starts, and is called in. */
const called = !['casino', 'totem'].includes(game);
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 60_000, polling: 100 });
const desks = new Map();

// Relay discovery locally. The match still uses real WebRTC and the normal invitation and snapshot.
function relay(ws) {
  const peers = desks.get(ws.url()) ?? new Set();
  desks.set(ws.url(), peers);
  const subscriptions = new Map();
  peers.add(subscriptions);
  const send = (to, data) => to.send(JSON.stringify(data));
  ws.onMessage((raw) => {
    const [type, id, filter] = JSON.parse(raw);
    if (type === 'CLOSE') subscriptions.delete(id);
    if (type === 'REQ') {
      subscriptions.set(id, { ws, filter });
      send(ws, ['EOSE', id]);
    }
    if (type === 'EVENT') {
      send(ws, ['OK', id.id, true, '']);
      const topic = id.tags.find(([tag]) => tag === 'x')?.[1];
      for (const list of peers) for (const [sub, q] of list) {
        if (q.filter.kinds.includes(id.kind) && q.filter['#x'].includes(topic)) send(q.ws, ['EVENT', sub, id]);
      }
    }
  });
  ws.onClose(() => peers.delete(subscriptions));
}

async function page(browser, name, viewport = { width: 1280, height: 720 }) {
  const p = await browser.newPage({ viewport, serviceWorkers: 'block' });
  p.on('pageerror', (error) => console.error(name, error.message));
  await p.addInitScript((name) => localStorage.setItem('name', name), name);
  await p.routeWebSocket(/^wss:/, relay);
  return p;
}

async function make(p) {
  await p.goto(url + '/?test');
  await until(p, () => window.game && !document.getElementById('host').disabled);
  await p.evaluate(() => { document.querySelector('#host').click(); document.querySelector('#make').click(); });
  await until(p, () => {
    const { lobby, stage } = window.game();
    return lobby?.hosting && stage.onPlaza && stage.plaza?.hands.on && !stage.plaza.title;
  });
}

async function gate(p) {
  await p.evaluate(([x, z]) => {
    const plaza = window.game().stage.plaza, body = plaza.bodies[plaza.me];
    body.x = x;
    body.z = z;
  }, place);
  await until(p, (id) => document.body.dataset.inside === id || window.game().stage.plaza?.inside?.game === id, selector).catch(async (error) => {
    console.error(await p.evaluate(() => {
      const { stage, gate } = window.game();
      return { at: stage.plaza?.at, busy: stage.plaza?.wipe.busy, showing: stage.showing, onPlaza: stage.onPlaza, active: gate?.visible, inside: document.body.dataset.inside, card: document.getElementById('card').hidden };
    }));
    throw error;
  });
}

const CATEGORIES = ['toplevel', 'blink.user_timing'];
/** The longest pieces of work on the page and on the graphics thread, in milliseconds of processor time: that is the same on a busy machine. `from`: a mark to start at. */
function longest(buffer, from, until) {
  const { traceEvents: list } = JSON.parse(buffer);
  const threads = new Map(list.filter((e) => e.name === 'thread_name').map((e) => [e.pid + ':' + e.tid, e.args.name]));
  const at = (name) => (name && list.find((e) => e.name === name)?.ts);
  const start = at(from) ?? 0, end = at(until) ?? Infinity;
  const out = {};
  for (const [thread, name] of [['CrRendererMain', 'page'], ['CrGpuMain', 'card']]) {
    const work = list.filter((e) => e.ph === 'X' && e.name.endsWith('RunTask') && threads.get(e.pid + ':' + e.tid) === thread && e.ts >= start && e.ts < end);
    const ms = work.map((e) => (e.tdur ?? 0) / 1000).sort((x, y) => y - x);
    out[name] = ms.slice(0, 3).map(Math.round);
    out[name + 'Total'] = Math.round(ms.reduce((x, y) => x + y, 0));
  }
  return out;
}

function observe(scenario) {
  const started = performance.now();
  const samples = [];
  let last = started, reveal, before = 0, plaza = false;
  const frame = (now) => {
    const g = window.game?.();
    const gap = now - last;
    // The plaza, or whatever moves on the screen while the game gets ready.
    const moving = reveal === undefined && g?.stage?.onPlaza;
    if (moving && !plaza) { plaza = true; performance.mark('late-join: plaza'); }
    if (moving) before = Math.max(before, gap);
    const visible = scenario === 'totem' ? g?.doing === 'match' && document.getElementById('card').hidden
      : g?.gate?.visible && g.gate.current && (scenario !== 'casino' || g.gate.current.world.phase === 'day');
    if (visible && reveal === undefined) {
      reveal = now;
      performance.mark('late-join: first visible frame');
      window.measured = { first: now - started, revealGap: gap, before, samples };
    } else if (reveal !== undefined) samples.push(gap);
    last = now;
    if (reveal === undefined || now - reveal < 2000) requestAnimationFrame(frame);
    else window.measured.done = true;
  };
  requestAnimationFrame(frame);
}

const host = await launch();
const results = [];
let friend;
try {
  let code;
  if (host) {
    const p = await page(host, 'Host', { width: 640, height: 400 });
    await make(p);
    await gate(p);
    if (game === 'casino') {
      await p.locator('#casino #front .main').click({ timeout: 60_000 });
      await until(p, () => window.game().casino?.current?.world.phase === 'day');
    } else if (game === 'totem') {
      await p.locator('#start').click({ timeout: 60_000 });
      await until(p, () => window.game().session?.world.phase === 'play');
    }
    code = await p.evaluate(() => window.game().lobby.code);
    friend = p;
    await p.evaluate(() => {
      let last = performance.now();
      window.longest = 0; window.over50 = 0;
      const frame = (now) => { const gap = now - last; window.longest = Math.max(window.longest, gap); if (gap > 50) window.over50++; last = now; requestAnimationFrame(frame); };
      requestAnimationFrame(frame);
    });
    await p.waitForTimeout(5000);
    console.log('friend alone, longest frame', await p.evaluate(() => Math.round(window.longest)));
  }
  for (let i = 1; i <= (called ? 1 : Number(count)); i++) {
    const browser = await launch();
    try {
      const p = await page(browser, 'Guest ' + i, process.env.PHONE ? { width: 390, height: 844 } : undefined);
      const cdp = await p.context().newCDPSession(p);
      if (process.env.SLOW) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) });
      if (!called) await p.addInitScript(observe, game);
      else {
        await p.goto(url + '/?test#' + code);
        await until(p, () => window.game?.().stage.onPlaza && window.game().stage.plaza?.hands.on);
        await until(friend, () => window.game().gate?.visible && !window.game().gate.current);
        await p.waitForTimeout(1500);
      }
      await friend?.evaluate(() => { window.longest = window.over50 = 0; });
      await browser.startTracing(p, { categories: CATEGORIES });
      await host?.startTracing(friend, { categories: CATEGORIES });
      if (called) {
        await p.evaluate(observe, game);
        await friend.locator('#gate-menu .main').click();
      } else await p.goto(url + '/?test#' + code);
      try {
        await until(p, () => window.measured?.done);
      } catch (error) {
        console.error(await p.evaluate(() => ({ code: window.game?.().lobby?.code, doing: window.game?.().doing, inside: document.body.dataset.inside, note: document.querySelector('#note')?.textContent, round: window.game?.().casino?.current?.world?.phase, visible: window.game?.().casino?.visible })));
        console.error('host', await friend.evaluate(() => { const { gate, lobby } = window.game(); return { playing: !!gate?.current, over: gate?.current?.finished, clock: gate?.current?.world.clock, seats: gate?.current?.world.players.map((p) => [p.name, p.here, p.bot]), who: lobby?.who.length }; }));
        await p.screenshot({ path: join(output, 'stopped.png') });
        throw error;
      }
      const mark = 'late-join: first visible frame', plaza = 'late-join: plaza';
      const own = await browser.stopTracing(), theirs = await host?.stopTracing();
      const work = { whole: longest(own, undefined, mark), onPlaza: longest(own, plaza, mark), inside: longest(own, mark), friend: theirs && longest(theirs) };
      const result = await p.evaluate(() => {
        const { first, revealGap, before, samples } = window.measured;
        return {
          firstMs: Math.round(first), revealMs: Math.round(revealGap), plazaMs: Math.round(before),
          maxVisibleMs: +Math.max(...samples).toFixed(2), frames: samples.length,
          card: document.querySelector('canvas[data-card]')?.dataset.card,
          warm: performance.getEntriesByType('measure').filter((m) => m.name.startsWith('warm')).map(({ name, startTime, duration }) => [name, Math.round(startTime), Math.round(duration)]),
        };
      });
      assert(result.card && !/swiftshader|llvmpipe|software/i.test(result.card), 'A hardware renderer is required.');
      if (friend) Object.assign(result, await friend.evaluate(() => ({ friendMs: Math.round(window.longest), friendOver50: window.over50 })));
      Object.assign(result, work);
      results.push(result);
      console.log(JSON.stringify({ game, run: i, ...result, warm: undefined, card: undefined }));
      if (process.env.SHOTS) await p.screenshot({ path: join(output, `${game}-${i}.png`) });
    } finally {
      await browser.close();
    }
  }
} finally {
  if (host) await host.close();
  await writeFile(join(output, game + '.json'), JSON.stringify(results, null, 2) + '\n');
}
if (!process.env.MEASURE_ONLY) assert(results.every((r) => r.maxVisibleMs <= 100 && r.revealMs <= 100), 'A frame at or after reveal exceeded 100 ms.');

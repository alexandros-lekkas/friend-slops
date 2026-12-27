// GPU frame budget at 4x CPU slowdown. Build with npm run bundle first.
// node tools/late-join.mjs casino|totem|hop DIST OUTPUT [RUNS]
// Use a build with the Hop fixture registered for "hop". MEASURE_ONLY=1 records without enforcing the budget.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const [game = 'casino', dist = 'dist', output, count = '5'] = process.argv.slice(2);
assert(output && ['casino', 'totem', 'hop'].includes(game), 'Pass a scenario, build directory and output directory.');
await mkdir(output, { recursive: true });
const url = await serve(dist);
const launch = () => chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const selector = game === 'casino' ? 'broke-by-midnight' : game === 'totem' ? 'hungry-totem' : 'hop';
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 90_000, polling: 100 });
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

async function gate(p, turn) {
  await p.evaluate(({ turn, id }) => {
    const plaza = window.game().stage.plaza, body = plaza.bodies[plaza.me];
    // The Hop fixture overlaps the casino's prewarm range. Keep preparation
    // focused on the requested gate so the fixture cannot replace its visit.
    const near = plaza.nearGate;
    plaza.nearGate = (gate) => { if (gate.game === id) near?.(gate); };
    body.x = Math.sin(turn) * 18;
    body.z = -Math.cos(turn) * 18;
  }, { turn, id: selector });
  await until(p, (id) => document.body.dataset.inside === id || window.game().stage.plaza?.inside?.game === id, selector).catch(async (error) => {
    console.error(await p.evaluate(() => {
      const { stage, gate } = window.game();
      return { at: stage.plaza?.at, busy: stage.plaza?.wipe.busy, showing: stage.showing, onPlaza: stage.onPlaza, active: gate?.visible, inside: document.body.dataset.inside, card: document.getElementById('card').hidden };
    }));
    throw error;
  });
}

async function trace(cdp, path) {
  await cdp.send('Tracing.start', {
    transferMode: 'ReturnAsStream',
    categories: 'toplevel,devtools.timeline,blink.user_timing,gpu,disabled-by-default-v8.cpu_profiler',
  });
  return async () => {
    const complete = new Promise((done) => cdp.once('Tracing.tracingComplete', done));
    await cdp.send('Tracing.end');
    const { stream } = await complete;
    const file = createWriteStream(path);
    for (;;) {
      const { data, base64Encoded, eof } = await cdp.send('IO.read', { handle: stream, size: 1 << 20 });
      if (!file.write(data, base64Encoded ? 'base64' : 'utf8')) await once(file, 'drain');
      if (eof) break;
    }
    file.end();
    await once(file, 'finish');
    await cdp.send('IO.close', { handle: stream });
  };
}

function observe(scenario) {
  const started = performance.now();
  const samples = [];
  let last = started, reveal;
  const frame = (now) => {
    const g = window.game?.();
    const gap = now - last;
    const visible = scenario === 'totem' ? g?.doing === 'match' && document.getElementById('card').hidden
      : scenario === 'casino' ? g?.casino?.visible && g.casino.current?.world.phase === 'day'
      : g?.gate?.visible;
    if (visible && reveal === undefined) {
      reveal = now;
      performance.mark('late-join: first visible frame');
      window.measured = { first: now - started, revealGap: gap, samples };
    } else if (reveal !== undefined) samples.push(gap);
    last = now;
    if (reveal === undefined || now - reveal < 2000) requestAnimationFrame(frame);
    else window.measured.done = true;
  };
  requestAnimationFrame(frame);
}

const host = game !== 'hop' && await launch();
const results = [];
try {
  let code;
  if (host) {
    const p = await page(host, 'Host', { width: 640, height: 400 });
    await make(p);
    await gate(p, game === 'casino' ? 0.84 : 0);
    if (game === 'casino') {
      await p.locator('#casino #front .main').click({ timeout: 60_000 });
      await until(p, () => window.game().casino?.current?.world.phase === 'day');
    } else {
      await p.locator('#start').click({ timeout: 60_000 });
      await until(p, () => window.game().session?.world.phase === 'play');
    }
    code = await p.evaluate(() => window.game().lobby.code);
  }
  for (let i = 1; i <= Number(count); i++) {
    const browser = await launch();
    try {
      const p = await page(browser, 'Guest ' + i, process.env.PHONE ? { width: 390, height: 844 } : undefined);
      const cdp = await p.context().newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      if (game === 'hop') await make(p);
      else await p.addInitScript(observe, game);
      const finish = i === 1 ? await trace(cdp, join(output, game + '.trace.json')) : undefined;
      if (game === 'hop') { await p.evaluate(observe, game); await gate(p, 1.37); }
      else await p.goto(url + '/?test#' + code);
      try {
        await until(p, () => window.measured?.done);
      } catch (error) {
        console.error(await p.evaluate(() => ({ code: window.game?.().lobby?.code, doing: window.game?.().doing, inside: document.body.dataset.inside, note: document.querySelector('#note')?.textContent, round: window.game?.().casino?.current?.world?.phase, visible: window.game?.().casino?.visible })));
        throw error;
      }
      await finish?.();
      const result = await p.evaluate(() => {
        const { first, revealGap, samples } = window.measured;
        return {
          firstMs: Math.round(first), revealMs: Math.round(revealGap),
          maxVisibleMs: +Math.max(...samples).toFixed(2), frames: samples.length,
          card: document.querySelector('canvas[data-card]')?.dataset.card,
          warm: performance.getEntriesByType('measure').filter((m) => m.name.startsWith('warm')).map(({ name, startTime, duration }) => [name, Math.round(startTime), Math.round(duration)]),
        };
      });
      assert(result.card && !/swiftshader|llvmpipe|software/i.test(result.card), 'A hardware renderer is required.');
      results.push(result);
      console.log(JSON.stringify({ game, run: i, ...result }));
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

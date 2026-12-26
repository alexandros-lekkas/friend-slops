/**
 * npx vite build --minify false --sourcemap && node tools/smooth.mjs
 *   --profiles desktop,slow,phone   --rounds 3   --seconds 120   --out directory   --dist dist
 * Use the unminified build for file and function names in Chrome CPU samples.
 * One local host, seven bots. No public room traffic. Play the start and end at
 * full frame rate and advance the middle by the same 60 Hz host ticks, unscored.
 * Gaps and main-thread CPU are per animation frame. GPU, calls and triangles are
 * per drawing frame. Heap is JS, VRAM is Chrome's GPU process on NVIDIA. A dash
 * means unavailable. Samples near a gap are clues, not proof of its cause.
 * After forced GC, sessions counts surviving hosts. Undisposed counts drawn
 * geometries collected without an explicit dispose, cumulative for the page.
 */
import { createRequire, SourceMap } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';
import { loadavg } from 'node:os';
import { parseArgs } from 'node:util';
import { serve } from './serve.mjs';

const { values } = parseArgs({ options: {
  profiles: { type: 'string', default: 'desktop,slow,phone' },
  rounds: { type: 'string', default: '3' },
  seconds: { type: 'string', default: '120' },
  out: { type: 'string' },
  dist: { type: 'string', default: 'dist' },
} });
const { out } = values, rounds = Number(values.rounds), seconds = Number(values.seconds);
if (![rounds, seconds].every(n => Number.isInteger(n) && n > 0) || values.profiles.split(',').some(p => !['desktop', 'phone', 'slow'].includes(p))) throw Error('Expected positive rounds and seconds and desktop, slow or phone');
if (out) mkdirSync(out, { recursive: true });
const { chromium } = await import('playwright').catch(() => createRequire('/usr/local/lib/node_modules/')('playwright'));
const url = await serve(values.dist);
const browser = await chromium.launch({ channel: 'chrome', args: [
  '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist',
  '--enable-webgl-developer-extensions', '--enable-precise-memory-info',
] });
const system = await browser.newBrowserCDPSession();
async function vram() {
  const { processInfo } = await system.send('SystemInfo.getProcessInfo');
  const gpu = processInfo.find(p => p.type === 'GPU');
  try {
    const rows = execFileSync('nvidia-smi', ['--query-compute-apps=pid,used_memory', '--format=csv,noheader,nounits'], { encoding: 'utf8' });
    return Number(rows.split('\n').find(row => Number(row.split(',')[0]) === gpu.id)?.split(',')[1]) || null;
  } catch { return null; }
}

function measure() {
  localStorage.setItem('look', '0');
  localStorage.setItem('name', 'Scout');
  localStorage.setItem('house', JSON.stringify({ bots: 7, night: 'plain' }));
  const s = window.smooth = { frames: [], phase: 'start', round: 1, layouts: [] };
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) if (e.styleAndLayoutStart)
      s.layouts.push([e.startTime, e.startTime + e.duration, e.startTime + e.duration - e.styleAndLayoutStart]);
  }).observe({ type: 'long-animation-frame' });
  let calls = 0, tris = 0, uploaded = 0, linked = 0, first = 0, gl, timer, query;
  const fresh = new WeakSet(), pending = [];
  const proto = WebGL2RenderingContext.prototype;
  const wrap = (name, before) => {
    const orig = proto[name];
    proto[name] = function (...args) { before(...args); return orig.apply(this, args); };
  };
  // One asynchronous hardware timer per batch of draws. Never measure the
  // wait for vsync between callbacks or block the render loop on readback.
  let gpu = {}, busy = false;
  const count = (mode, n, instances = 1) => {
    calls++;
    // WebGL converts an unbounded draw range to a zero-length draw.
    if (mode === 4 && Number.isFinite(n * instances)) tris += n * instances / 3;
    // The game's own quality monitor uses this target too.
    if (!timer || query || busy || pending.length >= 12) return;
    if (gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) {
      busy = true;
      queueMicrotask(() => { busy = false; });
      return;
    }
    query = gl.createQuery();
    if (!query) return;
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    queueMicrotask(() => {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      pending.push([query, gpu, performance.now()]);
      query = undefined;
    });
  };
  wrap('drawArrays', (m, _, n) => count(m, n));
  wrap('drawElements', (m, n) => count(m, n));
  wrap('drawArraysInstanced', (m, _, n, k) => count(m, n, k));
  wrap('drawElementsInstanced', (m, n, _t, _o, k) => count(m, n, k));
  wrap('bufferData', (_target, data) => { uploaded += data?.byteLength ?? 0; });
  wrap('linkProgram', p => { linked++; fresh.add(p); });
  wrap('useProgram', p => { if (fresh.delete(p)) first++; });

  // Three's geometry counter alone cannot distinguish a cache from a shape
  // which disappeared without the renderer ever hearing about it.
  const shapes = new Map();
  const released = ({ target }) => {
    shapes.delete(target.id);
    target.removeEventListener('dispose', released);
  };
  let lost = 0;
  s.undisposed = () => {
    for (const [id, ref] of shapes) if (!ref.deref()) {
      shapes.delete(id);
      lost++;
    }
    return lost;
  };
  let last = performance.now(), phase = s.phase, round = 1;
  function frame() {
    const now = performance.now();
    const f = Object.assign(gpu, { phase, round, start: last, ms: now - last, calls, tris, uploaded, linked, first });
    gpu = {};
    s.frames.push(f);
    if (!gl && window.game) {
      const { renderer } = window.game().view.tools;
      const draw = renderer.renderBufferDirect;
      renderer.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
        if (!shapes.has(geometry.id)) {
          shapes.set(geometry.id, new WeakRef(geometry));
          geometry.addEventListener('dispose', released);
        }
        return draw.call(this, camera, scene, geometry, material, object, group);
      };
      gl = renderer.getContext();
      timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    }
    if (pending.length) {
      if (gl.getParameter(timer.GPU_DISJOINT_EXT)) for (const [q] of pending.splice(0)) gl.deleteQuery(q);
      while (pending.length) {
        const ready = gl.getQueryParameter(pending[0][0], gl.QUERY_RESULT_AVAILABLE);
        if (!ready && now - pending[0][2] < 1000) break;
        const [q, row] = pending.shift();
        if (ready) row.gpu = (row.gpu ?? 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gl.deleteQuery(q);
      }
    }
    last = now;
    phase = s.phase;
    round = s.round;
    calls = tris = uploaded = linked = first = 0;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

async function evening(profile) {
  const phone = profile === 'phone', slow = profile === 'slow';
  const page = await browser.newPage(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  if (slow) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1500 });
  await page.routeWebSocket(/.*/, () => {});
  await page.addInitScript(measure);
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const wait = fn => page.waitForFunction(fn, null, { timeout: 90000 });
  const press = id => phone ? page.tap('#' + id) : page.click('#' + id);
  const rows = [];
  let previous = await metrics(), round = 1, phase = 'start';
  const mark = async (next, nextRound = round) => {
    const m = await metrics();
    const info = await page.evaluate(({ next, round }) => {
      const s = window.smooth;
      const undisposed = s.phase === 'gc' ? s.undisposed() : undefined;
      s.phase = next;
      s.round = round;
      const { memory, programs } = game().view.tools.renderer.info;
      return { ...memory, undisposed, programs: programs.length, sessions: s.played?.filter(ref => ref.deref()).length ?? 0 };
    }, { next, round: nextRound });
    const row = { round, phase, cpu: (m.TaskDuration - previous.TaskDuration) * 1000, heap: Math.round(m.JSHeapUsedSize / 1048576), nodes: m.Nodes, listeners: m.JSEventListeners, ...info, vram: await vram() };
    rows.push(row);
    if (phase === 'gc') console.error(profile, 'round', round, 'complete');
    phase = next;
    previous = m;
  };
  await cdp.send('Profiler.start');
  await page.goto(url + '/?test&seed=3&map=7', { waitUntil: 'commit' });
  await wait(() => window.game?.().stage.onPlaza);
  await page.waitForTimeout(800);
  await mark('plaza');
  await press('host');
  await press('make');
  await wait(() => game().stage.plaza.hands.on && game().lobby?.hosting);
  for (; round <= rounds; round++) {
    await page.evaluate(round => {
      const { lobby, stage: { plaza } } = game();
      lobby.pick(-1);
      lobby.islandNext = () => 7 + round;
      const gate = plaza.built.pads.find(p => p.gate.game === 'hungry-totem').gate;
      const body = plaza.bodies[plaza.me];
      const x = Math.sin(gate.turn) * 18, z = -Math.cos(gate.turn) * 18;
      const read = plaza.hands.read.bind(plaza.hands);
      plaza.hands.read = (...args) => {
        if (plaza.inside || plaza.wipe.busy) return read(...args);
        const dx = x - body.x, dz = z - body.z, d = Math.hypot(dx, dz);
        plaza.hands.yaw = Math.atan2(dx, dz);
        return { x: dx / d, z: dz / d, run: false, jump: false };
      };
      smooth.release = () => { plaza.hands.read = read; };
    }, round);
    await wait(() => game().stage.plaza.wipe.busy);
    await mark('gate');
    await wait(() => game().stage.plaza.inside && !game().stage.plaza.wipe.busy);
    await page.evaluate(() => smooth.release());
    await mark('lobby');
    await page.waitForTimeout(1500);
    await mark('loading');
    await press('start');
    await wait(() => game().doing === 'match' && game().session.world.phase === 'play');
    const size = await page.evaluate(() => game().session.world.players.length);
    if (size !== 8) throw Error('Expected eight players, got ' + size);
    const start = await page.evaluate(() => {
      const { session } = game();
      (smooth.played ??= []).push(new WeakRef(session));
      return session.game.world.time;
    });
    const edge = Math.min(15, seconds / 2);
    for (const [part, until] of [['match', edge], ['skip', seconds - edge], ['late', seconds]]) {
      if (part === 'skip' && seconds <= 2 * edge) continue;
      await mark(part);
      await page.evaluate(async ({ start, part, until }) => {
        const { session, controls, idleInput } = game();
        const w = session.game.world, input = idleInput(controls.yaw);
        input.here = true;
        const limit = performance.now() + 120000;
        while (w.phase === 'play' && w.time < start + until) {
          if (performance.now() > limit) throw Error('Match stopped advancing');
          if (part === 'skip') {
            for (let i = 0; i < 18 && w.time < start + until && w.phase === 'play'; i++) session.tick(input);
          } else controls.yaw = input.yaw + (w.time - start) * 0.28;
          await new Promise(requestAnimationFrame);
        }
      }, { start, part, until });
    }
    await mark('results');
    const played = await page.evaluate(start => {
      const { session } = game();
      session.endHere();
      return session.game.world.time - start;
    }, start);
    if (played + 0.02 < seconds) throw Error('Match ended early after ' + played.toFixed(2) + ' s');
    console.error(profile, 'played', played.toFixed(2), 'seconds');
    await wait(() => game().doing === 'results');
    await page.waitForTimeout(2200);
    await mark('back');
    await press('again');
    await press('outside');
    await wait(() => game().stage.onPlaza && !game().stage.plaza.wipe.busy);
    await page.waitForTimeout(1200);
    await mark('gc');
    await cdp.send('HeapProfiler.collectGarbage');
    await mark('plaza', round + 1);
  }
  const { profile: cpu } = await cdp.send('Profiler.stop');
  const data = await page.evaluate(() => ({ frames: smooth.frames, layouts: smooth.layouts, card: game().view.element.dataset.card }));
  const { NavigationStart } = await metrics();
  await page.close();
  const result = { profile, rows, ...data, origin: NavigationStart * 1e6, cpu };
  if (out) writeFileSync(join(out, profile + '.json'), JSON.stringify(result));
  report(result);
  if (errors.length) throw Error(errors.join('\n'));
}

// DevTools timestamps and NavigationStart use the same monotonic clock.
// A scope-hoisted bundle can mix several source files under one module comment.
function attribution({ cpu, origin, layouts }) {
  const sources = new Map(), parents = new Map(), names = new Map();
  for (const n of cpu.nodes) {
    for (const c of n.children ?? []) parents.set(c, n.id);
    const { functionName, url, lineNumber, columnNumber } = n.callFrame;
    if (functionName === '(garbage collector)') names.set(n.id, 'GC');
    if (!url.includes('/assets/') || !url.endsWith('.js')) continue;
    const file = basename(url);
    if (!sources.has(file)) {
      const path = join(values.dist, 'assets', file + '.map');
      sources.set(file, existsSync(path) ? new SourceMap(JSON.parse(readFileSync(path, 'utf8'))) : null);
    }
    const map = sources.get(file);
    const entry = map?.findEntry(lineNumber, columnNumber);
    const path = entry?.originalSource?.match(/(?:^|\/)src\/(.+)\.ts$/)?.[1];
    if (functionName && (path || !map)) names.set(n.id, path ? path + '.' + functionName : functionName);
  }
  let t = cpu.startTime - origin;
  const samples = cpu.samples.map((id, i) => [(t += cpu.timeDeltas[i]) / 1000, id, cpu.timeDeltas[i] / 1000]);
  return f => {
    const times = new Map();
    for (const [at, id, dt] of samples) {
      if (at < f.start || at >= f.start + f.ms) continue;
      for (let n = id; n; n = parents.get(n)) {
        const name = names.get(n);
        if (!name || /^(main\.(draw|picture|run)|render\/(view|stage)\.render)$/.test(name)) continue;
        times.set(name, (times.get(name) ?? 0) + dt);
        break;
      }
    }
    const hints = [...times].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, ms]) => name + '~' + Math.round(ms));
    for (const [from, to, ms] of layouts) if (from < f.start + f.ms && to > f.start && ms > 2) hints.push('layout~' + Math.round(ms));
    if (f.uploaded > 1024 * 1024) hints.push('buffers~' + (f.uploaded / 1048576).toFixed(1) + 'MiB');
    if (f.linked) hints.push('link×' + f.linked);
    if (f.first) hints.push('first shader×' + f.first);
    if (f.gpu > 10) hints.push('GPU~' + Math.round(f.gpu));
    return Math.round(f.ms) + 'ms ' + (hints.join(' ') || 'unattributed');
  };
}

function report(result) {
  const { rows, frames, profile, card } = result;
  const why = attribution(result);
  console.log(profile, card, 'load', loadavg().map(Math.round));
  console.log('Round  Phase     Frames  >20  >50 >100  CPUms  GPUms  Calls  Triangles  HeapMiB  VRAMMiB  Two longest gaps with samples (ms)');
  let last;
  for (const r of rows) {
    if (r.phase === 'gc') {
      const kept = ['sessions', 'undisposed', 'heap', 'vram', 'nodes', 'listeners', 'geometries', 'textures', 'programs'].map(k => {
        const diff = last && r[k] != null && last[k] != null && r[k] - last[k];
        return k + '=' + (r[k] ?? '-') + (diff ? '(' + (diff > 0 ? '+' : '') + diff + ')' : '');
      });
      console.log('After GC', r.round, kept.join(' '));
      last = r;
      continue;
    }
    if (r.phase === 'skip') continue;
    const a = frames.filter(f => f.phase === r.phase && f.round === r.round).sort((a, b) => b.ms - a.ms);
    const drawn = a.filter(f => f.calls), gpu = drawn.filter(f => f.gpu > 0);
    const avg = (list, key, digits = 0) => list.length ? (list.reduce((sum, f) => sum + f[key], 0) / list.length).toFixed(digits) : '-';
    const cols = [a.length, ...[20, 50, 100].map(ms => a.filter(f => f.ms > ms).length),
      a.length ? (r.cpu / a.length).toFixed(2) : '-', avg(gpu, 'gpu', 2), avg(drawn, 'calls'), avg(drawn, 'tris'), r.heap, r.vram ?? '-'];
    console.log(String(r.round).padStart(5), r.phase.padEnd(9), cols.map((v, i) => String(v).padStart([6, 4, 4, 4, 6, 6, 6, 10, 8, 8][i])).join(' '), a.slice(0, 2).map(why).join(' | '));
  }
}

try {
  // Let Chrome's initial GPU process restart before the first navigation.
  const boot = await browser.newPage();
  await boot.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
  await boot.waitForTimeout(1600);
  await boot.close();
  for (const profile of values.profiles.split(',')) await evening(profile);
} finally { await browser.close(); }

/** Quick smoke test for each registered gate's visit. Run against a dev server: npm run test:visits -- http://localhost:5173 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const url = process.argv[2];
if (!url) throw Error('Pass the address of a running dev server.');
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 400 }, serviceWorkers: 'block' });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const renderer = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'), ext = gl?.getExtension('WEBGL_debug_renderer_info'); return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); });
  assert.ok(renderer && !/swiftshader|llvmpipe|software/i.test(renderer), `Hardware renderer required: ${renderer}`);
  await page.addInitScript(() => {
    Object.assign(localStorage, { name: 'One', taught: '1', nights: '9', listed: 'no' });
    const intervals = new Set(), start = window.setInterval, stop = window.clearInterval;
    window.setInterval = (fn, ms, ...args) => { const id = start(fn, ms, ...args); intervals.add(id); return id; };
    window.clearInterval = (id) => { intervals.delete(id); stop(id); };
    const records = [], add = EventTarget.prototype.addEventListener, remove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, fn, options) {
      if ((this === window || this === document) && fn && !options?.signal?.aborted) {
        const capture = typeof options === 'boolean' ? options : !!options?.capture;
        if (!records.some(r => r.target === this && r.type === type && r.fn === fn && r.capture === capture)) {
          const record = { target: this, type, fn, capture };
          records.push(record);
          if (options?.signal) add.call(options.signal, 'abort', () => { const i = records.indexOf(record); if (i >= 0) records.splice(i, 1); }, { once: true });
        }
      }
      return add.call(this, type, fn, options);
    };
    EventTarget.prototype.removeEventListener = function (type, fn, options) {
      const capture = typeof options === 'boolean' ? options : !!options?.capture;
      const i = records.findIndex(r => r.target === this && r.type === type && r.fn === fn && r.capture === capture);
      if (i >= 0) records.splice(i, 1);
      return remove.call(this, type, fn, options);
    };
    window.visitCounts = () => ({ intervals: intervals.size, listeners: records.length });
  });
  const wait = async fn => (await page.waitForFunction(fn)).dispose();
  await page.goto(new URL('/?test&quality=low', url).href, { waitUntil: 'domcontentloaded' });
  await wait(() => !!window.game?.().stage.plaza?.bodies);
  await page.evaluate(() => { document.querySelector('#host').click(); document.querySelector('#make').click(); });
  await wait(() => !!game().lobby?.hosting && !game().stage.plaza.title);
  const gates = await page.evaluate(async () => (await import('/src/games/load.ts')).GATES.map(({ game, turn }) => ({ game, turn })));
  assert.ok(gates.length, 'No registered gate games were checked');
  for (const gate of gates) {
    let baseline;
    for (let i = 0; i < 3; i++) {
      await page.evaluate(turn => { const p = game().stage.plaza, body = p.bodies[p.me]; body.x = Math.sin(turn) * 18; body.z = -Math.cos(turn) * 18; }, gate.turn);
      if (gate.game === 'hungry-totem') {
        await wait(() => game().stage.plaza.inside?.game === 'hungry-totem');
        await page.evaluate(() => game().lobby.start(5, false));
        await wait(() => !!game().session);
        await page.evaluate(() => { game().session.game.calledOff = game().session.me; });
        await wait(() => game().doing === 'results');
        await page.evaluate(() => document.querySelector('#again').click());
        await wait(() => !game().session && game().lobby?.hosting && !game().stage.plaza.wipe.busy);
        await page.evaluate(() => game().stage.plaza.comeOut());
      } else {
        await wait(() => !!game().gate?.visible);
        await page.evaluate(() => game().gate.start(game().lobby));
        await wait(() => !!game().gate?.current);
        await page.evaluate(() => game().gate.end());
      }
      await wait(() => !game().gate && !game().stage.plaza.inside);
      await page.waitForTimeout(500);
      const count = await page.evaluate(() => ({ ...window.visitCounts(), textures: game().stage.view.renderer.info.memory.textures }));
      if (!baseline) baseline = count;
      else {
        assert.equal(count.intervals, baseline.intervals, `${gate.game} left intervals behind`);
        assert.equal(count.listeners, baseline.listeners, `${gate.game} left window/document listeners behind`);
        assert.ok(count.textures <= baseline.textures, `${gate.game} left textures behind: ${baseline.textures} -> ${count.textures}`);
      }
    }
    console.log(gate.game, baseline);
  }
  assert.deepEqual(errors, [], 'Page errors during visits');
} finally { await browser.close(); }

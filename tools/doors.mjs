/**
 * What must hold at the gates of the plaza, in Chrome on a graphics card. It exits with 1 when something is wrong.
 *   npx vite --port 5390 --strictPort &  node tools/doors.mjs http://localhost:5390 [wipe,file,left]
 * wipe: a match that begins as the hole closes at a gate is seen. file: a game that does not come is asked for now and then,
 * not at every picture. left: visits leave nothing behind on the graphics card. Nothing goes to a public relay.
 */
import { createRequire } from 'node:module';

const { chromium } = await import('playwright').catch(() => createRequire('/usr/local/lib/node_modules/')('playwright')).catch(() => import('playwright-core'));
const [url, which = 'wipe,file,left'] = process.argv.slice(2);
if (!url) { console.log('Which dev server? node tools/doors.mjs http://localhost:5390'); process.exit(2); }
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const say = (ok, what) => { if (!ok) bad++; console.log(ok ? 'ok ' : 'BAD', what); };

/** In a room of one's own, on the plaza. */
async function room(before) {
  const page = await browser.newPage({ viewport: { width: 320, height: 180 } });
  page.setDefaultTimeout(45000);
  page.on('pageerror', (e) => say(false, `page error ${e}`));
  await page.routeWebSocket(/.*/, (ws) => { if (new URL(ws.url()).host === new URL(url).host) ws.connectToServer(); });
  await before?.(page);
  await page.goto(`${url}/?test`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.game?.().stage.onPlaza);
  for (const id of ['#host', '#make']) await page.$eval(id, (b) => b.click());
  await page.waitForFunction(() => { const { lobby, stage } = window.game(); return lobby && stage.onPlaza && !stage.plaza.title && stage.loaded; });
  return page;
}
/** Puts me in the doorway of a gate, or on the pad before it. */
const stand = (page, gate, pad = false) => page.evaluate(async ([gate, pad]) => {
  const { GATES, along, padOf, throughGate } = await import('/src/plaza/layout.ts');
  const { bodies, me } = window.game().stage.plaza, to = ([x, z]) => Object.assign(bodies[me], { x, z, y: 0, vx: 0, vz: 0 });
  if (pad) return void to(padOf(GATES[gate]));
  for (let far = 10; far < 24; far += 0.1) if (throughGate(...along(GATES[gate].turn, far))) return void to(along(GATES[gate].turn, far));
  throw new Error('no doorway');
}, [gate, pad]);
const open = () => document.getElementById('wipe').hidden;

const CHECKS = {
  async wipe() {
    const page = await room();
    await stand(page, 0);
    await page.waitForFunction(() => !document.getElementById('wipe').hidden, undefined, { polling: 'raf' });
    await page.$eval('#start', (b) => b.click());
    const shut = await page.evaluate(async () => {
      const from = performance.now();
      while (!document.getElementById('wipe').hidden) await new Promise(requestAnimationFrame);
      return performance.now() - from;
    });
    say(shut < 3000, `wipe: open again ${(shut / 1000).toFixed(1)} s after Start`);
  },
  async file() {
    let asked = 0;
    const page = await room((p) => p.route(/broke-by-midnight\/entrance/, (r) => { asked++; return r.abort(); }));
    await stand(page, 1, true);
    await page.waitForTimeout(6000);
    say(asked > 0 && asked < 4, `file: asked for ${asked} times in 6 s`);
  },
  async left() {
    // Clothes are by far the largest pictures that come and go with a visit: twice as wide as high.
    const page = await room((p) => p.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype, { bindTexture, texStorage2D, deleteTexture } = gl, clothes = window.clothes = new Set();
      let bound;
      gl.bindTexture = function (at, t) { bound = t; return bindTexture.call(this, at, t); };
      gl.texStorage2D = function (at, levels, as, w, h) { if (w === 2 * h && w >= 960) clothes.add(bound); return texStorage2D.call(this, at, levels, as, w, h); };
      gl.deleteTexture = function (t) { clothes.delete(t); return deleteTexture.call(this, t); };
    }));
    const counts = [];
    for (let i = 0; i < 6; i++) {
      await stand(page, 1);
      await page.waitForFunction(() => window.game().casino?.visible && document.getElementById('wipe').hidden);
      await page.waitForTimeout(1500);
      await page.evaluate(() => window.game().casino.back());
      await page.waitForFunction(() => window.game().stage.onPlaza && document.body.dataset.plaza === 'on');
      await page.waitForFunction(open);
      await page.waitForTimeout(300);
      counts.push(await page.evaluate(() => window.clothes.size));
    }
    // The first visits may still find the page fetching its own people.
    say(counts[5] <= counts[2], `left: clothes on the card after each visit ${counts.join(' ')}`);
  },
};
try {
  await Promise.all(which.split(',').map((name) => CHECKS[name]().catch((e) => say(false, `${name}: ${e.message.split('\n')[0]}`))));
} finally { await browser.close(); }
process.exit(bad ? 1 : 0);

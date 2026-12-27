/** Run the checks a new game needs and leave a picture sheet outside the public repository. */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { runnerImport } from 'vite';

function command(root, bin, args) {
  const run = spawnSync(bin, args, { cwd: root, stdio: 'inherit', env: process.env });
  if (run.error || run.status !== 0) throw Error(`${bin} ${args.join(' ')} failed. Mend the errors above and run check again.`);
}
const mb = (n) => `${(n / 1024).toFixed(1)} KiB`;
const note = (ok, message, mend) => {
  console.log(`${ok ? '✓' : '✗'} ${message}${ok ? '' : ` — ${mend}`}`);
  return ok;
};

export async function check(root, name) {
  const path = join(root, 'src/games', name);
  if (!existsSync(path)) throw Error(`No ${name} game. Run npm run game -- ${name} first.`);
  const out = join(homedir(), '.cache/friend-slops/game-check', name);
  mkdirSync(out, { recursive: true });
  let good = true;
  for (const file of ['rules.ts', 'gate.ts', 'entrance.ts']) {
    const source = join(path, file);
    const n = existsSync(source) ? statSync(source).size : undefined;
    good = note(n !== undefined && n < (file === 'entrance.ts' ? 20000 : 12000), `${file}: ${n === undefined ? 'missing' : mb(n)}`, n === undefined ? `Add src/games/${name}/${file}.` : 'Keep this file small; move reusable scenery into shared builders.') && good;
  }
  const art = join(root, 'src/games/gates', `${name}.webp`);
  good = note(existsSync(art) && statSync(art).size < 30000, `Gate picture: ${existsSync(art) ? mb(statSync(art).size) : 'missing'}`, 'Make a square WebP under 30 KiB at src/games/gates/<name>.webp.') && good;
  command(root, 'npm', ['run', 'build']);
  command(root, 'npx', ['vitest', 'run', '--maxWorkers=2', `test/${name}.test.ts`, 'test/newgate.test.ts']);
  const read = (file) => readFileSync(join(root, 'dist', file));
  const pack = JSON.parse(/const PACKS = (\{.*\});/.exec(read('sw.js'))[1])[name];
  if (!pack) throw Error(`${name} is not in src/games/load.ts.`);
  let bytes = 0;
  for (const file of pack.files) {
    const size = read(file).length;
    bytes += size;
    if (/\.(js|css)$/.test(file)) good = note(size < 100000, `Downloaded code ${file.slice(8)}: ${mb(size)}`, 'Reuse shared game and render pieces; keep the plaza gate light.') && good;
  }
  note(true, `Offline pack: ${pack.files.length} files, ${mb(bytes)} before compression. The build has checked its limit.`);
  const { module: { GATES, RADIUS, gatePoint } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });
  const gate = GATES.find((g) => g.game === name);
  if (!gate) throw Error(`${name} is not in src/games/load.ts.`);
  const server = await createServer({ root, configFile: false, server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
  const frames = [];
  try {
    for (const phone of [false, true]) {
      const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 720 } });
      const page = await context.newPage();
      page.setDefaultTimeout(30000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(() => { localStorage.setItem('listed', 'no'); localStorage.setItem('friend-slops person', '0'); localStorage.setItem('name', 'Sam'); });
      try {
        await page.goto(url + '?test&quality=low');
        console.log(`${phone ? 'Phone' : 'Desktop'}: waiting for plaza`);
        await page.waitForFunction(() => !!window.game?.().stage.plaza);
        await page.evaluate(() => { document.getElementById('host').click(); document.getElementById('make').click(); });
        console.log(`${phone ? 'Phone' : 'Desktop'}: hosting`);
        await page.waitForFunction(() => !!window.game().lobby?.hosting && !!window.game().stage.plaza?.hands.on);
        const before = gatePoint(gate, RADIUS - 9);
        await page.evaluate(([x, z, yaw]) => {
          const plaza = window.game().stage.plaza;
          Object.assign(plaza.bodies[plaza.me], { x, z, yaw, vx: 0, vz: 0 });
          plaza.hands.yaw = yaw;
          plaza.hands.turned = performance.now() / 1000;
          plaza.titleStart = undefined;
          plaza.look(0, true);
        }, [...before, Math.PI - gate.turn]);
        if (!phone) {
          await page.waitForTimeout(700);
          frames.push(['Gate', await page.screenshot()]);
        }
        const pad = gatePoint(gate, RADIUS - 1.6);
        await page.evaluate(([x, z]) => { Object.assign(window.game().stage.plaza.bodies[0], { x, z, vx: 0, vz: 0 }); }, pad);
        console.log(`${phone ? 'Phone' : 'Desktop'}: waiting for gate lobby`);
        await page.waitForFunction((n) => document.body.dataset.inside === n && !!document.querySelector('#gate-menu .main'), name);
        await page.waitForFunction(() => !window.game().stage.plaza.wipe.busy);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        if (!phone) frames.push(['Lobby', await page.screenshot()]);
        await page.locator('#gate-menu .main').click();
        await page.waitForFunction(() => !!window.game().gate?.current && document.querySelector('.gate-play')?.dataset.screen === 'play');
        if (!phone) frames.push(['Play', await page.screenshot()]);
        const perf = await page.evaluate(async () => {
          const waits = [];
          for (let i = 0; i < 12; i++) waits.push(await new Promise((done) => { const at = performance.now(); requestAnimationFrame(() => done(performance.now() - at)); }));
          const { calls, triangles } = window.game().view.renderer.info.render;
          const gl = window.game().view.renderer.getContext();
          const debug = gl.getExtension('WEBGL_debug_renderer_info');
          const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
          waits.sort((a, b) => a - b);
          return { frame: Math.round(waits[6]), calls, triangles, renderer, touch: matchMedia('(pointer: coarse)').matches };
        });
        const software = /swiftshader|llvmpipe|software/i.test(perf.renderer);
        console.log(`${phone ? 'Phone' : 'Desktop'} play: ${perf.frame} ms/frame, ${perf.calls} draw calls, ${perf.triangles} triangles (${perf.renderer})`);
        good = note((software || perf.frame < (phone ? 100 : 65)) && perf.calls < 450 && perf.triangles < 500000,
          `${phone ? 'Phone' : 'Desktop'} frame budget${software ? ' (software frame time is for reference)' : ''}`,
          'Reduce scene geometry, draw calls or textures; inspect entrance.ts scene().') && good;
        if (phone) {
          const jump = page.locator('#thumbs .jump');
          good = note(perf.touch && await jump.isVisible(), 'Phone touch controls visible', 'Check touch input and viewport settings.') && good;
        }
        await page.waitForFunction(() => document.querySelector('.gate-play')?.dataset.screen === 'results', null, { timeout: 90000 });
        if (!phone) frames.push(['Results', await page.screenshot()]);
        good = note(!errors.length, `${phone ? 'Phone' : 'Desktop'} opens, plays and shows results`, errors.join('; ') || 'Inspect the browser console.') && good;
      } catch (error) {
        const state = await page.evaluate(() => ({ screen: document.body.dataset, note: document.querySelector('#note')?.textContent, gate: window.game?.().gate?.game, plaza: !!window.game?.().stage.plaza })).catch(() => ({}));
        good = note(false, `${phone ? 'Phone' : 'Desktop'} play`, `${error.message}; page ${JSON.stringify(state)}`) && good;
      } finally { await context.close(); }
    }
    if (frames.length === 4) {
      const page = await browser.newPage();
      const encoded = frames.map(([label, bytes]) => [label, bytes.toString('base64')]);
      const sheet = await page.evaluate(async (items) => {
        const c = document.createElement('canvas'); c.width = 1280; c.height = 760;
        const g = c.getContext('2d'); g.fillStyle = '#13252d'; g.fillRect(0, 0, c.width, c.height);
        for (let i = 0; i < items.length; i++) {
          const [label, base64] = items[i], img = new Image();
          img.src = 'data:image/png;base64,' + base64; await img.decode();
          const x = (i % 2) * 640, y = Math.floor(i / 2) * 380;
          g.drawImage(img, x, y + 20, 640, 360);
          g.fillStyle = '#fff'; g.font = 'bold 15px sans-serif'; g.fillText(label, x + 12, y + 16);
        }
        return c.toDataURL('image/png').split(',')[1];
      }, encoded);
      const file = join(out, 'sheet.png');
      writeFileSync(file, Buffer.from(sheet, 'base64'));
      console.log(`Gate, lobby, play and results: ${file}`);
      await page.close();
    } else good = note(false, 'Four pictures on one sheet', 'Get the browser run through results, then run check again.') && good;
  } finally { await browser.close(); await server.close(); }
  good = note(good, 'New game check', 'Mend the lines marked ✗ and run check again.') && good;
  if (!good) process.exitCode = 1;
}

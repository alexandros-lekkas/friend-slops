// node tools/plaza-gates.mjs <original checkout> <output directory>
// Both checkouts need dependencies. The extra registrations live only in Vite's transform.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const [before, out] = process.argv.slice(2);
if (!before || !out) throw Error('Pass the original checkout and an output directory.');
mkdirSync(out, { recursive: true });
const results = [];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  for (const [version, root] of [['before', resolve(before)], ['after', process.cwd()]]) {
    for (const count of [2, 8, 12]) {
      const fixture = {
        name: 'hop-gate-fixture', enforce: 'pre',
        transform(source, id) {
          if (!id.endsWith('/src/games/load.ts')) return;
          const clones = Array.from({ length: count - 2 }, (_, i) =>
            `{game:'hop-${i + 1}', color:'#20aaa0', model:() => import('../../test/hop/gate'), load:() => import('../../test/hop/entrance')},`);
          // The original had only four slots. Keep them, then complete the circle for the comparison.
          const extra = Array.from({ length: Math.max(0, count - 4) }, (_, i) => 2.42 + (i + 1) * (2 * Math.PI - 2.42) / (count - 3));
          return source.replace('0.84, 1.37, 2.42]', [0.84, 1.37, 2.42, ...extra].join(',') + ']')
            .replace(/(const GAMES[^\n]*\n[^\n]*\n[^\n]*\n)[\s\S]*?\n?\](;| as const)/, (_, firstTwo, end) => firstTwo + clones.join('\n') + '\n]' + end);
        },
      };
      const server = await createServer({ root, configFile: join(root, 'vite.config.ts'), plugins: [fixture],
        logLevel: 'error', server: { port: 5794, host: '127.0.0.1', hmr: false } });
      const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
      try {
        await server.listen();
        await page.routeWebSocket(/.*/, () => {});
        page.on('pageerror', e => console.error(e.message));
        await page.addInitScript(() => { localStorage.setItem('friend-slops person', '0'); localStorage.setItem('slop', '1'); });
        await page.goto(server.resolvedUrls.local[0] + '?test&hold');
        await page.waitForFunction(() => document.body.dataset.stage === 'menu' && window.game?.().stage?.plaza?.bodies[0]?.actor.ready, null, { timeout: 90000 });
        await page.waitForFunction(() => window.game().stage.plaza.bodies[0].actor.shown);
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const actual = await page.evaluate(async () => (await import('/src/games/load.ts')).GATES.length);
        if (actual !== count) throw Error('Fixture did not register the requested gate count.');
        await page.addStyleTag({ content: 'body *:not(canvas#view){visibility:hidden!important} canvas#view{visibility:visible!important}' });
        await page.screenshot({ path: join(out, `title-${version}-${count}.png`) });
        const metrics = await page.evaluate(async () => {
          const plaza = window.game().stage.plaza, r = plaza.view.renderer, gl = r.getContext();
          // Render a complete plaza frame, including its shadow and post-processing passes.
          // Keep the exact same view east from the centre for every fixture.
          const follow = plaza.look.bind(plaza);
          plaza.look = () => {
            follow(1 / 60, true);
            plaza.camera.clearViewOffset();
            plaza.camera.updateProjectionMatrix();
            plaza.camera.position.copy(plaza.place.out(-3, 3.3, 1));
            plaza.camera.lookAt(plaza.place.out(19, 2.1, -3));
            plaza.camera.updateMatrixWorld();
          };
          // Stop the normal title loop from drawing between measured frames.
          window.drawGateFrame = plaza.render.bind(plaza);
          window.game().stage.render = () => {};
          plaza.title = false;
          r.info.autoReset = false;
          const times = [], calls = [], triangles = [], pixel = new Uint8Array(4);
          for (let i = 0; i < 80; i++) {
            await new Promise(requestAnimationFrame);
            r.info.reset();
            const start = performance.now();
            window.drawGateFrame(1 / 60, 10 + i / 60);
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
            if (i >= 20) { times.push(performance.now() - start); calls.push(r.info.render.calls); triangles.push(r.info.render.triangles); }
          }
          const median = a => a.sort((a, b) => a - b)[Math.floor(a.length / 2)];
          return { calls: median(calls), triangles: median(triangles), ms: +median(times).toFixed(2), gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) };
        });
        results.push({ version, count, ...metrics });
        console.log(results.at(-1));
        writeFileSync(join(out, 'timings.json'), JSON.stringify(results, null, 2));
        if (version === 'after' && count === 12) {
          const menu = await page.evaluate(() => {
            const p = window.game().stage.plaza.patches, seen = new Set();
            p.star.click();
            for (let i = 0; i < Math.ceil(p.list().length / 3); i++) {
              p.box.querySelectorAll('[data-choice^="gate-"]').forEach(b => seen.add(b.dataset.choice));
              p.box.querySelector('[data-choice="next"]').click();
            }
            p.close();
            return seen.size;
          });
          if (menu !== count) throw Error('Slop did not offer every registered gate.');
          for (let i = 0; i < 32; i++) {
            await page.evaluate(i => {
              const p = window.game().stage.plaza, x = 11 + i * 0.57;
              const mine = p.bodies[p.me];
              mine.x = x + 4.2; mine.z = -2.5; mine.yaw = Math.PI / 2;
              p.hands.yaw = mine.yaw;
              p.look = () => {
                p.camera.aspect = innerWidth / innerHeight;
                p.camera.updateProjectionMatrix();
                p.camera.position.copy(p.place.out(x, 4.1, 0.2));
                p.camera.lookAt(p.place.out(x + 9, 3.1, -5.0));
                p.camera.updateMatrixWorld();
              };
              window.drawGateFrame(1 / 60, 12 + i / 8);
            }, i);
            await page.screenshot({ path: join(out, `trail-${String(i).padStart(2, '0')}.png`) });
          }
          for (const [name, width, height] of [['desktop', 1280, 720], ['phone', 390, 844], ['landscape', 844, 390]]) {
            await page.setViewportSize({ width, height });
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => {
              window.drawGateFrame(1 / 60, 15);
              resolve();
            })));
            await page.screenshot({ path: join(out, name + '.png') });
          }
        }
      } finally { await page.close(); await server.close(); }
    }
  }
} finally { await browser.close(); }

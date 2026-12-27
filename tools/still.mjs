/**
 * The pictures the page begins with, taken of the live title itself: `node tools/still.mjs` after `npx vite build`.
 * One for each person you can be, each in four window shapes. Run it again whenever the plaza, a body,
 * the light or the title's camera has changed. `--check` takes a few and says how far they are from the ones in public/art.
 * `--dist <folder>`: a build somewhere else. `--shape <name>`: only that one. `--soft`: drawn by the processor, slowly.
 * Needs Chrome, Playwright (PLAYWRIGHT_AT, if it is not global) and cwebp.
 */
import { LOOK_IDS } from '../src/people.ts';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_AT ?? '/usr/local/lib/node_modules/')(process.env.PLAYWRIGHT_AT ? 'playwright-core' : 'playwright');
const args = process.argv.slice(2);
const check = args.includes('--check');
const dist = args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist';
const ART = new URL('../public/art/', import.meta.url).pathname;
const only = args.includes('--shape') ? args[args.indexOf('--shape') + 1] : '';
/**
 * Name, window, sharpness, quality, and the kind of machine it is for. The title's camera keeps its height, so a window sees the middle
 * of a picture of that height: as wide as the widest screens, and as tablets for `tall`. Under 480 pixels it looks elsewhere: `plain` is for a phone on its side. Phones draw a simpler scene.
 */
const SHOTS = [
  ['wide', [2360, 873], 1.25, 57, '&quality=high'], ['plain', [1230, 473], 655 / 473, 80, 'phone'], ['tall', [960, 1170], 1.5, 76, 'phone'],
].filter(([name]) => !only || name === only);
const looks = check ? [0, 5] : LOOK_IDS;
const url = await serve(dist);
const work = mkdtempSync(join(tmpdir(), 'still-'));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: args.includes('--soft') ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] : ['--ignore-gpu-blocklist', '--mute-audio', '--use-angle=vulkan', '--enable-features=Vulkan'] });
let worst = 0;
const sizes = [];
async function shape([name, [width, height], sharp, quality, how]) {
  const phone = how === 'phone';
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: sharp, isMobile: phone, hasTouch: phone });
  for (const look of looks) {
    // Each from a start of its own: whoever is chosen with the arrows puts their feet a little differently.
    const page = await context.newPage();
    page.setDefaultTimeout(args.includes('--soft') ? 240000 : 40000);
    page.on('pageerror', (e) => { console.error('page error', e.message); process.exitCode = 1; });
    await page.routeWebSocket(/.*/, () => {});
    await page.addInitScript((n) => { localStorage.setItem('friend-slops person', String(n)); localStorage.setItem('slop', '1'); }, look);
    await page.goto(`${url}/?test&hold${phone ? '' : how}`);
    await page.addStyleTag({ content: 'body > :not(canvas#view) { visibility: hidden !important; } body *:not(canvas#view) { visibility: hidden !important; } canvas#view { visibility: visible !important; }' });
    await page.waitForFunction(() => document.body.dataset.stage === 'menu' && window.game().stage.plaza?.bodies[0]?.actor.ready);
    await page.waitForFunction((n) => { const { key, ready, shown } = window.game().stage.plaza.bodies[0].actor; return key === `plaza${n}` && ready && shown; }, look);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
    const png = join(work, `${name}-${look}.png`);
    await page.screenshot({ path: png });
    await page.close();
    const file = join(ART, `home-${name}-${look}.webp`);
    if (check) {
      const old = join(work, `${name}-${look}-old.png`);
      execFileSync('magick', [file, old]);
      let out = '';
      try { out = execFileSync('compare', ['-metric', 'RMSE', old, png, 'null:'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString(); } catch (e) { out = String(e.stderr); }
      const off = Number(/\(([\d.e-]+)\)/.exec(out)?.[1] ?? (/^0 /.test(out) || out === '' ? 0 : 1));
      worst = Math.max(worst, off);
      console.log(`home-${name}-${look}: ${(off * 100).toFixed(2)}% off`);
      continue;
    }
    execFileSync('cwebp', ['-quiet', '-m', '6', '-sharp_yuv', '-q', String(quality), png, '-o', file]);
    sizes.push([`${name}-${look}`, statSync(file).size]);
    if (name === 'wide') {
      const small = join(ART, `home-half-${look}.webp`);
      execFileSync('cwebp', ['-quiet', '-m', '6', '-sharp_yuv', '-q', '80', '-resize', '1770', '0', png, '-o', small]);
      sizes.push([`half-${look}`, statSync(small).size]);
    }
  }
  await context.close();
}
try { await Promise.all(SHOTS.map(shape)); } finally { await browser.close(); rmSync(work, { recursive: true, force: true }); }
for (const [name, size] of sizes.sort()) console.log(name, `${(size / 1024).toFixed(0)} KB`);
// Two hundredths are what the compression alone makes of it.
if (check && worst > 0.025) { console.error('The home screen has changed: run node tools/still.mjs'); process.exitCode = 1; }
process.exit();

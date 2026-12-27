/**
 * Draws who runs in a duel, for the card before a round: public/art/run-N.webp.
 * node tools/runners.mjs <folder> [--try]   --try: one body at several moments of a step.
 */
import { LOOK_IDS } from '../src/people.ts';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'vite';
import { serve } from './serve.mjs';

const out = process.argv[2] ?? 'out';
mkdirSync(out, { recursive: true });
// The shape loader reads the build ID from the page entry, just like the game (net/newpage.ts).
if (!process.argv.includes('--built')) await build({ configFile: false, logLevel: 'error', build: { target: 'es2023', outDir: `${out}/dist`, emptyOutDir: true, rollupOptions: { input: 'tools/runners.html', output: { entryFileNames: 'assets/index-[hash].js' } } } });
if (process.argv.includes('--build')) process.exit(0);
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack?.slice(0, 500)));
await page.goto(`${await serve(`${out}/dist`)}/tools/runners.html`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60000 });
const loop = process.argv.includes('--loop');
const shots = process.argv.includes('--try') ? [1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.1, 2.2].map((at, i) => [i, at]) : LOOK_IDS.map((who) => [who, Number(process.argv[3]) || 1.9]);
for (const [who, at] of shots) {
  const { pictures, delay } = await page.evaluate(([w, a, n]) => window.shoot(w, 0.12, a, 5.6, n), [who, at, loop ? 16 : 1]);
  if (loop) {
    writeFileSync(`${out}/go-${who}.ms`, String(delay));
    pictures.forEach((png, i) => writeFileSync(`${out}/go-${who}-${String(i).padStart(2, '0')}.png`, Buffer.from(png.split(',')[1], 'base64')));
    continue;
  }
  const [png] = pictures;
  writeFileSync(`${out}/run-${who}.png`, Buffer.from(png.split(',')[1], 'base64'));
  spawnSync('cwebp', ['-quiet', '-m', '6', '-sharp_yuv', '-q', '78', '-alpha_q', '80', `${out}/run-${who}.png`, '-o', `${out}/run-${who}.webp`]);
}
await browser.close();
process.exit(0);

/**
 * Menu pictures of the people as they go about on the plaza: public/art/who-0.webp ... who-7.webp, 288 square on transparent ground.
 * Run after a change to src/render/cast.ts, with a dev server running: node tools/who.mjs [http://localhost:5173] [--out dir] [--wear plaza]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const site = args[0]?.startsWith('http') ? args[0] : 'http://localhost:5173';
const out = opt('out', 'public/art');
mkdirSync(out, { recursive: true });
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 640 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack?.slice(0, 500)));
await page.goto(`${site}/tools/faces.html`);
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 });
// Chrome restarts its graphics process a moment after launch.
await page.waitForTimeout(3000);
await page.reload();
await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 40000 });
for (let n = 0; n < 8; n++) {
  const file = Buffer.from((await page.evaluate((key) => window.make(key), `${opt('wear', 'plaza')}${n}`)).split(',')[1], 'base64');
  writeFileSync(join(out, `who-${n}.webp`), file);
  console.log(`who-${n}.webp`, `${(file.length / 1024).toFixed(1)} KB`);
}
await browser.close();

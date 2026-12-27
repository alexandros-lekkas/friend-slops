/** Check the actual casino panels: node tools/small-screen-panels.mjs http://127.0.0.1:PORT [screenshot-directory] */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
const base = process.argv[2];
if (!base) throw Error('Pass the dev server URL');
const shots = process.argv[3];
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const sizes = [[320,568], [390,844], [844,390], [1280,720]];
let checks = 0, issues = 0;
try {
  for (const touch of [false, true]) {
    const context = await browser.newContext({ hasTouch: touch });
    const page = await context.newPage();
    page.on('pageerror', e => { issues++; console.error('PAGE ERROR:', e.message); });
    await page.goto(`${base}/tools/small-screen-panels.html`);
    await page.waitForFunction(() => window.panelLab);
    const kinds = await page.evaluate(() => window.panelLab.kinds);
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const state of [...kinds, 'poker-turn', 'poker-raise', 'night', 'over']) {
        await page.evaluate(({state, touch}) => {
          if (state === 'night' || state === 'over') window.panelLab.results(touch, state);
          else window.panelLab.show(state.startsWith('poker-') ? 'poker' : state, touch, state.startsWith('poker-') ? 'poker' : 'open');
          if (state === 'poker-raise') {
            const raise = document.querySelector('#casino').shadowRoot.querySelector('[data-key=R]');
            if (!raise || raise.disabled) throw Error('Poker raise is unavailable in the fixture');
            raise.click();
          }
        }, { state, touch });
        await page.waitForTimeout(60);
        const bad = await page.evaluate(() => {
          const root = document.querySelector('#casino').shadowRoot;
          const visible = e => e.checkVisibility({visibilityProperty:true}) && e.getBoundingClientRect().width > 0;
          const controls = [...root.querySelectorAll('#panel button, #panel summary, #receipt button')].filter(visible);
          const list = [];
          for (const e of controls) {
            const r = e.getBoundingClientRect(), name = (e.ariaLabel || e.textContent).trim().replace(/\s+/g, ' ').slice(0, 28);
            // Some controls extend their hit area beyond the visible button.
            const pseudo = getComputedStyle(e, '::before');
            const extraX = pseudo.content === '""' ? Math.max(0, -parseFloat(pseudo.left) || 0) + Math.max(0, -parseFloat(pseudo.right) || 0) : 0;
            const extraY = pseudo.content === '""' ? Math.max(0, -parseFloat(pseudo.top) || 0) + Math.max(0, -parseFloat(pseudo.bottom) || 0) : 0;
            if (r.width + extraX < 43.5 || r.height + extraY < 43.5) list.push(`small ${name} ${Math.round(r.width + extraX)}x${Math.round(r.height + extraY)}`);
            const scroll = e.closest('#receipt article, #totals, .pass-to');
            if (r.left < -1 || r.right > innerWidth+1 || (!scroll && (r.top < -1 || r.bottom > innerHeight+1))) list.push(`outside ${name} ${[r.left,r.top,r.right,r.bottom].map(Math.round)}`);
            if (e.scrollWidth > e.clientWidth + 2 && !e.matches('summary, .ware')) list.push(`text overflow ${name}`);
          }
          for (let i = 0; i < controls.length; i++) for (let j = i+1; j < controls.length; j++) {
            const a = controls[i], b = controls[j];
            if (a.contains(b) || b.contains(a)) continue;
            // Pusher chutes are placed by the 3D camera, absent from this fixture.
            if (a.matches('.chute') && b.matches('.chute')) continue;
            const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
            const x = Math.min(r.right,s.right)-Math.max(r.left,s.left), y = Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);
            if (x > 3 && y > 3) list.push(`overlap ${(a.ariaLabel||a.textContent).trim().slice(0,15)} / ${(b.ariaLabel||b.textContent).trim().slice(0,15)} ${Math.round(x)}x${Math.round(y)}`);
          }
          return [...new Set(list)];
        });
        checks++;
        if (bad.length) { issues++; console.log(`${touch ? 'touch' : 'keys'} ${width}x${height} ${state}: ${bad.join('; ')}`); }
        if (shots && ['poker-turn','poker-raise','night'].includes(state)) await page.screenshot({path:join(shots, `${touch?'touch':'keys'}-${width}x${height}-${state}.png`)});
      }
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(`${checks} panels checked, ${issues} with findings`);
process.exitCode = issues ? 1 : 0;

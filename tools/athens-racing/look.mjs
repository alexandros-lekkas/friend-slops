// In through the gate, a little drive, back to the plaza, three times: what is left behind? Pictures go to the folder named first.
// node tools/athens-racing/look.mjs <folder> [chrome|firefox] [quality]
import { mkdirSync } from 'node:fs';
import { enter, last, open, site, start, trouble } from './visit.mjs';

const [out = '/tmp/athens-racing', kind = 'chrome', quality] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await start(kind), t0 = performance.now();
const at = () => ((performance.now() - t0) / 1000).toFixed(1) + ' s';
try {
  const page = await open(browser, await site(), { quality });
  const devtools = kind === 'chrome' ? await page.context().newCDPSession(page) : undefined;
  const left = async () => {
    await devtools?.send('HeapProfiler.collectGarbage');
    const { usedSize } = await devtools?.send('Runtime.getHeapUsage') ?? {};
    return page.evaluate((used) => ({
      heap: used && Math.round(used / 1e6), frames: document.querySelectorAll('iframe').length, body: JSON.stringify(document.body.dataset), styles: document.styleSheets.length,
      shapes: window.game().stage.renderer?.info.memory.geometries, focus: document.activeElement?.tagName, menu: document.getElementById('menu').hidden,
    }), usedSize);
  };
  console.log(at(), 'plaza', await left());
  await page.screenshot({ path: `${out}/${kind}-plaza-before.png` });
  for (let i = 0; i < 3; i++) {
    const game = await enter(page);
    console.log(at(), 'title', await game.evaluate(() => ({ ...window.loadTimes?.(), quality: window.quality?.tier })));
    if (!i) { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${kind}-title.png` }); }
    await game.evaluate(() => document.getElementById('trial-start').click());
    await game.waitForFunction(() => document.body.dataset.trial === 'running');
    console.log(at(), 'go');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(i ? 1500 : 7000);
    if (!i) await page.screenshot({ path: `${out}/${kind}-drive.png` });
    console.log(at(), await game.evaluate(() => document.querySelector('aside b').textContent), 'km/h');
    await page.keyboard.up('ArrowUp');
    await page.evaluate(() => window.game().gate.friends.leave());
    await page.waitForFunction(() => !document.querySelector('iframe') && 'plaza' in document.body.dataset && !window.game().stage.plaza.wipe.busy);
    await page.waitForTimeout(700);
    console.log(at(), 'back', await left());
  }
  await page.screenshot({ path: `${out}/${kind}-plaza-after.png` });
  console.log([...new Set(page.said)].join('\n'));
} catch (error) { await trouble(last(), `${out}/${kind}-trouble.png`, error); } finally { await browser.close(); }

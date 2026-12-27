// By thumb on a phone, and with a gamepad: from the title to driving. node tools/athens-racing/hands.mjs <folder> phone|pad [quality]
import { mkdirSync } from 'node:fs';
import { enter, last, open, race, site, start, trouble } from './visit.mjs';

const [out = '/tmp/athens-racing', kind = 'phone', quality = 'potato'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await start(), phone = kind === 'phone';
const speed = (g) => g.evaluate(() => Number(document.querySelector('aside b').textContent));
try {
  const page = await open(browser, await site(), { quality, ...(phone && { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }) });
  if (!phone) await page.evaluate(() => {
    const button = () => ({ pressed: false, touched: false, value: 0 });
    window.pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, button), vibrationActuator: null };
    Object.getPrototypeOf(navigator).getGamepads = () => { window.pad.timestamp = performance.now(); return [window.pad, null, null, null]; };
  });
  const press = (i, value) => page.evaluate(([i, value]) => { Object.assign(window.pad.buttons[i], { pressed: value > 0.1, touched: value > 0, value }); }, [i, value]);
  const game = await enter(page);
  if (!phone) await game.evaluate(() => { Object.getPrototypeOf(navigator).getGamepads = () => parent.navigator.getGamepads(); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${out}/${kind}-title.png` });
  if (phone) await game.locator('#trial-start').tap();
  else { await press(0, 1); await page.waitForTimeout(120); await press(0, 0); }
  await game.waitForFunction(() => document.body.dataset.trial === 'running');
  if (phone) {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${kind}-drive.png` });
    console.log('controls', await game.evaluate(() => [...document.querySelectorAll('[id^=touch], .touch-pedal, [data-pedal]')].map((e) => `${e.id || e.className} ${Object.values(e.getBoundingClientRect().toJSON()).slice(0, 4).map(Math.round)}`)));
  } else await press(7, 1);
  await page.waitForTimeout(2500);
  console.log(kind, await speed(game), 'km/h');
  await page.screenshot({ path: `${out}/${kind}-drive2.png` });
  if (phone) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${kind}-upright.png` }); }
  else {
    await press(7, 0); await press(9, 1); await page.waitForTimeout(120); await press(9, 0); await page.waitForTimeout(400);
    console.log('paused', await game.evaluate(() => document.body.dataset.view));
  }
  console.log(page.said.filter((s) => /^error/.test(s)).join('\n'));
} catch (error) { await trouble(last(), `${out}/${kind}-trouble.png`, error); } finally { await browser.close(); }

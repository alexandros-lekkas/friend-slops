// Shared by the checks in this folder: a built Friend Slops in a real browser, and the way through this gate. Needs a graphics card.
import { chromium, firefox } from 'playwright';
import { runnerImport } from 'vite';
import { serve } from '../serve.mjs';

export const CHROME = ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'];
export const start = (kind = 'chrome') => kind === 'firefox' ? firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0' } }) : chromium.launch({ channel: 'chrome', args: CHROME });
export const site = () => process.env.GAME_URL ?? serve(process.env.DIST ?? 'dist');
const { module: { GATES, RADIUS, gatePoint } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });
const gate = GATES.find((g) => g.game === 'athens-racing'), sill = gatePoint(gate, RADIUS - 1.6);

const opened = [];
export const last = () => opened.at(-1);
export async function open(browser, url, { name = 'Sam', person = 0, quality, room, ...context } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...context })).newPage();
  opened.push(page);
  page.setDefaultTimeout(30_000);
  page.said = [];
  page.on('pageerror', (e) => page.said.push('error: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') page.said.push(m.type() + ': ' + m.text().slice(0, 300)); });
  await page.addInitScript(([name, quality, person]) => {
    localStorage.setItem('listed', 'no'); localStorage.setItem('friend-slops person', String(person)); localStorage.setItem('name', name);
    if (quality) localStorage.setItem('vouliagmeni.settings.v1', JSON.stringify({ quality }));
  }, [name, quality, person]);
  await page.goto(url + '/?test' + (room ? '#' + room : ''));
  await page.waitForFunction(() => !!window.game?.().stage.plaza);
  if (!room) await page.evaluate(() => { document.getElementById('host').click(); document.getElementById('make').click(); });
  await page.waitForFunction(() => !!window.game().lobby && !!window.game().stage.plaza?.hands.on);
  return page;
}
export const race = (page) => page.frames().find((f) => f.url() === 'about:srcdoc');
/** Up to the gate and through it. */
export async function enter(page) {
  await page.evaluate(([x, z]) => { const { plaza } = window.game().stage; Object.assign(plaza.bodies[plaza.me], { x, z, vx: 0, vz: 0 }); }, sill);
  return ready(page);
}
/** Its first picture is drawn. */
export async function ready(page) {
  await page.waitForFunction(() => document.querySelector('iframe')?.contentDocument?.body?.dataset.ready === '1');
  return race(page);
}
/** What the page looks like when a check fails. */
export async function trouble(page, file, error) {
  console.log(String(error.message).split('\n')[0], await page.evaluate(() => {
    const d = document.querySelector('iframe')?.contentDocument;
    return { body: { ...document.body.dataset }, gate: !!window.game?.().gate, room: window.game?.().lobby?.code, inside: d && { url: d.URL, body: { ...d.body?.dataset }, main: d.querySelector('main')?.textContent, stage: d.querySelector('#load-stage')?.textContent } };
  }).catch(String), [...new Set(page.said)].join('\n'));
  await page.screenshot({ path: file, timeout: 5000 }).catch(() => {});
  process.exitCode = 1;
}
export const key = (page, code, type = 'keydown') => page.evaluate(([code, type]) => {
  const w = document.querySelector('iframe').contentWindow;
  w.dispatchEvent(new w.KeyboardEvent(type, { code, key: code, bubbles: true }));
}, [code, type]);
export { gate };

/**
 * The picture that a link shows when it is sent to somebody: everybody on the plaza, and the name. Run after a change to the people,
 * with a dev server running:  node tools/share.mjs [http://localhost:5173] [--out public/art/share.jpg] [--wait 2500]
 * They live, so somebody may just have their eyes shut: look at it, and take it again with another wait.
 */
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const site = args[0]?.startsWith('http') ? args[0] : 'http://localhost:5173';
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'public/art/share.jpg';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack?.slice(0, 500)));
await page.goto(`${site}/?test`);
await page.waitForFunction(() => window.game?.().stage?.onPlaza, null, { timeout: 40000 });
/** Who, how far to the side and how far back. The first is in the middle. */
const ROW = [[0, 0.35, 0], [5, -0.5, 0.05], [6, 1.2, 0.05], [1, 2.0, 0.2], [7, -1.3, 0.2], [3, -0.08, 0.95], [4, 0.82, 0.95], [2, -0.92, 0.95]];
await page.evaluate((row) => {
  const s = window.game().stage, p = s.plaza;
  // The page itself puts one person there again and again: from here on it is ours.
  const gather = p.setFriends.bind(p);
  p.setFriends = () => {};
  gather(row.map(([look], i) => ({ look, name: '', peer: `p${i}` })), 0);
}, ROW);
await page.waitForFunction((n) => { const b = window.game().stage.plaza.bodies; return b.length === n && b.every((v) => v.actor.ready); }, ROW.length, { timeout: 30000 });
await page.evaluate((row) => {
  const p = window.game().stage.plaza, { camera } = p, [x, z] = [p.bodies[0].x, p.bodies[0].z];
  p.bodies.forEach((b, i) => Object.assign(b, { x: x + row[i][1], z: z - row[i][2], yaw: -row[i][1] * 0.1 }));
  const look = Object.getPrototypeOf(camera).lookAt;
  camera.lookAt = () => {
    camera.fov = 29;
    camera.updateProjectionMatrix();
    p.place.out(x - 0.85, 1.9, z + 6.3, camera.position);
    look.call(camera, p.place.out(x - 0.85, 1.22, z, camera.position.clone()));
  };
}, ROW);
await page.addStyleTag({ content: `
  body > *:not(canvas) { visibility: hidden !important; }
  #home h1 { visibility: visible !important; position: fixed; left: 44px; top: 44px; margin: 0; font-size: 104px !important; }` });
await page.waitForTimeout(args.includes('--wait') ? +args[args.indexOf('--wait') + 1] : 2500);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();

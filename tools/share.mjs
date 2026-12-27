/**
 * The picture that a link shows when it is sent to somebody: everybody on the plaza, Slop and the name. Run after a change to the people,
 * with a dev server running:  node tools/share.mjs [http://localhost:5173] [--out public/art/share.jpg] [--wait 2000]
 * They live, so somebody may just have their eyes shut: look at it, and take it again with another wait.
 */
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const site = args[0]?.startsWith('http') ? args[0] : 'http://localhost:5173';
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'public/art/share.jpg';
const { chromium } = createRequire('/usr/local/lib/node_modules/')('playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack?.slice(0, 500)));
await page.goto(`${site}/?test`);
await page.waitForFunction(() => window.game?.().stage?.onPlaza, null, { timeout: 40000 });
/** Who, how far to the side and how far back. The first is in the middle. */
const ROW = [[0,0,0],[5,-1.0,0.02],[6,1.0,0.02],[1,2.0,0.1],[7,-2.0,0.1],[3,-0.5,0.85],[4,0.55,0.85],[2,-1.55,0.9],[8,1.55,0.9],[9,2.5,0.95]];
/** Lens, eye and aim, how far the row turns towards it, and where Slop hangs: side, height, forward, size. */
const CAM = { tilt: 0.45, fov: 35, at: [-0.5, 1.6, 6.2], to: [-0.45, 1.72], slop: [0.5, 0.72, 1.35, 0.66] };
await page.evaluate((row) => {
  const s = window.game().stage, p = s.plaza;
  // The page itself puts one person there again and again: from here on it is ours.
  const gather = p.setFriends.bind(p);
  p.setFriends = () => {};
  gather(row.map(([look], i) => ({ look, name: '', peer: `p${i}` })), 0);
}, ROW);
await page.waitForFunction((n) => { const b = window.game().stage.plaza.bodies; return b.length === n && b.every((v) => v.actor.ready); }, ROW.length, { timeout: 30000 });
await page.evaluate(({ row, CAM }) => {
  const p = window.game().stage.plaza, { camera } = p, [x, z] = [p.bodies[0].x, p.bodies[0].z];
  p.bodies.forEach((b, i) => Object.assign(b, { x: x + row[i][1], z: z - row[i][2] + row[i][1] * CAM.tilt, yaw: -row[i][1] * 0.1 }));
  const look = Object.getPrototypeOf(camera).lookAt;
  camera.lookAt = () => {
    camera.fov = CAM.fov;
    camera.updateProjectionMatrix();
    p.place.out(x + CAM.at[0], CAM.at[1], z + CAM.at[2], camera.position);
    look.call(camera, p.place.out(x + CAM.to[0], CAM.to[1], z, camera.position.clone()));
  };
  const { root } = window.game().stage.plaza.slop, was = root.updateMatrixWorld.bind(root);
  root.updateMatrixWorld = (f) => { p.place.out(x + CAM.slop[0], CAM.slop[1], z + CAM.slop[2], root.position); root.scale.setScalar(CAM.slop[3]); was(f); };
}, { row: ROW, CAM });
await page.addStyleTag({ content: `
  body > *:not(canvas) { visibility: hidden !important; }
  #home h1 { visibility: visible !important; position: fixed; left: 30px; top: 0; margin: 0; translate: -46px -84px; font-size: 104px !important; }` });
await page.waitForTimeout(args.includes('--wait') ? +args[args.indexOf('--wait') + 1] : 2000);
await page.screenshot({ path: out, type: 'jpeg', quality: 88 });
await browser.close();

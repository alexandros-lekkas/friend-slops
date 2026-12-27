// The gate on the plaza, from the path, from the side and close by, resting and open. node tools/athens-racing/gate.mjs <folder>
import { mkdirSync } from 'node:fs';
import { runnerImport } from 'vite';
import { gate, last, open, site, start, trouble } from './visit.mjs';

const [out = '/tmp/athens-racing'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { module: { RADIUS, gatePoint } } = await runnerImport('./src/plaza/layout.ts', { configFile: false });
const browser = await start();
try {
  const page = await open(browser, await site(), {});
  for (const [name, far, aside, turn] of [['path', 10, 0, 0], ['side', 10.5, 5.5, 0.7], ['near', 5.4, 0.6, 0]]) {
    await page.evaluate(([[x, z], yaw]) => {
      const { plaza } = window.game().stage;
      Object.assign(plaza.bodies[plaza.me], { x, z, yaw, vx: 0, vz: 0 });
      plaza.hands.yaw = yaw; plaza.hands.turned = performance.now() / 1000; plaza.titleStart = undefined; plaza.look(0, true);
    }, [gatePoint(gate, RADIUS - far, aside), Math.PI - gate.turn + turn]);
    await page.waitForTimeout(name === 'path' ? 3000 : 1200);
    await page.screenshot({ path: `${out}/gate-${name}.png` });
  }
  console.log(page.said.filter((s) => /^error/.test(s)).join('\n'));
} catch (error) { await trouble(last(), `${out}/gate-trouble.png`, error); } finally { await browser.close(); }

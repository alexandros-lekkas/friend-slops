/**
 * Sculpts everybody and saves them in src/games/broke-by-midnight/people/made: a shape and, for whoever has painted clothes, a picture. Run it after
 * changing anything in src/games/broke-by-midnight/people that shapes or paints them.
 *   node tools/broke-by-midnight/people.mjs [0 boss ...]     DRAFT=1 is quicker and rougher     JOBS=3 how many at once
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const TO = 'src/games/broke-by-midnight/people/made';
/** The most triangles somebody has near and far away. */
const [NEAR, FAR] = [8800, 3200];
const args = process.argv.slice(2);
const one = args[0] === '--one' && args[1];
const server = await createServer({ configFile: false, server: { ...(one ? { middlewareMode: true } : { port: 0, host: '127.0.0.1' }), watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { KEYS, OUTFITS } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/outfits.ts');
if (one) {
  const { MeshoptSimplifier: thinner } = await import('meshoptimizer');
  await thinner.ready;
  const { mouldBody, lighter } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/mould.ts');
  const { reweigh, finished } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/weights.ts');
  const { proportion } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/dress.ts');
  const { airy } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/armpit.ts');
  const { pack } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/pack.ts');
  /** Keeps every corner within `error` metres. */
  const thin = (index, position, extra, width, weights, error) => thinner.simplifyWithAttributes(index, position, 3, extra, width, weights, null, 0, error, ['ErrorAbsolute'])[0];
  const outfit = OUTFITS[one]();
  const frame = finished(outfit);
  const made = (fine, most, far) => {
    const body = mouldBody(outfit, fine, thin, far);
    reweigh(body, outfit);
    airy(body, frame);
    return lighter(body, most, thin);
  };
  const near = made(process.env.DRAFT ? 0.016 : 0.009, outfit.most ?? NEAR, false);
  const far = made(0.012, FAR, true);
  const { x, y, z, w, h } = outfit.eyes;
  const [ex, ey, ez] = proportion(outfit, [x, y, z], true);
  const k = (outfit.size ?? 1.1) * (outfit.build?.head ?? 1);
  const m = outfit.mouth, [mx, my, mz] = m ? proportion(outfit, [m.x, m.y, m.z], true) : [];
  const face = outfit.parts.find((p) => p.on === 'head' && p.stuff === 'skin')?.color;
  const person = { frame, eyes: { x: ex, y: ey, z: ez, w: w * k, h: h * k }, ...(m && { mouth: { x: mx, y: my, z: mz, w: m.w * k } }), skin: typeof face === 'string' ? face : '#c79a7a', painted: !!outfit.paint };
  const file = deflateRawSync(pack({ person, near, far }), { level: 9 });
  writeFileSync(`${TO}/${one}.bin`, file);
  console.log(one.padEnd(8), `near ${near.index.length / 3}, far ${far.index.length / 3} triangles, ${Math.round(file.length / 1024)} KB`);
} else {
  mkdirSync(TO, { recursive: true });
  const all = args.length ? args : [...KEYS];
  for (const key of all) if (!OUTFITS[key]) throw Error(`nobody is called ${key}`);
  const todo = [...all];
  await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 3) }, async () => {
    for (let who = todo.shift(); who; who = todo.shift()) {
      await new Promise((done) => spawn(process.execPath, ['tools/broke-by-midnight/people.mjs', '--one', who], { stdio: 'inherit' }).on('exit', (code) => { if (code) process.exitCode = 1; done(); }));
    }
  }));
  // Clothes are painted on a canvas, which only a browser has.
  await server.listen();
  const url = `http://127.0.0.1:${server.httpServer.address().port}`;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.route(`${url}/`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`${url}/`);
  for (const key of all) {
    const picture = await page.evaluate(async (key) => {
      const { OUTFITS } = await import('/src/games/broke-by-midnight/people/outfits.ts');
      const { strokes } = await import('/src/games/broke-by-midnight/people/strokes.ts');
      const outfit = OUTFITS[key]();
      return outfit.paint && strokes(outfit, (width, height) => Object.assign(document.createElement('canvas'), { width, height })).toDataURL('image/webp', 0.86);
    }, key);
    // Whoever is no longer painted loses the old picture.
    if (!picture) { rmSync(`${TO}/${key}.webp`, { force: true }); continue; }
    writeFileSync(`${TO}/${key}.webp`, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(key.padEnd(8), `clothes ${Math.round(statSync(`${TO}/${key}.webp`).size / 1024)} KB`);
  }
  await browser.close();
}
await server.close();

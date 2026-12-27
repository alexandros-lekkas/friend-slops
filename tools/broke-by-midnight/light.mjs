/**
 * npm run light rebuilds the casino's floor and directional light volume from its still furniture and lamps.
 * Needs Chrome, Blender (Cycles) and ImageMagick. DRAFT=1 uses fewer samples. URL can point at a running Vite.
 */
import { createServer } from 'vite';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const render = 'src/games/broke-by-midnight/render';
const at = mkdtempSync(join(tmpdir(), 'light-'));
let server, browser;
try {
  let url = process.env.URL;
  if (!url) {
    server = await createServer({ configFile: false, cacheDir: join(at, 'vite'), server: { host: '127.0.0.1', port: 0, watch: null, hmr: false }, optimizeDeps: { entries: [`${render}/casino.ts`, `${render}/tables.ts`] } });
    await server.listen();
    url = server.resolvedUrls.local[0];
  }
  browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  // Only the floor and its furniture. No plaza, network, cast or previous bake needed.
  await page.route('**/studio.html', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(new URL('/studio.html', url).href);
  const { plan, data } = await page.evaluate(async (dir) => {
    const { LAMPS, GRID, MOST } = await import(`/${dir}/lamps.ts`);
    const { Tables } = await import(`/${dir}/tables.ts`);
    const { buildCasino } = await import(`/${dir}/casino.ts`);
    const { freshWorld } = await import(`/${dir}/../sim/world.ts`);
    const tables = new Tables();
    const roots = [buildCasino(false, tables), tables.root];
    tables.frame(freshWorld());
    roots.forEach((root) => root.updateMatrixWorld(true));
    const carpet = [], places = [], colors = [], canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const seen = new Map();
    const average = (map) => {
      if (!seen.has(map)) {
        let c = [1, 1, 1];
        try {
          canvas.canvas.width = canvas.canvas.height = 16;
          canvas.drawImage(map.image, 0, 0, 16, 16);
          const d = canvas.getImageData(0, 0, 16, 16).data;
          c = [0, 1, 2].map((i) => { let sum = 0; for (let j = i; j < d.length; j += 4) sum += linear(d[j] / 255); return sum / 256; });
        } catch { /* Not a picture that can be drawn. */ }
        seen.set(map, c);
      }
      return seen.get(map);
    };
    tables.chairs.sort();
    const add = (mesh) => {
      const g = mesh.geometry, m = mesh.material, p = g.attributes.position, own = g.attributes.color, V = mesh.position.clone(), M = mesh.matrixWorld.clone(), I = mesh.matrixWorld.clone();
      if (Array.isArray(m) || m.transparent || mesh.isSkinnedMesh || m.visible === false) return;
      const bounce = mesh.userData.bounce, base = bounce ?? [m.color?.r ?? 1, m.color?.g ?? 1, m.color?.b ?? 1], map = !bounce && m.map ? average(m.map) : [1, 1, 1];
      const shines = m.isMeshBasicMaterial && !bounce ? 1 : 0, n = g.index ? g.index.count : p.count, lots = mesh.isInstancedMesh ? mesh.count : 1;
      for (let i = 0; i < lots; i++) {
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, I); I.premultiply(mesh.matrixWorld); } else I.copy(M);
        const tint = mesh.instanceColor ? [0, 1, 2].map((k) => mesh.instanceColor.array[i * 3 + k]) : [1, 1, 1];
        for (let j = 0; j < n; j++) {
          const v = g.index ? g.index.getX(j) : j;
          V.fromBufferAttribute(p, v).applyMatrix4(I);
          if (mesh.userData.isCarpet) carpet.push([V.x, V.y + 0.02, V.z]);
          places.push(V.x, V.y, V.z);
          if (j % 3 === 0) colors.push(...[0, 1, 2].map((k) => base[k] * map[k] * tint[k] * (own ? own.getComponent(v, k) : 1)), shines);
        }
      }
    };
    const walk = (o) => { if (!o.visible) return; if (o.isMesh) add(o); o.children.forEach(walk); };
    roots.forEach(walk);
    const all = new Float32Array(1 + places.length + colors.length);
    all[0] = places.length; all.set(places, 1); all.set(colors, 1 + places.length);
    const bytes = new Uint8Array(all.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { plan: { carpet, lamps: LAMPS, grid: GRID, most: MOST }, data: btoa(text) };
  }, render);
  writeFileSync(join(at, 'room.bin'), Buffer.from(data, 'base64'));
  writeFileSync(join(at, 'plan.json'), JSON.stringify(plan));
  await browser.close();
  await server?.close();
  server = undefined;
  execFileSync('blender', ['--background', '--factory-startup', '--python-exit-code', '1', '--python', 'tools/broke-by-midnight/light.py', '--', at], { stdio: ['ignore', process.env.LOUD ? 'inherit' : 'ignore', 'inherit'] });
  mkdirSync(join(render, 'baked'), { recursive: true });
  for (const [name, how] of [['floor', ['-quality', '90', '-define', 'webp:use-sharp-yuv=true']], ['air', ['-define', 'webp:lossless=true']]]) {
    const to = `${render}/baked/${name}.webp`;
    execFileSync('convert', [join(at, `${name}.png`), '-define', 'webp:method=6', ...how, to]);
    console.log(to, `${Math.round(statSync(to).size / 1024)} KB`);
  }
} finally {
  await browser?.close();
  await server?.close();
  if (!process.env.KEEP) rmSync(at, { recursive: true, force: true }); else console.log(at);
}

/**
 * Works out how the lamps in src/games/broke-by-midnight/render/lamps.ts light the still room, and saves it in src/games/broke-by-midnight/render/baked: a picture of the light
 * on the floor, and one of the light in the air that everything else, people too, is lit by. Run it after moving furniture or
 * lamps. It needs Blender, and the game being served. About a minute, with a graphics card.
 *   node tools/broke-by-midnight/light.mjs     DRAFT=1 is quicker and grainy     URL=http://127.0.0.1:5190/
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const url = process.env.URL ?? 'http://127.0.0.1:5190/', at = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'light-'));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.routeWebSocket(url.replace(/^http/, 'ws') + '**', () => {});
  await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><canvas></canvas>' }));
  await page.goto(url);
  await page.evaluate(async () => {
    const { View } = await import('/src/games/broke-by-midnight/render/view.ts');
    window.view = new View(document.querySelector('canvas'), false);
  });
  await page.waitForTimeout(1500);
  // Every triangle that stands still: where it is, its colour, and whether it shines.
  const { plan, data } = await page.evaluate(async () => {
    const { LAMPS, GRID, MOST } = await import('/src/games/broke-by-midnight/render/lamps.ts');
    const places = [], colors = [], canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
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
    const roots = [view.scene.getObjectByName('casino'), view.tables.root, view.tables.sideRoot];
    view.scene.updateMatrixWorld(true);
    const add = (mesh) => {
      const g = mesh.geometry, m = mesh.material, p = g.attributes.position, own = g.attributes.color, V = view.camera.position.clone(), M = mesh.matrixWorld.clone(), I = mesh.matrixWorld.clone();
      if (Array.isArray(m) || m.transparent || mesh.isSkinnedMesh || m.visible === false) return;
      const bounce = mesh.userData.bounce, base = bounce ?? [m.color?.r ?? 1, m.color?.g ?? 1, m.color?.b ?? 1], map = !bounce && m.map ? average(m.map) : [1, 1, 1];
      const shines = m.isMeshBasicMaterial && !bounce ? 1 : 0, n = g.index ? g.index.count : p.count, lots = mesh.isInstancedMesh ? mesh.count : 1;
      for (let i = 0; i < lots; i++) {
        if (mesh.isInstancedMesh) { mesh.getMatrixAt(i, I); I.premultiply(mesh.matrixWorld); } else I.copy(M);
        const tint = mesh.instanceColor ? [0, 1, 2].map((k) => mesh.instanceColor.array[i * 3 + k]) : [1, 1, 1];
        for (let j = 0; j < n; j++) {
          const v = g.index ? g.index.getX(j) : j;
          V.fromBufferAttribute(p, v).applyMatrix4(I);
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
    return { plan: { lamps: LAMPS, grid: GRID, most: MOST }, data: btoa(text) };
  });
  writeFileSync(join(at, 'room.bin'), Buffer.from(data, 'base64'));
  writeFileSync(join(at, 'plan.json'), JSON.stringify(plan));
  await browser.close();
  execFileSync('blender', ['--background', '--factory-startup', '--python-exit-code', '1', '--python', 'tools/broke-by-midnight/light.py', '--', at], { stdio: ['ignore', process.env.LOUD ? 'inherit' : 'ignore', 'inherit'] });
  for (const [name, how] of [['floor', ['-quality', '90', '-define', 'webp:use-sharp-yuv=true']], ['air', ['-define', 'webp:lossless=true']]]) {
    const to = `src/games/broke-by-midnight/render/baked/${name}.webp`;
    execFileSync('convert', [join(at, `${name}.png`), '-define', 'webp:method=6', ...how, to]);
    console.log(to, `${Math.round(statSync(to).size / 1024)} KB`);
  }
} finally {
  await browser.close();
  if (!process.env.KEEP) rmSync(at, { recursive: true, force: true }); else console.log(at);
}

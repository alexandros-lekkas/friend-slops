/** Works out again which bones move which skin, for bodies already made: `node tools/rig.mjs weigh [body ...]`. Shapes and colours stay as they are. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { createServer } from 'vite';

export default async function weigh(bodies, root) {
  const server = await createServer({ root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
  const { pack, unpack } = await server.ssrLoadModule('/src/render/pack.ts');
  const { reweigh } = await server.ssrLoadModule('/src/render/weights.ts');
  const { outfitFor } = await server.ssrLoadModule('/src/render/mould.ts');
  const { WEARS, filesOf, wearing, BAKED } = await server.ssrLoadModule('/src/render/cast.ts');
  // The head is rigid at bake time. All people share the weights in their outfit.
  for (const key of new Set(bodies.flatMap((id) => /^\d+$/.test(id) ? WEARS.map(wear => filesOf(wearing(wear, Number(id))).clothes) : [id]))) {
    const path = join(root, 'src/people', `${key}.bin`);
    const made = unpack(new Uint8Array(inflateRawSync(readFileSync(path))));
    const t = performance.now();
    reweigh(made.body, outfitFor(key), !BAKED.includes(key), key);
    const file = deflateRawSync(pack(made), { level: 9 });
    writeFileSync(path, file);
    console.log(key.padEnd(10), `${Math.round(file.length / 1024)} KB, ${((performance.now() - t) / 1000).toFixed(1)} s`);
  }
  await server.close();
}

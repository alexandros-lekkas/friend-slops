/**
 * Sculpts the arms people see of themselves and saves them in src/games/broke-by-midnight/people/own. Run it after changing src/games/broke-by-midnight/people/arms.ts:
 *   node tools/broke-by-midnight/arms.mjs [0 3 ...]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { createServer } from 'vite';

const TO = 'src/games/broke-by-midnight/people/own';
const args = process.argv.slice(2);
const one = args[0] === '--one' && args[1];
const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { ARMS, armOf } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/arms.ts');
if (one) {
  const { MeshoptSimplifier: thinner } = await import('meshoptimizer');
  await thinner.ready;
  const { pack } = await server.ssrLoadModule('/src/games/broke-by-midnight/people/pack.ts');
  const thin = (index, position, extra, width, weights, error) => thinner.simplifyWithAttributes(index, position, 3, extra, width, weights, null, 0, error, ['ErrorAbsolute'])[0];
  const [rest, push] = ['rest', 'push'].map((pose) => armOf(one, pose, thin));
  // The same file as a whole person: two shapes after a few words.
  const file = deflateRawSync(pack({ person: { last: [rest.last, push.last] }, near: rest.mould, far: push.mould }), { level: 9 });
  writeFileSync(`${TO}/${one}.bin`, file);
  console.log(one, `rest ${rest.mould.index.length / 3}, push ${push.mould.index.length / 3} triangles, ${Math.round(file.length / 1024)} KB`);
} else {
  mkdirSync(TO, { recursive: true });
  await Promise.all((args.length ? args : Object.keys(ARMS)).map((who) => new Promise((done) => spawn(process.execPath, ['tools/broke-by-midnight/arms.mjs', '--one', who], { stdio: 'inherit' }).on('exit', (code) => { if (code) process.exitCode = 1; done(); }))));
}
await server.close();

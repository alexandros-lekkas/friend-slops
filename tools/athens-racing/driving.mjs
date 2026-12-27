// Its own tests on what was brought here: the car, the road, contact, controls. No browser. node tools/athens-racing/driving.mjs [name…]
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const race = resolve(import.meta.dirname, '../../src/games/athens-racing/race'), hooks = join(import.meta.dirname, 'three.mjs');
const wanted = process.argv.slice(2);
const files = ['physics/regress.mjs', ...readdirSync(join(race, 'Tests')).filter((f) => f.endsWith('.mjs'))].filter((f) => !wanted.length || wanted.some((w) => f.includes(w)));
const EXTRA = { 'reverse.mjs': ['--quick'], 'racing-line.mjs': ['--unit'] };
// This one compares the solids with the hand-modelled stretch, which is not kept here. Copy Generated/road.glb of the Athens Racing repo to run it.
if (!existsSync(join(race, 'Generated/road.glb')) && files.includes('hitboxes.mjs')) { files.splice(files.indexOf('hitboxes.mjs'), 1); console.log('- hitboxes.mjs left out: no Generated/road.glb'); }
let bad = 0;
const run = (file) => new Promise((done) => {
  const at = performance.now(), child = spawn(process.execPath, ['--import', hooks, join('Tests', file), ...EXTRA[file] ?? []], { cwd: race });
  let said = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', (d) => { said += d; });
  child.on('close', (code) => {
    if (code) bad++;
    console.log(`${code ? '✗' : '✓'} ${file} ${((performance.now() - at) / 1000).toFixed(1)} s${code || wanted.length ? '\n' + said.trim().split('\n').slice(-25).join('\n') : ''}`);
    done();
  });
});
const queue = [...files];
await Promise.all(Array.from({ length: 4 }, async () => { for (let file; (file = queue.shift());) await run(file); }));
console.log(bad ? `${bad} of ${files.length} failed` : `All ${files.length} pass`);
process.exitCode = bad ? 1 : 0;

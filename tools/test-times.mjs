/**
 * Evens out the parts of the tests on GitHub (vitest.config.ts): writes how long each file took there into test-times.json.
 *   node tools/test-times.mjs <number of a green Check run> [another …]
 * Runners differ by half, so give it two or three runs of the same tests: it takes the middle.
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const runs = process.argv.slice(2);
if (!runs.length) { console.log('node tools/test-times.mjs <run> [run …]   (gh run list --workflow check.yml)'); process.exit(2); }
const took = new Map();
for (const run of runs) {
  const log = execFileSync('gh', ['run', 'view', run, '--log'], { encoding: 'utf8', maxBuffer: 1 << 28 }).replace(/(\x1b|\^\[)\[[\d;]*m/g, '');
  for (const [, file, ms] of log.matchAll(/ ✓ ((?:test|src)\/\S+) \(\d+ tests?.*?\)\s+(\d+)ms$/gm)) took.set(file, [...(took.get(file) ?? []), ms / 1000]);
}
if (took.size < 100) throw new Error(`only ${took.size} files in the logs of ${runs.join(', ')}`);
const middle = (list) => { const l = [...list].sort((a, b) => a - b); return (l[(l.length - 1) >> 1] + l[l.length >> 1]) / 2; };
// Whatever is not in the list counts as three seconds.
const all = [...took].map(([file, list]) => [file, Math.round(middle(list))]).filter(([, s]) => s > 6).sort(([a], [b]) => (a < b ? -1 : 1));
writeFileSync(new URL('test-times.json', import.meta.url), `${JSON.stringify(Object.fromEntries(all), undefined, 2)}\n`);
console.log(`${took.size} files, ${all.length} of them written down`);

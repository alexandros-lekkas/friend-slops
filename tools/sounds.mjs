/**
 * Makes every sound without a browser, for looking at: wav files, a table of levels, and spectrograms.
 *   node tools/sounds.mjs [name,name,...] [--party] [--out dir] [--sheet]
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { build } from 'rolldown';

const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const out = resolve(opt('out', 'out'));
const only = args[0] && !args[0].startsWith('--') ? args[0].split(',') : undefined;
mkdirSync(join(out, 'wav'), { recursive: true });
const temp = mkdtempSync(join(tmpdir(), 'totem-sounds-'));
await build({ input: { bank: 'src/audio/bank.ts', dsp: 'src/audio/dsp.ts', voice: 'src/audio/voice.ts' }, output: { dir: temp, format: 'esm', entryFileNames: '[name].mjs' }, logLevel: 'silent' });
const { BANK, render, only: group } = await import(join(temp, 'bank.mjs'));
const { RATE, seeded, loudness, filter, bright, thinned } = await import(join(temp, 'dsp.mjs'));
const { speak } = await import(join(temp, 'voice.mjs'));

export function wav(x, rate = RATE) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2);
  return b;
}
const dB = (v) => (20 * Math.log10(v + 1e-9)).toFixed(1);
const rows = [];
let total = 0;
let seconds = 0;
const jobs = Object.entries(BANK).flatMap(([name, r]) => Array.from({ length: r.takes ?? 1 }, (_, k) => [name, k, () => render(name, k, seeded(k * 101 + name.length * 13 + name.charCodeAt(0) * 7 + name.charCodeAt(name.length - 1)))]));
const LINES = { 'say-tip': 'The propeller? Look by the Fishing Village.', 'say-steps': 'Footsteps... near the Old Hotel.', 'say-snake': 'One of your friends is a snake.', 'say-hungry': 'I am so hungry.', 'say-feed': 'FEED ME!!!' };
for (const [name, text] of Object.entries(LINES)) jobs.push([name, 0, () => speak(text, seeded(5)).wave]);
if (args.includes('--party')) {
  const refs = ['knock', 'cloth', 'snore', 'squeak', 'splash'];
  for (const [name, k] of jobs.slice()) {
    if (!name.endsWith('-calm') || !name.startsWith('music-')) continue;
    const key = group(name);
    const calm = jobs.find(([n]) => n === name)[2];
    const tense = jobs.find(([n]) => n === key + '-tense')[2];
    jobs.push([key + '-full', k, () => {
      const answer = tense();
      return calm().map((v, i) => Math.sqrt(0.51) * v + 0.7 * answer[i]);
    }]);
  }
  for (let i = jobs.length - 1; i >= 0; i--) {
    const [name, k] = jobs[i];
    if (k || !(refs.includes(name) || name.startsWith('music-') || group(name) === name)) jobs.splice(i, 1);
  }
}
for (const [name, k, make] of jobs) {
  if (only && !only.includes(name)) continue;
  const from = performance.now();
  const x = make();
  const ms = performance.now() - from;
  total += ms;
  seconds += x.length / RATE;
  let peak = 0, jump = 0, sum = 0, bad = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i]; if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v; if (i) jump = Math.max(jump, Math.abs(v - x[i - 1])); }
  // Where the energy sits: share below 200 Hz, 200 to 2000, above 2000.
  const e = (y) => y.reduce((s, v) => s + v * v, 0);
  const lo = e(filter(x, 'low', 200)), hi = e(filter(x, 'high', 2000)), all = e(x) || 1;
  const loop = BANK[name]?.loop || name.startsWith('music-');
  const by = BANK[name]?.dull || !bright(x) ? 2 : 1;
  const kept = thinned(x, by, loop);
  const seam = loop ? Math.abs(kept[0] - kept.at(-1)) : 0;
  let step = 0;
  for (let i = 1; i < kept.length; i++) step = Math.max(step, Math.abs(kept[i] - kept[i - 1]));
  rows.push([`${name}${BANK[name]?.takes > 1 ? `.${k}` : ''}`, (x.length / RATE).toFixed(2), loudness(x).toFixed(1), BANK[name]?.lufs ?? '', dB(peak), dB(Math.abs(x[0]) + Math.abs(x[x.length - 1])), `${Math.round((lo / all) * 100)}/${Math.round((1 - (lo + hi) / all) * 100)}/${Math.round((hi / all) * 100)}`, ms.toFixed(1), kept.byteLength, loop ? dB(seam) : '', loop ? (seam / step).toFixed(4) : '', bad ? 'NaN!' : '']);
  writeFileSync(join(out, 'wav', `${name}.${k}.wav`), wav(x));
}
const table = [['sound', 'seconds', 'LUFS (125 ms)', 'target', 'peak dB', 'ends dB', 'low/mid/high %', 'ms', 'PCM bytes', 'join dB', 'join/max step', ''], ...rows].map((r) => r.join('\t')).join('\n');
writeFileSync(join(out, 'levels.tsv'), table);
console.log(table);
console.log(`${rows.length} takes, ${seconds.toFixed(0)} s of sound, made in ${total.toFixed(0)} ms, ${((seconds * RATE * 4) / 1e6).toFixed(1)} MB`);
if (args.includes('--sheet')) {
  for (const [name, k] of jobs) {
    if (k || (only && !only.includes(name))) continue;
    const f = join(out, 'wav', `${name}.0.wav`);
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', f, '-filter_complex', `[0:a]asplit[a][b];[a]showspectrumpic=s=420x1024:legend=0:scale=log:fscale=log:start=40:stop=16000:drange=80:color=magma,scale=420:200:flags=area[s];[b]showwavespic=s=420x60:colors=white[w];[s][w]vstack,drawtext=text='${name}':x=6:y=4:fontcolor=white:fontsize=16`, '-frames:v', '1', join(out, `${name}.png`)]);
  }
}
rmSync(temp, { recursive: true, force: true });

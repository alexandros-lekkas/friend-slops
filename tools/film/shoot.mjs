// As in the Hungry Totem trailer kit, advance the game on its own clock and cut on integer frames.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { cut } from './cut.mjs';
import { music } from './sound.mjs';

const boards = process.argv.includes('--boards');
const rough = boards || process.argv.includes('--rough');
const fps = boards ? 2 : rough ? 10 : 60;
const out = resolve(process.env.OUT || homedir() + '/.cache/friend-slops-swarm/film');
mkdirSync(out, { recursive: true });

async function shoot(browser, tall) {
  const name = tall ? 'upright' : 'wide',
    file = out + '/' + name;
  const [width, height] = (tall ? [9, 16] : [16, 9]).map((n) => n * (rough ? 32 : 120));
  const page = await browser.newPage({ viewport: { width, height } });
  let fault;
  page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => console.error((fault = e)));
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text());
  });
  await page.goto(server.resolvedUrls.local[0] + 'tools/film/?test&quality=' + (rough ? 'low' : 'ultra'));
  await page.waitForFunction(() => window.studio);
  console.log(
    name,
    await page.evaluate(async (rough) => {
      window.take = await window.studio(rough);
      return window.take.device;
    }, rough)
  );
  const shots = cut(tall);
  const frames = shots.reduce((n, s) => n + s.seconds * fps, 0);
  writeFileSync(file + '.f32', music(shots));
  // prettier-ignore
  const ff = spawn('ffmpeg', ['-y','-loglevel','error','-f','image2pipe','-framerate',String(fps),'-i','-',
    '-f','f32le','-ar','48000','-ac','2','-i',file+'.f32','-vf','scale=out_color_matrix=bt709,format=yuv420p',
    '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-threads','3','-c:v','libx264',
    '-crf',rough ? '18' : '16','-force_key_frames',shots.map(s => s.at).join(','),'-c:a','aac','-b:a','256k',
    '-movflags','+faststart',file+'.part.mp4'], { stdio: ['pipe','inherit','inherit'] });
  const done = once(ff, 'close');
  ff.stdin.on('error', (e) => {
    fault = e;
  });
  try {
    for (const shot of shots) {
      const start = Date.now();
      let info;
      for (let i = 0; i < shot.seconds * fps; i++) {
        if (fault) throw fault;
        const { data, stats } = await page.evaluate(([shot, i, fps]) => window.take.frame(shot, i, fps), [shot, i, fps]);
        info = stats;
        const picture = Buffer.from(data.split(',')[1], 'base64');
        if (boards) writeFileSync(file + '-' + (shot.at * fps + i) + '.jpg', picture);
        if (!ff.stdin.write(picture)) await once(ff.stdin, 'drain');
      }
      console.log(shot.id, info, Math.round((Date.now() - start) / (shot.seconds * fps)), 'ms/frame');
    }
  } finally {
    ff.stdin.end();
    await page.close();
    await done;
    unlinkSync(file + '.f32');
  }
  if (ff.exitCode !== 0) throw Error('Encode failed');
  const {
    streams: [video, audio],
  } = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file + '.part.mp4']));
  if (+video.nb_frames !== frames || Math.abs(+audio.duration - frames / fps) > 0.025) throw Error('Short take');
  renameSync(file + '.part.mp4', file + '.mp4');
}

const server = await createServer({ server: { port: 5376, host: '127.0.0.1', hmr: false }, logLevel: 'error' });
try {
  await server.listen();
  const browser = await chromium.launch({
    channel: 'chrome',
    args: rough ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'],
  });
  try {
    for (const tall of [false, true]) await shoot(browser, tall);
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}

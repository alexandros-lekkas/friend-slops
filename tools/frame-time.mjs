/** node tools/frame-time.mjs OUT [scene,...] [laptop|phone] [base ref]. Run from the project root. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const [out, names = 'plaza,night,day,floor,table', size = 'laptop', base] = process.argv.slice(2);
const phone = size === 'phone', frames = Number(process.env.FRAMES || 20);
const save = (name, data) => writeFileSync(resolve(out, name), data);
mkdirSync(out, { recursive: true });
const html = readFileSync('index.html', 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
const servers = [];
async function serve(ref) {
  const old = new Map();
  if (ref) {
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
    for (const path of git('diff', '--name-only', '--diff-filter=MD', ref, '--', 'src').split('\n')) {
      if (path) old.set(resolve(path), git('show', ref + ':' + path));
    }
  }
  const server = await createServer({
    logLevel: 'error', server: { host: '127.0.0.1', port: 5638, hmr: false },
    plugins: [{ name: 'comparison', enforce: 'pre', load: id => old.get(id),
      transform(code, id) {
        if (process.env.COUNT && id.endsWith('/render/drawing.ts')) return code + '\nglobalThis.frameTypes = THREE;';
        if (id.endsWith('/render/thrift.ts')) return code + '\nglobalThis.thinning = () => waiting.size;';
      },
    }],
  });
  servers.push(server);
  await server.listen();
  return server.resolvedUrls.local[0];
}

// Count live texture storage including levels and array layers. Excludes renderbuffers and driver padding.
function meter() {
  const gl = WebGL2RenderingContext.prototype, bound = new Map(), live = new Map();
  const track = (name, record) => {
    const fn = gl[name];
    gl[name] = function (...args) {
      record(...args);
      return fn.apply(this, args);
    };
  };
  let unit = gl.TEXTURE0;
  track('activeTexture', u => unit = u);
  track('bindTexture', (target, texture) => bound.set(unit + '/' + target, texture));
  track('deleteTexture', texture => live.delete(texture));
  function storage(target, levels, format, w, h, depth = 1) {
    const bytes = [gl.R8, gl.RED].includes(format) ? 1
      : [gl.RG8, gl.R16F, gl.DEPTH_COMPONENT16].includes(format) ? 2
      : [gl.RGBA16F, gl.RG32F].includes(format) ? 8 : format === gl.RGBA32F ? 16 : 4;
    let n = 0;
    for (let i = 0; i < levels; i++) {
      n += w * h * depth * bytes;
      w = Math.max(1, w >> 1);
      h = Math.max(1, h >> 1);
      if (target === gl.TEXTURE_3D) depth = Math.max(1, depth >> 1);
    }
    live.set(bound.get(unit + '/' + target), n * (target === gl.TEXTURE_CUBE_MAP ? 6 : 1));
  }
  track('texStorage2D', storage);
  track('texStorage3D', storage);
  track('texImage2D', (t, level, format, w, h, image, ...rest) => {
    if (level !== 0) return;
    if (t >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && t <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z) t = gl.TEXTURE_CUBE_MAP;
    storage(t, 1, format, rest.length ? w : image.width, rest.length ? h : image.height);
  });
  window.textureBytes = () => [...live.values()].reduce((a, b) => a + b, 0);
}

async function setup(name) {
  let seed = 7;
  Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2 ** 32);
  const { Drawing } = await import('/src/render/drawing.ts');
  const { PLAIN } = await import('/src/render/quality.ts');
  const canvas = document.getElementById('view'), drawing = new Drawing(canvas);
  for (const _ of drawing.buildSteps()) { /* build post */ }
  const friends = ['A', 'B', 'C', 'D'].map((name, look) => ({ name, look, bot: false }));
  const dt = 1 / 60;
  let draw, view;
  if (name === 'plaza') {
    const { Plaza } = await import('/src/plaza/plaza.ts');
    await (await import('/src/render/models.ts')).thingsReady('totem');
    view = new Plaza(drawing);
    view.setFriends(friends, 0);
    await view.build();
    view.setFriends(friends, 0);
    view.enter();
    draw = (time, yaw) => { view.hands.yaw = Math.PI + yaw; view.render(dt, time); };
  } else if (name === 'day' || name === 'night') {
    const { View } = await import('/src/render/view.ts');
    const { Game } = await import('/src/sim/game.ts');
    await (await import('/src/sim/physics.ts')).engine();
    const { world } = new Game(friends, 3, 7);
    world.phase = 'play';
    const { day, night } = await import('/src/render/light.ts');
    // Totem normally runs at night. Also stress the same island with the plaza's daylight.
    if (name === 'day') Object.assign(night, day, { lamps: night.lamps });
    view = new View(canvas, drawing);
    await view.begin(world, 0);
    if (name === 'day') {
      const paint = drawing.draw.bind(drawing);
      drawing.draw = (scene, ...args) => {
        scene.ambient.color.set(day.sky[0]);
        scene.ambient.intensity = day.sky[2];
        scene.moon.color.set(day.sun[0]);
        scene.moon.intensity = day.sun[1];
        scene.fog.color.set(day.fog[0]);
        scene.fog.density = day.fog[1];
        paint(scene, ...args);
      };
    }
    draw = (time, yaw) => view.render(world, 0, { yaw, pitch: 0, first: true }, dt, time);
  } else {
    const root = '/src/games/broke-by-midnight/';
    const { screen, openHall } = await import(root + 'screen.ts');
    openHall();
    screen.append(canvas);
    const { View } = await import(root + 'render/view.ts');
    const { Game } = await import(root + 'sim/game.ts');
    const { PLACES } = await import(root + 'sim/room.ts');
    const game = new Game(), { world } = game;
    for (const p of friends) game.join(p.name, p.look);
    game.act(0, { k: 'start' });
    world.phase = 'day';
    world.day = 3;
    if (name === 'table') {
      const s = PLACES.findIndex(p => p.kind === 'blackjack');
      Object.assign(world.players[0], PLACES[s].seats[0]);
      game.act(0, { k: 'sit', s });
      if (world.players[0].at !== s) throw Error('No seat');
    }
    view = new View(drawing, PLAIN);
    const session = { world, me: 0, poses: world.players };
    const talking = new Set();
    draw = (_, yaw) => view.frame(dt, session, talking, name === 'floor' ? Math.PI + yaw : yaw, 0);
    draw(0, 0);
    while (!view.wardrobe.ready) await new Promise(r => setTimeout(r, 30));
  }
  await document.fonts.ready;
  const gl = drawing.renderer.getContext(), pixel = new Uint8Array(4);
  const now = performance.now.bind(performance);
  let index = 0;
  window.run = (count, picture = false) => {
    const samples = [];
    for (let i = 0; i < count; i++) {
      const time = 40 + index++ * dt;
      performance.now = () => time * 1000;
      const start = now();
      draw(time, Math.sin(time * 2) * 0.22);
      const sent = now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const end = now();
      performance.now = now;
      const { calls, triangles } = drawing.renderer.info.render;
      samples.push([sent - start, end - start, calls, triangles]);
    }
    if (gl.isContextLost()) throw Error('Lost WebGL context');
    return picture ? canvas.toDataURL().split(',')[1] : { samples, bytes: window.textureBytes() };
  };
  window.countWork = count => {
    const hits = {};
    function watch(target, keys) {
      for (const key of keys) {
        hits[key] = 0;
        const fn = target[key];
        target[key] = function (...args) {
          hits[key]++;
          return fn.apply(this, args);
        };
      }
    }
    const { Matrix4, Object3D } = window.frameTypes;
    watch(Matrix4.prototype, ['multiplyMatrices', 'compose']);
    watch(Object3D.prototype, ['updateMatrix']);
    watch(drawing.renderer, ['render']);
    watch(gl, ['uniformMatrix4fv', 'bindVertexArray', 'useProgram', 'uniform3f', 'uniform1f', 'bufferSubData', 'clear']);
    window.run(count);
    return hits;
  };
  return [canvas.dataset.card, canvas.width, canvas.height];
}

// Peak draws, triangles and MiB of live textures for these fixed views, with room for small art changes.
const limits = phone ? {
  plaza: [55, 235000, 32], night: [55, 100000, 48], day: [55, 100000, 48],
  floor: [110, 400000, 160], table: [85, 370000, 92],
} : {
  plaza: [75, 310000, 110], night: [90, 340000, 130], day: [90, 340000, 130],
  floor: [190, 490000, 270], table: [140, 440000, 195],
};

function median(values) {
  values.sort((a, b) => a - b);
  const i = values.length >> 1;
  return (values[i] + values[values.length - i - 1]) / 2;
}

function report(name, rows) {
  for (const side of new Set(rows.map(r => r.side))) {
    for (const rate of [1, 4]) {
      const trials = rows.filter(r => r.side === side && r.rate === rate);
      const samples = trials.flatMap(r => r.samples);
      const runs = trials.map(r => median(r.samples.map(s => s[1])));
      const peak = i => Math.max(...samples.map(s => s[i]));
      const cost = [peak(2), peak(3), Math.max(...trials.map(r => r.bytes)) / 2 ** 20];
      console.log(size, name, side, rate + 'x', {
        submit: median(samples.map(s => s[0])), frame: median(samples.map(s => s[1])),
        range: [Math.min(...runs), Math.max(...runs)], worst: peak(1),
        calls: cost[0], triangles: cost[1], MiB: +cost[2].toFixed(2),
      });
      if (process.env.BUDGET && side === rows.at(-1).side && cost.some((v, i) => v > limits[name][i])) {
        throw Error(size + ' ' + name + ' over budget ' + cost + ' vs ' + limits[name]);
      }
    }
  }
}

if (process.env.SUMMARY) {
  for (const name of names.split(',')) report(name, JSON.parse(readFileSync(resolve(out, size + '-' + name + '.json'))));
  process.exit(0);
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
try {
  const urls = base ? [await serve(base), await serve()] : [await serve()];
  if (process.env.CONTROL) urls[1] = urls[0];
  for (const name of names.split(',')) {
    const pages = [], rows = [], key = size + '-' + name;
    for (const url of urls) {
      const page = await browser.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
      pages.push(page);
      const cdp = page.cdp = await page.context().newCDPSession(page);
      page.on('pageerror', err => console.error(err.message));
      await page.route('**/frame.html*', route => route.fulfill({ contentType: 'text/html', body: html }));
      await page.addInitScript(meter);
      await page.goto(url + 'frame.html?test&quality=' + (process.env.QUALITY || 'high'));
      console.log(key, await Promise.race([page.evaluate(setup, name), new Promise((_, fail) => setTimeout(() => fail(Error('Scene setup timed out')), 60000).unref())]));
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => window.run(2));
      await page.waitForFunction(() => !window.thinning?.());
      await page.evaluate(() => window.run(12));
      if (process.env.COUNT) {
        const hits = await page.evaluate(n => window.countWork(n), frames);
        save(key + '-' + pages.length + '.counts.json', JSON.stringify(hits));
        continue;
      }
      if (process.env.PROFILE) {
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 150 });
        await cdp.send('Profiler.start');
        await page.evaluate(n => window.run(n), frames);
        const { profile } = await cdp.send('Profiler.stop');
        save(key + '-' + pages.length + '.cpuprofile', JSON.stringify(profile));
        continue;
      }
      const shot = await page.evaluate(() => window.run(1, true));
      save(key + '-' + pages.length + '.png', Buffer.from(shot, 'base64'));
      if (process.env.FILM) for (let i = 0; i < 48; i++) {
        const frame = await page.evaluate(() => window.run(4, true));
        save('frame' + String(i).padStart(2, '0') + '.png', Buffer.from(frame, 'base64'));
      }
    }
    if (!process.env.COUNT && !process.env.PROFILE && !process.env.SHOTS) for (const rate of [1, 4]) {
      for (const p of pages) await p.cdp.send('Emulation.setCPUThrottlingRate', { rate });
      for (let trial = 0; trial < 4; trial++) {
        for (const p of trial % 2 ? pages.slice().reverse() : pages) {
          const result = await p.evaluate(n => window.run(n), frames);
          rows.push({ rate, trial, side: pages.indexOf(p), ...result });
        }
      }
      save(key + '.json', JSON.stringify(rows));
    }
    if (rows.length) report(name, rows);
    if (base && !process.env.COUNT && !process.env.PROFILE) {
      const [a, b] = [1, 2].map(i => readFileSync(resolve(out, key + '-' + i + '.png')));
      // Chrome encodes the two views in the same process. Only decode if their bytes differ.
      const changed = a.equals(b) ? 0 : await pages[0].evaluate(async files => {
        const [one, two] = await Promise.all(files.map(async source => {
          const img = new Image();
          img.src = source;
          await img.decode();
          const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d');
          ctx.drawImage(img, 0, 0);
          return ctx.getImageData(0, 0, img.width, img.height).data;
        }));
        if (one.length !== two.length) throw Error('Different canvas sizes');
        let n = 0;
        for (let i = 0; i < one.length; i += 4) {
          if (one[i] !== two[i] || one[i + 1] !== two[i + 1] || one[i + 2] !== two[i + 2] || one[i + 3] !== two[i + 3]) n++;
        }
        return n;
      }, [a, b].map(buf => 'data:image/png;base64,' + buf.toString('base64')));
      console.log(key, changed, 'changed pixels');
      if (changed && process.env.BUDGET) throw Error(key + ' changed');
    }
    for (const p of pages) await p.close();
  }
} finally {
  await browser.close();
  for (const server of servers) await server.close();
}

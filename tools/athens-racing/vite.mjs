// Builds Athens Racing (src/games/athens-racing/race) into files of its own, the way that game builds itself: with its own three
// and that game's patches to it, and four workers. The entrance gets the page as text and puts it into a frame. Everything the
// page asks for is called assets/race-…, so tools/packs.mjs knows whose it is.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { adaptRenderer } from '../../src/games/athens-racing/race/Tools/instanced-fallback.mjs';
import { soundJs } from '../../src/games/athens-racing/race/Tools/sound-pack.mjs';

const ROOT = resolve(import.meta.dirname, '../..'), RACE = join(ROOT, 'src/games/athens-racing/race');
const PAGE = 'virtual:athens-racing', AT = '/@race/';
const packages = createRequire(join(ROOT, 'package.json'));
const read = (name) => readFileSync(join(RACE, name));

/** The look of that game hangs on this very version of three. */
const own = {
  name: 'race-packages',
  setup(b) {
    const three = dirname(dirname(packages.resolve('three-170')));
    b.onResolve({ filter: /^three$/ }, () => ({ path: join(three, 'build/three.module.js') }));
    b.onResolve({ filter: /^three\/addons\// }, ({ path }) => ({ path: join(three, 'examples/jsm', path.slice(13)) }));
    b.onResolve({ filter: /^meshoptimizer(\/|$)/ }, ({ path }) => ({ path: packages.resolve(path.replace('meshoptimizer', 'meshoptimizer-race')) }));
    b.onLoad({ filter: /[\\/]build[\\/]three\.module\.js$/ }, ({ path }) => ({ contents: adaptRenderer(readFileSync(path, 'utf8')), loader: 'js' }));
  },
};
/** The ground is a file of its own: here stands only its shape (race/Tools/late-json.js). */
const lateJson = {
  name: 'late-json',
  setup(b) {
    b.onLoad({ filter: /Content[\\/].*\.json$/ }, ({ path }) => {
      const text = readFileSync(path, 'utf8');
      if (text.length < 200_000) return;
      const shape = Object.fromEntries(Object.entries(JSON.parse(text)).map(([k, v]) => [k, Array.isArray(v) ? [] : v && typeof v === 'object' ? {} : v]));
      return { loader: 'js', contents: `const data=${JSON.stringify(shape)};(globalThis.lateJson??={})[${JSON.stringify(basename(path, '.json'))}]=data;export default data;` };
    });
  },
};

async function bundle(options) {
  const { outputFiles } = await build({ bundle: true, write: false, minify: true, logLevel: 'warning', absWorkingDir: RACE, ...options });
  return Buffer.from(outputFiles[0].contents);
}

/** All files by address, and the page. `base` is where they will stand. */
export async function race(base, named = false) {
  const files = new Map();
  const put = (name, bytes) => {
    const dot = name.lastIndexOf('.'), hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
    const file = named ? name : `race-${name.slice(0, dot)}-${hash}${name.slice(dot)}`;
    files.set(file, bytes);
    return base + file;
  };
  const { models, bakes, late } = JSON.parse(read('Packed/packed.json'));
  const names = ['road', 'car', 'hands', 'boats', 'wheels'];
  const blocks = {
    tyre: put('tyre.bin', read('Packed/tyre.bin')), bakes: put('bakes.bin', read('Packed/bakes.bin')), 'late-Terrain': put('terrain.bin', read('Packed/terrain.bin')),
    ...Object.fromEntries(models.map(({ id }, i) => [id, put(names[i] + '.bin', read(`Packed/${names[i]}.bin`))])),
  };
  const workers = ['world-worker', 'bake-worker', 'car-detail-worker'];
  const made = await Promise.all(workers.map((name) => bundle({ entryPoints: [`Tools/${name}.js`], plugins: [own, lateJson] })));
  workers.forEach((name, i) => { blocks[name] = put(name + '.js', made[i]); });
  const sound = put('sound.js', Buffer.from(soundJs(join(RACE, 'Content/engine'))));

  const course = { ...JSON.parse(read('Content/Course.json')), street: readdirSync(join(RACE, 'Content/street')).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(read('Content/street/' + f))) };
  const data = `window.course=${JSON.stringify(course)};window.models=${JSON.stringify(models)};window.bakes=${JSON.stringify(bakes)};window.late=${JSON.stringify(late)};
window.soundLoaded=new Promise(done=>{const s=document.createElement('script');s.onload=s.onerror=done;s.src=${JSON.stringify(sound)};document.head.append(s);});`;
  // A frame does not know of the notch: the page around it says how wide it is (race/Tools/address.js).
  const safe = (text) => text.replace(/env\(safe-area-inset-(\w+)\)/g, 'var(--safe-$1,0px)');
  const play = put('play.js', Buffer.from(safe((await bundle({
    stdin: { contents: "import 'race-data';import './Tools/play.js';", resolveDir: RACE },
    inject: [join(RACE, 'Tools/address.js')],
    define: { location: 'raceAddress', 'globalThis.location': 'raceAddress' },
    plugins: [own, lateJson, { name: 'race-data', setup(b) {
      b.onResolve({ filter: /^race-data$/ }, () => ({ path: 'race-data', namespace: 'race' }));
      b.onLoad({ filter: /./, namespace: 'race' }, () => ({ contents: data, loader: 'js' }));
    } }],
  })).toString())));

  const face = (family, file, weight, style = 'normal') => `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:block;src:url(${put(file.toLowerCase(), read('Tools/fonts/' + file))}) format("woff2")}`;
  const fonts = face('Inter', 'Inter.woff2', '100 900') + face('Inter', 'Inter-Italic.woff2', '100 900', 'italic') + face('Barlow Condensed', 'BarlowCondensed-Medium.woff2', 500)
    + face('Barlow Condensed', 'BarlowCondensed-SemiBold.woff2', 600) + face('Barlow Condensed', 'BarlowCondensed-SemiBoldItalic.woff2', 600, 'italic');
  const shot = (name) => put(`start-${name}.webp`, read(`Start/${name}.webp`));
  const wide = shot('wide-1280');
  const picture = `<picture class="shot"><source media="(orientation:portrait)" sizes="100vw" srcset="${shot('tall-720')} 720w, ${shot('tall-1200')} 1200w"><img alt="" decoding="async" sizes="100vw" srcset="${wide} 1280w, ${shot('wide-2400')} 2400w" src="${wide}"></picture>`;
  const fill = (text, from, to) => {
    if (text.split(from).length !== 2) throw new Error(`race/Tools/player.html has changed: ${from}`);
    return text.replace(from, () => to);
  };
  // What the first picture needs, the largest last. The page brings it (race/Tools/boot.js), and the entrance ahead of that while somebody walks up.
  const boot = put('boot.js', read('Tools/boot.js'));
  const ahead = [play, blocks['model-0'], blocks['late-Terrain'], blocks['world-worker'], blocks['bake-worker'], blocks['model-1'], blocks['model-2'], blocks['model-3'], blocks['model-4'], blocks.tyre, sound, blocks.bakes];
  let page = safe(read('Tools/player.html').toString());
  page = fill(page, '<!--start-picture-->', picture);
  page = page.replace('<style>', () => '<style>' + fonts);
  page = fill(page, '</body>', Object.entries(blocks).map(([id, src]) => `<script type="application/octet-stream" id="${id}" data-src="${src}"></script>`).join('') + `<script src="${boot}" data-game="${play}" data-files='${JSON.stringify(ahead.map((file) => [file, files.get(file.slice(base.length)).length]))}'></script></body>`);
  return { files, page, ahead: [boot, ...ahead] };
}

const TYPES = { js: 'text/javascript', webp: 'image/webp', woff2: 'font/woff2' };
export function athensRacing() {
  let serving = false, made;
  return {
    name: 'athens-racing',
    configResolved(config) { serving = config.command === 'serve'; },
    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (!file.startsWith(RACE)) return;
        made = undefined;
        const page = server.moduleGraph.getModuleById('\0' + PAGE);
        if (page) server.moduleGraph.invalidateModule(page);
      });
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith(AT)) return next();
        const name = req.url.slice(AT.length).split('?')[0], file = (await (made ??= race(AT, true))).files.get(name);
        if (!file) return res.writeHead(404).end();
        res.writeHead(200, { 'content-type': TYPES[name.split('.').pop()] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(file);
      });
    },
    resolveId: (id) => id === PAGE ? '\0' + PAGE : undefined,
    async load(id) {
      if (id !== '\0' + PAGE) return;
      // The tests never open the page.
      if (process.env.VITEST) return 'export const page = "", ahead = [];';
      const { files, page, ahead } = await (serving ? made ??= race(AT, true) : race('/assets/'));
      if (!serving) for (const [name, source] of files) this.emitFile({ type: 'asset', fileName: 'assets/' + name, source });
      return `export const page = ${JSON.stringify(page)}, ahead = ${JSON.stringify(ahead)};`;
    },
  };
}

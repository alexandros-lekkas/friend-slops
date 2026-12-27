import { createHash } from 'node:crypto';
import { cpSync, existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { addons } from 'three-speedrun/vite';
import { defineConfig, type Plugin } from 'vite';
import { gameFiles, packs, roomVersion } from './tools/packs.mjs';
import { lean } from './tools/lean.mjs';
import { lighten } from './tools/lighten.mjs';
import { athensRacing } from './tools/athens-racing/vite.mjs';

let out = 'dist';
const place: Plugin = { name: 'place', apply: 'build', configResolved: (c) => void (out = c.build.outDir) };

/** T3 looks for the icon at the repo root, so the build copies it from there. */
const rootIcon: Plugin = {
  name: 'root-icon',
  apply: 'build',
  closeBundle() {
    cpSync('favicon.svg', `${out}/favicon.svg`);
    cpSync('public/art/share.jpg', `${out}/art/share-v2.jpg`);
  },
};

/**
 * The film and its picture are for link previews, and the flat loading pictures only for the pages in tools/. Icons for a home
 * screen are fetched when it is put there, .woff is for browsers too old for the game, and nobody plays the licences.
 * robots.txt is for crawlers, and Cloudflare may add its own lines in front of ours.
 * Of the emotes on the wheel only your own are kept: src/sheets.ts tells the worker which.
 */
const UNUSED = /\.mp4$|\.woff$|^news\/|^assets\/ultra-.*\.js$|^(licences\.txt|favicon-lit\.svg|apple-touch-icon\.png|robots\.txt)$|^art\/(share(-v\d+|-racing)?\.jpg|icon-(192|mask)\.png|start-\d+\.png|load-[a-z]+(-tall)?\.webp|home-[a-z]+-\d+\.webp|(run|go)-\d+\.webp|emotes-[a-z\d]+\.webp)$/;

/** Tells the service worker which files to save, so one visit is enough to play offline. */
const imports = new Map<string, string[]>();
let owners: ReturnType<typeof gameFiles>;
const offlineFiles: Plugin = {
  name: 'offline-files',
  generateBundle(_, bundle) {
    imports.clear();
    for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk') {
      imports.set(chunk.fileName, [...chunk.imports, ...(chunk.viteMetadata?.importedCss ?? [])]);
    }
    owners = gameFiles(bundle);
  },
  apply: 'build',
  closeBundle() {
    // A failed build leaves no page. Say nothing, so the real error shows.
    if (!existsSync(`${out}/index.html`)) return;
    const files = globSync('**/*.*', { cwd: out }).filter((f) => f !== 'sw.js' && f !== 'assets.json' && f !== 'index.html' && f !== 'carry/index.html' && f !== 'athens-racing/index.html' && !UNUSED.test(f)).sort();
    const { groups, versions, sizes, first } = packs(['index.html', ...files], imports, (name: string) => readFileSync(`${out}/${name}`), owners);
    console.log('Offline bytes (Brotli 4)', sizes, 'First page with plaza', first);
    const worker = readFileSync('public/sw.js', 'utf8')
      .replace("'BUILD'", JSON.stringify(versions.page))
      .replace("['/']", JSON.stringify(groups.page))
      .replace('const PACKS = {};', 'const PACKS = ' + JSON.stringify(Object.fromEntries(
        Object.keys(groups).filter((name) => name !== 'page').map((name) => [name, { version: versions[name], files: groups[name] }])
      )) + ';');
    writeFileSync(`${out}/sw.js`, worker);
    // Also what only a gate or a setting asks for, so the next release can keep it for open pages (deploy/keep.mjs).
    writeFileSync(`${out}/assets.json`, JSON.stringify(globSync('assets/*.*', { cwd: out }).map((f) => `/${f}`).sort()));
  },
};

/** The content policy in public/_headers gets the fingerprints of the page's own scripts and the relays of src/net/link.ts. Nothing else may run or be called. */
const policy: Plugin = {
  name: 'policy',
  apply: 'build',
  closeBundle() {
    if (!existsSync(`${out}/index.html`)) return;
    const scripts = [...readFileSync(`${out}/index.html`, 'utf8').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    const relays = [...new Set(readFileSync('src/net/link.ts', 'utf8').match(/wss:\/\/[\w.-]+/g))];
    if (!relays.length) return this.error('No relays in src/net/link.ts. Look at policy in vite.config.ts, or nobody can join a room.');
    const headers = readFileSync('public/_headers', 'utf8').replace('SCRIPTS', scripts.join(' ')).replace('RELAYS', relays.join(' '));
    if (/SCRIPTS|RELAYS/.test(headers) || !headers.includes(`connect-src 'self' data: blob: ${relays[0]}`)) return this.error('The policy in public/_headers has changed shape. Look at policy in vite.config.ts.');
    if (headers.split('\n').some((line) => line.length > 2000)) return this.error('Cloudflare takes 2000 letters a line in _headers.');
    writeFileSync(`${out}/_headers`, headers);
  },
};

/** The physics engine comes as 4 MB of text inside its script. In the build it is a file of its own: a quarter less to download, and nothing to decode. What the game never asks for goes too (tools/lean.mjs). */
const physicsFile: Plugin = {
  name: 'physics-file',
  apply: 'build',
  transform(code, id) {
    if (!id.includes('rapier3d-compat')) return;
    const found = /\w+\.toByteArray\("(AGFzbQ[^"]+)"\)\.buffer/.exec(code);
    if (!found) return this.error('The physics engine is packed in another way now. Look at physicsFile in vite.config.ts.');
    const file = this.emitFile({ type: 'asset', name: 'physics.wasm', source: lean(Buffer.from(found[1], 'base64')) });
    // A bad connection: keep trying, as bodies.ts does.
    const get = `(async () => { for (let wait = 500; ; wait = Math.min(8000, wait * 2)) { try { const file = await fetch(import.meta.ROLLUP_FILE_URL_${file}, { priority: 'low' }); if (file.ok) return file; globalThis.lostFile?.(); } catch {} await new Promise((done) => setTimeout(done, wait)); } })()`;
    return { code: code.replace(found[0], () => get), map: null };
  },
};

/** People and things go out with fewer triangles than they were made with, and all shapes squeezed (tools/lighten.mjs). */
const lightFiles: Plugin = {
  name: 'light-files',
  apply: 'build',
  enforce: 'pre',
  async load(id) {
    const [path, query] = id.split('?');
    const kind = /\/src\/(people|things|hands)\/([^/]+\.bin)$/.exec(path);
    if (!kind || query !== 'url') return;
    this.addWatchFile(path);
    const file = this.emitFile({ type: 'asset', name: kind[1] === 'hands' ? `hand-${kind[2]}` : kind[2], source: await lighten(readFileSync(path), kind[1], kind[2]) });
    return `export default import.meta.ROLLUP_FILE_URL_${file};`;
  },
};

/** What the plaza behind the menu needs comes while the browser is still reading the script, instead of after. Last in line, so it holds up nothing. */
const earlyFiles: Plugin = {
  name: 'early-files',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle, path }) {
      if (path.startsWith('/carry/')) return [];
      // It says which version it is by the page script it does without (BUILD in src/net/newpage.ts). A browser does not load this one.
      const main = Object.values(bundle ?? {}).find((f) => f.type === 'chunk' && f.isEntry && f.name === 'index');
      if (path.startsWith('/athens-racing/')) return [{ tag: 'script', attrs: { type: 'text/plain', src: '/' + main?.fileName }, injectTo: 'head-prepend' as const }];
      const first = new Set(['totem.bin']);
      const names = Object.values(bundle ?? {}).filter((f) => f.type === 'asset' && f.names.some((n) => first.has(n))).map((f) => f.fileName).sort();
      // Asked for by the page itself and picked up in shapes.ts. Safari does not find what a preload link has fetched, and fetches it again.
      const children = `!location.hash&&!location.search.includes('resume=')&&window.fetch&&(window.early={},${JSON.stringify(names.map((name) => `/${name}`))}.forEach(function(f){early[f]=fetch(f,{priority:'low'}).catch(function(){})}))`;
      // The plaza is a file of its own, asked for by the page script: have it here by then.
      const chunks = Object.values(bundle ?? {}).filter((f) => f.type === 'chunk');
      const plaza = chunks.find((f) => f.facadeModuleId?.endsWith('/src/plaza/plaza.ts')), page = chunks.find((f) => f.isEntry && f.name === 'index');
      if (!plaza) return this.error('The plaza has no file of its own any more. Look at earlyFiles in vite.config.ts.');
      const ahead = [plaza.fileName, ...plaza.imports.filter((f) => !page?.imports.includes(f))].map((f) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, fetchpriority: 'low', href: `/${f}` }, injectTo: 'head' as const }));
      // The title picture and the script are both urgent to a browser, and the picture came last. Asked for all the same, but after it.
      const after = html.replace(/<(?:link rel="modulepreload"|script type="module")/g, '$& fetchpriority="low"');
      if (after === html) return this.error('The page asks for its script in another way now. Look at earlyFiles in vite.config.ts.');
      return { html: after, tags: [...ahead, { tag: 'script', children, injectTo: 'body' as const }] };
    },
  },
};

/** The library stamps its messages with this device's clock, which may be wrong. See src/net/clock.ts. */
const rightTime: Plugin = {
  name: 'right-time',
  apply: 'build',
  transform(code, id) {
    if (/@trystero-p2p\/nostr\/dist\/index/.test(id)) {
      // What was heard before I came into the room again: see src/net/stale.ts.
      const hear = 'if (topicTag?.[1]) {';
      if (code.split(hear).length !== 2) return this.error('Trystero hears its relays in another way now. Look at rightTime in vite.config.ts.');
      return { code: code.replace(hear, 'if (topicTag?.[1] && !globalThis.oldSignal?.(payload)) {'), map: null };
    }
    // One name for as long as the page is open, unless it has slept: see src/net/stale.ts.
    if (/@trystero-p2p\/core\/dist\/strategy\.mjs/.test(id)) {
      const name = '\tconst clientId = createIdentityClientId();\n', enter = '\treturn ((config, roomId, ...extra) => {\n';
      if (code.split(name).length !== 2 || code.split(enter).length !== 2) return this.error('Trystero names a page in another way now. Look at rightTime in vite.config.ts.');
      return { code: code.replace(name, name.replace('const', 'let')).replace(enter, `${enter}\t\tif (globalThis.slept?.()) clientId = createIdentityClientId();\n`), map: null };
    }
    if (!/@trystero-p2p\/nostr\/dist\/protocol/.test(id)) return;
    const clock = 'const now = () => Math.floor(Date.now() / 1e3);';
    if (!code.includes(clock)) return this.error('Trystero reads the clock in another way now. Look at rightTime in vite.config.ts.');
    return { code: code.replace(clock, 'const now = () => Math.floor((globalThis.rightTime?.() ?? Date.now()) / 1e3);'), map: null };
  },
};

export default defineConfig({
  plugins: [roomVersion(), place, policy, rootIcon, rightTime, physicsFile, lightFiles, earlyFiles, athensRacing(), offlineFiles],
  // It starts workers by an address next to its own files, which moving them in advance would lose. What it takes from three is prepared with ours, or there would be two.
  optimizeDeps: { exclude: ['three-speedrun'], include: ['three', ...addons()] },
  worker: { format: 'es', plugins: () => [physicsFile] },
  build: { rolldownOptions: { input: { index: 'index.html', carry: 'carry/index.html', racing: 'athens-racing/index.html' },
    // Its door is named as its files are (tools/packs.mjs).
    output: { chunkFileNames: (chunk) => chunk.facadeModuleId?.endsWith('/athens-racing/entrance.ts') ? 'assets/race-entrance-[hash].js' : 'assets/[name]-[hash].js' } }, target: 'es2023', chunkSizeWarningLimit: 1200 },
});

import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { brotliCompressSync, constants } from 'node:zlib';

/** The games in the order of GAMES in src/games/load.ts, with the source files their line imports. */
export function listed(source = readFileSync(new URL('../src/games/load.ts', import.meta.url), 'utf8')) {
  const list = /const GAMES = \[\n([\s\S]*?)\n\] as const/.exec(source)?.[1];
  if (!list) throw new Error('GAMES in src/games/load.ts has changed shape. Look at listed in tools/packs.mjs.');
  return list.split('\n').filter((line) => line.trim() && !line.trim().startsWith('//')).map((line, i) => {
    const at = (key) => {
      const path = new RegExp(`\\b${key}: \\(\\) => import\\('([^']+)'\\)`).exec(line)?.[1];
      return path && posix.join('src/games', path.replace(/\.ts$/, ''));
    };
    const name = /\bgame: '([a-z][a-z0-9-]*)'/.exec(line)?.[1], code = at('load') ?? at('code');
    if (!name || !code) throw new Error(`Keep a game on one line of GAMES, with game: '…' and load: () => import('…'): ${line.trim()}`);
    if (['page', 'plaza', 'people'].includes(name)) throw new Error(`${name} is a pack of the plaza. Call the game something else.`);
    // The first two gates stand on the plaza itself. The others come into sight along the path.
    return { name, code, model: i < 2 ? undefined : at('model') };
  });
}

/** What a game may weigh with all it needs beyond the plaza, unless `special` says otherwise. The physics engine alone is 0.9 MB. */
export const gameLimit = 1_000_000;
// Only for files the build cannot follow from a game's code: public art, and what src/main.ts loads for the island.
// File names omit Vite's hash. The casino's go before the island's general rules for models and art.
const special = {
  // Its files are named race- by tools/athens-racing/vite.mjs.
  'athens-racing': {
    limit: 13_500_000,
    files: [/^assets\/race-/],
  },
  'broke-by-midnight': {
    limit: 2_750_000,
    files: [/^assets\/nunito-/, /^assets\/(air|floor)-.*\.webp$/, /^assets\/(casino|guest|staff|personHouse|personBare)\w+-.*\.bin$/],
  },
  'hungry-totem': {
    limit: 6_800_000,
    files: [/^(art|tex|clips)\//, /^assets\/.*\.(bin|wasm|webp)$/, /^assets\/(hungry-totem|session|save|show|reel|moments|school|tutorial|omens|rapier|rehearse\.worker|tiles\.worker|paper\.worker|crafts\.worker)-/],
  },
};
export const games = Object.fromEntries(listed().map(({ name }) => [name, special[name] ?? { limit: gameLimit, files: [] }]));
export const firstLimit = 2_710_000;
export const castLimit = 1_650_000;
const people = /^(art\/face-\d+\.webp|assets\/person\d+-)/;
// The cast wears the same clothes in the plaza and on the island. A first
// visit needs the chosen outfit only. A saved game needs all of them for bots.
const outfit = /^assets\/(?:plaza|island|day[a-z]+)-[\w-]+\.bin$/;
const plaza = /^assets\/(plaza|totem)-/;
const shared = /^(art\/(icon-|house-|face-fisherman)|assets\/felt-|assets\/(clothes\.worker|thin\.worker|shapes\.worker|ticker\.worker|worker|keep\.worklet)-)/;
const hash = (files, read) => {
  const digest = createHash('sha256');
  for (const file of files) digest.update(file).update('\0').update(read(file));
  return digest.digest('hex').slice(0, 16);
};

// A lazy game can change without changing a static import. Include public art too,
// which Vite copies verbatim and never sees in its module graph.
export function roomVersion(root = '.') {
  return {
    name: 'room-version',
    apply: 'build',
    augmentChunkHash(chunk) {
      if (!chunk.isEntry) return;
      const inputs = globSync(['src/**/*.*', 'public/**/*.*'], { cwd: root }).sort();
      return hash(inputs, (name) => readFileSync(root + '/' + name));
    },
  };
}

export function sizeCheck(name, size, limit) {
  if (size > limit) throw new Error(`${name} is ${size} bytes (limit ${limit})`);
}

/** `owners` says which files each game needs, from gameFiles. Two games may need the same one: it is then in the pack of both. */
export function packs(files, imports, read, owners = new Map()) {
  const names = [...new Set([...Object.keys(games), ...owners.keys()])];
  const groups = { page: [], plaza: [], people: [], ...Object.fromEntries(names.map((game) => [game, []])) };
  function include(name, file) {
    if (groups[name].includes(file)) return;
    groups[name].push(file);
    for (const child of imports.get(file) ?? []) include(name, child);
  }
  for (const file of files) {
    if (/^assets\/index-.*\.(js|css)$/.test(file) || shared.test(file)) include('page', file);
    else if (people.test(file) || outfit.test(file)) include('people', file);
    else if (plaza.test(file)) include('plaza', file);
    else {
      const own = names.filter((name) => owners.get(name)?.has(file));
      const pattern = Object.keys(special).find((name) => special[name].files.some((rule) => rule.test(file)));
      // What the plaza can reach as well belongs to the island by its name, or else to the page.
      const open = !own.length || owners.plaza?.has(file);
      if (open && !pattern) include('page', file);
      else for (const name of new Set(open ? [...own, pattern] : own)) include(name, file);
    }
  }
  const used = new Set(), weights = new Map();
  const weigh = (file, raw) => {
    if (!weights.has(file)) weights.set(file, /\.(html|js|css|svg|webmanifest|wasm)$/.test(file)
      ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length : raw.length);
    return weights.get(file);
  };
  const sizes = {};
  const versions = {};
  let allOutfits = 0, largestOutfit = 0;
  for (const [name, list] of Object.entries(groups)) {
    const own = list.filter((file) => !used.has(file)).sort();
    sizes[name] = 0;
    for (const file of own) {
      if (!names.includes(name)) used.add(file);
      const raw = read(file);
      if (name === 'people' && outfit.test(file)) {
        allOutfits += raw.length;
        largestOutfit = Math.max(largestOutfit, raw.length);
      }
      sizes[name] += weigh(file, raw);
    }
    versions[name] = hash(own, read);
    groups[name] = own.map((file) => file === 'index.html' ? '/' : '/' + file);
  }
  // Conservatively count every face and head, and the largest outfit.
  const first = sizes.page + sizes.plaza + sizes.people - allOutfits + largestOutfit;
  sizeCheck('First page with plaza', first, firstLimit);
  sizeCheck('Whole shared cast', sizes.people, castLimit);
  for (const name of names) sizeCheck(name, sizes[name], games[name]?.limit ?? gameLimit);
  return { groups, versions, sizes, first };
}

/** The files each game needs, followed from its line in GAMES through the finished build. `plaza` on the
 * result has what the page reaches without going to a game. */
export function gameFiles(bundle, list = listed()) {
  const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
  const source = (path) => (id) => !!id && id.replace(/\.ts$/, '').endsWith('/' + path);
  const chunkOf = (path, name) => {
    const found = chunks.find((c) => source(path)(c.facadeModuleId)) ?? chunks.find((c) => c.moduleIds?.some(source(path)));
    if (!found) throw new Error(`${name}: the build has no ${path}.`);
    if (found.isEntry) throw new Error(`${name}: the page imports ${path} itself, so everybody downloads the game. Import it only in GAMES.`);
    return found;
  };
  const heads = new Map(list.map(({ name, code, model }) => [name, [code, model].filter(Boolean).map((path) => chunkOf(path, name))]));
  const gates = new Set([...heads.values()].flat().map((c) => c.fileName));
  const plaza = new Set();
  /** Of a chunk that is not a game's own only the code counts: its list of art has every person and thing there is, and what
   * it loads later is not this game's business. The physics engine is code too. */
  function follow(chunk, files, own) {
    if (chunk?.type !== 'chunk' || files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    for (const file of chunk.viteMetadata?.importedCss ?? []) files.add(file);
    for (const file of chunk.viteMetadata?.importedAssets ?? []) if (own(chunk) || file.endsWith('.wasm')) files.add(file);
    for (const file of chunk.imports) follow(bundle[file], files, own);
    if (own(chunk)) for (const file of chunk.dynamicImports) if (!gates.has(file)) follow(bundle[file], files, own);
  }
  for (const chunk of chunks) if (chunk.isEntry) follow(chunk, plaza, () => true);
  const owners = new Map();
  for (const { name, code } of list) {
    const files = new Set();
    for (const chunk of heads.get(name)) follow(chunk, files, (c) => !plaza.has(c.fileName));
    owners.set(name, files);
    // Its picture round Slop is named by the plaza, but only shown by the game's gate.
    const folder = posix.dirname(code) + '/', patch = [`src/games/gates/${name}.webp`, `src/games/${name}/patch.webp`];
    for (const asset of Object.values(bundle)) for (const from of asset.type === 'asset' ? asset.originalFileNames ?? [] : []) {
      if (patch.includes(from)) plaza.delete(asset.fileName);
      if (patch.includes(from) || folder !== 'src/games/' && from.startsWith(folder)) files.add(asset.fileName);
    }
  }
  return Object.assign(owners, { plaza });
}

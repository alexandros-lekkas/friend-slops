import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';

// File names below omit Vite's hash. Each gate owns its private code, workers,
// outfits, art and sounds. Shared imports are counted once, with the first page.
// Specific patterns go before the island's general rules for models and art.
export const games = {
  'broke-by-midnight': {
    limit: 2_750_000,
    files: [/^assets\/entrance-.*\.(js|css)$/, /^assets\/nunito-/, /^assets\/(air|floor)-.*\.webp$/, /^assets\/(casino|guest|staff|personHouse|personBare)\w+-.*\.bin$/],
  },
  'mind-the-stairs': {
    limit: 260_000,
    files: [/^assets\/mind-the-stairs-.*\.(js|css)$/],
    needs: /^assets\/(rapier|physics)-/,
  },
  'hungry-totem': {
    limit: 6_800_000,
    files: [/^(art|tex|clips)\//, /^assets\/.*\.(bin|wasm|webp)$/, /^assets\/(hungry-totem|session|save|show|reel|moments|school|tutorial|omens|rapier|rehearse\.worker|tiles\.worker|paper\.worker|crafts\.worker)-/],
  },
};
export const firstLimit = 2_700_000;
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

export function packs(files, imports, read) {
  const groups = { page: [], plaza: [], people: [], ...Object.fromEntries(Object.keys(games).map((game) => [game, []])) };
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
      const own = Object.keys(games).find((name) => games[name].files.some((pattern) => pattern.test(file)));
      include(own ?? 'page', file);
    }
  }
  const used = new Set();
  const sizes = {};
  const versions = {};
  let allOutfits = 0, largestOutfit = 0;
  for (const [name, list] of Object.entries(groups)) {
    const own = list.filter((file) => !used.has(file)).sort();
    sizes[name] = 0;
    for (const file of own) {
      used.add(file);
      const raw = read(file);
      if (name === 'people' && outfit.test(file)) {
        allOutfits += raw.length;
        largestOutfit = Math.max(largestOutfit, raw.length);
      }
      sizes[name] += /\.(html|js|css|svg|webmanifest|wasm)$/.test(file)
        ? brotliCompressSync(raw, { params: { [constants.BROTLI_PARAM_QUALITY]: 4 } }).length : raw.length;
    }
    // Rapier is shared with Hungry Totem. Keep it after a visit to either gate.
    const needed = games[name]?.needs;
    const offline = needed ? [...new Set([...own, ...files.filter((file) => needed.test(file))])].sort() : own;
    versions[name] = hash(offline, read);
    groups[name] = offline.map((file) => file === 'index.html' ? '/' : '/' + file);
  }
  // Conservatively count every face and head, and the largest outfit.
  const first = sizes.page + sizes.plaza + sizes.people - allOutfits + largestOutfit;
  sizeCheck('First page with plaza', first, firstLimit);
  sizeCheck('Whole shared cast', sizes.people, castLimit);
  for (const [name, game] of Object.entries(games)) sizeCheck(name, sizes[name], game.limit);
  return { groups, versions, sizes, first };
}

/** Leave code, styles and assets used only behind gates out of the plaza's offline download.
 * The same module can also be used by a gate model or the island. Those paths win. */
export function gateFiles(bundle) {
  const games = new Set(), plaza = new Set();
  function visit(file, files) {
    const chunk = bundle[file];
    if (chunk?.type !== 'chunk' || files.has(file)) return;
    files.add(file);
    for (const asset of chunk.viteMetadata?.importedCss ?? []) files.add(asset);
    for (const asset of chunk.viteMetadata?.importedAssets ?? []) files.add(asset);
    for (const dependency of chunk.imports) visit(dependency, files);
    for (const dependency of chunk.dynamicImports) {
      const entrance = /\/src\/games\/[^/]+\/(?:entrance|mind-the-stairs)\.ts$/.test(bundle[dependency]?.facadeModuleId);
      visit(dependency, entrance ? games : files);
    }
  }
  for (const chunk of Object.values(bundle)) if (chunk.isEntry) visit(chunk.fileName, plaza);
  for (const file of plaza) games.delete(file);
  return games;
}

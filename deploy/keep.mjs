/**
 * A page that is open during a release still asks for its own files. So the built files of the last day go out with each new version.
 * Run after the build and the tests, before the upload. Only a first deploy may have no predecessor.
 *   node deploy/keep.mjs folder address [--required]
 */
import { copyFileSync, readdirSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HOURS = 24;
/** Cloudflare takes 20,000 files, and a release must not take long. */
const MOST = 1500;
const TIME = 90_000;
const NAME = /^\/assets\/[\w.-]+\.\w+$/;

/** What to take along: the live version's own files, just replaced, and those it had kept itself, while they are not too old. */
export function choose(live, kept, mine, now) {
  const until = new Map();
  for (const file of live) if (NAME.test(file)) until.set(file, now + HOURS * 3600_000);
  for (const [file, end] of Array.isArray(kept) ? kept : []) if (NAME.test(file) && !until.has(file) && Number(end) > now) until.set(file, Math.min(Number(end), now + HOURS * 3600_000));
  return [...until].filter(([file]) => !mine.has(file)).sort((a, b) => b[1] - a[1]).slice(0, MOST);
}

export async function keep(dir, site, get = fetch, now = Date.now(), required = false) {
  const end = AbortSignal.timeout(TIME);
  const ask = async (path) => {
    const answer = await get(site + path, { signal: end, redirect: 'error', cache: 'no-store' });
    if (!answer.ok) throw new Error(`${answer.status} ${path}`);
    return answer;
  };
  // The live service worker has the list of its version's files.
  const list = (text) => {
    const page = JSON.parse(/const FILES = (\[.*?\]);/.exec(text)?.[1] ?? '[]');
    const packs = JSON.parse(/const PACKS = (\{.*?\});/.exec(text)?.[1] ?? '{}');
    return page.concat(...Object.values(packs).map((pack) => pack.files));
  };
  const live = list(await (await ask('/sw.js')).text());
  const entry = live.find((file) => /^\/assets\/index-[\w-]+\.js$/.test(file));
  if (required && !entry) throw new Error('No previous entry script in /sw.js');
  // Ultra is loaded on demand and deliberately left out of the offline copy.
  if (entry) {
    const script = await (await ask(entry)).text();
    for (const [name] of script.matchAll(/ultra-[\w-]+\.js/g)) live.push('/assets/' + name);
  }
  // The casino is fetched at its gate and is not in the offline copy either. Releases before this list have no such file.
  const all = await ask('/assets.json').then((a) => a.json()).catch(() => []);
  if (Array.isArray(all)) live.push(...all.filter((file) => typeof file === 'string'));
  const kept = await ask('/kept.json').then((a) => a.json()).catch(() => []);
  const mine = new Set(list(readFileSync(join(dir, 'sw.js'), 'utf8')));
  // A shared lazy file may already belong to this build even though it is absent from FILES.
  const ownEntry = [...mine].find((path) => /^\/assets\/index-[\w-]+\.js$/.test(path));
  if (ownEntry) {
    const source = readFileSync(join(dir, ownEntry), 'utf8');
    for (const [name] of source.matchAll(/ultra-[\w-]+\.js/g)) mine.add('/assets/' + name);
  }
  if (existsSync(join(dir, 'assets.json'))) for (const file of JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8'))) mine.add(file);
  const wanted = choose(live, kept, mine, now);
  const done = [];
  mkdirSync(join(dir, 'assets'), { recursive: true });
  const queue = [...wanted];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let next; (next = queue.shift());) {
      try {
        const body = Buffer.from(await (await ask(next[0])).arrayBuffer());
        if (!body.length) throw new Error('Empty file');
        if (!existsSync(join(dir, next[0]))) writeFileSync(join(dir, next[0]), body);
        done.push(next);
      } catch (error) {
        console.log('Not kept:', next[0], String(error).slice(0, 100));
      }
    }
  }));
  if (required && done.length !== wanted.length) throw new Error('Missing assets for open tabs');
  writeFileSync(join(dir, 'kept.json'), JSON.stringify(done.sort()));
  return done.length;
}

/** Stage two local release copies together. The offline list deliberately omits some lazy imports. */
export function carryBoth(next, previous, now = Date.now()) {
  if (!next || !previous || resolve(next) === resolve(previous)) throw new Error('Provide two distinct build folders');
  const builds = [next, previous].map((dir) => {
    const files = readdirSync(join(dir, 'assets'), { withFileTypes: true })
      .filter((f) => f.isFile() && NAME.test('/assets/' + f.name)).map((f) => '/assets/' + f.name);
    const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
    const entry = /\/assets\/index-[\w-]+\.js/.exec(readFileSync(join(dir, 'index.html'), 'utf8'))?.[0];
    if (!entry || !files.includes(entry) || !worker.includes(entry)) throw new Error('Incomplete build in ' + dir);
    const kept = join(dir, 'kept.json');
    return { dir, files, kept: existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')) : [] };
  });
  for (const [i, dest] of builds.entries()) {
    const source = builds[1 - i];
    const own = new Set(dest.files);
    const extra = choose(source.files, [], own, now);
    if (extra.length !== source.files.filter((file) => !own.has(file)).length) throw new Error('Too many files to retain');
    for (const [file] of extra) copyFileSync(join(source.dir, file), join(dest.dir, file));
    const retained = new Map([...dest.kept, ...extra]);
    writeFileSync(join(dest.dir, 'kept.json'), JSON.stringify([...retained].sort()));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv[2] === '--both') {
    carryBoth(process.argv[3], process.argv[4]);
    process.exit(0);
  }
  try {
    console.log('Files kept from earlier versions:', await keep(process.argv[2], process.argv[3], fetch, Date.now(), process.argv.includes('--required')));
  } catch (error) {
    console.log('Nothing kept from earlier versions:', String(error).slice(0, 200));
    if (process.argv.includes('--required')) process.exitCode = 1;
  }
}

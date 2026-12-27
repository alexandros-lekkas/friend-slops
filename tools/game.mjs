#!/usr/bin/env node
/** Make one playable gate game, or check an existing one. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [first, second] = process.argv.slice(2);
const checking = first === 'check';
const name = checking ? second : first;
const fail = (message) => { console.error(`Game: ${message}`); process.exitCode = 1; };
if (!name || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name)) {
  fail('Use npm run game -- <lowercase-dash-name>, or npm run game -- check <name>.');
} else if (checking) {
  try { await import('./game-check.mjs').then(({ check }) => check(root, name)); } catch (error) { fail(error.message); }
} else {
  const folder = join(root, 'src/games', name), loadPath = join(root, 'src/games/load.ts'), mainPath = join(root, 'src/main.ts');
  const load = readFileSync(loadPath, 'utf8'), main = readFileSync(mainPath, 'utf8');
  const used = [...load.matchAll(/game: '([^']+)'/g)].map((m) => m[1]);
  if (existsSync(folder) || used.includes(name)) fail(`${name} already exists. Choose another name; existing work was left alone.`);
  else if (used.length >= 4) fail('The plaza has four gates. Add a place in PLACES before making another game.');
  else if (!load.includes('  // Append yours here.') || !load.includes("  'broke-by-midnight': () => import('./broke-by-midnight/entrance'),") || !main.includes("  'broke-by-midnight': { come: () => bring('broke-by-midnight'), here: () => false },")) {
    fail('Could not find the gate list in src/games/load.ts. Register this game by hand.');
  } else {
    const title = name.split('-').map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
    const short = title.split(' ')[0].slice(0, 7);
    const picture = join(root, 'src/games/gates', `${name}.webp`);
    try {
      const bytes = await gatePicture(title);
      mkdirSync(folder);
      for (const file of ['rules.ts', 'gate.ts', 'entrance.ts']) {
        const source = readFileSync(join(root, 'tools/game-starter', file.replace('.ts', '.txt')), 'utf8').replaceAll('__TITLE__', title);
        writeFileSync(join(folder, file), source);
      }
      writeFileSync(join(root, 'test', `${name}.test.ts`), readFileSync(join(root, 'tools/game-starter/game.test.txt'), 'utf8').replaceAll('__NAME__', name));
      writeFileSync(picture, bytes);
      const line = `  { game: '${name}', name: '${short}', color: '#20aaa0', model: () => import('./${name}/gate'), load: () => import('./${name}/entrance') },`;
      const next = load.replace('  // Append yours here.', `${line}\n  // Append yours here.`)
        .replace("  'broke-by-midnight': () => import('./broke-by-midnight/entrance'),", (s) => `${s}\n  '${name}': () => import('./${name}/entrance'),`);
      const door = `  '${name}': { come: () => bring('${name}'), here: () => false },`;
      writeFileSync(mainPath, main.replace("  'broke-by-midnight': { come: () => bring('broke-by-midnight'), here: () => false },", (s) => `${s}\n${door}`));
      writeFileSync(loadPath, next);
      console.log(`Made ${title}. Open src/games/${name}/rules.ts, gate.ts and entrance.ts; then npm run dev and open /?test. Walk to the new gate and press Start. Run npm run game -- check ${name} before sharing it.`);
    } catch (error) {
      fail(`Could not make ${name}: ${error.message}`);
    }
  }
}

async function gatePicture(title) {
  // A small illustration of the starter's striped hurdle, drawn from its colours and proportions.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="288" height="288" viewBox="0 0 288 288"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#153e66"/><stop offset="1" stop-color="#6693a2"/></linearGradient><linearGradient id="wood" x2="0" y2="1"><stop stop-color="#df9a58"/><stop offset="1" stop-color="#885435"/></linearGradient></defs><rect width="288" height="288" fill="url(#sky)"/><path d="M0 224 94 164 194 164 288 224V288H0" fill="url(#wood)"/><path d="M0 247 114 180h60l114 67" fill="none" stroke="#f8dc9b" stroke-width="4"/><ellipse cx="144" cy="213" rx="115" ry="18" fill="#543b32" opacity=".4"/><path d="M48 191V67h16v124M224 191V67h16v124" fill="#e9b84c" stroke="#8a5631" stroke-width="4"/><path d="M52 66h184v32H52z" fill="#fff7d9" stroke="#8a5631" stroke-width="4"/><path d="M69 68h19v28H69zm38 0h19v28h-19zm38 0h19v28h-19zm38 0h19v28h-19zm38 0h14v28h-14z" fill="#d95b4c"/><path d="M43 188h27v20H43zm176 0h27v20h-27z" fill="#153e66"/><path d="M88 216h112" stroke="#fff7d9" stroke-width="5" stroke-linecap="round"/><text x="144" y="263" text-anchor="middle" fill="#fff7d9" font-family="sans-serif" font-size="17" font-weight="bold">${title.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</text></svg>`;
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage();
    return Buffer.from(await page.evaluate(async (source) => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 288;
      canvas.getContext('2d').drawImage(img, 0, 0);
      return canvas.toDataURL('image/webp', 0.9).split(',')[1];
    }, svg), 'base64');
  } finally { await browser.close(); }
}

/**
 * Plays the casino to a tape instead of to somebody, and measures it: `node tools/broke-by-midnight/listen.mjs [out] [scene ...]`.
 * Real rules and a real room, one table or one moment at a time. Prints how loud each is (loudest eighth of a second, LUFS),
 * its peak, what is left of it above 300 Hz as on a phone, and where its middle lies. With `out` it also writes the tapes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const [out = '', ...only] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
let tape;
const port = Number(process.env.PORT ?? 5397);
const server = await createServer({
  configFile: false, logLevel: 'error', cacheDir: `${process.env.TMPDIR ?? '/tmp'}/vite-listen-${port}`, server: { port, strictPort: true, hmr: false, host: '127.0.0.1' },
  plugins: [{ name: 'tape', configureServer({ middlewares }) {
    middlewares.use('/tape', async (req, res) => { const all = []; for await (const c of req) all.push(c); tape = Buffer.concat(all); res.end('ok'); });
    middlewares.use('/empty.html', (_req, res) => { res.setHeader('Content-type', 'text/html'); res.end('<body></body>'); });
  } }],
});
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', '--disable-gpu'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => { console.error(e); process.exitCode = 1; });
  await page.goto(`http://127.0.0.1:${port}/empty.html`);
  const names = await page.evaluate(async () => (await import('/tools/broke-by-midnight/listen-page.ts')).names());
  for (const name of only.length ? only : names) {
    const { rate, ...line } = await page.evaluate(async ([n, keep]) => (await import('/tools/broke-by-midnight/listen-page.ts')).record(n, keep), [name, !!out]);
    console.log(name.padEnd(20), Object.entries(line).map(([k, v]) => `${k} ${v}`).join('  '));
    if (out && tape) {
      const head = Buffer.alloc(44);
      head.write('RIFF', 0); head.writeUInt32LE(36 + tape.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22);
      head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 8, 28); head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34); head.write('data', 36); head.writeUInt32LE(tape.length, 40);
      writeFileSync(`${out}/${name}.wav`, Buffer.concat([head, tape]));
    }
  }
} finally { await browser.close(); await server.close(); }

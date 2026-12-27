/**
 * Leaving a room and coming back into it, many times, in two Chromes: one person in the first, two friends in the second.
 * Real lines, lobby and match, without the pictures (come-back.ts), so ten rooms at once cost little. The whole game does the same in totem.mjs.
 * One line for each time, and where it went: a message from somebody, a line, the host known, let in.
 *   node tools/come-back.mjs [quit-room|quit-match|host|guest|room ...] [--times 10] [--good] [--public] [--trace] [--root dir]
 * quit-*: the host presses Leave and opens the same link in the same tab. host, guest: a reload in a match. room: the host reloads before one.
 * A bad network unless --good: 300 ms there and back, one packet in ten lost each way, and relays that take up to a second.
 * --public goes through the real relays. --trace also prints every step of those that took longer than ten seconds. --root: another checkout's src/.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { build, loadConfigFromFile } from 'vite';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : other);
const [good, open, trace] = ['--good', '--public', '--trace'].map((a) => args.includes(a));
const kinds = args.filter((a, i) => !a.startsWith('--') && !['--times', '--root'].includes(args[i - 1]));
const times = Number(opt('times', 10));
/** Nobody waits longer than this. */
const PATIENCE = 40000;
const nap = (ms) => new Promise((done) => setTimeout(done, ms));

/** The page, with what the game's own build changes in Trystero. */
async function made() {
  const root = resolve(opt('root', '.'));
  const out = mkdtempSync(join(tmpdir(), 'come-back-'));
  const { config } = await loadConfigFromFile({ command: 'build', mode: 'production' }, 'vite.config.ts', root);
  const plugins = config.plugins.filter((p) => ['right-time', 'physics-file'].includes(p.name));
  await build({ root, configFile: false, logLevel: 'error', publicDir: false, plugins, build: { outDir: out, target: 'es2023', emptyOutDir: true, chunkSizeWarningLimit: 9999, rolldownOptions: { input: join(root, 'tools/come-back.html'), output: { entryFileNames: 'assets/index-[hash].js' } } } });
  return out;
}

/** The same numbers in every run. */
let luck = 7;
const chance = () => ((luck = (luck * 48271) % 2147483647) / 2147483647);
/** As relay.mjs, and every message takes its own time. */
const desks = new Map();
const relay = (say) => (ws) => {
  if (!desks.has(ws.url())) desks.set(ws.url(), new Set());
  const [desk, mine, late] = [desks.get(ws.url()), new Map(), new Map()];
  const [base, more] = good ? [40, 100] : [150, 850];
  const put = (to, message) => {
    // One line never overtakes itself.
    const at = Math.max(Date.now() + base + chance() * more, (late.get(to) ?? 0) + 1);
    late.set(to, at);
    setTimeout(() => { try { to.send(JSON.stringify(message)); } catch { /* They left. */ } }, at - Date.now());
  };
  ws.onMessage((raw) => {
    const [type, a, filter] = JSON.parse(raw);
    if (type === 'REQ' || type === 'CLOSE') { desk.delete(mine.get(a)); mine.delete(a); }
    if (type === 'REQ') { const ask = { ws, id: a, filter }; mine.set(a, ask); desk.add(ask); put(ws, ['EOSE', a]); }
    if (type !== 'EVENT') return;
    const said = JSON.parse(a.content);
    const kind = ['offer', 'answer', 'candidate'].find((k) => k in said) ?? 'hello';
    if (kind !== 'candidate') say(`sends ${kind} as ${said.peerId.slice(0, 4)}${said.offerId ? ` (${said.offerId.slice(0, 4)})` : ''}`);
    put(ws, ['OK', a.id, true, '']);
    const topic = a.tags.find((t) => t[0] === 'x')?.[1];
    for (const q of desk) if (q.filter.kinds.includes(a.kind) && q.filter['#x'].includes(topic)) put(q.ws, ['EVENT', q.id, a]);
  });
  ws.onClose(() => { for (const q of mine.values()) desk.delete(q); });
};

/** In the page: says what the lines do and what the lobby knows. */
function watch(name) {
  localStorage.setItem('name', name);
  let count = 0;
  const Real = RTCPeerConnection;
  window.RTCPeerConnection = class extends Real {
    nth = ++count;
    constructor(...all) {
      super(...all);
      this.addEventListener('connectionstatechange', () => heard(`line ${this.nth} ${this.connectionState}`));
    }
    setRemoteDescription(to) { heard(`line ${this.nth} got ${to.type}`); return super.setRemoteDescription(to); }
    close() { if (this.connectionState !== 'closed') heard(`line ${this.nth} given up while ${this.connectionState}`); return super.close(); }
  };
  let before = '';
  setInterval(() => {
    const l = window.room?.lobby;
    const now = l ? `lobby ${l.hosting ? 'hosts' : l.hostPeer ? 'is in' : l.proved ? 'knows the host' : l.near.size ? 'met somebody' : 'looks'}, near ${l.near.size}, who ${l.who.length}, term ${l.term}${window.room.session ? `, plays${window.room.session.silence > 2.5 ? ` but hears nothing (${Math.round(l.silent)})` : ''}` : ''}` : 'no lobby';
    if (now !== before) heard(before = now);
  }, 50);
}

const url = await made().then(async (dir) => {
  const at = await serve(dir);
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  return `${at}/tools/come-back.html`;
});
const browser = () => chromium.launch({ channel: 'chrome', chromiumSandbox: true, args: ['--disable-gpu', '--mute-audio'] });
async function person(on, name, log) {
  const say = (what) => log.push([Date.now(), name, what]);
  const context = await on.newContext({ viewport: { width: 200, height: 100 } });
  await context.exposeFunction('heard', say);
  await context.addInitScript(watch, name);
  if (!open) await context.routeWebSocket(/^wss:/, relay(say));
  const page = await context.newPage();
  Object.assign(page, { person: name, say });
  page.on('pageerror', (e) => say(`ERROR ${String(e.stack ?? e).slice(0, 300)}`));
  // Both ends do this to what comes and to what goes.
  if (!good) await (await context.newCDPSession(page)).send('Network.emulateNetworkConditions', { offline: false, latency: 75, downloadThroughput: -1, uploadThroughput: -1, packetLoss: 5, packetQueueLength: 0, packetReordering: false });
  return page;
}
const all = (pages, fn) => Promise.all(pages.map(fn));
/** Everybody sees three, one of them hosts, and in a match everybody plays. */
async function together(people, match) {
  for (const end = Date.now() + PATIENCE; Date.now() < end; await nap(50)) {
    const now = await all(people, (p) => p.evaluate((m) => {
      const { lobby: l, session: s } = window.room ?? {};
      return l && { hosts: l.hosting, seat: s?.me, ok: l.who.length === 3 && (l.hosting || !!l.hostPeer) && (!m || (!!s && !l.awaited)) };
    }, match).catch(() => undefined));
    if (now.every((n) => n?.ok) && now.filter((n) => n.hosts).length === 1) return now;
  }
}
/** When something first happened, in seconds. */
const first = (log, from, who, what) => {
  const found = log.find(([at, w, text]) => at >= from && w === who && what.test(text));
  return found ? ((found[0] - from) / 1000).toFixed(1) : '-';
};

async function once(kind) {
  /** [when, who, what] */
  const log = [];
  const people = await Promise.all([person(one, 'Red', log), person(two, 'Blue', log), person(two, 'Gold', log)]);
  const [red, blue, gold] = people;
  try {
    await red.goto(url);
    await red.waitForFunction(() => window.room);
    const code = await red.evaluate(() => window.room.make());
    await all([blue, gold], (p) => p.goto(`${url}#${code}`));
    if (!await together(people)) throw new Error('never met');
    const match = !/room/.test(kind);
    if (match) {
      await all(people, (p) => p.evaluate(() => window.room.ready.then(() => undefined)));
      await red.evaluate(() => window.room.lobby.start(5));
      if (!await together(people, true)) throw new Error('never played');
      await red.evaluate(() => { const { game } = window.room.session; Object.assign(game.world, { phase: 'play', killerWait: 0 }); game.killer.stun = game.killer.safe = 1e5; });
    }
    // Long enough to be somebody whose place is kept, and for the sealed match to have gone round.
    await nap(11000);
    const who = kind === 'guest' ? blue : red;
    const seat = await who.evaluate(() => window.room.session?.me);
    if (/quit/.test(kind)) {
      await who.evaluate(() => window.room.quit());
      // A person needs a moment to open the link again.
      await nap(1500);
    }
    log.length = 0;
    const from = Date.now();
    if (/quit/.test(kind)) await who.evaluate((c) => void window.room.open(c, false), code);
    else await who.reload({ waitUntil: 'commit' });
    const now = await together([who, ...people.filter((p) => p !== who)], match);
    const took = (Date.now() - from) / 1000;
    const wrong = !now ? 'not together' : match && now[0].seat !== seat ? `another body (${seat} to ${now[0].seat})` : /quit/.test(kind) && now[0].hosts ? 'hosts again' : '';
    const say = (what) => first(log, from, who.person, what);
    console.log(kind.padEnd(10), took.toFixed(1).padStart(5), `s  heard ${say(/got (offer|answer)/)}  line ${say(/near [1-9]/)}  host ${say(/is in|knows the host/)}  in ${say(/is in/)}  hosts ${say(/lobby hosts/)}`, wrong && ` WRONG: ${wrong}`);
    if (trace && (wrong || took > 10)) {
      // The same goes to every relay, so once is enough.
      const said = new Map();
      for (const [at, w, what] of log) {
        if (at - (said.get(w + what) ?? 0) > 900) console.log('   ', ((at - from) / 1000).toFixed(2).padStart(6), w.padEnd(4), what);
        said.set(w + what, at);
      }
    }
    return { took, wrong };
  } finally { await all(people, (p) => p.context().close()); }
}

const [one, two] = await Promise.all([browser(), browser()]);
let failed = false;
try {
  for (const kind of kinds.length ? kinds : ['quit-room', 'quit-match', 'host', 'guest', 'room']) {
    const runs = await Promise.all(Array.from({ length: times }, () => once(kind).catch((e) => ({ took: PATIENCE / 1000, wrong: String(e.message).split('\n')[0] }))));
    const list = runs.map((r) => r.took).sort((a, b) => a - b);
    const wrong = runs.filter((r) => r.wrong);
    failed ||= wrong.length > 0;
    console.log(`${kind}: middle ${list[list.length >> 1].toFixed(1)} s, longest ${list.at(-1).toFixed(1)} s, wrong ${wrong.length} of ${times}${wrong.length ? ` (${[...new Set(wrong.map((r) => r.wrong))].join(', ')})` : ''}\n`);
  }
} finally { await Promise.all([one.close(), two.close()]); }
process.exitCode = failed ? 1 : 0;

/** Local HTTPS lets Chrome install the app and exercise the real hostname check. No public DNS or system certificate changes. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, X509Certificate } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(process.env.PLAYWRIGHT_AT ?? '/usr/local/lib/node_modules/')('playwright');
const ports = process.argv.slice(2, 4).map(Number);
assert(ports.length === 2 && ports[0] !== ports[1] && ports.every((n) => Number.isInteger(n) && n > 5300 && n < 65536), 'Give two different loopback ports above 5300, old first');
let port = ports[0];
export const publish = (next) => { port = ports[next ? 1 : 0]; };
const dir = mkdtempSync(join(tmpdir(), 'cutover-'));
const host = 'hungry-totem.aflekkas.com';
const key = join(dir, 'local.key'), cert = join(dir, 'local.crt');
execFileSync('openssl', ['req', '-x509', '-nodes', '-newkey', 'rsa:2048', '-keyout', key, '-out', cert, '-days', '1',
  '-subj', '/CN=' + host, '-addext', 'subjectAltName=DNS:' + host], { stdio: 'ignore' });
const spki = createHash('sha256').update(new X509Certificate(readFileSync(cert)).publicKey.export({ type: 'spki', format: 'der' })).digest('base64');
const proxy = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
  const to = request({ host: '127.0.0.1', port, method: req.method, path: req.url, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  to.on('error', (e) => res.destroy(e));
  req.pipe(to);
}).listen(0, '127.0.0.1');
await once(proxy, 'listening');
proxy.unref();
export const site = 'https://' + host + ':' + proxy.address().port;
export const browser = await chromium.launchPersistentContext(dir, {
  channel: 'chrome', headless: true, viewport: { width: 640, height: 400 },
  env: { ...process.env, HOME: dir, XDG_DATA_HOME: dir, XDG_CONFIG_HOME: dir, XDG_CACHE_HOME: dir },
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio',
    '--ignore-certificate-errors-spki-list=' + spki, '--host-resolver-rules=MAP ' + host + ' 127.0.0.1, MAP * ~NOTFOUND',
    '--no-proxy-server', '--disable-background-networking', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=WebRtcHideLocalIpsWithMdns'],
});
browser.setDefaultTimeout(360000);
export async function close() {
  await browser.close();
  proxy.close();
  proxy.closeAllConnections();
}

// As in tools/diary.mjs, run the real loop without drawing thousands of frames on a software renderer.
export function blind() {
  let game;
  Object.defineProperty(window, 'game', { get: () => game, set(f) {
    game = f;
    Object.defineProperty(f().view, 'ready', { value: true });
    Object.assign(f().view, { render() {}, async begin(world) { this.items = world.items.map(() => new this.match.constructor()); } });
    Object.assign(f().portrait, { async begin() {} });
    // Play waits for the first picture, which never comes here.
    f().stage.wake?.();
    Object.assign(f().stage, { render: () => false, show() {}, spots: () => [] });
  } });
}

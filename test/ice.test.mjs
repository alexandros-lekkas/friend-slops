/** The relay's money guard (deploy/ice.js): inside the free share, and shut whenever that is not certain. */
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, expect, it, vi } from 'vitest';
import { clean } from '../deploy/clean.js';
import { ICE } from '../deploy/ice.js';

vi.mock('cloudflare:workers', () => ({ DurableObject: class { constructor(state, env) { Object.assign(this, { ctx: state, env }); } } }));
const HOME = 'https://game.example', GB = 1e9, HOUR = 36e5, START = Date.parse('2026-12-25T12:00:00Z');
const SECRETS = { TURN_KEY_ID: 'key', TURN_KEY_SECRET: 'secret', TURN_WATCH_TOKEN: 'watch', TURN_DELETE_TOKEN: 'delete', CF_ACCOUNT_ID: 'account' };
const ANSWER = { iceServers: [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.cloudflare.com:443'] },
  { urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:3478?transport=tcp', 'turns:turn.cloudflare.com:5349?transport=tcp', 'turn:turn.cloudflare.com:443?transport=udp', 'turn:turn.cloudflare.com:80?transport=tcp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' },
] };
/** Cloudflare, as far as we ask it. */
let cloud, calls, site, env;
const made = () => calls.filter((c) => c.url.endsWith('/generate-ice-servers')).length;
const gone = () => calls.filter((c) => c.method === 'DELETE').map((c) => c.url.split('/v4')[1]);
const ice = (headers = {}, method = 'GET') => site.fetch(new Request(`${HOME}/ice`, { method, headers: { 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '192.0.2.1', ...headers } }), env, { waitUntil() {} });
const servers = async (headers) => (await (await ice(headers)).json()).iceServers;
const tick = () => site.scheduled({}, env, {});
beforeEach(async () => {
  vi.resetModules();
  vi.useFakeTimers({ now: START, toFake: ['Date'] });
  cloud = { month: 0, day: 0, count: 200, make: 201, remove: 200 };
  calls = [];
  vi.stubGlobal('fetch', async (url, init) => {
    calls.push({ url, method: init.method, ...init });
    if (url.endsWith('/graphql')) return Response.json(cloud.count === 200 ? { data: { viewer: { accounts: [{ month: cloud.month ? [{ sum: { egressBytes: cloud.month } }] : [], day: cloud.day ? [{ sum: { egressBytes: cloud.day } }] : [] }] } }, errors: null } : { data: null, errors: [{ message: 'no' }] }, { status: cloud.count === 'error' ? 200 : cloud.count });
    if (init.method === 'DELETE') return new Response(null, { status: cloud.remove });
    return Response.json(ANSWER, { status: cloud.make });
  });
  const worker = await import('../deploy/worker.js');
  site = worker.default;
  const db = new DatabaseSync(':memory:');
  const sql = { databaseSize: 0, exec: (q, ...v) => { const rows = db.prepare(q).all(...v); return Object.assign(rows[Symbol.iterator](), { toArray: () => rows }); } };
  const put = (most) => { const logs = new worker.Logs({ storage: { sql, transactionSync: (f) => f() } }, { LIMITS: JSON.stringify(most) }); return { idFromName: (n) => n, get: () => logs }; };
  env = { ...SECRETS, LOGS: put({}), limits: (most) => { env.LOGS = put(most); } };
});

it('gives our page three ways to one relay, for four hours, and nobody may keep the answer', async () => {
  const res = await ice();
  expect([res.status, res.headers.get('cache-control')]).toEqual([200, 'no-store']);
  expect(await res.json()).toEqual({ iceServers: [{ urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turn:turn.cloudflare.com:80?transport=tcp', 'turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] });
  const { url, headers, body } = calls.at(-1);
  expect([url, headers.authorization, body]).toEqual(['https://rtc.live.cloudflare.com/v1/turn/keys/key/credentials/generate-ice-servers', 'Bearer secret', '{"ttl":14400}']);
});
it('runs the guard and issues credentials with a single Worker secret', async () => {
  for (const key of Object.keys(SECRETS)) delete env[key];
  env.TURN_CONFIG = JSON.stringify(SECRETS);
  await tick();
  expect(calls[0].headers.authorization).toBe('Bearer watch');
  expect(await servers()).toHaveLength(1);
  expect(calls.at(-1).headers.authorization).toBe('Bearer secret');
  cloud.month = ICE.end;
  await tick();
  expect(calls.at(-1).headers.authorization).toBe('Bearer delete');
  expect(await servers()).toEqual([]);
});
it('never mixes an incomplete secret with old bindings, even with a recent count', async () => {
  await tick();
  for (const value of ['{', 'null', { ...SECRETS }, ...Object.keys(SECRETS).map((key) => JSON.stringify({ ...SECRETS, [key]: '' }))]) {
    env.TURN_CONFIG = value;
    await tick();
    expect(await servers()).toEqual([]);
  }
  expect(calls).toHaveLength(1);
});
it('still counts when the packed secret also contains a nested TURN_CONFIG', async () => {
  for (const key of Object.keys(SECRETS)) delete env[key];
  env.TURN_CONFIG = JSON.stringify({ ...SECRETS, TURN_CONFIG: '{' });
  await tick();
  expect(await servers()).toHaveLength(1);
  expect(calls[0].headers.authorization).toBe('Bearer watch');
});
it('keeps Worker secrets out of the answer, including when they come from TURN_CONFIG', async () => {
  const packed = JSON.stringify(SECRETS);
  const bodies = [await (await ice()).text()];
  for (const key of Object.keys(SECRETS)) delete env[key];
  env.TURN_CONFIG = packed;
  bodies.push(await (await ice()).text());
  for (const body of bodies) for (const value of [...Object.values(SECRETS), packed, 'TURN_CONFIG', 'TURN_KEY_SECRET']) expect(body).not.toContain(value);
});
it('without any secret the clock asks nobody and the page still gets an empty list', async () => {
  env = { LOGS: env.LOGS };
  await tick();
  expect(calls).toEqual([]);
  const res = await ice();
  expect([res.status, await res.json()]).toEqual([200, { iceServers: [] }]);
});
it('a wrong TURN secret gives an empty list and does not name the secret', async () => {
  await tick();
  cloud.make = 401;
  const res = await ice();
  const body = await res.text();
  expect([res.status, JSON.parse(body)]).toEqual([200, { iceServers: [] }]);
  expect(body).not.toContain('secret');
});
it('refuses an unknown byte count even when the API answers successfully', async () => {
  cloud.month = -1;
  await expect(tick()).rejects.toThrow('no count');
  expect(await servers()).toEqual([]);
});
it('answers only our own page', async () => {
  expect((await ice({ 'sec-fetch-site': 'cross-site' })).status).toBe(403);
  expect((await ice({ origin: 'https://other.example' })).status).toBe(403);
  expect((await ice({ 'sec-fetch-site': '' })).status).toBe(403);
  expect((await ice({ 'sec-fetch-site': '', referer: `${HOME}.other.example/` })).status).toBe(403);
  expect((await ice({ 'sec-fetch-site': '', referer: `${HOME}/` })).status).toBe(200);
  expect((await ice({}, 'POST')).status).toBe(405);
  expect(made()).toBe(1);
});
it('gives an empty list without its secrets, over a limit, and when Cloudflare says no', async () => {
  await tick();
  for (const off of [{ TURN_KEY_ID: '' }, { TURN_KEY_SECRET: '' }, { TURN_DELETE_TOKEN: '' }, { ICE_EACH: { limit: async () => ({ success: false }) } }, { ICE_ALL: { limit: async () => ({ success: false }) } }]) {
    const was = env;
    env = { ...env, ...off };
    expect(await servers()).toEqual([]);
    env = was;
  }
  expect(made()).toBe(0);
  cloud.make = 500;
  expect(await servers()).toEqual([]);
  vi.stubGlobal('fetch', async () => { throw new Error('down'); });
  expect((await ice()).status).toBe(200);
});
it('counts what it gives: by day, by share of the senders, and by month', async () => {
  env.limits({ ice: 5, iceShare: 3, iceMonth: 8 });
  const from = (n) => servers({ 'cf-connecting-ip': `192.0.2.${n}` });
  await tick();
  for (let i = 0; i < 5; i++) await from(1);
  expect(made()).toBe(3);
  for (let i = 2; i < 12; i++) await from(i);
  expect(made()).toBe(5);
  vi.setSystemTime(START + 24 * HOUR);
  await tick();
  for (let i = 2; i < 12; i++) await from(i);
  expect(made()).toBe(8);
  vi.setSystemTime(START + 32 * 24 * HOUR);
  await tick();
  await from(1);
  expect(made()).toBe(9);
});
it('keeps one line for each day before, and the sum stays', async () => {
  for (let day = 0; day < 3; day++) {
    vi.setSystemTime(START + day * 24 * HOUR);
    await tick();
    for (let i = 1; i < 9; i++) await servers({ 'cf-connecting-ip': `192.0.2.${i}` });
  }
  await tick();
  const rows = env.LOGS.get().sql.exec('SELECT day, COUNT(*) AS n, SUM(given) AS given FROM ice GROUP BY day ORDER BY day').toArray();
  expect(rows.map((r) => r.given)).toEqual([8, 8, 8]);
  expect(rows.map((r) => r.n).slice(0, 2)).toEqual([1, 1]);
  expect(rows[2].n).toBeGreaterThan(1);
});
it('stops at 450 GB in 31 days and at 60 GB a day, and goes on when it is less again', async () => {
  for (const [month, day, open] of [[449, 59, 1], [450, 0, 0], [499, 149, 0], [70, 60, 0], [70, 0, 1]]) {
    Object.assign(cloud, { month: month * GB, day: day * GB });
    await tick();
    expect((await servers()).length, `${month} ${day}`).toBe(open);
  }
  expect(gone()).toEqual([]);
  expect(JSON.parse(calls[0].body).variables).toEqual({ account: 'account', from: '2026-11-25', today: '2026-12-25' });
});
it.each([[500, 1], [150, 150]])('deletes the key at 500 GB in 31 days or 150 GB in one (%d, %d), with a token of its own, and says so when it cannot', async (month, day) => {
  Object.assign(cloud, { month: month * GB, day: day * GB });
  await tick();
  expect(gone()).toEqual(['/accounts/account/realtime/turn_keys/key']);
  expect(calls.at(-1).headers.authorization).toBe('Bearer delete');
  cloud.remove = 404;
  await tick();
  cloud.remove = 403;
  await expect(tick()).rejects.toThrow('still there: 403,403');
  expect(await servers()).toEqual([]);
});
it.each([500, 'error'])('shuts when nobody has counted for two hours (%s)', async (how) => {
  await tick();
  cloud.count = how;
  vi.setSystemTime(START + ICE.stale);
  await expect(tick()).rejects.toThrow('no count');
  expect(await servers()).toHaveLength(1);
  vi.setSystemTime(START + ICE.stale + 1);
  for (let i = 0; i < 5; i++) expect(await servers()).toEqual([]);
  // Whoever asks makes it count again, at most once a minute.
  expect(calls.filter((c) => c.url.endsWith('/graphql')).length).toBe(3);
  cloud.count = 200;
  vi.setSystemTime(START + ICE.stale + 2 * 60_000);
  expect(await servers()).toHaveLength(1);
});
it('without secrets the clock asks nobody', async () => {
  env.TURN_KEY_ID = undefined;
  await tick();
  expect(calls).toEqual([]);
});
it('sends /ice to the worker and has limits of its own', () => {
  const text = readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'), all = JSON.parse(text);
  expect(all.triggers.crons).toEqual([]);
  expect(all.assets.run_worker_first).toContain('/ice');
  expect(new Set(all.ratelimits.map((r) => r.namespace_id)).size).toBe(all.ratelimits.length);
});
it('the play log hears which way a line took, never an address', () => {
  expect(clean([{ t: 1, kind: 'line', way: 'relay', ms: 900, address: '192.0.2.1' }, { t: 1, kind: 'line', way: '192.0.2.1' }])).toEqual([{ t: 1, kind: 'line', way: 'relay', ms: 900 }, { t: 1, kind: 'line' }]);
});
it('in free-only mode never issues TURN credentials or calls the API, even with inherited keys', async () => {
  env.FREE_ONLY = '1';
  await tick();
  expect(await servers()).toEqual([]);
  expect(calls).toEqual([]);
});

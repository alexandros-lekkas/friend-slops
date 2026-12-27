import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

it('activation and one-use navigation leave unrelated caches alone', async () => {
  const events = {}, names = ['hungry-totem-old', 'hungry-totem-last', 'friend-slops-BUILD', 'other-app'];
  const page = new Response('resume');
  const cache = { keys: async () => [], match: vi.fn(async () => page), delete: vi.fn() };
  const caches = { keys: async () => names, open: vi.fn(async () => cache), delete: vi.fn(), match: vi.fn(async () => page) };
  const self = { addEventListener: (name, f) => events[name] = f, clients: { claim() {} } };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, caches, URL, location: { origin: 'https://x' } });
  let work;
  events.activate({ waitUntil: (p) => work = p });
  await work;
  expect(caches.delete.mock.calls).toEqual([['hungry-totem-old']]);
  events.fetch({ request: { url: 'https://x/?resume=abc', method: 'GET', mode: 'navigate' }, respondWith: (p) => work = p });
  expect(await work).toBe(page);
  expect(caches.open).not.toHaveBeenCalledWith('other-app');
  expect(cache.delete).toHaveBeenCalledOnce();
});

it('keeps the existing worker bindings in the move checklist', () => {
  const notes = readFileSync('deploy/MOVE.md', 'utf8');
  for (const name of ['hungry-totem', 'Logs', 'ASSETS', 'LOGS', 'EACH', 'ALL', 'READ', 'ICE_EACH', 'ICE_ALL', 'LIMITS', 'LOG_KEY', 'CF_ACCOUNT_ID', 'TURN_KEY_ID', 'TURN_KEY_SECRET', 'TURN_WATCH_TOKEN', 'TURN_DELETE_TOKEN']) expect(notes).toContain('`' + name + '`');
});

/** Things that must be true on both sides of a switch. The real Worker and service worker run in the local rehearsal. */
import { describe, expect, it } from 'vitest';
// @ts-expect-error plain JavaScript
import { namedTitle } from '../tools/cutover-title.mjs';
import { Album } from '../src/album';
import { pack, profile, receiveProfile, unpack } from '../src/carry';
import { codeIn } from '../src/phone';
import { inviteSite } from '../src/net/invite';
import config from '../wrangler.jsonc?raw';
import manifest from '../public/manifest.webmanifest?raw';
import sw from '../public/sw.js?raw';
import page from '../index.html?raw';
import robots from '../public/robots.txt?raw';
import vite from '../vite.config.ts?raw';

const old = 'hungry-totem.aflekkas.com', live = 'friend-slops.aflekkas.com', stage = 'staging-' + live;
const worker = JSON.parse(config.replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
const store = (from: Record<string, string> = {}) => {
  const values = new Map(Object.entries(from));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
};

describe('independent launch and in-place upgrade', () => {
  it('reads the real page title as Friend Slops, not Hungry Totem', () => {
    const title = /<title>([^<]*)<\/title>/.exec(page)?.[1];
    expect(namedTitle(title, 'Friend Slops')).toBe(true);
    expect(namedTitle(title, 'Hungry Totem')).toBe(false);
    expect(namedTitle('Hungry Totem', 'Hungry Totem')).toBe(true);
    expect(namedTitle('Hungry Totem: escape the island', 'Hungry Totem')).toBe(true);
    expect(namedTitle('Friend Slops: party games in your browser', 'Hungry Totem')).toBe(false);
    expect(namedTitle('Friend Slops Extra', 'Friend Slops')).toBe(false);
  });

  it('leaves robots.txt out of the offline copy, and still keeps our own lines', () => {
    const unused = /const UNUSED = \/(.+)\/;/.exec(vite)![1];
    expect(new RegExp(unused).test('robots.txt')).toBe(true);
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Sitemap: https://friend-slops.aflekkas.com/sitemap.xml');
    const served = '# BEGIN Cloudflare Managed content\nUser-agent: *\nAllow: /\n# END Cloudflare Managed Content\n\n' + robots;
    for (const line of robots.trim().split('\n')) expect(served).toContain(line);
  });

  it('accepts existing and new invitations', () => {
    for (const host of [old, live, '127.0.0.1']) {
      expect(codeIn('Come! https://' + host + '/?test#abcde')).toBe('ABCDE');
    }
  });

  it('keeps pasted room links on the host’s site and never follows other domains or arbitrary queries', () => {
    for (const [from, to] of [[old, live], [live, old]]) {
      const link = 'https://' + to + '/?test#abcde';
      expect(inviteSite('Join ' + link, 'https://' + from)).toBe('https://' + to + '/#ABCDE');
      expect(inviteSite(link, 'https://' + to)).toBeUndefined();
      expect(inviteSite(link, 'https://' + stage)).toBeUndefined();
      expect(inviteSite(link.replace(to, to + '.example'), 'https://' + from)).toBeUndefined();
      expect(inviteSite('ABCDE', 'https://' + from)).toBeUndefined();
    }
  });

  it('keeps install identity, cache family and the original Durable Object', () => {
    expect(JSON.parse(manifest)).toMatchObject({ id: '/', scope: '/', start_url: '/', display: 'standalone' });
    expect(sw).toMatch(/(?:hungry-totem|friend-slops)-\$\{'BUILD'\}/);
    expect(worker.env.cutover.name).toBe('hungry-totem');
    expect(worker.env.cutover.triggers.crons).toEqual(['*/15 * * * *']);
    expect(worker.env.cutover.ratelimits.map((r: { namespace_id: string }) => r.namespace_id))
      .toEqual(['241223001', '241223002', '241223003', '241225001', '241225002']);
    expect(worker.migrations).toEqual([{ tag: 'v1', new_sqlite_classes: ['Logs'] }]);
    expect(worker.env.cutover.durable_objects.bindings).toEqual([
      { name: 'LOGS', class_name: 'Logs' },
    ]);
  });

  it('leaves static files and metered relays out of Worker execution', () => {
    expect(worker.routes).toBeUndefined();
    expect(worker.assets.run_worker_first.sort()).toEqual(['/ice', '/log', '/logs', '/rooms']);
    expect(worker.triggers.crons).toEqual([]);
    const counters = new Set();
    for (const [target, pattern] of Object.entries({ live, cutover: old })) {
      const env = worker.env[target];
      expect(env.routes).toEqual([{ pattern, custom_domain: true }]);
      expect(env.vars.FREE_ONLY).toBe('1');
      expect(env.durable_objects.bindings[0]).toEqual({ name: 'LOGS', class_name: 'Logs' });
      expect(env.ratelimits).toHaveLength(5);
      for (const r of env.ratelimits) counters.add(r.namespace_id);
    }
    expect(counters.size).toBe(10);
  });

  it('reserves space for both original log stores until the switch', () => {
    const limits = ['live'].map((name) => JSON.parse(worker.env[name].vars.LIMITS));
    const writes = limits.reduce((n, m) => n + m.rows * 5 + m.tests * 6, 0);
    expect(92000 + 2500 + writes).toBeLessThan(100000);
    expect(limits.reduce((n, m) => n + m.file, 3.8e9)).toBeLessThan(5e9);
  });
});

describe('local choices', () => {
  it('copies the right person after a move, rollback and second move without changing the old slot', () => {
    for (const [from, to] of [0, 1, 2, 3, 4, 7, 6, 5].entries()) {
      const original = store({ look: String(from) });
      for (let i = 0; i < 2; i++) {
        const dest = store();
        receiveProfile(dest, profile(original, true));
        expect(dest.getItem('friend-slops person')).toBe(String(to));
        expect(dest.getItem('look')).toBe(String(to));
        expect(original.getItem('look')).toBe(String(from));
        original.setItem('friend-slops person', String(to));
      }
    }
  });

  it('copies a real-sized album directly, leaving credentials behind and the source intact', () => {
    const picture = 'data:image/jpeg;base64,' + 'a'.repeat(40000);
    const source = store({ name: 'Στέλλα', look: '4', settings: '{"music":0.3}', voice: 'muted', 'own ABCDE secret': 'private', 'held room': 'ABCDE' });
    new Album(() => source, () => 1).add(['Friend'], picture);
    const before = profile(source), dest = store({ look: '2', dealt: '1', name: '' });
    expect(Object.keys(before).sort()).toEqual(['evenings', 'look', 'name', 'settings', 'voice']);
    expect(pack(source)).not.toContain('evenings');
    receiveProfile(dest, { ...before, 'own ABCDE secret': 'bad' });
    expect(profile(dest)).toEqual(before);
    expect(profile(source)).toEqual(before);
    expect(dest.getItem('own ABCDE secret')).toBeNull();
    expect(new Album(() => dest, () => 86400e3).with(['Friend'])).toEqual([picture]);
    expect(receiveProfile(dest, before)).toEqual([]);
  });

  it('never replaces an existing profile or album with a cookie or a copy', () => {
    const chosen = { name: 'A', look: '7', voice: '', settings: '{}', evenings: 'saved' };
    const here = store(chosen), there = store({ name: 'B', look: '1', voice: 'yes', settings: 'other', evenings: 'different' });
    unpack('carried=' + pack(there), here);
    receiveProfile(here, profile(there));
    expect(profile(here)).toEqual(chosen);
  });
});

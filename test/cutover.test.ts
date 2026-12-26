/** Things that must be true on both sides of a switch. The real Worker and service worker run in the local rehearsal. */
import { describe, expect, it } from 'vitest';
import { Album } from '../src/album';
import { chosenLook, pack, profile, receiveProfile, saveLook, unpack } from '../src/carry';
import { APP, roomApp } from '../src/net/link';
import { codeIn } from '../src/phone';
import { cleanLook } from '../src/safe';
import config from '../wrangler.jsonc?raw';
import manifest from '../public/manifest.webmanifest?raw';
import sw from '../public/sw.js?raw';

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

describe('one room across two origins', () => {
  it('keeps discovery and links compatible with 0.58 without involving staging', () => {
    for (const host of [old, live, '127.0.0.1']) {
      expect(roomApp(host)).toBe('hungry-totem.aflekkas.com/15');
      expect(codeIn('Come! https://' + host + '/?test#abcde')).toBe('ABCDE');
    }
    expect(roomApp(stage)).toBe(APP);
    expect(roomApp(stage)).not.toBe(roomApp(live));
  });

  it('keeps install identity, cache family and the original Durable Object', () => {
    expect(JSON.parse(manifest)).toMatchObject({ id: '/', scope: '/', start_url: '/', display: 'standalone' });
    expect(sw).toContain("hungry-totem-${'BUILD'}");
    expect(worker.env.cutover.name).toBe('hungry-totem');
    expect(worker.migrations).toEqual([{ tag: 'v1', new_sqlite_classes: ['Logs'] }]);
    expect(worker.env.cutover.durable_objects.bindings).toEqual([
      { name: 'LOGS', class_name: 'Logs' },
      { name: 'OPEN_ROOMS', class_name: 'Logs', script_name: worker.env.live.name },
    ]);
  });

  it('leaves static files and metered relays out of Worker execution', () => {
    expect(worker.routes).toBeUndefined();
    expect(worker.assets.run_worker_first.sort()).toEqual(['/ice', '/log', '/logs', '/rooms']);
    expect(worker.triggers.crons).toEqual([]);
    const counters = new Set();
    for (const [target, pattern] of Object.entries({ staging: stage, live, cutover: old })) {
      const env = worker.env[target];
      expect(env.routes).toEqual([{ pattern, custom_domain: true }]);
      expect(env.vars.FREE_ONLY).toBe('1');
      expect(env.durable_objects.bindings[0]).toEqual({ name: 'LOGS', class_name: 'Logs' });
      expect(env.ratelimits).toHaveLength(5);
      for (const r of env.ratelimits) counters.add(r.namespace_id);
    }
    expect(counters.size).toBe(15);
  });

  it('reserves space for both original log stores until the switch', () => {
    const limits = ['staging', 'live'].map((name) => JSON.parse(worker.env[name].vars.LIMITS));
    const writes = limits.reduce((n, m) => n + m.rows * 5 + m.tests * 6, 0);
    expect(92000 + 2500 + 300 + writes).toBeLessThan(100000);
    expect(limits.reduce((n, m) => n + m.file, 3.8e9)).toBeLessThan(5e9);
  });
});

describe('local choices', () => {
  it('keeps every old slot and restores an extra one after the old page reduces it modulo eight', () => {
    const browser = store();
    expect(chosenLook(browser)).toBeNull();
    for (let i = 0; i < 10; i++) {
      saveLook(browser, i);
      browser.setItem('look', String(i % 8));
      expect(cleanLook(chosenLook(browser))).toBe(i);
    }
    browser.setItem('look', '5');
    expect(chosenLook(browser)).toBe('5');
    saveLook(browser, 1);
    expect(chosenLook(browser)).toBe('1');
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

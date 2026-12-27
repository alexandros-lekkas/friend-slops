import { LOOKS, LOOK_IDS } from '../src/people';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import './measure';
import type { Player, World } from '../src/sim/game';
import { physicsReady } from '../src/sim/physics';
import { Browser, FakeNet, run } from './fakenet';
import { cleanInfo, packInfo } from '../src/net/wire';
import { sameLuck } from './play';
import { makeGarland } from '../src/render/flowers';
import { cleanLook, savedPerson, PERSON } from '../src/safe';

// Cloth is woven elsewhere, and this test does not look at it.
vi.stubGlobal('Worker', class { postMessage() {} terminate() {} });
vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
const { bodiesReady, makeBody } = await import('../src/render/person');
const { Guises } = await import('../src/render/guise');
const { Voice } = await import('../src/voice');
const { face } = await import('../src/hud-icons');
const { sheetOf } = await import('../src/sheets');
const { lookKey } = await import('../src/render/bodies');

describe('the number of a look', () => {
  it('keeps a newer Friend Slops choice when the old Totem choice is still present', () => {
    const kept = new Map([['look', '5'], [PERSON, '9']]);
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(savedPerson(store, true)).toBe(9);
    expect(savedPerson(store, false)).toBe(9);
    expect(kept.get('look')).toBe('5');
  });
  it('moves each old choice once and preserves a later Friend Slops choice', () => {
    for (const [before, after] of [0, 1, 2, 3, 4, 7, 6, 5].entries()) {
      const kept = new Map([['look', String(before)]]);
      const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
      expect(savedPerson(store, true)).toBe(after);
      expect(savedPerson(store, true)).toBe(after);
      store.setItem(PERSON, String(before));
      expect(savedPerson(store, true)).toBe(before);
      expect(store.getItem('look')).toBe(String(before));
      kept.delete(PERSON);
      expect(savedPerson(store, false)).toBe(before);
    }
  });
  it('keeps only the character from older clients', () => {
    for (const look of LOOK_IDS) expect(cleanLook(look)).toBe(look);
    // Packed badges used three bits for the person, even when today's cast is larger.
    for (let look = LOOKS; look < 40; look++) expect(cleanLook(look)).toBe([0, 1, 2, 3, 4, 7, 6, 5][look & 7]);
  });
  it('is never anything but one of ours, whatever another browser says', () => {
    for (const odd of [-1, 40, 1e9, 1e300, NaN, Infinity, 'constructor', '', null, undefined, {}, [], 'x'.repeat(500)]) {
      const look = cleanLook(odd);
      expect(look, String(odd)).toBeGreaterThanOrEqual(0);
      expect(look).toBeLessThan(LOOKS);
    }
  });
});

const ready = async () => {
  for (const k of LOOK_IDS) makeBody(String(k));
  for (let i = 0; !bodiesReady(); i++) if (i > 500) throw new Error('no bodies'); else await new Promise((r) => setTimeout(r, 20));
};

describe('in a room', () => {
  beforeAll(() => physicsReady);
  beforeEach(() => void (sameLuck(), vi.useFakeTimers({ toFake: ['performance', 'setTimeout', 'clearTimeout', 'Date'] })));
  afterEach(() => void vi.useRealTimers());

  it('keeps the newest faces in the lobby and match, even for a late arrival', () => {
    const net = new FakeNet({ delay: 40 });
    const all = [new Browser(net, 'ABCDE', true, 'Host'), new Browser(net, 'ABCDE', false, 'Bob')];
    run(all, 1);
    const looks = LOOK_IDS.slice(-2);
    all.forEach((b, i) => b.lobby.change({ name: b.name, look: looks[i] }));
    run(all, 0.5);
    for (const b of all) expect(b.members.map((m) => m.look)).toEqual(looks);
    all[0].lobby.start(5);
    run(all, 1);
    all.push(new Browser(net, 'ABCDE', false, 'Late'));
    run(all, 3);
    for (const b of all) expect(b.session!.world.players.slice(0, 2).map((p) => p.look)).toEqual(looks);
  });

  it('keeps only characters, including for late arrivals, and assigns distinct bots', () => {
    const net = new FakeNet({ delay: 40 });
    const all = [new Browser(net, 'ABCDE', true, 'Host'), new Browser(net, 'ABCDE', false, 'Bob')];
    run(all, 1);
    all[0].lobby.change({ name: 'Host', look: 34 });
    all[1].lobby.change({ name: 'Bob', look: 29 });
    run(all, 0.5);
    for (const b of all) expect(b.members.map((m) => m.look)).toEqual([2, 7]);
    all[0].lobby.start(5);
    run(all, 1);
    all.push(new Browser(net, 'ABCDE', false, 'Late'));
    run(all, 3);
    for (const b of all) {
      const looks = b.session!.world.players.map((p) => p.look);
      expect(looks.slice(0, 2), b.name).toEqual([2, 7]);
      expect(new Set(looks).size).toBe(5);
    }
    // A restored host and a guest of an older host both discard the old pin.
    const world = all[0].host.game.world;
    const info = packInfo(world);
    const old = { ...world, players: world.players.map((p) => ({ ...p, look: [0, 1, 2, 3, 4, 7, 6, 5][p.look] + 24 })) };
    expect(packInfo(old)).toEqual(info);
    const legacy = packInfo(world);
    legacy.players[0][1] = 26;
    expect(cleanInfo(legacy)).toEqual(info);
    // A new look in the middle of a match is for the next one.
    all[1].lobby.change({ name: 'Bob', look: 34 });
    run(all, 0.5);
    for (const b of all) expect(b.session!.world.players[1].look, b.name).toBe(7);
  });
});

it('the Clown in the face of a friend wears what that friend wears, on every screen', () => {
  const at = (id: number, look: number, role: string, guise = -1) => ({ id, look, role, guise, x: id * 3, y: 0, z: 0, aim: 0, yaw: 0, vx: 0, vz: 0, status: 'up' }) as unknown as Player;
  // Two friends have the same face. Only the flowers of the first should be copied.
  const players = [at(0, 3, 'killer', 6), at(1, 6, 'survivor'), at(2, 6, 'survivor')];
  const real = { phase: 'play', killerLook: 'clown', players } as unknown as World;
  const seen = { ...real, players: [{ ...players[0], role: 'survivor', look: 6 }, ...players.slice(1)] } as World;
  for (const me of [0, 1, 2]) for (const n of [1, 2]) {
    const people = players.map((_, i) => ({ root: new THREE.Object3D(), wears: i === n, dispose() {} })) as unknown as Parameters<InstanceType<typeof Guises>['update']>[3];
    const guises = new Guises();
    for (let t = 0; t < 90; t++) guises.update(seen, real, me, people, new THREE.Group(), new THREE.PerspectiveCamera(), false, 1 / 60, t / 60);
    expect(people[0].wears).toBe(n === 1);
  }
});

it('even for legacy looks, their face is a picture that is there', async () => {
  const node = 'node:fs';
  const { readFileSync, readdirSync } = await import(/* @vite-ignore */ node) as { readFileSync(f: string, as: string): string; readdirSync(d: string, how?: object): string[] };
  const there = readdirSync('public/art');
  const friend = { id: 'B', look: 0 };
  const voice = Object.assign(Object.create(Voice.prototype), { friends: new Map([['B', friend]]), silencedNames: new Set() });
  for (let look = 0; look < 40; look++) {
    voice.meet({ who: [{ peer: 'B', name: 'Bob', seat: 1, look }] });
    const who = { role: 'survivor', look };
    expect([`face-${friend.look}`, `face-${sheetOf(who as Player, 'clown')}`], `${look}`).toEqual(Array(2).fill(face(look)));
    expect(lookKey(who, 'clown')).toBe(`island${friend.look}`);
    for (const prefix of ['who', 'face', 'thing-head', 'run', 'go']) expect(there).toContain(`${prefix}-${friend.look}.webp`);
    expect(there).toContain(`emotes-${sheetOf(who as Player, 'clown')}.webp`);
  }
  // Nobody writes the whole number into a name. The one in voice.ts is the person already.
  const names = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.ts')).flatMap((f) => [...readFileSync(`src/${f}`, 'utf8').matchAll(/(?:face|emotes)-\$\{([^}]*\blook\b[^}]*)\}/g)].map((m) => `${f}: ${m[1]}`));
  expect(names.length).toBeGreaterThan(2);
  expect(names.filter((n) => !/%|cleanLook/.test(n))).toEqual(['voice.ts: f.look']);
});

it('fits flowers to every head', async () => {
  await ready();
  for (const k of LOOK_IDS) {
    const body = makeBody(String(k)).geometry;
    const flowers = makeGarland(body, 0.85, new THREE.Vector3());
    expect(flowers.geometry.getAttribute('position').count).toBeGreaterThan(0);
  }
});

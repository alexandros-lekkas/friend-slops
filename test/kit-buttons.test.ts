/** What every game gets from the kit: a floor with heights, sounds with a place, names that keep clear and words that find their picture. */
import { afterEach, expect, it, vi } from 'vitest';

import { heard } from '../src/audio';
import { SPOTS, wordPicture } from '../src/games/buttons';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput, type Input } from '../src/games/party/types';
import { walking } from '../src/games/party/walking';
import { apart, below, clearNames } from '../src/render/onename';
import { stride, STEP, TICK, walker } from '../src/sim/stride';

afterEach(() => vi.useRealTimers());

const go = (mx: number, mz: number, jump = false) => ({ mx, mz, jump, sprint: false });

it('walks up slopes and steps, stops at walls, falls from edges and lands where the ground is', () => {
  const floor = (x: number) => x < 1 ? 0 : x < 2 ? STEP * 0.8 : x < 3 ? STEP * 1.6 : x < 5 ? 0.8 - (x - 3) * 0.2 : x < 6 ? -2 : 1;
  const w = walker();
  let air = 0;
  for (let i = 0; i < 60 * 3; i++) {
    stride(w, go(1, 0.2), TICK, undefined, floor);
    if (w.x < 4.9) expect(w).toMatchObject({ grounded: true, y: floor(w.x) });
    else if (!w.grounded) air++;
  }
  expect(air).toBeGreaterThan(10);
  // Before the wall, and still going along it.
  expect(w).toMatchObject({ grounded: true, y: -2, vx: 0 });
  expect(w.x).toBeLessThan(6);
  expect(w.x).toBeGreaterThan(5.8);
  expect(w.vz).toBeGreaterThan(0.5);
});

it('a jump gets onto a ledge that is too high for a step, and a lift carries people', () => {
  const ledge = (x: number) => x > 1 ? 1 : 0, w = walker();
  for (let i = 0; i < 60; i++) stride(w, go(1, 0, i > 5), TICK, undefined, ledge);
  expect(w).toMatchObject({ grounded: true, y: 1 });
  let h = 0;
  const rider = walker();
  for (let i = 0; i < 200; i++) {
    h = 1 - Math.cos(i / 40);
    stride(rider, go(0, 0), TICK, undefined, () => h);
    expect(rider).toMatchObject({ grounded: true, y: h });
  }
  // A trapdoor.
  stride(rider, go(0, 0), TICK, undefined, () => h - 3);
  expect(rider.grounded).toBe(false);
});

it('level ground is the same with and without a floor', () => {
  const a = walker(), b = walker();
  for (let i = 0; i < 400; i++) {
    const keys = go(Math.sin(i / 30), Math.cos(i / 50), i % 70 < 20);
    stride(a, keys);
    stride(b, keys, TICK, undefined, () => 0);
    expect(b).toEqual(a);
  }
});

it('the floor may differ by seat and by the clock, and the guest is where the host has them', () => {
  const rules = walking<object>({
    create: () => ({}), step() {}, over: () => false,
    floor: ({ clock }, x, z, seat) => seat ? Math.max(0, x) * 0.3 + (z < -1 ? 0.4 : 0) + Math.sin(clock) * 0.1 : 0,
    spawn(p) { p.x = 1; },
  });
  vi.useFakeTimers();
  const sent: Snap[] = [];
  let guest: GuestSession<ReturnType<typeof rules.create>['world'], never, never>;
  const host = new HostSession(rules, 0, (_, m) => sent.push(structuredClone(m)));
  host.game.join('One', 0);
  host.add('two', host.game.join('Two', 1));
  expect(host.world.players.map((p) => p.y)).toEqual([0, 0.3]);
  const keys: Input = { ...idleInput(), mx: 0.6, mz: -0.8 };
  let far = 0;
  for (let i = 0; i < 180; i++) {
    vi.advanceTimersByTime(1000 / 60);
    host.tick(keys);
    for (const packet of sent.splice(0)) guest! ? guest.receive(packet) : (guest = new GuestSession(rules, 1, packet, (m) => { if (m.t === 'keys') host.receive('two', m.keys); }));
    if (!guest!) continue;
    guest.tick(keys);
    guest.frame(1);
    const { x, y, z } = guest.poses[1];
    far = Math.max(far, Math.abs(y - rules.floor!(guest.world, x, z, 1)));
  }
  const [one, two] = host.world.players;
  expect(one).toMatchObject({ y: 0, grounded: true });
  expect(two.y).toBeGreaterThan(0.8);
  expect(two.grounded).toBe(true);
  expect(far).toBeLessThan(0.12);
});

it('a sound comes from its place or its seat', () => {
  const ear = { x: 0, y: 0, z: 0, yaw: Math.PI, people: [{ x: 0, y: 0, z: 0 }, { x: -9, y: 0, z: 0 }] };
  expect(heard(ear, {})).toEqual({ gain: 1, pan: 0 });
  expect(heard(ear, 0)).toEqual({ gain: 1, pan: 0 });
  const right = heard(ear, { x: 9 }), left = heard(ear, 1);
  expect(right.pan).toBeCloseTo(0.85);
  expect(left.pan).toBeCloseTo(-0.85);
  expect(right.gain).toBeCloseTo(left.gain);
  expect(right.gain).toBeLessThan(0.6);
  expect(heard(ear, { x: 3 }).gain).toBeGreaterThan(right.gain);
  expect(heard(ear, 7)).toEqual({ gain: 1, pan: 0 });
});

it('names hang below the line at the top and beside each other', () => {
  const front = [{ x: 200, y: 30, w: 100, h: 20 }];
  const names = [1, 2, 3].map((id) => ({ id, x: 190 + id * 5, y: 40, w: 40, h: 14, far: id }));
  const kept = apart(front, names.map((n) => below(front, n)), new Map());
  expect(kept.length).toBeGreaterThan(0);
  for (const [i, a] of kept.entries()) for (const b of [...front, ...kept.slice(i + 1)]) {
    expect(Math.abs(a.x - b.x) >= a.w + b.w || Math.abs(a.y - b.y) >= a.h + b.h).toBe(true);
  }
  expect(below(front, { ...names[0], y: 90 }).y).toBe(90);
});

it('names stay whole at the edge, off my body and off the game’s own marks', () => {
  const marks = [{ x: 200, y: 90, w: 120, h: 20 }, { x: 350, y: 780, w: 40, h: 40 }], me = { x: 200, y: 500, w: 30, h: 100 };
  const one = (x: number, y: number) => clearNames(marks, me, [{ id: 1, x, y, w: 30, h: 14, far: 5 }], new Map(), 390, 844)[0];
  expect(one(10, 300)).toMatchObject({ x: 34, y: 300 });
  expect(one(385, 300)).toMatchObject({ x: 356 });
  expect(one(-40, 300)).toBeUndefined();
  expect(one(200, 100).y).toBeGreaterThan(120);
  expect(one(210, 480).y).toBeLessThan(390);
  expect(one(350, 780)?.y ?? 0).toBeLessThan(740);
  expect(one(100, 480)).toMatchObject({ x: 100, y: 480 });
});

it('a name behind the big number of the countdown hangs over it, or below where there is no room', () => {
  const number = { x: 200, y: 300, w: 60, h: 70 }, name = (x: number, y: number, at = number) =>
    clearNames([at], undefined, [{ id: 1, x, y, w: 30, h: 14, far: 5 }], new Map(), 400, 800, at)[0];
  for (const y of [240, 300, 360]) expect(name(210, y).y + 14).toBeLessThan(230);
  expect(name(210, 60, { ...number, y: 80 }).y - 14).toBeGreaterThan(150);
  expect(name(60, 300)).toMatchObject({ x: 60, y: 300 });
});

it('no two round buttons touch, and the words of the games find a picture', () => {
  for (const [i, a] of SPOTS.entries()) for (const b of SPOTS.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(70);
  for (const word of ['Throw', 'Roll', 'Build', 'Smash', 'Lamp', 'Boo', 'Door', 'Use', 'Port', 'Starboard', 'Grab', 'Pebble', 'Whistle', 'Shove / Rock', 'Check / Rattle', 'Work']) expect(wordPicture(word), word).toBeDefined();
  expect(wordPicture('Starboard')).toBe('right');
  expect(wordPicture('Zzz')).toBeUndefined();
});

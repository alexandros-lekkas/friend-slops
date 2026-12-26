/** The place between the games: walking about, everybody before one gate, and what goes over the line. */
import { expect, it } from 'vitest';
import { hunterOf } from '../src/plaza/roles';
import { ARRIVE, BLOCKS, CLIMB, FLOOR, LOGS, GATES, ground, seat, RADIUS, arrival, clearBehind, isPlace, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Walker } from '../src/plaza/layout';

const somebody = (x = 0, z = ARRIVE): Walker => ({ x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, speed: 0, grounded: true });
const still = { x: 0, z: 0, run: false, jump: false };

it('nobody leaves the place or stands inside anything', () => {
  for (let a = 0; a < 6.3; a += 0.1) {
    const w = somebody();
    for (let i = 0; i < 400; i++) walk(w, { ...still, x: Math.sin(a), z: Math.cos(a), run: true }, 1 / 60);
    expect(Math.hypot(w.x, w.z)).toBeLessThanOrEqual(RADIUS);
    for (const b of BLOCKS) expect(Math.hypot(w.x - b.x, w.z - b.z)).toBeGreaterThan(b.r);
  }
});

it('one can walk from the arrival to every gate', () => {
  for (const g of GATES) {
    const w = somebody(), [x, z] = padOf(g);
    for (let i = 0; i < 900 && !onPad(g, w.x, w.z); i++) {
      const far = Math.hypot(x - w.x, z - w.z);
      walk(w, { ...still, x: (x - w.x) / far, z: (z - w.z) / far }, 1 / 60);
    }
    expect(onPad(g, w.x, w.z)).toBe(true);
  }
});

it('leaves the middle level and both doors open from the arrival', () => {
  expect(GATES.map((g) => g.game)).toEqual(['hungry-totem', 'broke-by-midnight']);
  for (let x = -FLOOR; x <= FLOOR; x += 0.5) for (let z = -FLOOR; z <= FLOOR; z += 0.5) {
    if (Math.hypot(x, z) <= FLOOR) expect(ground(x, z)).toBe(0);
  }
  for (const g of GATES) {
    const w = somebody(), x = Math.sin(g.turn) * 16, z = -Math.cos(g.turn) * 16;
    for (let i = 0; i < 430 && !throughGate(w.x, w.z); i++) {
      const d = Math.hypot(x - w.x, z - w.z);
      walk(w, { ...still, x: (x - w.x) / d, z: (z - w.z) / d }, 1 / 60);
    }
    expect(throughGate(w.x, w.z)).toBe(g);
  }
});

it('can jump from the grass all the way up the banyan and walk over the bridge', () => {
  for (const hz of [20, 60]) {
    const w = somebody(-1.6, -4.24);
    for (const p of CLIMB) {
      const bridge = p === CLIMB.at(-1);
      for (let j = 0; j < hz * (bridge ? 2.5 : 1.15); j++) {
        const d = Math.max(0.45, Math.hypot(p.x - w.x, p.z - w.z));
        walk(w, { ...still, x: (p.x - w.x) / d, z: (p.z - w.z) / d, jump: !j && !bridge }, 1 / hz);
      }
      expect(w.grounded).toBe(true);
      const peer = readPlace(packPlace(w))!;
      expect(ground(peer.x, peer.z)).toBe(p.y);
    }
    walk(w, { ...still, z: 1, run: true }, .25);
    expect(w.y).toBeGreaterThan(3);
    expect(readPlace(packPlace(w))!.y).toBeCloseTo(w.y, 1);
  }
});

it('seats a crowd around the grass and leaves room to come out of either door', () => {
  for (const [x,z,yaw] of LOGS) for (const n of [-1.5,-.5,.5,1.5]) {
    expect(seat(x + Math.cos(yaw)*n, z - Math.sin(yaw)*n)?.yaw).toBe(yaw);
  }
  for (const g of GATES) for(let i=0;i<10;i++) {
    const {x,z}=outside(g,i);
    expect(throughGate(x,z)).toBeUndefined();
    for(const b of BLOCKS) expect(Math.hypot(x-b.x,z-b.z)).toBeGreaterThan(b.r+.32);
  }
});

it('a jump comes down again', () => {
  const w = somebody();
  walk(w, { ...still, jump: true }, 1 / 60);
  expect(w.grounded).toBe(false);
  for (let i = 0; i < 90; i++) walk(w, still, 1 / 60);
  expect([w.y, w.grounded]).toEqual([0, true]);
});

it('newcomers have room and stand on no pad', () => {
  const all = Array.from({ length: 10 }, (_, i) => arrival(i));
  all.forEach((a, i) => {
    expect(GATES.some((g) => onPad(g, a.x, a.z))).toBe(false);
    for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.8);
  });
});

it('one goes through a gate with a game and nowhere else, and comes out before it', () => {
  for (const g of GATES) {
    const w = somebody(...padOf(g));
    const [x, z] = [Math.sin(g.turn), -Math.cos(g.turn)];
    let went = false;
    for (let i = 0; i < 200 && !went; i++) {
      walk(w, { ...still, x, z }, 1 / 60);
      went = !!throughGate(w.x, w.z);
    }
    expect(went).toBe(true);
    for (let n = 0; n < 8; n++) { const o = outside(g, n); expect(throughGate(o.x, o.z)).toBeUndefined(); }
  }
});

it('whoever asks to hunt does, one of them, and whoever asks not to is spared while anybody else is there', () => {
  const s = (wish?: 'survivor' | 'killer', bot = false) => ({ wish, bot });
  for (const luck of [0, 0.5, 0.999]) {
    expect(hunterOf([s(), s(), s(undefined, true)], () => luck)).toBeUndefined();
    expect(hunterOf([s(), s('killer'), s('survivor')], () => luck)).toBe(1);
    expect(hunterOf([s('survivor'), s('survivor'), s(undefined, true)], () => luck)).toBe(2);
    expect(hunterOf([s('survivor'), s('survivor')], () => luck)).toBeUndefined();
    expect([0, 2]).toContain(hunterOf([s('killer'), s(), s('killer')], () => luck));
  }
});

it('a place in the world arrives as it was sent, and nonsense does not', () => {
  const w = { ...somebody(-7.25, 3.5), y: 0.8, vx: 3, vz: -6.5, yaw: 2.5, grounded: false };
  const got = readPlace(packPlace(w))!;
  for (const k of ['x', 'z', 'y', 'vx', 'vz', 'yaw'] as const) expect(got[k]).toBeCloseTo(w[k], 1);
  expect(got.grounded).toBe(false);
  expect(readPlace(packPlace(somebody(30, 9)))).toBeUndefined();
  expect(readPlace(packPlace(w, 1))!.room).toBe(1);
  expect(got.room).toBe(0);
  expect(readPlace(packPlace(w, 2))!.room).toBe(2);
  for (const room of [3, 4, 255]) expect(readPlace(packPlace(w, room))).toBeUndefined();
  expect(isPlace(new Uint8Array([2, 0, 0]))).toBe(false);
});

it('the camera stays out of what is tall', () => {
  expect(clearBehind(0, 4, 0, 8)).toBe(8);
  for (const g of GATES) expect(clearBehind(...padOf(g), -g.turn, 5)).toBeLessThan(3);
  expect(clearBehind(0, 12, Math.PI, 5)).toBe(5);
});

/** The place between the games: walking about, everybody before one gate, and what goes over the line. */
import { expect, it } from 'vitest';
import { hunterOf } from '../src/plaza/roles';
import { destination, towards, ARRIVE, BLOCKS, GATES, RADIUS, arrival, clearBehind, isPlace, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Walker } from '../src/plaza/layout';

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

it('walks straight from arrival through either gate', () => {
  expect(GATES.slice(0, 2).map((g) => g.game)).toEqual(['hungry-totem', 'broke-by-midnight']);
  expect(new Set(GATES.map((g) => g.game)).size).toBe(GATES.length);
  for (const gate of GATES.slice(1)) expect(gate.load && gate.model).toBeTypeOf('function');
  for (const g of GATES) {
    const w = somebody(), [x, z] = padOf(g);
    const far = Math.hypot(x, z - ARRIVE);
    for (let i = 0; i < 450 && !throughGate(w.x, w.z); i++) walk(w, { ...still, x: x / far, z: (z - ARRIVE) / far }, 1 / 60);
    expect(throughGate(w.x, w.z)).toBe(g);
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
  expect(got.room).toBe(0);
  for (let room = 1; room <= GATES.length; room++) expect(readPlace(packPlace(w, room))!.room).toBe(room);
  for (const room of [GATES.length + 1, 255]) expect(readPlace(packPlace(w, room))).toBeUndefined();
  expect(isPlace(new Uint8Array([2, 0, 0]))).toBe(false);
});

it('the camera stays out of what is tall', () => {
  expect(clearBehind(0, 4, 0, 8)).toBe(8);
  for (const g of GATES) expect(clearBehind(...padOf(g), -g.turn, 5)).toBeLessThan(3);
  expect(clearBehind(0, 12, Math.PI, 5)).toBe(5);
});

it('walks, reverses and jumps like a survivor on level ground, including a tap and a held jump', async () => {
  const { arena, put } = await import('../tools/feel');
  const { idleInput, movePlayer } = await import('../src/sim/move');
  const game = arena(), p = put(game.world.players[1], 0, 0), w = somebody(0, 8);
  w.yaw = p.yaw;
  for (let n = 0; n < 135; n++) {
    const x = n < 15 ? 1 : n < 42 ? -1 : 0, run = n < 30, jump = (n >= 30 && n < 34) || n >= 60;
    walk(w, { ...still, x, run, jump }, 1 / 60);
    movePlayer(p, { ...idleInput(), mx: x, jump, sprint: run }, 1 / 60, false, false);
    expect([w.x, w.speed, w.yaw, w.vy, w.grounded]).toEqual([p.x, p.speed, p.yaw, p.vy, p.grounded]);
    expect(w.y).toBeCloseTo(p.y - 60, 10);
  }
  game.physics.free();
  expect(w.grounded).toBe(true);
});

it('a tap on the mouth walks through the gate and a ground tap stops there', () => {
  for (const gate of [...GATES, undefined]) {
    const [x, y, z] = gate ? [RADIUS * Math.sin(gate.turn), 3, -RADIUS * Math.cos(gate.turn)] : [4, 0, 2];
    const target = destination({ x: 0, y: 2, z: 15 }, { x, y: y - 2, z: z - 15 });
    expect(target).toBeDefined();
    for (let i = 0; i < 8; i++) {
      const start = arrival(i), w = somebody(start.x, start.z);
      for (let j = 0; j < 420; j++) walk(w, towards(w, target!) ?? still, 1 / 60);
      if (gate) expect(throughGate(w.x, w.z)).toBe(gate);
      else expect(Math.hypot(w.x - x, w.z - z)).toBeLessThan(0.2);
    }
  }
  expect(destination({ x: 0, y: 2, z: 0 }, { x: 1, y: 1, z: 0 })).toBeUndefined();
});

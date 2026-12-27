/** The place between the games: walking about, everybody before one gate, and what goes over the line. */
import { paved, SLAB, slabs } from '../src/plaza/square';
import { expect, it } from 'vitest';
import { hunterOf } from '../src/plaza/roles';
import { destination, towards, LEVEL, ARRIVE, BLOCKS, BRIDGES, GATES, LADDER, inside, ROCKS, SEATS, TERRACES, ground, land, arrival, gatePoint, clearBehind, isPlace, onPad, outside, packPlace, padOf, readPlace, throughGate, walk, type Walker } from '../src/plaza/layout';

const somebody = (x = 0, z = ARRIVE): Walker => ({ x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: Math.PI, speed: 0, grounded: true });
const still = { x: 0, z: 0, run: false, jump: false };

it('nobody leaves the place or stands inside anything', () => {
  for (let a = 0; a < 6.3; a += 0.1) {
    const w = somebody();
    for (let i = 0; i < 400; i++) walk(w, { ...still, x: Math.sin(a), z: Math.cos(a), run: true }, 1 / 60);
    expect(inside(w.x, w.z)).toBe(true);
    for (const b of BLOCKS) expect(Math.hypot(w.x - b.x, w.z - b.z)).toBeGreaterThan(b.r);
  }
});

it('one can walk straight from arrival to the two central gates', () => {
  for (const g of GATES.slice(0, 2)) {
    const w = somebody(), [x, z] = padOf(g);
    for (let i = 0; i < 900 && !onPad(g, w.x, w.z); i++) {
      const far = Math.hypot(x - w.x, z - w.z);
      walk(w, { ...still, x: (x - w.x) / far, z: (z - w.z) / far }, 1 / 60);
    }
    expect(onPad(g, w.x, w.z)).toBe(true);
  }
});

it('walks straight across the open middle into Hungry Totem', () => {
  expect(GATES[0].game).toBe('hungry-totem');
  expect(GATES[1].game).toBe('broke-by-midnight');
  expect(new Set(GATES.map((g) => g.game)).size).toBe(GATES.length);
  for (const gate of GATES.slice(1)) expect(gate.load && gate.model).toBeTypeOf('function');
  const w = somebody();
  for (let i = 0; i < 450; i++) walk(w, { ...still, z: -1 }, 1 / 60);
  expect(w.x).toBe(0);
  expect(throughGate(w.x, w.z)).toBe(GATES[0]);
});

it('walks straight from the open middle through either central door', () => {
  for (const g of GATES.slice(0, 2)) {
    const w = somebody(0, 0);
    for (let i = 0; i < 450 && !throughGate(w.x, w.z); i++) {
      walk(w, { ...still, x: Math.sin(g.turn), z: -Math.cos(g.turn) }, 1 / 60);
    }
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
  expect(clearBehind(0, -16, 0, 5)).toBeLessThan(2);
  expect(clearBehind(0, 12, Math.PI, 5)).toBe(5);
});

it('friends in the clearing walk on one level, with a landing on the strand and places to sit', () => {
  expect(ground(0, ARRIVE)).toBeLessThan(ground(0, 0));
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) expect(ground(x, z)).toBe(ground(0, 0));
  expect(SEATS.length).toBeGreaterThanOrEqual(8);
  for (const { x, z } of SEATS) {
    expect(ground(x, z)).toBeGreaterThan(land(x, z));
    for (const b of BLOCKS) expect(Math.hypot(x - b.x, z - b.z)).toBeGreaterThan(b.r + 0.32);
  }
});

it('reaches the summit by jumping each gap and walking the two bridges without jumping', () => {
  const w = somebody(-5.4, 4.5);
  for (const target of ROCKS) {
    const bridge = BRIDGES.some(([, to]) => to === target);
    let landed = false;
    for (let i = 0; i < 180; i++) {
      const dx = target.x - w.x, dz = target.z - w.z, d = Math.hypot(dx, dz);
      const moving = d > 0.38;
      walk(w, { x: moving ? dx / d : 0, z: moving ? dz / d : 0, run: !bridge, jump: !bridge && i === 0 }, 1 / 60);
      if (bridge) expect(w.grounded).toBe(true);
      if (w.grounded && ground(w.x, w.z) === target.top && w.speed < 0.05) { landed = true; break; }
    }
    expect(landed, JSON.stringify({ target, w })).toBe(true);
  }
});

it('a missed jump drops into shallows where a walker can return to shore', () => {
  const a = ROCKS[2], w = somebody(a.x, a.z);
  for (let i = 0; i < 55; i++) walk(w, { ...still, z: 1 }, 1 / 60);
  for (let i = 0; i < 60; i++) walk(w, still, 1 / 60);
  expect(w.grounded).toBe(true);
  expect(ground(w.x, w.z)).toBeLessThan(0);
  for (let i = 0; i < 160; i++) walk(w, { ...still, x: 1 }, 1 / 60);
  expect(ground(w.x, w.z)).toBeGreaterThan(0);
});

it('walks up the old seats one riser at a time', () => {
  const w = somebody(7, 3.4), heights = new Set<number>();
  for (let i = 0; i < 80; i++) {
    walk(w, { ...still, x: 1 }, 1 / 60);
    heights.add(ground(w.x, w.z));
  }
  for (const row of TERRACES) expect(heights.has(row.top)).toBe(true);
});

it('tells a friend how far one has fallen and keeps the room byte intact', () => {
  for (const y of [0, 0.63, 1.49, 1.5, 1.7, 3.45, 5.615, 6.42]) {
    const bytes = packPlace({ ...somebody(), y, grounded: y === 0 }, GATES.length);
    expect(bytes.length).toBe(12);
    expect(bytes[11]).toBe(GATES.length);
    expect(Math.abs(readPlace(bytes)!.y - y)).toBeLessThan(0.026);
  }
});

it('walks up every plank into the oak and keeps the camera outside the hut', () => {
  const { x, z, start, steps, rise } = LADDER, w = somebody(x, z + 0.5);
  const seen = new Set<number>();
  for (let i = 0; i < 40; i++) {
    walk(w, { ...still, z: -1 }, 1 / 60);
    seen.add(ground(w.x, w.z));
    expect(w.grounded).toBe(true);
  }
  for (let i = 1; i <= steps; i++) expect(seen.has(start + rise * i)).toBe(true);
  expect(clearBehind(w.x, w.z, 0, 5)).toBeLessThan(1.8);
  expect(clearBehind(-11.25, -11.65, 0.79, 4.8)).toBeGreaterThan(3);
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
  for (const [x, y, z] of [[0, 3, -19], [4, SLAB, 2]]) {
    const target = destination({ x: 0, y: LEVEL + 2, z: 15 }, { x, y: y - 2, z: z - 15 });
    expect(target).toBeDefined();
    for (let i = 0; i < 8; i++) {
      const start = arrival(i), w = somebody(start.x, start.z);
      for (let j = 0; j < 420; j++) walk(w, towards(w, target!) ?? still, 1 / 60);
      if (y > 1) expect(throughGate(w.x, w.z)).toBe(GATES[0]);
      else expect(Math.hypot(w.x - x, w.z - z)).toBeLessThan(0.2);
    }
  }
  expect(destination({ x: 0, y: 2, z: 0 }, { x: 1, y: 1, z: 0 })).toBeUndefined();
});

it('finds a raised stepping stone before the lower beach on the same ray', () => {
  const { x, z, top } = ROCKS[3];
  const hit = destination({ x, y: top + 3, z: z + 2 }, { x: 0, y: -3, z: -2 });
  expect(hit?.x).toBeCloseTo(x, 2);
  expect(hit?.z).toBeCloseTo(z, 2);
});

it('paves a level square and a way to every gate, and nothing stands on them', () => {
  for (let x = -5; x <= 5; x += 0.5) for (let z = -5; z <= 5; z += 0.5) if (!SEATS.some((s) => Math.hypot(s.x - x, s.z - z) < 0.6)) expect(ground(x, z)).toBeCloseTo(LEVEL + SLAB, 1);
  for (const gate of GATES) for (let far = 9; far < 13; far++) if (!gate.clearing) { const [x, z] = gatePoint(gate, far); expect(paved(x, z)).toBe(true); }
  for (const { x, z } of slabs()) for (const b of BLOCKS) expect(Math.hypot(b.x - x, b.z - z)).toBeGreaterThan(b.r);
});

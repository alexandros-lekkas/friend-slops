import { expect, it } from 'vitest';
import { around, type Box } from '../src/plaza/around';
import { Lean, SIDE, TILT } from '../src/plaza/lean';
import { GATES, padOf, walk, way, along, throughGate, towards, type Walker } from '../src/plaza/layout';
import { choices, nameOf } from '../src/plaza/patches';

const settle = (lean: Lean, much = 1, still = false) => { for (let i = 0; i < 240; i++) lean.step(1 / 60, much, still); };

it('leans softly towards the cursor and back, and no further than a glance', () => {
  const lean = new Lean();
  lean.aim(1, 1);
  lean.step(1 / 60, 1);
  expect(Math.abs(lean.yaw)).toBeLessThan(SIDE * 0.1);
  settle(lean);
  // To the right is less, as when dragging.
  expect(lean.yaw).toBeCloseTo(-SIDE, 2);
  expect(lean.pitch).toBeCloseTo(TILT, 2);
  expect(SIDE * 180 / Math.PI).toBeGreaterThan(20);
  expect(SIDE * 180 / Math.PI).toBeLessThan(25);
  lean.aim(-9, 0);
  settle(lean);
  expect(lean.yaw).toBeCloseTo(SIDE, 2);
  lean.rest();
  settle(lean);
  expect(lean.yaw).toBeCloseTo(0, 2);
});

it('holds still over a button, gives way to walking, and does nothing for whoever wants less motion', () => {
  const lean = new Lean();
  lean.aim(1, 0);
  settle(lean);
  const { yaw } = lean;
  lean.aim(-1, 0);
  settle(lean, 1, true);
  expect(lean.yaw).toBe(yaw);
  settle(lean, 0.4);
  expect(lean.yaw).toBeCloseTo(SIDE * 0.4, 2);
  settle(lean, 0, true);
  expect(lean.yaw).toBeCloseTo(0, 2);
});

it('lists every gate there is, then the friends and the dance', () => {
  const more = [...GATES, { game: 'hop-the-line', color: '#20aaa0', turn: 1.37 }], list = choices(false, more);
  expect(list.filter((c) => c.gate).map((c) => c.gate)).toEqual(more);
  expect(list.slice(more.length).map((c) => c.id)).toEqual(['invite', 'dance']);
  expect(nameOf(more.at(-1)!)).toBe('Hop The Line');
  for (const c of list.slice(0, 2)) expect(c.picture, `src/games/gates/${c.gate!.game}.webp`).toBeTruthy();
  for (const c of [...choices(false, GATES.slice(0, 2)), ...choices(true, GATES)]) expect(c.name.length).toBeLessThanOrEqual(7);
  expect(choices(true, GATES, 'Join').map((c) => c.name)).toEqual(['Join', 'Code', 'Person']);
});

it('hangs the patches on the screen, beside one another and off the buttons', () => {
  const hit = (a: Box, b: Box) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });
  const pages = [
    { room: box(8, 8, 1272, 712), taken: [box(0, 0, 490, 90), box(1200, 0, 1280, 90), box(450, 650, 830, 720)], w: 92, h: 112, body: 62 },
    { room: box(8, 8, 382, 836), taken: [box(0, 0, 270, 165), box(330, 0, 390, 80), box(30, 790, 360, 844), box(300, 680, 390, 760)], w: 84, h: 98, body: 38 },
    { room: box(8, 8, 836, 382), taken: [box(0, 0, 450, 85), box(780, 0, 844, 80), box(240, 325, 600, 390), box(750, 295, 830, 370)], w: 80, h: 88, body: 34 },
  ];
  for (const { room, taken, w, h, body } of pages) for (const n of [3, 4, 5]) for (const u of [0.2, 0.5, 0.8]) for (const v of [0.35, 0.5]) {
    const slop = { x: room.right * u, y: room.bottom * v }, cells = around(n, slop, body, room, taken, w, h).map(({ x, y }) => box(x - w / 2, y - h / 2, x + w / 2, y + h / 2));
    expect(cells).toHaveLength(n);
    cells.forEach((c, i) => {
      expect(Math.min(c.left - room.left, c.top - room.top, room.right - c.right, room.bottom - c.bottom)).toBeGreaterThan(-1);
      for (const other of [...taken, ...cells.slice(0, i)]) expect(hit(c, other), `${n} at ${u} ${v} on ${room.right}`).toBe(false);
    });
  }
});

it('leads to a gate from wherever one stands, and through no other', () => {
  for (const gate of GATES) for (let turn = 0; turn < 6.2; turn += 0.7) for (const far of [3, 9, 14]) {
    const [x, z] = along(turn, far), w: Walker = { x, z, y: 0, vx: 0, vy: 0, vz: 0, yaw: 0, speed: 0, grounded: true };
    // Only from where one can stand.
    walk(w, { x: 0, z: 0, run: false, jump: false }, 1 / 60);
    const steps = way(w, gate);
    let to = steps.shift()!;
    for (let i = 0; i < 1500 + (gate.clearing ?? 0) * 20 && !throughGate(w.x, w.z); i++) {
      if (steps.length && Math.hypot(to.x - w.x, to.z - w.z) < 1.2) to = steps.shift()!;
      const push = towards(w, to);
      if (!push) break;
      walk(w, push, 1 / 60);
    }
    expect(throughGate(w.x, w.z)?.game, `from ${x.toFixed(1)} ${z.toFixed(1)} to ${gate.game}, pad ${padOf(gate)}`).toBe(gate.game);
  }
});

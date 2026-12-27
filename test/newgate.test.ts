import { expect, it, vi } from 'vitest';
import page from '../docs/adding-a-game.md?raw';
import type * as Load from '../src/games/load';

// Hop the Line in every free place, as if somebody had added a line for each.
vi.mock('../src/games/load', async (real) => {
  const { GATES, gatePlace } = await real<typeof Load>();
  const hop = { color: '#20aaa0', model: () => import('./hop/gate'), load: () => import('./hop/entrance') };
  return { gatePlace, GATES: Array.from({ length: 18 }, (_, i) => GATES[i] ?? { ...hop, game: 'hop' + i, ...gatePlace(i) }) };
});
import { GATES } from '../src/games/load';
import { BLOCKS, LANE_Z, LEVEL, TREES, near, padOf, gatePoint, way, towards, clearBehind, land, onPad, outside, readPlace, packPlace, throughGate, traffic, walk } from '../src/plaza/layout';
import { walker } from '../src/sim/stride';

it.each(GATES)('the ground, the path and the door are clear at $game', (gate) => {
  const w = walker(0, 0, 0);
  const steps = way(w, gate);
  let to = steps.shift()!, near = false;
  for (let i = 0; i < 3000 && !throughGate(w.x, w.z); i++) {
    if (steps.length && Math.hypot(w.x - to.x, w.z - to.z) < 1.2) to = steps.shift()!;
    const push = towards(w, to);
    if (!push) break;
    walk(w, push, 1 / 60);
    near ||= onPad(gate, w.x, w.z);
  }
  expect(near).toBe(true);
  expect(throughGate(w.x, w.z)).toBe(gate);
  for (let nth = 0; nth < 8; nth++) {
    const p = outside(gate, nth);
    expect(BLOCKS.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > b.r), 'friend ' + nth).toBe(true);
    if (!nth) expect(clearBehind(p.x, p.z, p.yaw + Math.PI, 3)).toBeGreaterThan(2);
  }
  if (gate !== GATES[0]) for (const side of [-1.5, 0, 1.5]) {
    const [x, z] = gatePoint(gate, 15.4, side);
    expect(land(x, z)).toBeCloseTo(LEVEL, 1);
    expect(traffic(...gatePoint(gate, 14))).toBeGreaterThan(0.5);
  }
  expect(readPlace(packPlace(w, GATES.indexOf(gate) + 1))?.room).toBe(GATES.indexOf(gate) + 1);
});

it('loads clearing games at their pads and leaves them asleep on the main path', () => {
  for (const gate of GATES) {
    if (!gate.clearing) continue;
    expect(near(gate, gate.clearing, LANE_Z)).toBe(false);
    expect(near(gate, ...padOf(gate))).toBe(true);
  }
});

it('takes trees away only for a gate that is there', async () => {
  const { GATES: now } = await vi.importActual<typeof Load>('../src/games/load');
  expect(TREES[0]).toEqual([-6.38, 10.77, 1.05]);
  expect(TREES.length).toBeLessThan(12);
  vi.resetModules();
  vi.doUnmock('../src/games/load');
  const real = await import('../src/plaza/layout');
  if (now.length === 2) expect(real.TREES).toHaveLength(12);
});

it('the page Add a game shows the example as it is', () => {
  const files = Object.values(import.meta.glob<string>('./hop/*.ts', { query: '?raw', import: 'default', eager: true }));
  expect(files).toHaveLength(3);
  for (const file of files) {
    expect(page).toContain('```ts\n' + file.replaceAll('../../src/games/', '../').replaceAll('../../src/', '../../') + '```');
  }
});

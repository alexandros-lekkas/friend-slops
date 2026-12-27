import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Shell } from '../src/games/shell';
import type { Visit } from '../src/games/gate';
import { gatePoint, near, padOf, RADIUS, GATES, throughGate, type Gate } from '../src/plaza/layout';
import type { Plaza as Real } from '../src/plaza/plaza';
import { walker } from '../src/sim/stride';

// The plaza draws a few pictures as soon as its code is there.
const paper: unknown = new Proxy(() => undefined, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : paper), apply: () => paper, set: () => true });
vi.stubGlobal('document', paper);
for (const [name, what] of Object.entries({ location: { search: '' }, addEventListener() {}, innerWidth: 800, innerHeight: 600, matchMedia: () => paper })) vi.stubGlobal(name, what);
const { Plaza } = await import('../src/plaza/plaza');

let clock = 1000;
beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('document', { getElementById: () => ({}) });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

/** Somebody at a gate whose game never says that it is ready: only patience gets them in. */
function arrive(gate: Gate, aside: number, far: number, sideways = 0) {
  const [x, z] = gatePoint(gate, RADIUS + far, aside), me = Object.assign(walker(), {
    x, z, room: 0, peer: 'me', actor: { p: {}, mood: {}, walk: () => undefined, act: () => undefined },
  });
  const push = { x: 0, z: 0, run: false, jump: false }, made: { game: string; dispose: ReturnType<typeof vi.fn> }[] = [];
  const plaza = Object.assign(Object.create(Plaza.prototype), {
    title: false, me: 0, bodies: [me], steps: [], told: 0,
    hands: { on: true, turned: -9, yaw: 0, lean: { yaw: 0 }, read: () => push, let: () => undefined },
    footing: { step: () => undefined }, recess: { step: () => undefined }, patches: { close: () => undefined },
    slop: { say: () => undefined, hush: () => undefined }, look: () => undefined,
    ready: () => true, wipe: { busy: false, close: (_: string, then: () => void) => then(), open: () => undefined },
  }) as Pick<Real, 'ready' | 'nearGate' | 'waits'> & { move(dt: number, time: number): void };
  const shell = new Shell({
    stage: { plaza, showing: 'lobby' }, room: () => ({}), island: () => false, sound: { levels: vi.fn(), need: vi.fn() },
  } as unknown as ConstructorParameters<typeof Shell>[0]);
  shell.connect(plaza as unknown as Real);
  const games = shell as unknown as { ready: Map<Gate, unknown> };
  for (const g of GATES) if (g.load) games.ready.set(g, () => {
    const visit = { game: g.game, visible: true, dispose: vi.fn(), frame: vi.fn(), prepare: () => new Promise(() => undefined) };
    made.push(visit);
    return visit as unknown as Visit;
  });
  // The totem's camp is there as late as the others.
  const others = plaza.ready, from = clock;
  plaza.ready = (g) => (g.load ? others(g) : clock - from > 4000);
  const go = (seconds: number, along = 0, across = sideways) => {
    push.x = along * Math.sin(gate.turn) + across * Math.cos(gate.turn);
    push.z = -along * Math.cos(gate.turn) + across * Math.sin(gate.turn);
    for (let i = 0; i < seconds * 60 && !me.room; i++) { clock += 1000 / 60; plaza.move(1 / 60, 1); }
  };
  return { me, go, made, plaza };
}

const live = GATES.filter((g) => ['hungry-totem', 'broke-by-midnight', 'athens-racing'].includes(g.game));
it('has the gates that are live', () => expect(live).toHaveLength(3));

for (const gate of live) {
  it(`${gate.game}: whoever stops in the doorway gets in, wherever they stand in it`, () => {
    for (const aside of [-1.6, -0.8, 0, 0.8, 1.6]) {
      const { me, go, made } = arrive(gate, aside, -1.9);
      go(4.5);
      expect([aside, GATES[me.room - 1]?.game]).toEqual([aside, gate.game]);
      expect(made.length).toBeLessThan(2);
    }
  });

  it(`${gate.game}: whoever keeps walking while it loads gets in, also where the doorway lets them slide off`, () => {
    for (const aside of [-1.5, -0.8, 0, 0.8, 1.5]) for (const across of [-0.5, 0, 0.5]) {
      const { me, go } = arrive(gate, aside, -2.3);
      go(4.5, 1, across);
      expect([aside, across, GATES[me.room - 1]?.game]).toEqual([aside, across, gate.game]);
    }
  });

  it(`${gate.game}: a step back onto the pad still waits, walking away does not`, () => {
    const back = arrive(gate, 0, -2.2);
    back.go(0.1);
    back.go(0.35, -1);
    expect(throughGate(back.me.x, back.me.z)).toBeUndefined();
    back.go(4.5);
    expect(GATES[back.me.room - 1]?.game).toBe(gate.game);

    const away = arrive(gate, 0, -2.2);
    away.go(0.1);
    away.go(1.5, -1);
    away.go(6);
    expect(away.me.room).toBe(0);
    expect(away.plaza.waits).toBeUndefined();
  });
}

it('between two gates that are both near only the nearest gets ready, once', () => {
  const [casino, race] = [live[1], live[2]], [px, pz] = padOf(race);
  const spot = [...Array(40)].map((_, i) => [px - 4 + i / 10, pz]).find(([x, z]) => near(casino, x, z) && near(race, x, z))!;
  expect(spot).toBeDefined();
  const { me, go, made } = arrive(race, 0, -4);
  Object.assign(me, { x: spot[0], z: spot[1] });
  go(1);
  expect(made).toHaveLength(1);
});

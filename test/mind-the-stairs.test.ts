import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { along, broken, closePhysics, done, grip, LIMIT, rules, target } from '../src/games/mind-the-stairs/move';
import { FLIGHTS, height, PROPS, ROUTE, WALLS } from '../src/games/mind-the-stairs/course';
import { warmPhysics } from '../src/games/mind-the-stairs/physics';

beforeAll(warmPhysics);
afterEach(closePhysics);

function round(count: number) {
  const sim = rules.create();
  for (let i = 0; i < count; i++) expect(sim.join(`Mover ${i}`, i)).toBe(i);
  rules.start?.(sim);
  return sim;
}

describe('Mind the Stairs', () => {
  it('takes all three items down the same staircase in solo practice', () => {
    const sim = round(1), w = sim.world;
    expect(w.players[1].bot).toBe(true);
    while (!done(w)) {
      const s = w.state, next = target(s);
      sim.drive(0, { ...idleInput(), mx: next.x - s.x, mz: next.z - s.z });
      sim.step();
    }
    expect(w.state.delivered, JSON.stringify(w.state)).toBe(3);
    expect(w.clock).toBeLessThan(LIMIT);
    expect(sim.events.filter((event) => event === 'loaded')).toHaveLength(3);
  });

  it('gives eight movers distinct grips and their opposing pulls can turn the load', () => {
    const sim = round(8), { state, players } = sim.world;
    const grips = players.map(({ id }) => grip(state, id, players.length));
    expect(new Set(grips.map(({ x, z }) => `${x},${z}`)).size).toBe(8);
    expect(sim.join('Ninth', 0)).toBe(-1);
    const yaw = state.yaw;
    for (let i = 0; i < 80; i++) {
      sim.drive(0, { ...idleInput(), mx: 1 });
      sim.drive(1, { ...idleInput(), mx: -1 });
      sim.step();
    }
    expect(Math.abs(state.yaw - yaw)).toBeGreaterThan(0.2);
    expect(Math.hypot(state.x, state.z - ROUTE[0].z)).toBeLessThan(0.4);
  });

  it('carries clock, velocity and broken props through a host departure', () => {
    const first = round(2);
    first.world.state.broken = 1 << 3;
    for (let i = 0; i < 32; i++) {
      first.drive(1, { ...idleInput(), mz: -1 });
      first.step();
    }
    const snapshot = structuredClone(first.world);
    closePhysics();
    const second = rules.create(snapshot), oldZ = snapshot.state.z;
    second.leave(0);
    second.step();
    expect(snapshot.clock).toBeGreaterThan(first.world.clock);
    expect(snapshot.state.z).toBeLessThan(oldZ);
    expect(broken(snapshot.state)).toBe(1);
    expect(snapshot.players[0].here).toBe(false);
  });

  it('slides down either flight when the crew lets go', () => {
    for (const [x, z, sign] of [[0, -3.5, -1], [6, -3.5, 1]]) {
      closePhysics();
      const sim = round(2);
      Object.assign(sim.world.state, { x, z, yaw: Math.PI / 2 });
      for (let i = 0; i < 40; i++) sim.step();
      expect((sim.world.state.z - z) * sign).toBeGreaterThan(0.12);
    }
  });

  it('has level landings and no jump where two of its floors meet', () => {
    for (const { x, top, foot, from, to } of FLIGHTS) {
      const way = Math.sign(foot - top);
      expect([height(x, top - way * 0.3), height(x, foot + way * 0.3)]).toEqual([from, to]);
    }
    for (let i = 1; i < ROUTE.length; i++) for (let t = 0; t < 1; t += 0.01) {
      const [a, b] = [ROUTE[i - 1], ROUTE[i]], at = (k: number) => height(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k);
      expect(Math.abs(at(t + 0.01) - at(t))).toBeLessThan(0.12);
    }
  });

  it('keeps the treasures inside the walls and off the middle of the way', () => {
    for (const p of PROPS) {
      for (const w of WALLS) expect(Math.abs(p.x - w.x) > w.w / 2 + 0.2 || Math.abs(p.z - w.z) > w.d / 2 + 0.2, JSON.stringify(p)).toBe(true);
      for (const r of ROUTE) expect(Math.hypot(p.x - r.x, p.z - r.z)).toBeGreaterThan(1);
    }
  });

  it('heaves harder together than alone, and forgives a late friend', () => {
    const far = (second: number) => {
      closePhysics();
      const sim = round(2);
      for (let i = 0; i < 60; i++) {
        for (const id of [0, 1]) sim.drive(id, { ...idleInput(), mz: -1 });
        if (i === 10) sim.act(0, { k: 'heave' });
        if (i === second) sim.act(1, { k: 'heave' });
        sim.step();
      }
      return { z: sim.world.state.z, events: sim.events };
    };
    const never = far(-1), late = far(10 + 24), apart = far(10 + 45);
    expect(never.events).toEqual(['heave']);
    expect(late.events).toContain('together');
    expect(apart.events).not.toContain('together');
    expect(late.z).toBeLessThan(never.z - 0.1);
    expect(rules.valid?.({ k: 'heave' })).toBe(true);
    expect(rules.valid?.(undefined as never)).toBe(false);
  });

  it('points round the next corner and takes the load wherever it reaches the van', () => {
    const { state } = round(2).world;
    Object.assign(state, { x: 0, z: -7, route: 1 });
    expect(along(state, 3)).toEqual({ x: 2, z: -8 });
    expect(along(state, 999)).toMatchObject({ x: 12, z: -12 });
    closePhysics();
    const sim = round(2);
    Object.assign(sim.world.state, { x: 13.3, z: -11, route: 5 });
    for (let i = 0; i < 90; i++) {
      for (const id of [0, 1]) sim.drive(id, { ...idleInput(), mz: -1 });
      sim.step();
    }
    expect(sim.world.state.delivered).toBe(1);
  });

  it('lets nobody heave without a rest', () => {
    const sim = round(2);
    for (let i = 0; i < 30; i++) { sim.act(0, { k: 'heave' }); sim.step(); }
    expect(sim.events.filter((e) => e === 'heave')).toHaveLength(1);
  });

  it('sounds a piano chord on impact', () => {
    const sim = round(2);
    Object.assign(sim.world.state, { item: 1, x: -0.8, z: -4.15, yaw: Math.PI / 2 });
    for (let i = 0; i < 90; i++) {
      sim.drive(0, { ...idleInput(), mx: -1 });
      sim.drive(1, { ...idleInput(), mx: -1 });
      sim.step();
    }
    expect(sim.events).toContain('piano');
  });

  it('ends on the timer and reports damage from actual collisions', () => {
    const sim = round(2);
    Object.assign(sim.world.state, { x: PROPS[1].x + 1.1, z: PROPS[1].z, yaw: Math.PI / 2 });
    for (let i = 0; i < 90; i++) {
      sim.drive(0, { ...idleInput(), mx: -1 });
      sim.drive(1, { ...idleInput(), mx: -1 });
      sim.step();
    }
    expect(sim.events).toContain('break');
    expect(broken(sim.world.state)).toBe(1);
    while (!done(sim.world)) sim.step();
    expect(sim.world.clock).toBe(LIMIT);
    expect(sim.world.state.delivered).toBe(0);
  });
});

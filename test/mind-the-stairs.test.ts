import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { broken, closePhysics, done, grip, LIMIT, rules, target } from '../src/games/mind-the-stairs/move';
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
    expect(Math.hypot(state.x, state.z)).toBeLessThan(0.2);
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
    for (const [x, z, sign] of [[0, -4, -1], [6, -3, 1]]) {
      closePhysics();
      const sim = round(2);
      Object.assign(sim.world.state, { x, z, yaw: Math.PI / 2 });
      for (let i = 0; i < 40; i++) sim.step();
      expect((sim.world.state.z - z) * sign).toBeGreaterThan(0.12);
    }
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
    Object.assign(sim.world.state, { x: -0.8, z: -4.15, yaw: Math.PI / 2 });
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

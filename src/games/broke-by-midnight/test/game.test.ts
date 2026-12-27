import { describe, expect, it } from 'vitest';
import { RED } from '../games/roulette/rules';
import { at, goTo, started } from './helpers';
import { idleInput } from '../../party/types';
import { move } from '../sim/move';
import { BOXES, HALF_X, HALF_Z, PLACES } from '../sim/room';

describe('floor', () => {
  it('nobody sits inside furniture, and every seat can be walked to', () => {
    for (const place of PLACES) for (const s of place.seats) {
      const inside = BOXES.some((b) => Math.abs(s.x - b.x) < b.w / 2 && Math.abs(s.z - b.z) < b.d / 2);
      expect(inside, place.name).toBe(false);
      expect(Math.abs(s.x) < HALF_X && Math.abs(s.z) < HALF_Z).toBe(true);
    }
  });
  it('walls and tables stop you', () => {
    const p = { x: 0, y: 0, z: 1.5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 };
    for (let i = 0; i < 600; i++) move(p, { ...idleInput(), mx: -1 }, false, 1);
    expect(p.x).toBeGreaterThan(-8.2 + 2);
    for (let i = 0; i < 600; i++) move(p, { ...idleInput(), mz: 1 }, false, 1);
    expect(p.z).toBeLessThan(HALF_Z);
  });
});

describe('game', () => {
  it('a shove takes you off your stool but leaves your bet', () => {
    const g = started(1, 2);
    goTo(g, 0, at('slots'));
    g.act(0, { k: 'bet', amt: 10, pick: 0 });
    const [a, b] = g.world.players;
    Object.assign(b, { x: a.x + 1, z: a.z, yaw: -Math.PI / 2 });
    g.act(1, { k: 'shove' });
    expect(a.at).toBe(-1);
    expect(a.down).toBeGreaterThan(g.world.clock);
    expect(g.world.tables[at('slots')].bets).toHaveLength(1);
  });
  it('does not give a departed player’s unsettled position to a newcomer', () => {
    const g = started(7, 8);
    const s = at('roulette');
    goTo(g, 3, s);
    g.act(3, { k: 'bet', amt: 5, pick: RED });
    g.leave(3);
    const newcomer = g.join('New', 0);
    expect(newcomer).toBe(-1);
    expect(g.world.players).toHaveLength(8);
    expect(g.world.tables[s].bets[0].p).toBe(3);
    expect(g.world.players[3].name).toBe('P3');
  });

  it('a leaver keeps the place', () => {
    const g = started(1, 8);
    expect(g.join('late', 0)).toBe(-1);
    g.leave(3);
    expect(g.back(3)).toBe(true);
    g.leave(3);
    expect(g.join('late', 0)).toBe(3);
  });
});

it('leaves eight friends room to arrive, in exactly the looks they chose', () => {
  const g = started(3, 8);
  const places = g.world.players.map((p) => [p.x, p.z].join());
  expect(new Set(places).size).toBe(8);
  g.leave(1);
  g.leave(6);
  expect(g.join('New', 12)).toBe(1);
  expect(g.join('Twin', 12)).toBe(6);
  expect(g.world.players.map((p) => p.look)).toEqual([0, 12, 2, 3, 4, 5, 12, 7]);
});

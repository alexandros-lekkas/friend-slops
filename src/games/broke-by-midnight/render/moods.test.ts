import { describe, expect, it } from 'vitest';
import { NAMES, REST } from '../../../render/expression';
import { FEELINGS, Feeling } from '../people/feelings';
import { PLACES } from '../sim/room';
import { freshWorld, type Player, type World } from '../sim/world';
import { gaze, mood, stirs } from './moods';

const world = (n = 3): World => {
  const w = freshWorld();
  w.phase = 'day'; w.day = 1; w.clock = 10;
  w.players = Array.from({ length: n }, (_, id) => ({ id, here: true, cash: 1000, owes: 0, at: -1, down: 0, look: id, x: id, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0 }) as unknown as Player);
  return w;
};
const net = (p: number, s: number, stake: number, pay: number) => ({ k: 'net' as const, p, s, stake, pay });

describe('moods', () => {
  it('are calm unless a lot of money is on the table', () => {
    const w = world();
    expect(mood(w, 0)).toBe('calm');
    w.players[0].at = 0;
    w.tables[0].phase = 'run';
    w.tables[0].bets = [{ p: 0, amt: 20, pick: 0 }];
    expect(mood(w, 0)).toBe('calm');
    w.tables[0].bets[0].amt = 200;
    expect(mood(w, 0)).toBe('tense');
    w.tables[0].bets[0].amt = 900;
    expect(mood(w, 0)).toBe('dread');
    expect(mood(w, 1)).toBe('calm');
    w.tables[0].bets[0].pay = 0;
    expect(mood(w, 0)).toBe('calm');
  });
  it('small losses leave no mark, large ones shake the table', () => {
    const w = world();
    w.players[1].at = 4;
    expect(stirs(net(0, 4, 20, 0), w)).toEqual([]);
    expect(stirs(net(0, 4, 150, 0), w)).toEqual([[0, 'sulk', 2]]);
    expect(stirs(net(0, 4, 500, 0), w)).toEqual([[0, 'dread', 1.8], [1, 'shock', 1]]);
    expect(stirs(net(0, 4, 50, 100), w)[0][1]).toBe('joy');
    expect(stirs(net(0, 4, 50, 500), w)[0][1]).toBe('glee');
  });
  it('a shove that misses pleases nobody', () => {
    const w = world();
    expect(stirs({ k: 'shove', p: 0, hit: -1 }, w)).toEqual([]);
    expect(stirs({ k: 'shove', p: 0, hit: 2 }, w).map(([p, f]) => [p, f])).toEqual([[2, 'shock'], [0, 'smug']]);
  });
  it('eyes go to whoever talks, and to the game while it runs', () => {
    const w = world();
    const at = { x: NaN, set(x: number) { this.x = x; } };
    expect(gaze(w, w.players, 0, new Set([2]), at)).toBe(true);
    expect(at.x).toBe(2);
    w.players[0].at = 0;
    w.tables[0].phase = 'run';
    gaze(w, w.players, 0, new Set([2]), at);
    expect(at.x).toBe(PLACES[0].look[0]);
  });
});

describe('a face', () => {
  const live = (f: Feeling, seconds: number, from: number, senses: Partial<Parameters<Feeling['update']>[2]> = {}) => {
    let most = { ...REST };
    for (let t = 0; t < seconds; t += 1 / 60) { const l = f.update(1 / 60, from + t, { mood: 'calm', loud: 0, ...senses }); most = Object.fromEntries(NAMES.map((n) => [n, Math.max(most[n], l[n])])) as typeof most; }
    return most;
  };
  it('has no mouth at rest, and still blinks', () => {
    const most = live(new Feeling(3), 12, 0);
    expect(most.mouth).toBe(0);
    expect(most.teeth).toBe(0);
    expect(most.lid).toBeGreaterThan(0.95);
  });
  it('goes back to rest after a feeling', () => {
    const f = new Feeling(5);
    f.feel('glee', 1);
    expect(live(f, 0.8, 0).mouth).toBeGreaterThan(0.2);
    expect(f.name).toBe('glee');
    live(f, 2, 0.8);
    expect(f.name).toBe('calm');
    for (const n of ['mouth', 'arch', 'teeth', 'up', 'down'] as const) expect(f.now[n]).toBe(0);
  });
  it('opens the mouth only as far as it is loud, whatever is felt', () => {
    for (const mood of Object.keys(FEELINGS) as (keyof typeof FEELINGS)[]) {
      const quiet = live(new Feeling(1), 1, 0, { mood, loud: 0.2 }).down, loud = live(new Feeling(1), 1, 0, { mood, loud: 1 }).down;
      expect(quiet).toBeGreaterThan(0.03);
      expect(loud).toBeGreaterThan(quiet);
    }
  });
});

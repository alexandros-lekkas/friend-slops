import { describe, expect, it } from 'vitest';
import { BIG, BIG_WORTH, caught, honey, landing, LICK, ROAR, ROUND, winner } from '../src/games/honey-hush/rules';
import { idleInput, type Input } from '../src/games/party/types';
import { makeRng } from '../src/sim/exact';
import { sameLuck } from './play';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';

sameLuck();
const setup = (friends = 2) => { const g = honey.create(); for (let i = 0; i < friends; i++) g.join(`Friend ${i}`, i); g.world.clock = 1; return g; };
type Party = ReturnType<typeof setup>;
const ticks = (g: Party, n: number, keys: Partial<Input>[] = []) => {
  for (let i = 0; i < n; i++) { for (const p of g.world.players) if (!p.bot) g.drive(p.id, { ...idleInput(), ...keys[p.id] }); g.step(); }
};
const watch = (g: Party) => Object.assign(g.world.state, { phase: 'watch', since: g.world.clock - 1, until: g.world.clock + 5 });
const put = (g: Party, id: number, x: number, z: number) => Object.assign(g.world.players[id], { x, z, vx: 0, vz: 0 });

describe('Honey Hush', () => {
  it('fills the arms with three jars and counts them only at home', () => {
    const g = setup(), bag = g.world.state.pockets[0];
    put(g, 0, -3.2, -4.4); ticks(g, 100);
    expect(bag.honey).toBe(3); expect(bag.bank).toBe(0);
    put(g, 0, -3.2, 4.5); ticks(g, 1);
    expect(bag.bank).toBe(3); expect(bag.honey).toBe(0); expect(winner(g.world)).toBe(0);
  });
  it('has one big pot, which is slow to carry and comes back', () => {
    const g = setup(), bag = g.world.state.pockets[0];
    g.world.state.until = 30;
    put(g, 0, BIG.x, BIG.z); ticks(g, 60); expect(bag.big).toBe(true);
    put(g, 0, 3, 0); ticks(g, 40, [{ mz: 1, sprint: true }]);
    expect(g.world.players[0].vz).toBeLessThan(3.6);
    put(g, 1, BIG.x, BIG.z); ticks(g, 60); expect(g.world.state.pockets[1].big).toBe(false);
    put(g, 0, 3, 4.5); ticks(g, 1); expect(bag.bank).toBe(BIG_WORTH);
    ticks(g, 60 * 7 + 5); expect(g.world.state.pockets[1].big).toBe(true);
  });
  it('warns, spares whoever stands still, and takes the honey of whoever moves', () => {
    const g = setup(), p = g.world.players[0], bag = g.world.state.pockets[0];
    put(g, 0, -1, 0); put(g, 1, 3, 0);
    ticks(g, 60 * 5 + 1); expect(g.world.state.phase).toBe('stir');
    ticks(g, 76); expect(g.world.state.phase).toBe('watch');
    ticks(g, 40); expect(caught(g.world, 0)).toBe(false);
    bag.honey = 3; ticks(g, 8, [{ mx: 1 }]);
    expect(caught(g.world, 0)).toBe(true); expect(bag.honey).toBe(0); expect(caught(g.world, 1)).toBe(false);
    ticks(g, 60 * LICK.up); expect(p.y).toBeGreaterThan(1.9); expect(p.z).toBeLessThan(-3);
    ticks(g, 60 * LICK.out); expect(caught(g.world, 0)).toBe(false);
    expect(p.y).toBe(0); expect(p.z).toBeCloseTo(landing(0, g.world.state.luck).z); expect(p.grounded).toBe(true);
    ticks(g, 20, [{ mx: 1 }]); expect(p.x).toBeGreaterThan(landing(0, g.world.state.luck).x + 0.5);
  });
  it('has two paws and roars at the third', () => {
    const g = setup(3); watch(g);
    for (let i = 0; i < 3; i++) put(g, i, i * 1.5 - 2, 1);
    ticks(g, 8, [{ mx: 1 }, { mx: 1 }, { mx: 1 }]);
    expect(g.world.state.pockets.map((b) => b.paw).sort()).toEqual([-1, 0, 1]);
    ticks(g, 60 * ROAR.land + 10); expect(g.world.players.every((p) => p.here)).toBe(true);
  });
  it('feeds a friend to the bear with a shove, and steals their jar with one', () => {
    const g = setup(), [a, b] = g.world.state.pockets;
    put(g, 0, 0, 1); put(g, 1, 1.2, 1); b.honey = 2;
    g.act(0, { k: 'shove' }); expect(b.honey).toBe(1); expect(g.world.state.drops).toHaveLength(1);
    ticks(g, 30); put(g, 0, 0.7, 1); ticks(g, 2); expect(a.honey).toBe(1); expect(g.world.state.drops).toHaveLength(0);
    a.rest = 0; put(g, 0, 0, 1); put(g, 1, 1.2, 1); watch(g);
    g.act(0, { k: 'shove' }); ticks(g, 6);
    expect(caught(g.world, 1)).toBe(true); expect(caught(g.world, 0)).toBe(false);
  });
  it('lets whoever shoves thin air stumble before its eyes, once per rest', () => {
    const g = setup(); put(g, 0, 0, 1); put(g, 1, 5, 1); watch(g);
    g.act(0, { k: 'shove' }); ticks(g, 6); expect(caught(g.world, 0)).toBe(true);
    const h = setup(); put(h, 0, 0, 1); put(h, 1, 1, 1);
    h.act(0, { k: 'shove' }); put(h, 1, 1, 1); h.world.state.pockets[1].bump = -10;
    h.act(0, { k: 'shove' }); expect(h.world.state.pockets[1].bump).toBe(-10);
    expect(honey.valid!(null as never)).toBe(false); expect(honey.valid!({ k: 'bad' } as never)).toBe(false);
  });
  it('sleeps less when somebody runs', () => {
    const [quiet, loud] = [setup(), setup()];
    for (const g of [quiet, loud]) put(g, 0, -5, 0);
    ticks(quiet, 90, [{ mx: 1 }]); ticks(loud, 90, [{ mx: 1, sprint: true }]);
    expect(loud.world.state.until).toBeLessThan(quiet.world.state.until - 0.5);
  });
  it('leaves friends at home and friends who left alone', () => {
    const g = setup(); g.leave(0); put(g, 1, 0, 5); watch(g);
    g.act(0, { k: 'shove' }); expect(g.world.state.pockets[1].bump).toBe(-10);
    ticks(g, 30, [{}, { mx: 1 }]); expect(caught(g.world, 1)).toBe(false);
  });
  it('goes on exactly the same with another host, in the middle of a lick', () => {
    const g = setup(); put(g, 0, 0, 1); watch(g); ticks(g, 30, [{ mx: 1 }]);
    expect(caught(g.world, 0)).toBe(true);
    const next = honey.load!(JSON.parse(JSON.stringify(g.world)), undefined);
    ticks(g, 260); ticks(next, 260); expect(next.world).toEqual(g.world);
  });
  it('plays whole rounds with bots: honey comes home, and somebody is caught', () => {
    let busted = 0, shoves = 0;
    for (let round = 0; round < 5; round++) {
      const g = honey.create(); g.join('Friend', 0); honey.start!(g);
      for (let i = 0; i <= ROUND * 60; i++) { ticks(g, 1); for (const e of g.events.splice(0)) { busted += +(e.k === 'grab' || e.k === 'roar'); shoves += +(e.k === 'shove'); } }
      expect(honey.over(g.world)).toBe(true); expect(g.world.players).toHaveLength(4);
      expect(Math.min(...g.world.state.pockets.slice(1).map((p) => p.bank))).toBeGreaterThan(3);
    }
    expect(busted).toBeGreaterThan(5); expect(shoves).toBeGreaterThan(10);
  });
  it('starts everybody as near to the cave, and draws the places anew every round', () => {
    const seen = Array.from({ length: 8 }, () => new Set<number>());
    for (let round = 0; round < 40; round++) {
      const { players } = setup(8).world;
      expect(new Set(players.map((p) => p.x)).size).toBe(8); expect(new Set(players.map((p) => p.z)).size).toBe(1);
      for (const p of players) seen[p.id].add(p.x);
    }
    expect(seen.map((places) => places.size)).toEqual(Array(8).fill(4));
  });
  it('lets every seat win some rounds, whoever joined first', () => {
    const wins = [0, 0, 0, 0], sums = [0, 0, 0, 0], rng = makeRng(7);
    for (let round = 0; round < 40; round++) {
      const g = honey.create(); g.join('Friend', round); honey.start!(g);
      for (const p of g.world.players) { p.bot = true; p.x += rng() * 0.3 - 0.15; p.z += rng() * 0.3 - 0.15; }
      while (!honey.over(g.world)) { g.step(); g.events.length = 0; }
      const best = winner(g.world);
      if (typeof best === 'number') wins[best]++;
      g.world.state.pockets.forEach((b, i) => { sums[i] += b.bank; });
    }
    expect(Math.min(...wins), `wins by seat ${wins}`).toBeGreaterThan(3);
    expect(Math.max(...sums) / Math.min(...sums), `jars by seat ${sums}`).toBeLessThan(1.35);
  });
  it('carries eight friends, a guest’s shove, the catch and the scores over the line', () => {
    const messages = new Map<string, Snap>();
    const host = new HostSession(honey, 0, (peer, snap) => messages.set(peer, snap));
    for (let i = 0; i < 8; i++) { host.game.join(`Friend ${i}`, i); if (i) host.add(`peer${i}`, i); }
    honey.start!(host.game);
    const advance = () => { for (let i = 0; i < 3; i++) host.tick(idleInput()); };
    advance();
    const guest = new GuestSession(honey, 7, messages.get('peer7')!, (m) => {
      if (m.t === 'act') host.actFrom('peer7', m.a); else host.receive('peer7', m.keys);
    });
    expect(guest.world.players.every((p) => !p.bot)).toBe(true);
    Object.assign(host.world.players[6], { x: 0, z: 1 }); Object.assign(host.world.players[7], { x: 1, z: 1 });
    Object.assign(host.world.state, { phase: 'watch', since: -1, until: 10 });
    guest.act({ k: 'shove' }); for (let i = 0; i < 4; i++) { advance(); guest.receive(messages.get('peer7')!); }
    expect(caught(guest.world, 6)).toBe(true); expect(guest.take().some((e) => e.k === 'grab')).toBe(true);
    // And when it is the guest who moves, their own screen lifts them as well.
    Object.assign(host.world.players[7], { vx: 3 }); advance(); guest.receive(messages.get('peer7')!);
    expect(caught(guest.world, 7)).toBe(true);
    host.world.state.pockets[7].bank = 5; host.world.clock = ROUND; advance(); guest.receive(messages.get('peer7')!);
    expect(guest.finished).toBe(true); expect(winner(guest.world)).toBe(7);
  });
});

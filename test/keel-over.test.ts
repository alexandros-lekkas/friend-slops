import { expect, it } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { age, beam, BREAKS, GO, KEEL, keel, LAST, SEA } from '../src/games/keel-over/rules';
import { idleInput } from '../src/games/party/types';

function sail(friends = 2) {
  const game = keel.create();
  for (let i = 0; i < friends; i++) game.join('ABC'[i], i);
  return game;
}
type Game = ReturnType<typeof sail>;
/** Runs until then, with everybody still unless `keys` says otherwise. */
function until(game: Game, done: () => boolean, keys: (id: number) => object = () => ({}), most = 3600) {
  for (let i = 0; i < most && !done(); i++) {
    game.world.players.forEach(p => { if (!p.bot) game.drive(p.id, { ...idleInput(p.yaw), ...keys(p.id) }); });
    game.step();
  }
  expect(done()).toBe(true);
}
const put = (game: Game, id: number, x: number, z: number, yaw = 0) => Object.assign(game.world.players[id], { x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw, grounded: true });
const dunk = (game: Game, id: number) => {
  put(game, id, 5.4, 0);
  until(game, () => game.world.state.wet[id]);
};

it('leans toward the load, moves its cargo and resumes identically after transfer', () => {
  const game = sail(), w = game.world;
  w.players.forEach(p => { p.x = 3; });
  for (let i = 0; i < 100; i++) game.step();
  expect(w.state.heelX).toBeGreaterThan(0.12);
  expect(w.state.barrels[0].vx).toBeGreaterThan(0);
  const other = keel.load!(structuredClone(w), undefined);
  game.step(); other.step();
  expect(other.world).toEqual(w);
  const local = { ...w.players[0] }, input = { ...idleInput(), mz: 1 };
  keel.predict(local, w.players[0], input, w.clock, w);
  game.drive(0, input);
  expect(local).toEqual(w.players[0]);
});
it('gives a newcomer who stands still time to look around before anybody shoves', () => {
  for (const look of [0, 1, 2, 5, 9]) {
    const game = keel.create(); game.join('A', look); keel.start!(game);
    const w = game.world;
    expect(w.players).toHaveLength(4);
    until(game, () => w.state.wet[0]);
    expect(age(w)).toBeGreaterThan(6);
    expect(w.state.rest).toBe(0);
  }
});
it('shoves nobody before the whistle, once each cooldown after it, and a running shove throws further', () => {
  const game = sail(), w = game.world, speeds: number[] = [];
  w.state.round = 2;
  game.act(0, { k: 'shove' });
  expect(w.state.wind[0]).toBe(-1);
  until(game, () => age(w) > GO);
  for (const vx of [0, 7]) {
    game.step();
    put(game, 0, -1, 0, Math.PI / 2); put(game, 1, 0.4, 0);
    w.state.ready[0] = w.state.thrown[1] = 0;
    game.act(0, { k: 'shove' }); game.act(0, { k: 'shove' });
    const swings = w.players[0].swings;
    for (let i = 0; i < 12 && w.state.thrown[1] < w.clock; i++) { Object.assign(w.players[0], { x: -1, vx }); game.step(); }
    expect(w.players[0].swings).toBe(swings);
    speeds.push(w.players[1].vx);
    expect(w.state.by[1]).toBe(0);
  }
  expect(speeds[0]).toBeGreaterThan(4);
  expect(speeds[1]).toBeGreaterThan(speeds[0] + 3);
});
it('lets a swimmer climb back, dripping and safe, unless a boot is in the way', () => {
  const game = sail(3), w = game.world, s = w.state;
  until(game, () => age(w) > GO);
  dunk(game, 1);
  until(game, () => s.climb[1] > 0.5, id => id === 1 ? { mx: -1 } : {});
  put(game, 0, 4.4, w.players[1].z, Math.PI / 2); s.ready[0] = 0;
  game.act(0, { k: 'shove' });
  until(game, () => s.climb[1] === 0, id => id === 1 ? { mx: -1 } : {});
  expect(s.wet[1]).toBe(true);
  put(game, 0, -2, 0);
  until(game, () => !s.wet[1], id => id === 1 ? { mx: -1 } : {});
  put(game, 1, 1, 0); put(game, 0, 0, 0, Math.PI / 2); s.ready[0] = 0;
  game.act(0, { k: 'shove' });
  for (let i = 0; i < 15; i++) game.step();
  expect(s.thrown[1]).toBeLessThan(w.clock);
});
it('lets a swimmer pull an ankle, or rock the raft when none is near', () => {
  const game = sail(3), w = game.world, s = w.state;
  until(game, () => age(w) > GO);
  dunk(game, 0);
  put(game, 1, -3, 0); s.ready[0] = 0;
  const before = s.rateX;
  game.act(0, { k: 'shove' });
  expect(s.rateX).toBeGreaterThan(before + 0.5);
  put(game, 1, 4.8, w.players[0].z); w.players[1].y = -s.heelX * 4.8; s.ready[0] = 0;
  game.act(0, { k: 'shove' });
  expect(s.by[1]).toBe(0);
  until(game, () => s.wet[1]);
});
it('breaks up, takes nobody back after the last call and always ends', () => {
  const game = sail(3), w = game.world, s = w.state, wide = beam(w);
  dunk(game, 0);
  s.since = w.clock - LAST + 0.05; s.fell[0] = w.clock;
  put(game, 1, 0, -1); put(game, 2, 0, 1);
  until(game, () => s.broken === 1);
  until(game, () => age(w) > BREAKS[1] + 0.1, id => id === 0 ? { mx: -1 } : {});
  expect(beam(w)).toBeLessThan(wide - 2);
  expect(s.wet[0]).toBe(true);
  until(game, () => !!s.rest);
  expect(age(w)).toBeGreaterThan(KEEL);
  expect(age(w)).toBeLessThan(KEEL + 6);
  expect(s.victor).toBeGreaterThan(0);
  expect(s.wins[s.victor]).toBe(1);
  until(game, () => s.round === 2);
  expect(s.last).toBeGreaterThan(0);
  expect(w.players[0].y).toBeGreaterThan(SEA);
});
it('finishes a whole match in one to four minutes with one human and three bots', () => {
  const game = keel.create(); game.join('A', 0); keel.start!(game);
  until(game, () => keel.over(game.world), undefined, 15000);
  expect(game.world.clock).toBeGreaterThan(55);
  expect(game.world.clock).toBeLessThan(240);
  expect(Math.max(...game.world.state.wins)).toBeGreaterThan(0);
});
it('goes on with one survivor when a friend leaves', () => {
  const game = sail(), w = game.world;
  game.step(); game.leave(1); game.step();
  expect(w.state.victor).toBe(0);
});
it('sends the same tilted deck and cargo to a guest who can jump from its low edge', () => {
  const packets: Snap[] = [];
  const host = new HostSession(keel, 0, (_, packet) => packets.push(structuredClone(packet)), sail());
  host.add('guest', 1);
  for (const p of host.world.players) p.x = 2.5;
  for (let i = 0; i < 90; i++) host.tick(idleInput());
  const guest = new GuestSession(keel, 1, packets.shift()!, () => {});
  for (const packet of packets) guest.receive(packet);
  expect(guest.last.state).toEqual(host.world.state);
  const p = guest.world.players[1];
  expect(p.y).toBeLessThan(-0.15);
  guest.tick({ ...idleInput(), jump: true }); guest.frame(1);
  expect(guest.poses[1].vy).toBeGreaterThan(7);
  expect(guest.poses[1].y).toBeGreaterThan(p.y);
});
it.each([0, 1, 2])('brings surprise %i and another one later', look => {
  const game = sail(), w = game.world, s = w.state;
  w.players[0].look = look;
  until(game, () => s.surprise >= 0);
  expect(age(w)).toBeCloseTo(9, 1);
  expect(s.surprise).toBe((look + 2) % 3);
  until(game, () => s.surpriseAt > s.since + 10);
  expect(s.surprise).toBe(look % 3);
});

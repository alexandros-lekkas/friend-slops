import { expect, it } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { keel } from '../src/games/keel-over/rules';
import { idleInput } from '../src/games/party/types';

function pair() {
  const game = keel.create();
  game.join('A', 0); game.join('B', 1);
  return game;
}
it('leans toward the load, moves its cargo and resumes identically after transfer', () => {
  const game = pair(), w = game.world;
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
it('shoves once per cooldown, awards the last dry seat and ends at two wins', () => {
  const game = pair(), w = game.world;
  for (let round = 1; round <= 2; round++) {
    Object.assign(w.players[0], { x: 4, z: 0, yaw: Math.PI / 2 });
    Object.assign(w.players[1], { x: 5.2, z: 0 });
    game.act(0, { k: 'shove' }); game.act(0, { k: 'shove' });
    expect(w.players[1].vx).toBe(0);
    for (let i = 0; i < 10; i++) game.step();
    expect(w.players[1].vx).toBeCloseTo(11);
    expect(w.players[1].vy).toBeGreaterThan(6);
    expect(w.players[0].swings).toBe(round);
    for (let i = 0; i < 75; i++) { game.drive(1, idleInput()); game.step(); }
    expect(w.state.wet[1]).toBe(true);
    expect(w.state.wins[0]).toBe(round);
    while (!w.state.done && w.state.round === round) game.step();
  }
  expect(keel.over(w)).toBe(true);
});
it('can finish a whole match with one human and three bots', () => {
  const game = keel.create();
  game.join('A', 0); keel.start!(game);
  for (let i = 0; i < 13000 && !keel.over(game.world); i++) { game.drive(0, idleInput()); game.step(); }
  expect(keel.over(game.world)).toBe(true);
  expect(game.world.players).toHaveLength(4);
});

it('sends the same tilted deck and cargo to a guest who can jump from its low edge', () => {
  const packets: Snap[] = [];
  const host = new HostSession(keel, 0, (_, packet) => packets.push(structuredClone(packet)), pair());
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

it('gives one edge recovery per round and lets swimmers rock on cooldown', () => {
  const game = pair(), w = game.world, p = w.players[0];
  game.join('C', 2);
  p.x = 5.3; game.step();
  expect(w.state.grip[0]).toBeGreaterThan(w.clock);
  for (let i = 0; i < 44; i++) { game.drive(0, idleInput()); game.step(); }
  expect(Math.abs(p.x)).toBeLessThan(4.5);
  p.x = 5.3;
  for (let i = 0; i < 90; i++) { game.drive(0, idleInput()); game.step(); }
  expect(w.state.wet[0]).toBe(true);
  const initial = w.state.rateX;
  game.act(0, { k: 'shove' });
  expect(w.state.rateX).toBeGreaterThan(initial + 0.5);
  const rocked = w.state.rateX;
  game.act(0, { k: 'shove' });
  expect(w.state.rateX).toBe(rocked);
});
it.each([0, 1, 2, 3])('runs surprise %i once and caps a round at forty seconds', look => {
  const game = pair(), w = game.world;
  w.players[0].look = look;
  for (let i = 0; i < 2410 && !w.state.rest; i++) game.step();
  expect(w.state.surprise).toBe(look);
  expect(w.state.surpriseAt).toBeCloseTo(3, 1);
  expect(w.state.rest).toBeGreaterThan(w.clock);
  expect(w.clock).toBeLessThan(40.02);
});

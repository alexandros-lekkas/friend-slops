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
    expect(w.players[1].vx).toBeCloseTo(11);
    expect(w.players[0].swings).toBe(round);
    game.drive(1, idleInput()); game.step();
    expect(w.state.wet[1]).toBe(true);
    expect(w.state.wins[0]).toBe(round);
    for (let i = 0; i < 151; i++) game.step();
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

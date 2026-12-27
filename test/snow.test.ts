import { expect, it } from 'vitest';
import { bases, duration, radius, snow } from '../src/games/snow/rules';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

function rink() {
  const game = snow.create();
  ['Kit', 'Lou', 'Max', 'Nat'].forEach((name, id) => game.join(name, id));
  return game;
}

it('returns a stolen hat when the carrier freezes, and a thrown snowball frees a friend', () => {
  const game = rink(), { players: [kit, lou, max], state } = game.world;
  Object.assign(kit, bases[1]);
  game.step();
  expect(state.owner[1]).toBe(kit.id);
  Object.assign(kit, { x: 0, z: 3 });
  Object.assign(lou, { x: 0, z: 0, yaw: 0 });
  Object.assign(max, { x: 4, z: 3, yaw: -Math.PI / 2 });
  for (let hit = 1; hit <= 3; hit++) {
    game.act(lou.id, { k: 'throw' });
    for (let i = 0; i < 37; i++) game.step();
    expect(state.coats[kit.id].hits).toBe(hit);
  }
  expect(state.owner).toEqual([-1, -1]);
  expect(state.coats[kit.id].ice).toEqual({ x: 0, z: 3 });
  game.drive(kit.id, { ...idleInput(), mx: 1, jump: true });
  expect(kit).toMatchObject({ x: 0, z: 3, y: 0 });
  game.act(max.id, { k: 'throw' });
  for (let i = 0; i < 16; i++) game.step();
  expect(game.events).toContain('free');
  expect(state.coats[kit.id]).toMatchObject({ hits: 0, ice: undefined });
});

it('scores by bringing the hat home, even with both hats in play', () => {
  const game = rink(), { players: [kit, lou], state } = game.world;
  Object.assign(kit, bases[1]);
  Object.assign(lou, bases[0]);
  game.step();
  expect(state.owner).toEqual([lou.id, kit.id]);
  Object.assign(kit, bases[0]);
  game.step();
  expect(state.score).toEqual([1, 0]);
  expect(state.owner).toEqual([lou.id, -1]);
  game.leave(lou.id);
  game.step();
  expect(state.owner).toEqual([-1, -1]);
});

it('packs and erodes a wall, and grows a rolling ball that can smash it', () => {
  const game = rink(), { players: [kit, lou, max, nat], state } = game.world;
  Object.assign(kit, { x: 0, z: 0, yaw: 0 });
  Object.assign(lou, { x: 0, z: 5, yaw: Math.PI });
  Object.assign(max, { x: 8, z: 9 });
  Object.assign(nat, { x: -8, z: -9 });
  game.act(kit.id, { k: 'wall' });
  expect(state.walls.map(b => b.hp)).toEqual([3, 3, 3]);
  game.act(lou.id, { k: 'throw' });
  for (let i = 0; i < 36; i++) game.step();
  expect(state.walls.map(b => b.hp)).toEqual([3, 2, 3]);
  game.act(lou.id, { k: 'roll' });
  for (let i = 0; i < 12; i++) game.step();
  expect(radius(state.shots[0])).toBeGreaterThan(0.38);
  for (let i = 0; i < 24; i++) game.step();
  expect(state.walls.map(b => b.hp)).toEqual([3, 3]);
  for (let i = 0; i < 720; i++) game.step();
  expect(state.walls).toHaveLength(0);
});

it('sends a guest wall and hat state, then keeps playing from the last snapshot', () => {
  const snaps: Snap[] = [];
  const host = new HostSession(snow, 0, (_, snap) => snaps.push(structuredClone(snap)));
  host.game.join('Kit', 0);
  host.add('b', host.game.join('Lou', 1));
  Object.assign(host.world.players[1], bases[0]);
  host.tick(idleInput());
  host.actFrom('b', { k: 'wall' });
  host.act({ k: 'wall' });
  for (let i = 0; i < 6; i++) host.tick(idleInput());
  const guest = new GuestSession(snow, 1, snaps[0], () => {});
  snaps.slice(1).forEach(snap => guest.receive(snap));
  expect(guest.world.state.owner[0]).toBe(1);
  expect(guest.world.state.walls.length).toBeGreaterThan(0);

  const taken = snow.load!(structuredClone(guest.world), []);
  taken.leave(0);
  const { clock } = taken.world;
  Object.assign(taken.world.players[1], bases[1]);
  taken.step();
  expect(taken.world.clock).toBeGreaterThan(clock);
  expect(taken.world.state.score).toEqual([0, 1]);
});

it('fills a solo match with bots, scores, and ends by the round clock', () => {
  const game = snow.create();
  game.join('Kit', 0);
  snow.start!(game);
  expect(game.world.players.filter(p => p.bot)).toHaveLength(5);
  for (let i = 0; i < 5401 && !snow.over(game.world); i++) game.step();
  expect(game.world.clock).toBeCloseTo(duration, 1);
  expect(snow.over(game.world)).toBe(true);
  expect(game.world.state.score.some(n => n > 0)).toBe(true);
});

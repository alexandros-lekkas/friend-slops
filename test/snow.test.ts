import { expect, it } from 'vitest';
import { LONG } from './play';
import { bases, duration, FIRE, onPond, PONDS, radius, snow, spot } from '../src/games/snow/rules';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';

/** Kit and Max are red, Lou and Nat green. No forts, so that nothing is in the way. */
function rink() {
  const game = snow.create();
  ['Kit', 'Lou', 'Max', 'Nat'].forEach((name, id) => game.join(name, id));
  game.world.state.walls = [];
  [[8, 9], [-8, -9], [8, 12], [-8, -12]].forEach(([x, z], id) => Object.assign(game.world.players[id], { x, z }));
  const run = (ticks: number) => { for (let i = 0; i < ticks; i++) game.step(); };
  const heard = () => game.events.map(e => e.k);
  return { game, run, heard, players: game.world.players, state: game.world.state };
}

it('makes a snowman of whoever is hit three times. The hat falls off, and a thrown snowball frees a friend', () => {
  const { game, run, heard, players: [kit, lou, max], state } = rink();
  Object.assign(kit, bases[1]);
  run(1);
  expect(state.hats[1].by).toBe(kit.id);
  Object.assign(kit, { x: 5, z: 9 });
  Object.assign(lou, { x: 5, z: 6, yaw: 0 });
  for (let hit = 1; hit <= 3; hit++) {
    game.act(lou.id, { k: 'throw' });
    Object.assign(kit, { x: 5, z: 9, vx: 0, vz: 0 });
    run(36);
    expect(state.coats[kit.id].hits).toBe(hit);
  }
  expect(state.coats[kit.id].ice).toBeGreaterThan(0);
  expect(state.hats[1]).toMatchObject({ by: -1 });
  expect(state.hats[1].until).toBeGreaterThan(game.world.clock);
  // A snowman hops along slowly.
  const { x } = kit;
  for (let i = 0; i < 30; i++) game.drive(kit.id, { ...idleInput(), mx: 1, sprint: true });
  expect(kit.x - x).toBeGreaterThan(0.5);
  expect(kit.x - x).toBeLessThan(1.4);
  Object.assign(max, { x: kit.x, z: 13, yaw: Math.PI });
  game.act(max.id, { k: 'throw' });
  run(16);
  expect(heard()).toContain('free');
  expect(state.coats[kit.id]).toMatchObject({ hits: 0, ice: 0 });
});

it('thaws at the fire', () => {
  const { game, run, players: [kit], state } = rink();
  Object.assign(state.coats[kit.id], { hits: 3, ice: 0.01 });
  Object.assign(kit, { x: FIRE.x + 5, z: FIRE.z });
  let ticks = 0;
  while (state.coats[kit.id].ice && ticks++ < 200) { game.drive(kit.id, { ...idleInput(), mx: -1 }); run(1); }
  expect(ticks).toBeGreaterThan(40);
  expect(ticks).toBeLessThan(120);
});

it('scores by bringing the hat home, even with both hats in play. One that fell goes back to who finds it', () => {
  const { game, run, players: [kit, lou, max], state } = rink();
  Object.assign(kit, bases[1]);
  Object.assign(lou, bases[0]);
  run(1);
  expect(state.hats.map(h => h.by)).toEqual([lou.id, kit.id]);
  Object.assign(kit, bases[0]);
  run(1);
  expect(state.score).toEqual([1, 0]);
  expect(state.hats.map(h => h.by)).toEqual([lou.id, -1]);
  Object.assign(state.hats[0], { by: -1, x: 3, z: 3, until: 99 });
  Object.assign(max, { x: 3, z: 3.5 });
  run(1);
  expect(state.hats[0]).toMatchObject({ ...bases[0], by: -1, until: 0 });
  Object.assign(kit, bases[1]);
  run(1);
  expect(state.hats[1].by).toBe(kit.id);
  game.leave(kit.id);
  run(1);
  expect(state.hats[1]).toMatchObject({ by: -1, until: 0 });
});

it('rolls friend and foe up in a ball. Friends come out well, the others as snowmen', () => {
  const { game, run, heard, players: [kit, lou, max], state } = rink();
  Object.assign(kit, { x: 3.5, z: -8, yaw: 0 });
  Object.assign(lou, { x: 3.5, z: -4 });
  Object.assign(max, { x: 3.5, z: -1 });
  game.act(kit.id, { k: 'roll' });
  run(60);
  const [ball] = state.shots;
  expect(heard().filter(k => k === 'scoop')).toHaveLength(2);
  expect(state.coats.map(c => c.ride)).toEqual([0, ball.id, ball.id, 0]);
  expect(radius(ball, game.world.clock)).toBeGreaterThan(0.8);
  // Nobody can steer in there.
  game.drive(max.id, { ...idleInput(), mx: 1 });
  expect(max.x).toBeCloseTo(spot(ball, game.world.clock).x);
  run(120);
  expect(state.shots).toHaveLength(0);
  expect(heard()).toContain('burst');
  expect(state.coats[lou.id].ice).toBeGreaterThan(0);
  expect(state.coats[max.id]).toMatchObject({ ice: 0, ride: 0 });
  for (const p of [lou, max]) expect(Math.abs(p.z)).toBeLessThan(13.7);
});

it('rolls right after a throw', () => {
  const { game, players: [kit], state } = rink();
  game.act(kit.id, { k: 'throw' });
  game.act(kit.id, { k: 'roll' });
  game.act(kit.id, { k: 'roll' });
  expect(state.shots.map(s => s.roll)).toEqual([false, true]);
});

it('melts a ball in the fire and lets everybody out', () => {
  const { game, run, heard, players: [kit, lou], state } = rink();
  Object.assign(kit, { x: 0, z: 9, yaw: Math.PI });
  Object.assign(lou, { x: 0, z: 5 });
  game.act(kit.id, { k: 'roll' });
  run(90);
  expect(heard()).toContain('melt');
  expect(state.coats[lou.id]).toMatchObject({ ice: 0, ride: 0, hits: 0 });
});

it('packs and erodes a wall that a big ball goes straight through', () => {
  const { game, run, players: [kit, lou], state } = rink();
  Object.assign(kit, { x: 3, z: -5, yaw: 0 });
  Object.assign(lou, { x: 3, z: 9, yaw: Math.PI });
  game.act(kit.id, { k: 'wall' });
  expect(state.walls.map(b => b.hp)).toEqual([3, 3, 3]);
  game.act(lou.id, { k: 'throw' });
  run(48);
  expect(state.walls.map(b => b.hp)).toEqual([3, 2, 3]);
  game.act(lou.id, { k: 'roll' });
  run(78);
  expect(state.walls).toHaveLength(0);
  expect(state.shots).toHaveLength(1);
  Object.assign(kit, { x: -6, z: 7, yaw: 0 });
  game.act(kit.id, { k: 'wall' });
  expect(state.walls).toHaveLength(3);
  run(14 * 60 + 1);
  expect(state.walls).toHaveLength(0);
});

it('throws over the fort one stands behind, but not over theirs', () => {
  const { game, run, players: [kit, lou], state } = rink();
  Object.assign(kit, { x: 3, z: 9, yaw: Math.PI });
  Object.assign(lou, { x: 3, z: 1 });
  state.walls = [{ x: 3, z: 6.9, hp: 3, made: -1, until: 99 }];
  game.act(kit.id, { k: 'throw' });
  run(40);
  expect(state.walls[0].hp).toBe(3);
  expect(state.coats[lou.id].hits).toBe(1);
  Object.assign(lou, { x: 3, z: -1 });
  state.walls[0].z = 0.5;
  game.act(kit.id, { k: 'throw' });
  run(40);
  expect(state.walls[0].hp).toBe(2);
  expect(state.coats[lou.id].hits).toBe(1);
});

it('slides on the ponds', () => {
  const glide = (x: number, z: number) => {
    const { game, players: [kit] } = rink();
    Object.assign(kit, { x, z: z - 2.5, vz: 7 });
    for (let i = 0; i < 40; i++) game.drive(kit.id, idleInput());
    return kit.z - z + 2.5;
  };
  expect(PONDS.every(onPond)).toBe(true);
  expect(glide(PONDS[0].x, PONDS[0].z)).toBeGreaterThan(glide(2, 6) * 2.5);
});

it('sends a guest walls, hats and balls, then keeps playing from the last snapshot', () => {
  const snaps: Snap[] = [];
  const host = new HostSession(snow, 0, (_, snap) => snaps.push(structuredClone(snap)));
  host.game.join('Kit', 0);
  host.add('b', host.game.join('Lou', 1));
  Object.assign(host.world.players[1], bases[0]);
  host.tick(idleInput());
  host.act({ k: 'roll' });
  for (let i = 0; i < 6; i++) host.tick(idleInput());
  const guest = new GuestSession(snow, 1, snaps[0], () => {});
  snaps.slice(1).forEach(snap => guest.receive(snap));
  expect(guest.world.state.hats[0].by).toBe(1);
  expect(guest.world.state.shots).toHaveLength(1);
  expect(guest.world.state.walls.length).toBeGreaterThan(12);

  const taken = snow.load!(structuredClone(guest.world), []);
  taken.leave(0);
  const { clock } = taken.world;
  Object.assign(taken.world.players[1], bases[1]);
  taken.step();
  expect(taken.world.clock).toBeGreaterThan(clock);
  expect(taken.world.state.score).toEqual([0, 1]);
});

it('fills a solo match with bots that steal, roll and thaw, and ends by the clock', () => {
  const game = snow.create();
  game.join('Kit', 0);
  snow.start!(game);
  expect(game.world.players.filter(p => p.bot)).toHaveLength(5);
  game.world.players[0].bot = true;
  for (let i = 0; i < 5401 && !snow.over(game.world); i++) game.step();
  expect(game.world.clock).toBeCloseTo(duration, 1);
  expect(snow.over(game.world)).toBe(true);
  expect(game.world.state.score.some(n => n > 0)).toBe(true);
  for (const k of ['scoop', 'freeze', 'free', 'steal', 'drop']) expect(game.events.some(e => e.k === k), k).toBe(true);
});

it('gives both sides the same field: half a turn puts one team where the other stands', () => {
  const { world, join } = snow.create();
  for (let id = 0; id < 8; id++) join(String(id), id);
  const turned = (a: { x: number; z: number }, all: { x: number; z: number }[]) => all.some(b => Math.hypot(a.x + b.x, a.z + b.z) < 1e-9);
  world.players.forEach((p, id) => expect(turned(p, [world.players[id ^ 1]]), `seat ${id}`).toBe(true));
  for (const all of [bases, PONDS, world.state.walls]) for (const a of all) expect(turned(a, all)).toBe(true);
});

it('lets red and green win about as often', () => {
  let seed = 1;
  const nudge = () => (seed = Math.imul(seed, 48271) % 2147483647, (Math.abs(seed) % 1000) / 1250 - 0.4);
  const wins = [0, 0], goals = [0, 0];
  for (let round = 0; round < (LONG ? 600 : 60); round++) {
    const game = snow.create();
    game.join('Kit', 0);
    game.world.players[0].bot = true;
    snow.start!(game);
    for (const p of game.world.players) { p.x += nudge(); p.z += nudge(); }
    while (!snow.over(game.world)) { game.step(); game.events.length = 0; }
    const [red, green] = game.world.state.score;
    goals[0] += red;
    goals[1] += green;
    if (red !== green) wins[Number(green > red)]++;
  }
  const share = ([red, green]: number[]) => red / (red + green), off = LONG ? 0.05 : 0.1;
  expect(Math.abs(share(wins) - 0.5), `red won ${wins[0]}, green ${wins[1]}`).toBeLessThan(off);
  expect(Math.abs(share(goals) - 0.5), `goals ${goals}`).toBeLessThan(0.03);
}, 120_000);

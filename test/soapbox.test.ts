import { expect, it } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { race, START, CANAL, street } from '../src/games/soapbox/rules';

function start(count = 2) {
  const game = race.create();
  for (let i = 0; i < count; i++) game.join('Mate ' + i, i);
  race.start!(game);
  game.world.clock = START;
  return game;
}

it('takes four pairs downhill in about ninety seconds, including a vacant seat', () => {
  const game = start(1);
  game.leave(0);
  while (!race.over(game.world)) game.step();
  expect(game.world.clock).toBeGreaterThan(80);
  expect(game.world.clock).toBeLessThan(100);
  expect(new Set(game.world.order).size).toBe(4);
  expect(game.back(0)).toBe(true);
});

it.each([0, 1])('predicts seat %i and brakes once per cart', id => {
  const game = start(), p = game.world.players[id], body = { ...p }, before = p.z;
  const keys = { ...idleInput(), mx: 0.7, mz: 0.6 };
  race.predict(body, p, keys, START, game.world);
  game.drive(id, keys);
  game.drive(id, keys);
  game.step();
  expect(p.z).toBeLessThan(before);
  expect(p.x).toEqual(body.x);
  expect(p.z).toEqual(body.z);
  expect(game.world.players[1 - id].z).toBeCloseTo(p.z + (id ? -0.35 : 0.35));
});

it('carries a throw through host migration and lets the other driver dodge', () => {
  const game = start(8);
  game.world.players[4].z = game.world.players[5].z = -10;
  game.drive(1, { ...idleInput(), jump: true });
  game.step();
  expect(game.world.sheets[0].to).toBe(1);
  const next = race.create(JSON.parse(JSON.stringify(game.world)));
  next.drive(2, { ...idleInput(), mx: 1 });
  for (let i = 0; i < 41; i++) { game.step(); next.step(); }
  expect(game.world.crews[1].tangled).toBeGreaterThan(game.world.clock);
  expect(next.world.crews[1].tangled).toBe(0);
});

it('clears the water even under braking', () => {
  const game = start(), p = game.world.players[0];
  p.z = -CANAL;
  p.x = street(CANAL);
  game.drive(1, { ...idleInput(), mz: 1 });
  for (let i = 0; i < 80; i++) game.step();
  expect(p.y).toBeGreaterThan(-CANAL * 0.16);
});

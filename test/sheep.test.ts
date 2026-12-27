import { expect, it } from 'vitest';
import { idleInput } from '../src/games/party/types';
import { pen, scores, sheep } from '../src/games/sheep/rules';

function match(count = 2) {
  const game = sheep.create();
  for (let i = 0; i < count; i++) game.join(String(i), i);
  sheep.start!(game);
  return game;
}

it('leads a train home, then a thief can take it away', () => {
  const game = match(), w = game.world;
  const [a, b] = w.players;
  a.z = 4;
  game.act(0, { k: 'whistle' });
  expect(w.state.flock.filter(s => s.lead === 0)).toHaveLength(4);
  for (let i = 0; i < 160; i++) {
    game.drive(0, { ...idleInput(), mz: Number(a.z < 10) });
    game.step();
  }
  expect(scores(w)[0]).toBeGreaterThanOrEqual(4);
  b.z = 10;
  game.act(1, { k: 'whistle' });
  expect(scores(w)[0]).toBe(0);
  expect(w.state.flock.some(s => s.lead === 1)).toBe(true);
});

it('the ram launches a player and counts for five', () => {
  const game = match(), w = game.world;
  w.players[0].z = 1.5;
  for (let i = 0; i < 50; i++) { game.drive(0, idleInput()); game.step(); }
  expect(w.players[0].y).toBeGreaterThan(0);
  Object.assign(w.state.flock[0], pen(1, 2));
  game.step();
  expect(scores(w)).toEqual([0, 5]);
});

it('continues identically after a host switch at eight seats', () => {
  const game = match(8);
  for (const p of game.world.players) game.act(p.id, { k: 'whistle' });
  game.step();
  const next = sheep.load!(JSON.parse(JSON.stringify(game.world)), undefined);
  for (let i = 0; i < 90; i++) { game.step(); next.step(); }
  expect(next.world).toEqual(game.world);
});

it('a solo opponent can bring sheep home and finish', () => {
  const game = match(1);
  while (!sheep.over(game.world)) game.step();
  expect(scores(game.world)[1]).toBeGreaterThan(0);
  expect(game.world.clock).toBeCloseTo(90, 1);
});


it('a closed gate protects the flock and a thief must lead it through the opening', () => {
  const game=match(),w=game.world,home=pen(0,2),s=w.state.flock[1];
  Object.assign(s,{x:home.x,z:home.z,owner:0});
  Object.assign(w.players[1],{x:0,z:7.2});
  game.act(1,{k:'gate'});
  expect(w.state.gates[0]).toBe(false);
  game.act(1,{k:'whistle'});
  expect(s.owner).toBe(0);
  game.act(1,{k:'gate'});
  w.clock+=3;game.act(1,{k:'whistle'});
  expect(s.lead).toBe(1);
  expect(s.exit).toBe(0);
  for(let i=0;i<80;i++)game.step();
  expect(s.z).toBeLessThan(home.z-2.35);
});

it('the sitting sheep ignores whistles until somebody nudges it', () => {
  const game=match(),w=game.world,s=w.state.flock[7],p=w.players[0];
  Object.assign(p,{x:s.x,z:s.z+1.4});
  game.act(0,{k:'whistle'});
  expect(s.lead).toBe(-1);
  expect(s.sitting).toBe(true);
  p.z=s.z+.7;game.step();
  expect(s.sitting).toBe(false);
});

it('the ram plants its feet before charging', () => {
  const game=match(),w=game.world;
  w.players[0].z=1.5;game.step();
  expect(w.state.windup).toBeGreaterThan(w.clock);
  expect(w.state.flock[0].vx).toBe(0);
  expect(w.state.flock[0].vz).toBe(0);
  expect(w.players[0].y).toBe(0);
});

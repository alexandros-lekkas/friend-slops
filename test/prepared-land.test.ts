import { beforeAll, expect, test } from 'vitest';
import { buildIsland, sizeFor } from '../src/sim/island';
import { physicsReady, prepareLand } from '../src/sim/physics';
import { Game } from '../src/sim/game';
import { people, run } from './play';

beforeAll(() => physicsReady);

test('a prepared world is consumed once, even when Start interrupts the build or the island changes', () => {
  const size = sizeFor(5);
  const play = () => {
    const game = new Game(people(5), 7);
    run(game, 1);
    const positions = game.physics.where();
    game.physics.free();
    return positions;
  };
  const expected = play();
  const interrupted = prepareLand();
  expect(interrupted.next().done).toBe(false);
  expect(play()).toEqual(expected);
  expect(interrupted.next().done).toBe(true);
  for (const _ of prepareLand());
  expect(play()).toEqual(expected);
  buildIsland(8, size);
  for (const _ of prepareLand());
  expect(play()).toEqual(expected);
});

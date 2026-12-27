import { expect, it } from 'vitest';
import { Bots } from '../src/sim/bots';
import { Emote } from '../src/sim/emotes';
import { IN_BOAT } from '../src/sim/game';
import { SurvivorBrain } from '../src/sim/survivorbot';
import { meadow, moveTo, started } from './play';

function friends() {
  const game = started(4);
  const { world } = game;
  const [killer, friend, bot, other] = world.players;
  const { x, z } = meadow();
  moveTo(killer, x + 90, z);
  moveTo(other, x + 80, z);
  moveTo(friend, x, z + 3);
  moveTo(bot, x, z - 3);
  friend.aim = Math.PI;
  bot.aim = 0;
  bot.bot = true;
  const bots = new Bots(game, 7);
  const mind = new SurvivorBrain(bots, bot);
  mind.think();
  world.time += 7;
  return { game, world, friend, bot, mind, bots };
}

it('pauses, answers a beckon and falls in beside the caller', () => {
  const { game, world, friend, mind } = friends();
  friend.emote = Emote.come;
  mind.think();
  expect(mind.job).toMatchObject({ do: 'follow', who: friend.id, invited: true });
  expect(mind.gesture).toBe(0);
  world.time += 0.5;
  mind.think();
  expect(mind.gesture).toBe(Emote.thumb);
  friend.emote = 0;
  world.time += 1.5;
  mind.think();
  expect(mind.gesture).toBe(0);
  expect(mind.body.orders.to).toBeDefined();
  game.physics.free();
});

it('misses a beckon behind its back', () => {
  const { game, bot, friend, mind } = friends();
  friend.emote = Emote.come;
  bot.aim = Math.PI;
  mind.think();
  expect(mind.job).not.toMatchObject({ do: 'follow', invited: true });
  game.physics.free();
});

it('points at a known culprit and loses the trail when they disappear', () => {
  const { game, world, friend, mind } = friends();
  friend.caught = true;
  friend.carry = game.parts[0].id;
  mind.think();
  world.time += 0.4;
  mind.think();
  expect(mind.gesture).toBe(Emote.point);
  const last = { x: friend.x, z: friend.z };
  friend.hiding = 0;
  friend.x += 5;
  world.time += 0.1;
  mind.think();
  expect(mind.gesture).toBe(0);
  expect(mind.body.orders.to).toEqual(last);
  game.physics.free();
});

it.each([false, true])('a traitor earns trust before robbing the boat (rescued someone: %s)', (rescued) => {
  const { game, world, friend, bot, mind } = friends();
  game.parts[0].holder = IN_BOAT;
  if (rescued) game.weight.back(bot, friend);
  bot.role = 'traitor';
  mind.think();
  world.time += 26;
  mind.think();
  expect(mind.job?.do === 'rob').toBe(rescued);
  game.physics.free();
});

it('only escorts a stolen battery as a heavy load after seeing it', () => {
  const { game, world, bot, friend, mind, bots } = friends();
  const battery = game.parts.find((i) => i.kind === 'battery')!;
  const ping = { type: 'ping', why: 'boat', x: 0, z: 0 } as const;
  friend.bot = true;
  bot.aim = Math.PI;
  battery.holder = IN_BOAT;
  mind.hear(ping);
  friend.carry = battery.id;
  battery.holder = friend.id;
  mind.hear(ping);
  mind.job = { do: 'follow', who: friend.id, until: world.time + 30, side: 1, still: 0 };
  mind.think();
  expect(mind.mood).toBe('follow');
  expect(bots.claimed(`with${friend.id}`, friend.id)).toBe(false);
  bot.aim = 0;
  world.time += 0.2;
  mind.think();
  expect(bots.claimed(`with${friend.id}`, friend.id)).toBe(true);
  game.physics.free();
});

/** Computers who always have something in their pocket: each of the four is used, and the match still ends. */
import { expect, it } from 'vitest';
import { GONE, Game, ON_GROUND } from '../src/sim/game';
import { LONG, botMatch, heard } from './play';

/** What is heard when it is used. */
const POCKETS = { crackers: 'crackers', coin: 'coinswap', hive: 'hivebreak', drink: 'gulp' } as const;
type Kind = keyof typeof POCKETS;
const ALL = Object.keys(POCKETS) as Kind[];

/** Every quarter of a minute whoever has empty pockets gets the next one of these. How often each was used. */
function played(kinds: Kind[], seed: number): Record<Kind, number> {
  const used: Record<Kind, number> = { crackers: 0, coin: 0, hive: 0, drink: 0 };
  const { step } = Game.prototype;
  let next = 0;
  Game.prototype.step = function (this: Game) {
    const { world } = this;
    if (world.phase === 'play' && Math.floor(world.time * 60) % 900 === 0) {
      for (const p of world.players) if (p.role !== 'killer' && p.status === 'up' && p.gadget < 0) {
        const kind = kinds[next++ % kinds.length];
        const item = world.items.find((o) => o.holder === GONE && o.kind === kind && o.stuck <= 0 && !world.players.some((q) => q.gadget === o.id)) ?? world.items.find((o) => o.kind === 'coconut' && o.holder === ON_GROUND && !o.fake);
        if (item) { Object.assign(item, { kind, hot: 0 }); this.gadgets.take(p, item); }
      }
    }
    step.call(this);
    for (const kind of kinds) used[kind] += heard(this, POCKETS[kind]);
  };
  try {
    const { over, log } = botMatch(seed, 5);
    expect(over, log).toBe(true);
  } finally { Game.prototype.step = step; }
  return used;
}

it('all four go round, all four are used, and every match ends', () => {
  const used = { crackers: 0, coin: 0, hive: 0, drink: 0 };
  // Not every night somebody stands right for a coin. Two are enough today; after a change of the rules it may take more.
  for (const seed of [4, 9, 5, 3, 8, 10, 6, 7]) {
    const more = played(ALL, seed);
    for (const kind of ALL) used[kind] += more[kind];
    if (ALL.every((kind) => used[kind])) break;
  }
  for (const kind of ALL) expect(used[kind], JSON.stringify(used)).toBeGreaterThan(0);
});

it.runIf(LONG).each(ALL)('nothing but %s for everybody, again and again', (kind) => {
  // Not every night somebody has a use for it, or stands right for it.
  expect([4, 5, 10].reduce((sum, seed) => sum + played([kind], seed)[kind], 0)).toBeGreaterThan(0);
});

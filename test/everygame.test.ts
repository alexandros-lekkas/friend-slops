/** Every game behind a gate, from the list in load.ts, plays whole rounds here without drawing. A new game needs no line. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GuestSession, HostSession, type Snap } from '../src/games/party/session';
import { idleInput } from '../src/games/party/types';
import { broken, draw, luck, play, seat, type AnyGame, type How, type World } from './everygame';
import { LONG } from './play';
import { report } from './everygame-long';

const { made } = vi.hoisted(() => {
  // An entrance paints a sign or two as it is loaded. This is a page on which everything works and nothing shows.
  const page: any = new Proxy(function () {}, {
    get: (_, key) => key === 'then' ? undefined : key === Symbol.toPrimitive ? () => 0 : key === Symbol.iterator ? function* () {} : page,
    set: () => true, apply: () => page, construct: () => page,
  });
  vi.stubGlobal('document', page);
  return { made: [] as unknown[] };
});
// What an entrance hands to game() is all of it that can be played without a page.
vi.mock('../src/games/game', () => ({ game: (spec: unknown) => Object.assign(() => (made.push(spec), {}), { spec }) }));
import { GATES } from '../src/games/load';

// Hungry Totem has no entrance of this kind and the casino has its own rules. Both have tests of their own.
const names = GATES.filter((g) => g.load && g.game !== 'broke-by-midnight').map((g) => g.game);
const games = new Map<string, AnyGame>();
beforeAll(async () => {
  Math.random = draw;
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((list) => {
    const all = list as unknown as Uint32Array;
    for (let i = 0; i < all.length; i++) all[i] = Math.floor(draw() * 2 ** (8 * all.BYTES_PER_ELEMENT));
    return list;
  });
  for (const gate of GATES) {
    if (!names.includes(gate.game)) continue;
    const open: any = (await gate.load!()).default;
    if (!open.spec) open((globalThis as any).document);
    games.set(gate.game, open.spec ?? made.at(-1));
  }
});
describe.runIf(LONG)('many rounds', () => {
  it.each(names)('of %s', (name) => {
    const lines = report(name, games.get(name)!, Number(process.env.ROUNDS ?? 20));
    console.log(lines.join('\n'));
    expect(lines.filter((line) => /FAULTS|DIFFERS/.test(line))).toEqual([]);
  });
});

import { beforeAll, describe, expect, it, vi } from 'vitest';
import './measure';

vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
const { bodiesReady, makeBody } = await import('../src/render/bodies');
const { outfitFor } = await import('../src/render/mould');
const { PEOPLE, filesOf, wearing } = await import('../src/render/cast');
const { FINGERS, HAIR, HAND, SKIRT } = await import('../src/games/broke-by-midnight/people/bones');
const { Human, LOOKS, GUESTS, DEALER, DEALER2, BARMAN, PAWN, BOSS } = await import('../src/games/broke-by-midnight/render/people');
const { at, started, goTo } = await import('../src/games/broke-by-midnight/test/helpers');
const { stance, deeds } = await import('../src/games/broke-by-midnight/render/stances');

const staff = [DEALER, DEALER2, BARMAN, PAWN, BOSS];
const cast = [...LOOKS, ...staff, ...GUESTS];
beforeAll(async () => {
  for (const style of cast) makeBody(style.key);
  while (!bodiesReady()) await new Promise((resolve) => setTimeout(resolve, 5));
});

describe('the casino cast', () => {
  it('keeps every plaza face, changes every costume and reserves uniforms for the house', () => {
    expect(LOOKS).toHaveLength(PEOPLE.length);
    const outfits = LOOKS.map(({ key }, i) => {
      const outfit = filesOf(key)!;
      expect(outfit.head).toBe(filesOf(wearing('plaza', i))!.head);
      return outfit.clothes;
    });
    expect(new Set(outfits).size).toBe(LOOKS.length);
    for (const { key } of [...staff, ...GUESTS]) expect(outfits).not.toContain(filesOf(key)!.clothes);
  });

  it('bends wrists and fingers on either side while hair follows the skull', () => {
    for (const style of cast) {
      const actor = new Human(style);
      actor.live(1 / 60, { now: 1, vz: 2 });
      const { skinIndex, skinWeight } = makeBody(style.key).geometry.attributes;
      const used = new Set<number>();
      for (let i = 0; i < skinIndex.count; i++) for (let j = 0; j < 4; j++) {
        if (skinWeight.getComponent(i, j) > 0) used.add(skinIndex.getComponent(i, j));
      }
      for (const bone of [HAND, HAND + 1, FINGERS, FINGERS + 1]) expect(used.has(bone), style.key).toBe(true);
      expect(used.has(HAIR), style.key).toBe(false);
      if (outfitFor(filesOf(style.key)!.clothes).skirted) expect(used.has(SKIRT), style.key).toBe(true);
      actor.dispose();
    }
  });

  it('shows card backs through a bet and releases the chips before the arm comes back', () => {
    const game = started(7, 3), s = at('poker'), w = game.world;
    w.regulars = [];
    for (const p of w.players) { goTo(game, p.id, s); game.act(p.id, { k: 'again' }); }
    const poker = w.tables[s].poker!;
    for (let i = 0; i < 600 && poker.turn < 0; i++) game.step();
    const id = poker.hands[poker.turn].p, p = w.players[id];
    const actor = new Human(LOOKS[p.look]);
    const pose = stance(w, id, p, false);
    expect(pose.hold).toBe('cards');
    const frame = (frames: number) => {
      for (let i = 0; i < frames; i++) actor.live(1 / 60, pose);
      return actor.root.children.filter(o => o.visible && o.type === 'Group').length;
    };
    const cards = frame(30);
    expect(cards).toBeGreaterThan(0);
    game.events.length = 0;
    game.act(id, { k: 'raise' });
    const bet = game.events.find(e => e.k === 'bet' && e.p === id)!;
    const [[, act]] = deeds(bet, w);
    actor.does(act);
    expect(frame(12)).toBe(cards + 1);
    expect(frame(30)).toBe(cards);
    pose.down = 1;
    expect(frame(1)).toBeLessThan(cards);
    actor.dispose();
  });
});

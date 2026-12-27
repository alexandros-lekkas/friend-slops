import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import './measure';

vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
const { bodiesReady, makeBody } = await import('../src/render/bodies');
const { outfitFor } = await import('../src/render/mould');
const { PEOPLE, filesOf, wearing } = await import('../src/render/cast');
const { FINGERS, HAIR, HAND, SKIRT } = await import('../src/games/broke-by-midnight/people/bones');
const { Human, LOOKS, GUESTS, DEALER, DEALER2, BARMAN, PAWN, BOSS } = await import('../src/games/broke-by-midnight/render/people');
const { at, started, goTo } = await import('../src/games/broke-by-midnight/test/helpers');
const { TURN } = await import('../src/games/broke-by-midnight/games/poker/rules');
const { stance, deeds, pokerPose } = await import('../src/games/broke-by-midnight/render/stances');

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
      const day = filesOf(wearing('plaza', i))!;
      expect(outfit.head).toBe('personBare' + i);
      expect(day.who.gear).toBeDefined();
      expect(outfit.who.gear).toBeUndefined();
      expect(outfit.who).toEqual({ ...day.who, gear: undefined, tint: outfit.who.tint });
      return outfit.clothes;
    });
    expect(new Set(outfits).size).toBe(LOOKS.length);
    for (const { key } of staff) expect(outfits).not.toContain(filesOf(key)!.clothes);
    const guests = GUESTS.slice(0, 6).map(({ key }) => filesOf(key)!);
    expect(new Set(guests.map(g => g.clothes)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(guests.map(g => g.head + g.clothes)).size).toBe(guests.length);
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
      if (outfitFor(filesOf(style.key)!.clothes).hemDepth) expect(used.has(SKIRT), style.key).toBe(true);
      actor.dispose();
    }
  });

  it('closes the bowling shirt around both upper arms inside the cuff', () => {
    const { frame: f, parts } = outfitFor(filesOf(LOOKS[4].key)!.clothes);
    const sleeve = parts.find(p => p.on === 'arms' && p.painted)!;
    const [x, y, z] = f.shoulder.map((v, i) => v + 0.78 * (f.elbow[i] - v));
    for (const side of [-1, 1]) {
      for (const depth of [0.045, 0.055, 0.065]) expect(sleeve.shape(side * x, y, z + depth)).toBeLessThan(0);
    }
  });

  it.each([LOOKS[2], LOOKS[6], LOOKS[9], GUESTS[3]])('lets the long hem of $key hang level at the table', (style) => {
    const actor = new Human(style);
    actor.live(0.3, { at: 'poker', seat: 2, hold: 'cards', now: 1 });
    actor.root.updateMatrixWorld(true);
    const mesh = actor.root.children.find(o => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
    const { position } = mesh.geometry.attributes;
    const point = new THREE.Vector3();
    const heights: number[] = [];
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      if (point.y > 0.115 && point.y < 0.195 && Math.hypot(point.x, point.z) > 0.21) {
        heights.push(mesh.applyBoneTransform(i, point).y);
      }
    }
    expect(heights.length).toBeGreaterThan(30);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.17);
    actor.dispose();
  });

  it.each([...LOOKS, DEALER, BOSS, ...GUESTS.slice(0, 6)])('keeps sleeves together while $key reaches for chips', (style) => {
    const actor = new Human(style);
    const pose = { at: 'poker', hold: 'cards', seat: 2 } as const;
    actor.live(0.3, { ...pose, now: 0 });
    const mesh = actor.root.children.find(o => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
    const { index, attributes: { position } } = mesh.geometry;
    const rest = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
    const at = rest.map(p => p.clone());
    let stretch = 0;
    for (let frame = 0; frame < 60; frame++) {
      if (frame === 12) actor.does('bet');
      actor.live(1 / 60, { ...pose, now: frame / 60 });
      if (frame % 10 !== 9) continue;
      actor.root.updateMatrixWorld(true);
      at.forEach((v, i) => mesh.applyBoneTransform(i, v.copy(rest[i])));
      for (let k = 0; k < index!.count; k++) {
        const a = index!.getX(k), b = index!.getX(k % 3 === 2 ? k - 2 : k + 1);
        stretch = Math.max(stretch, at[a].distanceTo(at[b]) - rest[a].distanceTo(rest[b]));
      }
    }
    expect(stretch).toBeLessThan(0.2);
    actor.dispose();
  });

  it('leaves no skin under the elbows of full-length coats and jackets', () => {
    for (const { key } of [LOOKS[0], LOOKS[1], LOOKS[2], LOOKS[5], LOOKS[7], GUESTS[0], GUESTS[4], BOSS]) {
      const { color, position } = makeBody(key).geometry.attributes;
      let exposed = 0;
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i);
        if (y < 0.67 || y > 0.85 || Math.abs(position.getX(i)) < 0.18) continue;
        if (Math.floor(color.getW(i) / 2 + 0.02) === 1) exposed++;
      }
      expect(exposed, key).toBe(0);
    }
  });

  it('rests both folded hands on the loan desk', () => {
    const actor = new Human(BOSS);
    actor.root.position.y = -0.12;
    for (let frame = 0; frame < 60; frame++) actor.live(1 / 60, { job: 'boss', now: 2 + frame / 60 });
    actor.root.updateMatrixWorld(true);
    const mesh = actor.root.children.find(o => o instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh;
    const { skinIndex, skinWeight } = mesh.geometry.attributes;
    const bottom = [Infinity, Infinity], p = new THREE.Vector3();
    for (let i = 0; i < skinIndex.count; i++) {
      const side = skinIndex.getY(i) - HAND;
      if (side < 0 || side > 1 || skinWeight.getX(i) > 0.1) continue;
      mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
      if (p.z > 0.4) bottom[side] = Math.min(bottom[side], p.y);
    }
    for (const y of bottom) expect(Math.abs(y - 0.91)).toBeLessThan(0.02);
    actor.dispose();
  });

  it('shows a check, fold and showdown for a seated guest using only public information', () => {
    const game = started(7, 2), s = at('poker'), w = game.world;
    for (const p of w.players) { goTo(game, p.id, s); game.act(p.id, { k: 'again' }); }
    const k = w.tables[s].poker!;
    for (let i = 0; i < 600 && k.turn < 0; i++) game.step();
    const hero = k.hands[k.turn], guest = k.hands.find(h => h !== hero)!;
    guest.p = -8;
    guest.did = 'check';
    const pose = pokerPose(w, s, guest.p)!;
    expect(pose.look).toMatchObject({ y: 1.38 });
    expect(pose.move?.act).toBe('check');
    guest.cards = [52, 52];
    expect(pokerPose(w, s, guest.p)).toEqual(pose);
    guest.did = undefined;
    guest.last = 'all in';
    expect(pokerPose(w, s, guest.p)?.move?.act).toBe('allin');
    guest.out = true;
    expect(pokerPose(w, s, guest.p)?.move?.act).toBe('fold');
    guest.out = false;
    k.showing = true;
    k.since = w.clock;
    k.hands = [hero, { ...guest, p: -7, out: true }, guest];
    expect(pokerPose(w, s, hero.p)?.move).toEqual({ act: 'show', at: k.since });
    expect(pokerPose(w, s, guest.p)?.hold).toBe('cards');
    expect(pokerPose(w, s, guest.p)?.move).toBeUndefined();
    w.clock += TURN;
    expect(pokerPose(w, s, guest.p)?.move).toEqual({ act: 'show', at: w.clock });
    k.round = 5;
    guest.won = guest.all + 1;
    expect(pokerPose(w, s, guest.p)?.move?.act).toBe('rake');
    guest.won = 0;
    guest.all = 2;
    expect(pokerPose(w, s, guest.p)?.move?.act).toBe('lose');
  });

  it.each(['fold', 'show'] as const)('hands the cards to the table once after a %s', act => {
    const actor = new Human(GUESTS[3]);
    const seat = { at: 'poker', seat: 1 } as const;
    actor.live(0.3, { ...seat, now: 5, hold: 'cards' });
    const cards = actor.root.children.find(child => child.type === 'Group')!;
    const go = (frame: number) => actor.live(1 / 60, { ...seat, now: 5 + frame / 60, move: { act, at: 5 } });
    for (let i = 0; i < 22; i++) go(i);
    expect(cards.parent).toBe(actor.root);
    expect(cards.position.z).toBeGreaterThan(0.6);
    expect(cards.position.y).toBeGreaterThan(0.885);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cards.quaternion);
    expect(back.y * (act === 'fold' ? 1 : -1)).toBeGreaterThan(0.9);
    for (let i = 22; i < 90; i++) go(i);
    expect(cards.parent).toBeNull();
    actor.dispose();
  });

  it('pushes all the chips with the free hand and keeps the private pair', () => {
    const actor = new Human(LOOKS[5]);
    const groups = () => actor.root.children.filter(o => o.type === 'Group' && o.visible);
    for (let i = 0; i < 60; i++) {
      actor.live(1 / 60, { now: i / 60, at: 'poker', seat: 7, hold: 'cards', move: { act: 'allin', at: 0 } });
      if (i === 20) expect(groups()).toHaveLength(4);
    }
    expect(groups()).toHaveLength(1);
    actor.dispose();
  });

  it('shows card backs through a bet and releases the chips before the arm comes back', () => {
    const game = started(7, 3), s = at('poker'), w = game.world;
    for (const p of w.players) { goTo(game, p.id, s); game.act(p.id, { k: 'again' }); }
    const poker = w.tables[s].poker!;
    // A guest may act first. Wait for a seated friend to handle the cards.
    for (let i = 0; i < 1200 && (poker.turn < 0 || poker.hands[poker.turn].p < 0); i++) game.step();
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
    const pair = actor.root.children.find(o => o.type === 'Group')!;
    // Two fronts, backs and insets, each made of two triangles.
    const faces = pair.children[0] as THREE.Mesh;
    expect((faces.geometry.index?.count ?? faces.geometry.attributes.position.count) / 3).toBe(12);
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

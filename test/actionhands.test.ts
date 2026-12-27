import * as THREE from 'three';
import { beforeAll, expect, it, vi } from 'vitest';
import './measure';

vi.mock('../src/render/clothes', () => ({ clothesOf: () => [new THREE.Texture(), undefined] }));
const { makeBody, bodiesReady } = await import('../src/render/bodies');
const { ACTIONS, ActionHands } = await import('../src/render/hands');
const { PEOPLE } = await import('../src/people');
const { wearing } = await import('../src/render/cast');

const body = makeBody(wearing('island', 0));
const jumper = PEOPLE.findIndex(person => person.cut === 'jumper');
const hoodie = makeBody(wearing('plaza', jumper));
const velvet = makeBody(wearing('casino', 2));
beforeAll(async () => {
  while (!bodiesReady()) await new Promise(resolve => setTimeout(resolve, 5));
});

it('nothing at rest, an action on either side, and nothing left afterwards', () => {
  const view = new THREE.PerspectiveCamera(72, 16 / 9, 0.06, 80);
  const hands = new ActionHands(body);
  expect(hands.visible).toBe(false);
  for (const track of Object.values(ACTIONS)) {
    const end = track.at(-1)![0];
    hands.play(track, 0);
    hands.update(view, end * 0.42);
    expect(hands.visible).toBe(true);
    expect(hands.palm.position.x).toBeLessThan(0);
    const x = hands.palm.position.x;
    hands.play(track);
    hands.update(view, end * 0.42);
    expect(hands.palm.position.x).toBeCloseTo(-x);
    hands.update(view, end);
    expect(hands.visible).toBe(false);
  }
  hands.play('pay');
  hands.update(view, 0.1);
  hands.cancel();
  hands.update(view, 0.1);
  expect(hands.visible).toBe(false);
  hands.dispose();
});

it('uses the person’s skin and the actual sleeve of each outfit', () => {
  for (const [source, n] of [[body, 0], [hoodie, jumper], [velvet, 2]] as const) {
    const hands = new ActionHands(source);
    const c = hands.palm.geometry.attributes.color;
    const skin = new THREE.Color(PEOPLE[n].skin);
    expect(c.getX(0) ** 2).toBeCloseTo(skin.r);
    expect(c.getY(0) ** 2).toBeCloseTo(skin.g);
    expect(c.getZ(0) ** 2).toBeCloseTo(skin.b);
    expect(hands.palm.material).toBe(source.material);
    expect(hands.arm.material).toBe(source.material);
    for (const side of [0, 1]) {
      hands.sample(new THREE.PerspectiveCamera(), ACTIONS.wave, 0.2, side);
      // A track wristband on the left only, a jumper or velvet coat on both.
      expect(hands.arm.visible).toBe(source !== body || !!side);
    }
    hands.dispose();
  }
});

it('keeps projected contact points through zoom and an off-centre view', () => {
  const hands = new ActionHands(hoodie);
  for (const aspect of [390 / 844, 1, 16 / 9, 844 / 390, 32 / 9]) {
    const view = new THREE.PerspectiveCamera(60, aspect, 0.06, 80);
    for (const track of Object.values(ACTIONS)) {
      for (const [t, , x] of track.slice(1, -1)) {
        view.clearViewOffset();
        hands.sample(view, track, t);
        const point = hands.palm.position.clone().project(view);
        expect(point.x).toBeCloseTo(x);
        expect(Math.abs(point.y)).toBeLessThan(1);
        view.fov = 90;
        view.setViewOffset(1600 * aspect, 1600, 40, -95, 1600 * aspect, 1600);
        hands.sample(view, track, t);
        expect(hands.palm.position.clone().project(view).distanceTo(point)).toBeLessThan(0.0001);
      }
    }
  }
  hands.dispose();
});

it.each([hoodie, velvet])('$key stays clear of the lens throughout the stroke on a phone and a wide screen', source => {
  const hands = new ActionHands(source);
  const v = new THREE.Vector3();
  for (const [fov, aspect] of [[53, 844 / 390], [72, 16 / 9], [88, 390 / 844], [100, 1]]) {
    const view = new THREE.PerspectiveCamera(fov, aspect, 0.08, 100);
    for (const [name, track] of Object.entries(ACTIONS)) {
      let closest = -Infinity;
      for (let t = 0; t < track.at(-1)![0]; t += 1 / 30) {
        hands.sample(view, track, t);
        hands.updateMatrixWorld(true);
        for (const mesh of [hands.palm, hands.arm]) {
          for (let i = 0; i < mesh.geometry.attributes.position.count; i += 29) {
            mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
            closest = Math.max(closest, v.z);
          }
        }
      }
      expect(closest, `${name} at ${fov}°`).toBeLessThan(-view.near);
    }
  }
  hands.dispose();
});

it('mirrors the prop with the fingers in the same frame', () => {
  const hand = new ActionHands(hoodie);
  const view = new THREE.PerspectiveCamera(72, 390 / 844, 0.06, 80);
  const at = new THREE.Vector3();
  for (const slot of ['pinch', 'point', 'grip', 'palm'] as const) {
    hand.sample(view, ACTIONS.chips, 0.29);
    const right = hand.contact(slot, at).clone();
    hand.sample(view, ACTIONS.chips, 0.29, 0);
    hand.contact(slot, at);
    expect(at.x).toBeCloseTo(-right.x);
    expect(at.y).toBeCloseTo(right.y);
    expect(at.z).toBeCloseTo(right.z);
    expect(at.z).toBeLessThan(-view.near);
  }
  hand.dispose();
});

const { PokerHands } = await import('../src/render/pokerhands');

it('fans private cards above the controls, lifts them together and lets the other hand bet', () => {
  const seat = new PokerHands(hoodie);
  for (const [fov, aspect] of [[62, 16 / 9], [85, 390 / 844], [62, 844 / 390]]) {
    const view = new THREE.PerspectiveCamera(fov, aspect, 0.06, 80);
    seat.cancel();
    seat.update(view, 1, false);
    expect(seat.children.every(c => !c.visible)).toBe(true);
    seat.update(view, 0.4, true);
    expect(seat.left.visible && !seat.right.visible).toBe(true);
    const [a, b] = seat.cards;
    expect(a.rotation.z).toBeGreaterThan(b.rotation.z);
    const at = (mesh: THREE.Group) => mesh.position.clone().project(view);
    expect(at(a).x).toBeLessThan(0);
    expect(at(b).x).toBeGreaterThan(0);
    const rest = at(a);
    for (const card of seat.cards) {
      expect(card.visible).toBe(true);
      card.updateMatrix();
      for (const x of [-0.1, 0.1]) for (const y of [-0.14, 0.14]) {
        const corner = new THREE.Vector3(x, y, 0).applyMatrix4(card.matrix).project(view);
        expect(Math.abs(corner.x)).toBeLessThan(0.94);
        expect(corner.y).toBeGreaterThan(-1 + 120 / (aspect < 1 ? 844 : aspect > 2 ? 390 : 720));
      }
    }
    seat.update(view, 0.3, true, true);
    expect(at(a).y).toBeGreaterThan(rest.y);
    expect(at(a).z).toBeLessThan(rest.z);
    for (const action of ['knock', 'push', 'all', 'rake'] as const) {
      seat.play(action);
      seat.update(view, 0.31, true);
      expect(seat.children.every(c => c.visible)).toBe(true);
      // Reach past the outside of the fan. On a phone the two hands used to
      // meet behind the right-hand card, hiding the whole push and all-in.
      const chipSide = seat.right.palm.position.clone().project(view).x;
      expect(chipSide, action).toBeGreaterThan(at(b).x + (aspect < 1 ? 0.3 : 0.15));
      seat.update(view, 1, true);
      expect(seat.right.visible).toBe(false);
      expect(rest.distanceTo(at(a))).toBeLessThan(0.0001);
    }
    for (const action of ['fold', 'open'] as const) {
      seat.update(view, 0.4, true);
      seat.play(action);
      seat.update(view, 0.55, false);
      expect(a.visible && b.visible).toBe(true);
      expect(at(a).z).toBeGreaterThan(rest.z);
      expect(Math.cos(a.rotation.x) < 0).toBe(action === 'fold');
      seat.update(view, 0.2, false);
      expect(seat.children.every(c => !c.visible)).toBe(true);
    }
  }
  seat.dispose();
});

it('keeps the edges of moving cards and the poker wrist behind the near plane at a shifted seat', () => {
  const seat = new PokerHands(hoodie);
  const v = new THREE.Vector3();
  for (const [fov, aspect] of [[48, 21 / 9], [62, 16 / 9], [85, 390 / 844], [98, 1]]) {
    const view = new THREE.PerspectiveCamera(fov, aspect, 0.1, 200);
    view.setViewOffset(900 * aspect, 900, -22, 100, 900 * aspect, 900);
    for (const action of ['fold', 'open'] as const) {
      seat.cancel();
      let nearest = Infinity;
      for (let frame = 0; frame < 60; frame++) {
        if (frame === 32) seat.play(action);
        seat.update(view, 1 / 30, frame < 32, frame >= 16);
        seat.updateMatrixWorld(true);
        if (!seat.left.visible) continue;
        for (const card of seat.cards) {
          for (const x of [-0.1, 0.1]) for (const y of [-0.14, 0.14]) {
            nearest = Math.min(nearest, -v.set(x, y, 0).applyMatrix4(card.matrixWorld).z);
          }
        }
        for (const mesh of [seat.left.palm, seat.left.arm]) {
          for (let i = 0; i < mesh.geometry.attributes.position.count; i += 29) {
            nearest = Math.min(nearest, -mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).z);
          }
        }
      }
      expect(nearest, action + ' at ' + fov).toBeGreaterThan(view.near);
    }
  }
  seat.dispose();
});

it('fits two sleeves and a single skin per body, with independent hands and one final release', () => {
  const view = new THREE.PerspectiveCamera();
  const a = new ActionHands(hoodie), b = new ActionHands(hoodie);
  expect(a.palm.geometry).toBe(b.palm.geometry);
  expect(a.arm.geometry).toBe(b.arm.geometry);
  expect(a.palm.skeleton).not.toBe(b.palm.skeleton);
  a.sample(view, ACTIONS.wave, 0.2, 0);
  b.sample(view, ACTIONS.thumb, 0.3);
  expect(a.palm.morphTargetInfluences).not.toEqual(b.palm.morphTargetInfluences);
  const skin = vi.spyOn(a.palm.geometry, 'dispose'), cuff = vi.spyOn(a.arm.geometry, 'dispose');
  a.dispose();
  a.dispose();
  expect(skin).not.toHaveBeenCalled();
  expect(cuff).not.toHaveBeenCalled();
  b.dispose();
  expect(skin).toHaveBeenCalledOnce();
  expect(cuff).toHaveBeenCalledOnce();
});

it('keeps the finger behind both ranks and suits from the deal through the lift', () => {
  const seat = new PokerHands(hoodie);
  const point = new THREE.Vector3(), local = new THREE.Matrix4();
  for (const [fov, aspect] of [[55, 16 / 9], [87, 390 / 844], [55, 844 / 390]]) {
    const view = new THREE.PerspectiveCamera(fov, aspect, 0.06, 80);
    seat.cancel();
    seat.update(view, 0.4, true);
    for (let frame = 0; frame <= 8; frame++) {
      seat.update(view, 0.033, true, frame >= 1);
      seat.updateMatrixWorld(true);
      const hand = seat.left.palm;
      for (const card of seat.cards) {
        local.copy(card.matrixWorld).invert().multiply(hand.matrixWorld);
        let front = -Infinity;
        for (let i = 0; i < hand.geometry.attributes.position.count; i++) {
          hand.getVertexPosition(i, point).applyMatrix4(local);
          if (Math.abs(point.x) <= 0.1 && point.y >= -0.035 && point.y <= 0.14) front = Math.max(front, point.z);
        }
        expect(front, 'card at ' + aspect + ' frame ' + frame).toBeLessThan(0);
      }
    }
  }
  seat.dispose();
});

it('keeps the end of the forearm below the picture even at full extension across the pot', () => {
  const seat = new PokerHands(hoodie);
  for (const [fov, aspect] of [[62, 16 / 9], [85, 390 / 844], [62, 844 / 390]]) {
    const view = new THREE.PerspectiveCamera(fov, aspect, 0.06, 80);
    for (const action of ['knock', 'push', 'all', 'rake'] as const) {
      seat.cancel();
      seat.play(action);
      let high = -Infinity;
      for (let frame = 0; frame < 64; frame++) {
        seat.update(view, 1 / 60, action !== 'rake');
        if (!seat.right.visible) continue;
        seat.updateMatrixWorld(true);
        // The elbow end of the sleeve must stay out of sight on both sides.
        for (const x of [-0.06, 0.06]) {
          const end = new THREE.Vector3(x, -0.24, 0).applyMatrix4(seat.right.arm.matrixWorld).project(view);
          high = Math.max(high, end.y);
        }
      }
      expect(high, action + ' at ' + aspect).toBeLessThan(-1);
    }
  }
  seat.dispose();
});

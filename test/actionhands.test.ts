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
const blouson = makeBody(wearing('casino', 8));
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
  for (const [source, n] of [[body, 0], [hoodie, jumper], [velvet, 2], [blouson, 8]] as const) {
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

it.each([hoodie, velvet, blouson])('$key stays clear of the lens throughout the stroke on a phone and a wide screen', source => {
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

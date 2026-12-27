import { Mesh, PerspectiveCamera, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import type { Burst, Juice as Pool } from '../src/games/juice';

/** The sky paints its glow while it is loaded. */
const paint: unknown = new Proxy(() => {}, { get: () => paint, apply: () => paint });
vi.stubGlobal('document', { createElement: () => ({ getContext: () => paint }), addEventListener() {} });
let sways = true;
vi.mock('../src/settings', async (whole) => ({ ...await whole<object>(), swaying: () => sways }));
const { Juice } = await import('../src/games/juice');

const DT = 1 / 60;
const born = (juice: Pool) => (juice as unknown as { particles: { born: number } }).particles.born;
const drawn = (scene: Scene) => scene.children.filter((o) => (o as Mesh).isMesh && o.visible).length;

it('keeps the camera still and throws less with less motion', () => {
  const camera = new PerspectiveCamera(), count = (sway: boolean, kind: Burst) => {
    sways = sway;
    const juice = new Juice(new Scene());
    juice.burst(kind, 0, 0, 0);
    juice.shake();
    juice.kick();
    juice.begin(DT);
    juice.camera(DT, camera);
    const moved = camera.position.length() + Math.abs(camera.quaternion.x) + Math.abs(camera.quaternion.z) > 0;
    juice.settle(camera);
    return { moved, born: born(juice) };
  };
  expect(count(true, 'confetti')).toEqual({ moved: true, born: 24 });
  expect(count(false, 'confetti')).toEqual({ moved: false, born: 8 });
});

it('puts the camera back after each picture, for a game that eases its own', () => {
  sways = true;
  const juice = new Juice(new Scene()), camera = new PerspectiveCamera();
  camera.position.set(1, 2, 3);
  juice.kick(0.6);
  for (let i = 0; i < 30; i++) {
    juice.begin(DT);
    juice.camera(DT, camera);
    juice.settle(camera);
  }
  expect(camera.position.toArray()).toEqual([1, 2, 3]);
  expect(camera.quaternion.toArray()).toEqual([0, 0, 0, 1]);
});

it('draws nothing until something happens, and nothing again soon after', () => {
  const scene = new Scene(), juice = new Juice(scene);
  const pass = (seconds: number) => { for (let t = 0; t < seconds; t += DT) { juice.begin(DT); juice.end(); } };
  pass(DT);
  expect(drawn(scene)).toBe(0);
  juice.burst('splash', 0, 0, 0);
  juice.foot(0, 0, 0, 0, 1);
  pass(DT);
  expect(drawn(scene)).toBe(2);
  pass(5);
  expect(drawn(scene)).toBe(0);
});

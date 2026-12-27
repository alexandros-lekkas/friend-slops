import { PerspectiveCamera } from 'three';
import { expect, it } from 'vitest';
import { clearBehind, BLOCKS } from '../src/plaza/layout';
import { Follow, FRAME } from '../src/render/follow';
import { settings } from '../src/settings';
import { TICK, walker } from '../src/sim/stride';

it('keeps the eye and the whole near plane clear even with one shoulder against a post', () => {
  const follow = new Follow(), cam = new PerspectiveCamera(60, 16 / 9);
  for (const b of BLOCKS.filter(b => b.tall)) {
    const p = walker(b.x, b.z + b.r + 0.32);
    for (let yaw = 0; yaw < 6.29; yaw += 0.03) {
      follow.update(cam, p, { yaw, pitch: -0.5 }, TICK, clearBehind);
      expect(Math.hypot(cam.position.x - b.x, cam.position.z - b.z)).toBeGreaterThanOrEqual(b.r + 0.249);
    }
  }
});

it('follows a jump and backs away at the same rate at 30 and 120 fps', () => {
  function frame(hz: number) {
    const follow = new Follow(), cam = new PerspectiveCamera(60, 16 / 9), p = walker();
    const aim = { yaw: 0, pitch: 0 };
    follow.update(cam, p, aim, TICK, () => 0.5);
    p.y = 1;
    for (let i = 0; i < hz / 3; i++) follow.update(cam, p, aim, 1 / hz);
    expect(cam.position.y).toBeCloseTo(2.66 - Math.exp(-3), 9);
    expect(cam.position.z).toBeCloseTo(-(3.15 - 2.65 * Math.exp(-2.6 / 3)), 9);
  }
  frame(30);
  frame(120);
});

it('framing follows the phone and resets after rotation', () => {
  const follow = new Follow(), cam = new PerspectiveCamera(60, 0.46), was = { ...FRAME };
  const frame = () => follow.update(cam, walker(), { yaw: 0, pitch: 0 }, TICK, undefined, true);
  try {
    Object.assign(FRAME, { high: 0.08, tall: 1, wide: 10, back: 1.14, up: 0.28 });
    frame();
    expect(cam.view?.offsetY).toBe(0.08);
    expect(cam.fov).toBe(settings.fov + 16);
    expect(cam.position.y).toBeCloseTo(1.94);
    expect(cam.position.z).toBeCloseTo(-3.591);
  } finally { Object.assign(FRAME, was); }
  cam.aspect = 16 / 9;
  frame();
  expect(cam.view?.enabled).toBe(false);
  expect(cam.fov).toBe(settings.fov - 12);
});


it('frames a vertical game without changing the plaza framing', () => {
  const before = { ...FRAME }, camera = new PerspectiveCamera(60, 0.46), follow = new Follow();
  const person = { ...walker(), y: 15 };
  follow.update(camera, person, { yaw: 0, pitch: 0 }, TICK, undefined, true, { back: 1.55, up: 0.35, pitch: 0.16 });
  expect(camera.position.z).toBeCloseTo(-3.15 * 1.55 * Math.cos(0.16));
  expect(camera.rotation.x).toBeCloseTo(-0.16);
  expect(camera.position.y).toBeGreaterThan(17);
  expect(FRAME).toEqual(before);
});

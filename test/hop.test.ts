/** Hop the line. Cross at z = -2 in the air to win. No changes to the shared controls or view. */
import { PerspectiveCamera, Scene } from 'three';
import { expect, it, vi } from 'vitest';
import type { GateGame } from '../src/games/gate';
import { Pace } from '../src/pace';
import { Follow } from '../src/render/follow';
import { nameAt, project } from '../src/render/onename';
import { Emote } from '../src/sim/emotes';
import { TICK, stride, walker } from '../src/sim/stride';
import { Steering } from '../src/steering';
import { bodies } from './measure';

vi.stubGlobal('addEventListener', () => {});
vi.stubGlobal('innerWidth', 1280);
vi.stubGlobal('innerHeight', 720);
vi.mock('../src/render/clothes', async () => { const { Texture } = await import('three'); return { clothesOf: () => [new Texture(), undefined] }; });
const { Actor, Place } = await import('../src/render/stage');

it.each([true, false])('Hop the Line, with jump = %s', async (jump) => {
  await bodies();
  const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9), follow = new Follow();
  const keys = new Steering(), pace = new Pace(), runner = walker();
  const actor = new Actor(new Place(0, 0, 0), 'island0', [0, 0], runner.yaw).enter(scene);
  let result = '', sound = 0, sign;
  const game = {
    lobby() { sign = 'Jump over the line'; },
    start() { game.session(walker()); },
    session(p) { Object.assign(runner, p); keys.yaw = runner.yaw; },
    tick() {
      if (result) return;
      stride(runner, keys.direction());
      if (runner.z <= -2) { result = runner.grounded ? 'Try again' : 'Cleared'; runner.speed = 0; }
    },
    frame(dt, now) {
      actor.walk(runner, dt, now);
      follow.update(camera, runner, keys, dt);
      camera.updateMatrixWorld();
      sign = nameAt(camera, runner, 0);
      expect(sign.hidden).toBe(false);
      expect(sign.x).toBeGreaterThan(0);
      expect(sign.x).toBeLessThan(innerWidth / 2);
      expect(sign.y).toBeGreaterThan(0);
      expect(sign.feet).toBeLessThan(innerHeight);
    },
    sound(effects) { sound = effects; },
    end() { actor.dispose(); pace.forget(); },
  } satisfies GateGame<typeof runner>;
  game.lobby();
  expect(sign).toBe('Jump over the line');
  game.start();
  keys.down.add('KeyW');
  for (let frame = 0; frame < 20; frame++) {
    if (jump && frame === 9) keys.down.add('Space');
    pace.pass(2 * TICK, false);
    while (pace.step()) game.tick();
    game.frame(2 * TICK, frame / 30);
  }
  expect(result).toBe(jump ? 'Cleared' : 'Try again');
  expect(project(camera, 0, 0, -2).behind).toBe(false);
  game.sound(0.5);
  expect(sound).toBe(0.5);
  actor.act(Emote.wave, 1);
  game.frame(TICK, 1);
  expect(actor.p.emote).toBe(Emote.wave);
  game.end();
  expect(scene.children).toEqual([]);
});

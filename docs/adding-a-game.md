# Add a game

Put one playable rule in `src/games/<name>/` and a round in `test/<name>.test.ts`. Use the shared walk, jump, buttons and shoulder view. At the top of your game’s `entrance.ts`, list only the [defaults](feel.md) that play requires you to change and why.

## Try a round without a browser

Hop the Line gives you a second to cross z = −2. You win if your feet are off the ground **on the crossing tick**.

```ts
import { expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { walker, stride, TICK } from '../src/sim/stride';
import { Steering } from '../src/steering';
import { Follow } from '../src/render/follow';

it.each([true, false])('crosses in the air with jump = %s', jump => {
  const p = walker(), keys = new Steering(), follow = new Follow();
  const camera = new PerspectiveCamera(60, 16 / 9);
  keys.yaw = p.yaw; // W goes towards negative z
  keys.down.add('KeyW');
  for (let tick = 0; tick < 60 && p.z > -2; tick++) {
    if (jump && tick === 18) keys.down.add('Space');
    stride(p, keys.direction());
    follow.update(camera, p, keys, TICK);
    camera.updateMatrixWorld();
  }
  expect(p.z).toBeLessThanOrEqual(-2);
  expect(!p.grounded).toBe(jump);
  const head = new Vector3(p.x, p.y + 1.6, p.z).project(camera);
  expect(head.x).toBeGreaterThan(-1);
  expect(head.x).toBeLessThan(0); // leave the centre clear
  expect(Math.abs(head.y)).toBeLessThan(1);
});
```

Run `npx vitest run --maxWorkers=2 test/hop.test.ts` for the worked example, then run your test and `npx tsc --noEmit`.

## Connect it to the room

Import `GateGame` as a type from `src/games/gate`. Return an object that `satisfies GateGame<YourSession>`. Wire its lazy import and these methods into `src/main.ts` before adding the gate to `GATES` in `src/plaza/layout.ts`. The page owns loading, the wipe, settings and connections.

- `lobby(dt, seconds)` shows waiting players, Start for the host and Plaza for everyone. Call `plaza.comeOut()` to return.
- `start(room)` gives everyone a fixed seat, including friends still outside. `session(next)` takes the host or guest session. Wait for the first snapshot. Send guests only public state and their own secrets.
- `tick()` runs at 60 Hz, even for a hidden host. Guests send keys. The host decides results. Use `stride(p, controls.read(), TICK, fence)` with the page’s controls. Optional `fence(p)` corrects position and velocity at walls. For a standalone loop use `Pace` from `src/pace` and call `pace.pass(elapsedSeconds, hostingFriends)`, then `while (pace.step()) game.tick()`.
- `frame(dt, now)` uses seconds. Set camera aspect. Call `follow.update(camera, p, controls, dt, clear, cut)` then `camera.updateMatrixWorld()`. Optional `clear(x, z, yaw, limit)` returns metres free along `(-sin(yaw), -cos(yaw))`. Set `cut` on arrival.
- `sound(effects, music)` gets two levels from 0 to 1. Voice and mic indicators stay with the room.
- `end()` shows results. On exit unlock controls, stop effects and game messages, dispose actors and return to the lobby. Keep the invite code.

## Drawing

Pass the page’s existing `view` to the game as a `Drawing` from `src/render/drawing.ts`. Build a `LitScene` once in `src/games/<name>/entrance.ts`. The scene makes the sky, lights and fog. Use sRGB colours and point the direction towards the light.

```ts
import { LitScene } from '../../render/light';
import { pictureHeight } from '../../glass';

const scene = new LitScene({
  sun: ['#ffe5bb', 2.6], direction: [-40, 45, 8],
  sky: ['#d8efff', '#b69974', 1.1], zenith: '#488fc2',
  fog: ['#bbd6dd', 0.0045], air: 0.025, glow: 0.95, exposure: 1.12,
});

// Inside frame(dt, now), both in seconds
drawing.fit.update(scene, dt);
camera.aspect = innerWidth / pictureHeight();
camera.updateProjectionMatrix();
// Move the actors and camera here.
scene.aim(p.x, p.y, p.z);
drawing.draw(scene, camera, now);
```

For moonlight start with `new LitScene(night)`. Indoors set `zenith: false` and `air: 0`. Higher `glow` means only brighter things bloom. Set `bloom`, `saturation` and `contrast` relative to the night picture, where all three are 1. Set `lamps: [reach, decay, count]` and move `scene.lights` in place. Set unused intensities to zero. See the casino’s `render/light.ts` for floor and air maps and reflections.

Build scenery with `shape`, `solid` and `surface` from `src/render/kit.ts`. The fourth colour component holds a pattern from `patterns.ts`, such as `WORN`, `WOOD_X`, `IRON` or `STONE`. For polished surfaces and mapped grain use `FINISHES` from `finishes.ts`. People use `skinned` from `skin.ts`.

The next place’s first `fit.update` releases the previous shadows, baked lighting and reflections. For a room built on entry, call `drawing.release(scene)` when leaving. Pass detached props after the scene so they’re released too. For a temporary cast, create one `Wardrobe` per room, get each outfit with `wardrobe.body(key)` and call `wardrobe.dispose()` to stop downloads and free the models. The canvas, quality settings and passes belong to the page.

## People and prompts

Import `Actor` and `Place` from `src/render/stage`, `wearing` from `src/render/cast`. Create `new Actor(new Place(0, 0, 0), wearing('plaza', look), [0, 0], p.yaw).enter(scene)` once per seat. Call `actor.walk(p, dt, now)` each frame, `actor.act(number, now)` once per emote and `actor.dispose()` on departure.

From `src/render/onename`, `nameAt(camera, p, seat)` returns `{ id, x, y, feet, hidden }` and `project(camera, x, y, z)` returns `{ x, y, behind }` in CSS pixels. Skip hidden names and points behind you. In tests set `innerWidth` and `innerHeight` with `vi.stubGlobal`. To keep nearer names call `oneName(boxes, gone)` with `{ id, x, y, w, h, far }` for centre, half sizes and distance. Keep the same `Set<number>` of hidden IDs between frames.

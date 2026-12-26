# Add a game

Put one playable rule in `src/games/<name>/` and a round in `test/<name>.test.ts`. Use the shared walk, jump, buttons and shoulder view. At the top of your game’s `entrance.ts`, list only the [defaults](feel.md) that play requires you to change and why.

## Try a round without a browser

Hop the Line gives you a second to cross z = −2. You win if your feet are off the ground **on the crossing tick**.

```ts
import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { walker, stride, TICK } from '../src/sim/stride';
import { Steering } from '../src/steering';
import { Follow } from '../src/render/follow';

it.each([true, false])('crosses in the air with jump = %s', jump => {
  const p = walker(), keys = new Steering(), view = new Follow();
  const camera = new PerspectiveCamera(60, 16 / 9);
  keys.yaw = p.yaw; // W goes towards negative z
  keys.down.add('KeyW');
  for (let tick = 0; tick < 60 && p.z > -2; tick++) {
    if (jump && tick === 18) keys.down.add('Space');
    stride(p, keys.direction());
    view.update(camera, p, keys, TICK);
    camera.updateMatrixWorld();
  }
  expect(p.z).toBeLessThanOrEqual(-2);
  expect(!p.grounded).toBe(jump);
});
```

## Connect it to the room

Import `GateGame` as a type from `src/games/gate`. Return an object that `satisfies GateGame<YourSession>`. Wire its lazy import and these methods into `src/main.ts` before adding the gate to `GATES` in `src/plaza/layout.ts`. The page owns loading, the wipe, settings and connections.

- `lobby(dt, seconds)` shows waiting players, Start for the host and Plaza for everyone. Call `plaza.comeOut()` to return.
- `start(room)` gives everyone a fixed seat, including friends still outside. `session(next)` takes the host or guest session. Wait for the first snapshot. Send guests only public state and their own secrets.
- `tick()` runs at 60 Hz, even for a hidden host. Guests send keys. The host decides results. Use `stride(p, controls.read(), TICK, fence)` with the page’s controls. Optional `fence(p)` corrects position and velocity at walls. For a standalone loop use `Pace` from `src/pace` and call `pace.pass(elapsedSeconds, hostingFriends)`, then `while (pace.step()) game.tick()`.
- `frame(dt, now)` uses seconds. Set camera aspect. Call `view.update(camera, p, controls, dt, clear, cut)` then `camera.updateMatrixWorld()`. Optional `clear(x, z, yaw, limit)` returns metres free along `(-sin(yaw), -cos(yaw))`. Set `cut` on arrival.
- `sound(effects, music)` gets two levels from 0 to 1. Voice and mic indicators stay with the room.
- `end()` shows results. On exit unlock controls, stop effects and game messages, dispose actors and return to the lobby. Keep the invite code.

## People and prompts

Import `Actor` and `Place` from `src/render/stage`, `wearing` from `src/render/cast`. Create `new Actor(new Place(0, 0, 0), wearing('plaza', look), [0, 0], p.yaw).enter(scene)` once per seat. Call `actor.walk(p, dt, now)` each frame, `actor.act(number, now)` once per emote and `actor.dispose()` on departure.

From `src/render/onename`, `nameAt(camera, p, seat)` returns `{ id, x, y, feet, hidden }` and `project(camera, x, y, z)` returns `{ x, y, behind }` in CSS pixels. Skip hidden names and points behind you. In tests set `innerWidth` and `innerHeight` with `vi.stubGlobal`. To keep nearer names call `oneName(boxes, gone)` with `{ id, x, y, w, h, far }` for centre, half sizes and distance. Keep the same `Set<number>` of hidden IDs between frames.

Run `npx vitest run --maxWorkers=2 test/hop.test.ts` for the worked example, then run your test and `npx tsc --noEmit`.

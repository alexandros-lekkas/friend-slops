# Add a game

Start with one rule you can play in a test. In Hop the Line, you win by crossing z = −2 in the air. Put the rule in your own `src/games/<name>/` and the round in `test/<name>.test.ts`. At the top of the game’s `entrance.ts`, list only changes the game needs and why. With no changes, use the walk, jump, buttons and shoulder view below.

## A round without a browser

This is enough to start a Vitest test. Import `it` and `expect` from `vitest`. Put the state inside the test so a replay starts clean.

```ts
import { PerspectiveCamera } from 'three';
import type { GateGame } from '../src/games/gate';
import { walker, stride, TICK } from '../src/sim/stride';
import { Steering } from '../src/steering';
import { Follow } from '../src/render/follow';
import { nameAt, project } from '../src/render/onename';

const p = walker(), keys = new Steering(), view = new Follow();
const camera = new PerspectiveCamera(60, 16 / 9);
keys.yaw = p.yaw; // W goes towards negative z
keys.down.add('KeyW');
keys.down.add('Space'); // delete to release early
stride(p, keys.direction()); // one tick, 1/60 s
view.update(camera, p, keys, TICK);
camera.updateMatrixWorld();
```

Repeat the tick until the player reaches the line. Check `p.grounded` **on the crossing tick**. Run a second round without jumping. Set `innerWidth` and `innerHeight` with `vi.stubGlobal` before using `nameAt(camera, p, seat)` for a name or `project(camera, x, y, z)` for a prompt. Skip hidden names and points marked `behind`. Use `oneName(boxes, gone)` from the same file to keep the nearest overlapping name, retaining the Set between frames.

## Connect it to the room

Return an object that `satisfies GateGame<YourSession>`. All seven methods return void.

- `lobby(dt, seconds)` shows the waiting players, Start for the host and Plaza for everyone. Call `plaza.comeOut()` to return.
- `start(room)` gives each member a fixed seat. Start the entire room, including friends still outside. `session(next)` takes the host or guest session. Wait for the first snapshot. Send guests only public state and their own secrets.
- `tick()` runs once per step, even for a hidden host. Read the page’s `controls.read()` once. Pass that directly to `stride`. A guest sends keys, the host decides results. Use `Pace` from `src/pace` only for a standalone loop. Call `pace.pass(elapsedSeconds, hostingFriends)`, then `while (pace.step()) game.tick()`.
- `frame(dt, now)` uses seconds. Update the camera aspect, then use the code above with `controls` in place of `keys`. For walls pass a fifth argument `(x, z, yaw, limit) => metresClear` measured along `(-sin(yaw), -cos(yaw))`. Pass true sixth to cut on arrival.
- `sound(effects, music)` gets two levels from 0 to 1. The page keeps voice, mic indicators and settings connected.
- `end()` shows results. On exit unlock controls, stop effects and game messages, dispose actors and return to the lobby. Keep the invite code.

Add a playable gate to `GATES` in `src/plaza/layout.ts`. Wire its lazy import and the methods above into `src/main.ts` at room start, tick, frame and exit. The page owns the wipe, loading screen and connections. A gate entry alone does not dispatch a game.

## People

Use `Actor` and `Place` from `src/render/stage` and `wearing` from `src/render/cast`. Create `new Actor(new Place(0, 0, 0), wearing('plaza', look), [0, 0], p.yaw).enter(scene)` once per seat. Call `actor.walk(p, dt, now)` each picture, `actor.act(number, now)` once per emote and `actor.dispose()` on departure. Use the same look index throughout.

Run `npx vitest run --maxWorkers=2 test/hop.test.ts` for the worked example, then run your test and `npx tsc --noEmit`.

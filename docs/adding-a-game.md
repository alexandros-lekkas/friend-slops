# Add a game

A game lives in `src/games/<name>/`. Append one entry to `GATES` in `src/games/load.ts`. Keep the order, as room numbers travel over the wire.

## Play the example

Copy [Hop the Line](../test/hop) into the game folder, adjusting the imports for its new home. From the repository root run

```sh
mkdir -p src/games/hop
for f in rules gate entrance; do
  sed "s|'../../src/games/|'../|g; s|'../../src/|'../../|g" test/hop/$f.ts > src/games/hop/$f.ts
done
```

Add this one line inside `GATES`. Give your game a unique name, a colour for the pad and a free angle in radians. Zero faces the arrivals, positive angles turn right. Allow roughly a radian between gates.

```ts
  { game: 'hop', turn: 1.55, color: '#20aaa0', model: () => import('./hop/gate'), load: () => import('./hop/entrance') },
```

Run `npm run dev -- --port 5385 --strictPort` on a free port. Open `/?test`, host a room, turn right with D and walk through the pad with W. Start, run forward, then jump across the stripe. Use Again or Plaza. `window.game().gate?.current` shows your session. The host invites the whole room, including friends still outside.

## Make your own

**gate.ts** exports a default function returning a Three.js group or mesh. Put its feet at the origin and face +z. Leave the middle clear for a door. The plaza places the model at the pad. Keep imports small. The entrance loads when someone approaches or receives an invitation.

**rules.ts** runs without a browser. Use `walking` for a level floor and the usual controls. Here is a race to z = −4.

```ts
import { walking } from '../party/walking';

export const race = walking({
  create: () => ({ winner: -1 }),
  step({ players, state }) {
    const first = players.find(p => p.here && p.z <= -4);
    if (first) state.winner = first.id;
  },
  over: w => w.state.winner >= 0 || w.clock >= 30,
});
```

**entrance.ts** gives the game a title, limits, scene and result. Return a seat number or a short result for a draw or a team.

```ts
import { game } from '../game';
import { box, shape, solid, surface } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';
import { race } from './rules';

export default game({
  title: 'Dash', players: [2, 8], rules: race,
  winner: w => w.state.winner < 0 ? 'Draw' : w.state.winner,
  prompt: () => 'Cross the line',
  scene(scene) {
    scene.add(solid([
      shape(box(16, 1, 16), '#cc8844', WOOD_X, { at: [0, -0.5, 0] }),
      shape(box(16, 0.02, 0.3), '#ffffff', WOOD_X, { at: [0, 0, -4] }),
    ], surface));
  },
});
```

The page handles the roster, voice, invites, pause, settings, results, replay and return. It draws the friends in their usual outfits with a shoulder camera. Add only what your game changes.

- **Time and space.** Metres and seconds. The host calls `step(w, events)` after movement at 60 Hz. `w.clock` starts at zero. Browser timestamps such as `performance.now()` use milliseconds. The game receives seconds, including `dt` and `seconds` for drawing.
- **Spawning.** Players start on z = 0 facing −z, at x = 0, 1.3, −1.3, 2.6, −2.6 and so on. Use `spawn(p, w)` to change this. Avatar yaw follows movement. Camera yaw starts with the avatar and turns independently.
- **Movement.** `fence(p, w)` runs after each stride on both host and predicting guest. Correct position and velocity there. `stride` lands at y = 0. Test holes in `step` from `p.grounded` and x,z. For other ground or motion implement [Rules](../src/games/party/types.ts) with the same movement in `drive` and `predict`. Keep exceptions and their reasons at the top of the entrance.
- **Drawing.** Build once in `scene(scene, signal)`. Set initial poses there, since the lobby shows the scene before play. Optionally return `(w, dt, seconds, me) => { … }` to animate. The `me` argument in drawing and `prompt(w, me)` is your seat number. A replay has fresh state. Use the signal for listeners and downloads. The page releases actors, scenery and materials on exit. Set `mood` for different light, `outfit` for registered clothes and `clear(x,z,yaw,limit)` for camera clearance along `(-sin(yaw), -cos(yaw))`.
- **Actions.** Use `walking<State, Action, Event>`. Supply `valid(a)` to reject malformed choices, then check ownership, turn and price in `act(w, seat, a, events)`. Add `buttons: [{ label: 'Push', key: 'KeyE', action: { k: 'push' } }]` to the entrance. Use KeyE, KeyF or KeyG for X, Y or B on a standard gamepad. Roles are optional.
- **Sound.** Push public events into `events`. Use `event(e, me, sound)` in the entrance and `sound.effect('bounce', { gain: 0.6 })`. Try `click`, `jump`, `land`, `pickup`, `knock` or `clang`. Import `effects` from `../../audio` for the list. Voice and effects have separate levels.
- **Privacy.** Keep state JSON-safe. `visible(w, seat)` returns the complete state that guest may see. Player fields and events are public. Keep secrets in state. Only the host decides winners.
- **Room.** A stable seat is `p.id`. Skip departed players with `p.here`. A returning player resumes that seat. New players wait for the next walking round. If the host leaves, friends return to the plaza. The session handles round IDs, acknowledgements, input checks, prediction and snapshots at 20 Hz. Internally `Lobby.gate('', packet)` goes to the host and `Lobby.gate(peer, packet)` to one guest.

## Check

Keep tests inside your game folder. See [the example tests](../test/hop.test.ts). Run `npx vitest run --maxWorkers=2 test/hop.test.ts src/games/hop` and `npx tsc --noEmit`. Play with two tabs, reload one guest, try Again, then Plaza. Check desktop and touch in Chrome with Playwright, available after `npm ci`.

# Add a game

A game is one folder, `src/games/<name>/`, and one line in `src/games/load.ts`. For that it gets a gate on the next free place of the plaza, with the path, the ground and the trees cleared for it. Behind the gate it has a lobby with friends, invite and start. Walking, camera, light, voice, pause, touch, gamepad, results and the way back are there too. Its files are fetched when somebody comes near the gate.

## Copy the example

Hop the Line is a whole game in three files: first over the stripe in the air wins. The product leaves it out, and the tests play it from [test/hop](../test/hop). From the root of the repository:

```sh
npm ci
mkdir -p src/games/hop
for f in rules gate entrance; do
  sed "s|'../../src/games/|'../|; s|'../../src/|'../../|" test/hop/$f.ts > src/games/hop/$f.ts
done
```

Add the line at the end of `GAMES` in `src/games/load.ts`:

```ts
  { game: 'hop', color: '#20aaa0', model: () => import('./hop/gate'), load: () => import('./hop/entrance') },
```

Run `npm run dev`, open the address with `/?test` behind it, host a room and turn right. Yours is the gate after the casino. Walk through, start, run and jump. Then make it your own, one file at a time.

### rules.ts: what happens

No browser in here, so tests can play it. Everything is in metres and seconds. The host runs `step` 60 times a second, after everybody has moved.

```ts
import { walking } from '../party/walking';

/** First over the stripe in the air. Crossing on foot costs another run. */
export const hop = walking({
  create: () => ({ winner: -1 }),
  fence(p) {
    p.x = Math.min(6.6, Math.max(-6.6, p.x));
    p.z = Math.min(6.2, p.z);
  },
  step({ players, state }) {
    for (const p of players) {
      if (!p.here || p.z > -2) continue;
      if (!p.grounded) { state.winner = p.id; break; }
      p.z = p.vz = 0;
    }
  },
  over: (w) => w.state.winner >= 0 || w.clock >= 15,
});
```

### gate.ts: what stands on the plaza

Feet at the origin, front towards +z, about 7 wide, with the middle free for a door. Whatever belongs around it, such as walls, plants or lamps, goes in here too. Keep it small, as everybody on the plaza downloads it. The parts are `box`, `tube` and the others in `src/render/kit.ts`, the surfaces are in `src/render/patterns.ts`.

```ts
import { box, shape, surface, solid, tube } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';

/** A hurdle. Feet at the origin, front towards +z. */
export default () => solid([
  ...[-1, 1].flatMap((side) => [
    shape(tube(0.17, 0.22, 4), '#f9c448', WOOD_X, { at: [3 * side, 2, 0] }),
    shape(box(1, 0.3, 1.5), '#134879', WOOD_X, { at: [3 * side, 0.15, 0] }),
  ]),
  ...Array.from({ length: 11 }, (_, i) => shape(box(0.6, 0.54, 0.4), i % 2 ? '#ee5145' : '#fffcec', WOOD_X, { at: [(i - 5) * 0.6, 3.8, 0] })),
], surface);
```

### entrance.ts: how it looks inside

```ts
import { game } from '../game';
import { box, shape, surface, solid } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';
import hurdle from './gate';
import { hop } from './rules';

export default game({
  title: 'Hop the Line', players: [1, 8], rules: hop,
  winner: (w) => w.state.winner < 0 ? 'Time’s up!' : w.state.winner,
  prompt: (w) => 'Jump the stripe · ' + Math.max(0, Math.ceil(15 - w.clock)) + 's',
  scene(scene) {
    const end = hurdle();
    end.position.z = -5;
    end.scale.y = 0.72;
    scene.add(end, solid([
      ...Array.from({ length: 22 }, (_, i) => shape(box(14, 0.45, 0.59), i % 2 ? '#b76532' : '#c47c4c', WOOD_X, { at: [0, -0.225, i * 0.6 - 6] })),
      shape(box(14, 0.015, 0.25), '#fff4af', WOOD_X, { at: [0, 0, -2] }),
    ], surface));
  },
});
```

## Everything you can set

**The line in load.ts**

| | | Without it |
|---|---|---|
| `game` | A name of your own, for messages | needed |
| `color` | The curtain between plaza and game | needed |
| `model` | The gate, as above | needed |
| `load` | The entrance, as above. Keep the file name `entrance.ts`: the build finds a game's own files by it | needed |

**`game({ … })` in entrance.ts**

| | | Without it |
|---|---|---|
| `title` | Over the lobby | needed |
| `players` | `[fewest, most]`, up to 8 | needed |
| `rules` | From rules.ts | needed |
| `winner(w)` | The seat that won, or words such as `'Draw'` | needed |
| `scene(scene, signal)` | Build the place once. Return `(w, dt, seconds, me) => { … }` to move things in every picture. Give `signal` to listeners and downloads | needed |
| `mood` | Light, sky and fog: `day` or `night` from `src/render/light.ts`, or your own `{ ...day, sun: ['#ffd0a0', 3] }` | `day`, the light of the plaza |
| `color` | Of the main button | `'#ffc044'` |
| `music` | `'plaza'`, `'menu'` (a night by the fire) or `'silent'` | `'plaza'` |
| `outfit` | Clothes for everybody, a name from `WEARS` in `src/render/cast.ts` | `'plaza'`, their own |
| `prompt(w, me)` | One short line at the top | none |
| `buttons` | `[{ label: 'Push', key: 'KeyE', action: { k: 'push' } }]`. KeyE, KeyF and KeyG are X, Y and B on a gamepad | none |
| `event(e, me, sound)` | What to do with an event from the rules, such as `sound.effect('knock')`. The names are in `effects` in `src/audio.ts` | nothing |
| `clear(x, z, yaw, most)` | How far the camera may stand behind somebody, for walls | always `most` |

**`walking({ … })` in rules.ts**

| | | Without it |
|---|---|---|
| `create()` | The state at the start of a round. JSON only | needed |
| `step(w, events)` | What happens. `w` has `players`, `clock` and your `state`. Push events for sounds and sparks | needed |
| `over(w)` | Whether the round is over | needed |
| `spawn(p, w)` | Where `p` starts | in a row on z = 0, facing −z |
| `fence(p, w)` | Keep `p` inside. Host and guest both run it, so no luck in here | no edge |
| `valid(a)` | Whether an action from a button has the right shape | every action is refused |
| `act(w, seat, a, events)` | Do it, after checking whose turn it is | nothing |
| `visible(w, seat)` | The state this seat may see, for secrets | everything |

A player's `id` is their seat and stays theirs. Skip those with `here` false: they left, and get their seat back when they return. Players and events are public, so secrets belong in the state. Whoever comes during a round plays the next one.

## If walking is not enough

Write [Rules](../src/games/party/types.ts) yourself for another way of moving, with the same movement in `drive` and `predict`. For your own screens and cameras extend `Round` from [gate.ts](../src/games/gate.ts), which keeps the lobby, the pause menu and the network. [Broke by Midnight](broke-by-midnight.md) does both and still has only its line. Hungry Totem is older: its line has no `model` and no `load`, as its shrine is part of the plaza and its match lives in `src/main.ts`.

## What needs a second place

- **New clothes**: a builder in `CLOTHES` in `src/render/cast.ts`, then the bake described in [AGENTS.md](../AGENTS.md), and a pattern for the files in `tools/packs.mjs` so only your players download them.
- **New sounds**: the bank in `src/audio/bank.ts`. Let `only` give them the name of your gate, and they are made when somebody walks up to it.
- **A fifth game**: the plaza has four places, `PLACES` in `src/games/load.ts`. Another one needs more plaza.

## Check

Put your tests in your folder, as in [test/hop.test.ts](../test/hop.test.ts).

```sh
npm run typecheck
npx vitest run src/games/hop test/plaza.test.ts test/newgate.test.ts
```

Then play it in two windows: reload one in the middle of a round, press Again, go back to the plaza. Look at it on a phone too.

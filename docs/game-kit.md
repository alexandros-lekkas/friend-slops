# The game kit

Everything a gate game can use. To start one, see [Add a game](adding-a-game.md). The examples come from Hop the Line in [test/hop](../test/hop).

### rules.ts: what happens

No browser in here, so tests can play it. Everything is in metres and seconds. The host runs `step` 60 times a second, after everybody has moved.

```ts
import { goTo, imperfect, personality, reacted } from '../party/bots';
import { walking } from '../party/walking';

/** First over the stripe in the air. Crossing on foot costs another run. */
export const hop = walking({
  create: () => ({ winner: -1 }),
  bots: 4,
  bot: (p, { clock }) => {
    const who = personality(p.id, 'hard');
    if (!reacted(clock, 2 + p.id * 0.6, who)) return {};
    return imperfect({ ...goTo(p, { x: p.x, z: -4 }), jump: p.z < -1.3 }, clock, who);
  },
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

### Bots

`bot(p, world)` returns keys in world coordinates. [bots.ts](../src/games/party/bots.ts) has small, pure pieces:

```ts
const who = personality(p.id, 'medium'); // 'easy', 'medium' or 'hard'
const keys = chase(p, opponent, 0.25);   // lead their velocity by a quarter second
return imperfect(keepIn(p, keys, bounds), world.clock, who);
```

`goTo(p, goal, radius)` stops near a goal; `flee(p, threat)` runs away. `around(p, goal, circles, clearance, side)` steers around round obstacles; keep `side` fixed, include the player's radius in each circle, and use waypoints for a maze. `wander(p, usefulPlaces, clock, seed)` visits useful places. `bounds` is `{ left, right, near, far }` in x/z.

For reactions, save the event's simulation time in your game state and use `reacted(clock, eventAt, who)`. Save the offender's seat and event time to use `grudge(clock, offender, eventAt, who)` when choosing a target. `imperfect` gives occasional mistakes and hesitation; strength changes those and reaction time, not movement speed. All choices derive from the seat seed and simulation clock, so they survive a host change. If a seed needs to differ between rounds, put it in the world too.

`emote(feeling, eventAt, previousClock, clock, who)` gives a one-tick cue (`taunt`, `cheer` or `surprise`) after a score, win or hit. In `step`, map that cue to your game's event and display it in your renderer. The walking keys do not carry emotes. Store the event time in the world, and pass the clock from before and after the step; do not play it every frame.

### gate.ts: what stands on the plaza

Feet at the origin, front towards +z, about 7 wide, with the middle free for a door. Whatever belongs around it, such as walls, plants or lamps, goes in here too. The plaza hangs a pair of curtains in the gate's colour and adds light, drifting sparks and voices. A model with moving doors can return `Object.assign(root, { openGate(amount: number) { … } })` to move those instead of the curtains. Zero is resting, one is open, and a friend inside keeps it partway open. In the gate registration, optional `life: 'cards'` gives it the casino's lamps, cards and band, or `life: 'embers'` the shrine's fire and breathing.

Keep it small, as everybody on the plaza downloads it. The parts are `box`, `tube` and the others in `src/render/kit.ts`, the surfaces are in `src/render/patterns.ts`.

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
import { box, shape, surface, solid, tube } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';
import { palm, rock } from '../../render/plants';
import hurdle from './gate';
import { hop } from './rules';

export default game({
  title: 'Hop the Line', players: [1, 8], rules: hop,
  color: '#ffc044', style: { letters: '#fffcec', plate: '#134879' },
  winner: (w) => w.state.winner < 0 ? 'Time’s up!' : w.state.winner,
  scores: (w) => w.players.map((p) => Math.min(100, Math.max(0, Math.round(p.z * -50)))),
  prompt: (w) => 'Jump the stripe · ' + Math.max(0, Math.ceil(15 - w.clock)) + 's',
  shore: (x, z) => Math.min(-0.05, 1.1 - Math.hypot(x, z) * 0.11),
  inside: (_x, z, pad) => z > 7 - pad,
  scene(scene) {
    const end = hurdle();
    end.position.z = -5;
    end.scale.y = 0.72;
    scene.add(end, solid([
      ...Array.from({ length: 22 }, (_, i) => shape(box(14, 0.45, 0.59), i % 2 ? '#b76532' : '#c47c4c', WOOD_X, { at: [0, -0.225, i * 0.6 - 6] })),
      shape(box(14, 0.015, 0.25), '#fff4af', WOOD_X, { at: [0, 0, -2] }),
      shape(box(14, 2.6, 0.2), '#134879', WOOD_X, { at: [0, 1.3, 7.1] }),
    ], surface));
    for (const [i, x, z] of [[0, -8.6, -3], [1, 8.4, -5.4], [2, 8.2, 2]]) {
      const thing = solid([i ? palm() : rock()], surface);
      thing.position.set(x, -0.05, z);
      thing.rotation.y = i * 2.1;
      scene.add(thing);
    }
    // Whoever is in front wears the hat.
    const hat = solid([shape(tube(0.02, 0.2, 0.42), '#ee5145', WOOD_X, { at: [0, 0.2, 0] })], surface);
    return ({ players }, _dt, _seconds, _me, people) => {
      const first = players.reduce((a, b) => b.z < a.z ? b : a);
      people[first.id].head.add(hat);
    };
  },
});
```

## Everything you can set

**The line in load.ts**

Keep it on one line: the build reads it too. It finds your files by following `model` and `load`, so they may have any name.

| | | Without it |
|---|---|---|
| `game` | A name of your own in lowercase and dashes, for messages and files | needed |
| `color` | The curtain between plaza and game | needed |
| `model` | The gate, as above | needed |
| `load` | The entrance, as above | needed |

**`game({ … })` in entrance.ts**

| | | Without it |
|---|---|---|
| `title` | Over the lobby | needed |
| `players` | `[fewest, most]`, up to 8 | needed |
| `rules` | From rules.ts | needed |
| `winner(w)` | The seat that won, or words such as `'Draw'` | needed |
| `scene(scene, signal, juice)` | Build the place once. Return `(w, dt, seconds, me, people) => { … }` to move things in every picture, in the lobby too, where `w` is a world that has not begun. `people[seat].head`, `.chest` and `.hand` carry whatever you `add` to them. Give `signal` to listeners and downloads | needed |
| `mood` | Light, sky and fog: `day` or `night` from `src/render/light.ts`, or your own, as below | `day`, the light of the plaza |
| `color` | Of the main button | `'#ffc044'` |
| `style` | `{ letters, plate, font? }`: colours of the writing and of the plate under it, and a CSS font | dark on cream |
| `scores(w)` | A number for each seat, for the results | none |
| `shore(x, z)` | Sand and the island's sea: how high the ground is. People walk at 0, the sea lies 0.6 lower, a beach falls about 1 in 10 | none |
| `inside(x, z, pad)` | Whether a wall is nearer than `pad` to this spot. The camera stays out of it. Friends and loose things in the scene fade by themselves when they are in the way, so add what is not a wall or the ground as a mesh of its own | no walls |
| `view(camera, w, dt, stage)` | A camera of your own, such as one from above. Place it and return true; keys then go by the screen. Without it the camera follows from behind | follows |
| `freeCursor` | True keeps the mouse free, to drag and aim with | caught |
| `follow(w, seat)` | Another spot for the usual camera to follow: a disguise, or a friend after you are out | yourself |
| `floor` | True when people always stand and nobody jumps, as on stairs. Hills, steps and lifts one can jump on belong into `floor` of the rules, [as below](#ground-that-is-not-level) | they jump |
| `pose(id, count, runner)` | Change where one person is drawn, just before drawing, as for a load carried by two | as walked |
| `visible(w, id, viewer)` | Whether this viewer sees that person and their name, on the host too. What goes over the line is hidden by `visible` in the rules | everybody |
| `stopped()` | The match has ended or been left | |
| `music` | `'plaza'`, `'menu'`, `'silent'`, or one of the six moods below | `'plaza'` |
| `tension(w, me)` | Number from 0 to 1 blending the mood's calm and tense layers during play | 0 |
| `sounds` | Names of the few effects this game uses, made when its lobby opens | none |
| `outfit` | Clothes for everybody, a name from `WEARS` in `src/render/cast.ts` | `'plaza'`, their own |
| `prompt(w, me)` | One short line at the top | none |
| `buttons` | `[{ label: 'Push', key: 'KeyE', action: { k: 'push' } }]`, [as below](#buttons). KeyE, KeyF and KeyG are X, Y and B on a gamepad | none |
| `event(e, me, sound, juice)` | What to do with an event from the rules, such as `sound.effect('knock')`, whose names are in `effects` in `src/audio.ts`, or `juice.burst('splash', e.x, e.y, e.z)`, [as below](#party-effects) | nothing |

### Buttons

Each shows its key, or the button of the pad in hand, before its word. On a phone it is a round picture beside the jump button, up to five of them, and the word goes once it has been pressed twice. Nothing to do for that. Common words such as Throw, Roll, Build, Smash, Push, Lamp or Door find their picture by themselves; for others give `icon`, a name from `OWN` in [buttons.ts](../src/games/buttons.ts) or `SIGNS` in `src/ui.ts`, or an `<svg>`. Label and icon may depend on the player, and an empty label hides the button:

```ts
buttons: [
  { label: (w, me) => w.players[me].y > 1 ? 'Smash' : 'Throw', key: 'KeyE', action: { k: 'use' } },
  { label: (w, me) => w.state.ghost === me ? 'Boo' : '', key: 'KeyF', action: { k: 'boo' }, ready: (w, me) => 1 - (w.state.ready[me] - w.clock) / 3 },
],
```

`ready` dims it while it is false or below 1, and a number fills a ring. A press still goes to the rules, which decide. Do not place or write on these buttons in a stylesheet of your own, and leave keys out of `prompt`.

Names of friends keep off the prompt, the buttons, each other and your own body by themselves, and stay whole at the edge. They also keep off what your game adds to `document.body` in `scene`, such as a score. On an upright phone the emote button is on the right, 118 to 164 px from the top.

### Ground that is not level

```ts
floor: (w, x, z, seat) => x > 3 ? 1.6 : x > 0 ? x * 0.5 : seat === w.state.ghost ? -1 : 0,
```

In the rules, not in the entrance. People walk up and down slopes and steps of up to half a metre, are stopped by what is higher, fall where it drops, and can jump onto ledges. They also ride whatever rises. Host and guest both ask, many times a second: no luck in it, `sin` and `cos` from `src/sim/exact.ts`, and let what moves go by `w.clock`, since a guest hears of `w.state` later. Start places are put on it by themselves. Drawing the ground is yours.

### Sounds with a place

`sound.effect('knock', { at: e })` for an event with `x`, `y` and `z`, or `{ at: e.id }` for the seat of whoever does it. It is quieter further off and comes from its side, as you look now. Without `at` it is as loud for everybody.

### Music and effects

The six original moods are `sneaky`, `storm`, `race`, `cosy-snow`, `haunted` and `happy-seaside`. Each has two loops that start together. A game can change their balance through one number:

```ts
music: 'race',
tension: (w) => Math.min(1, w.clock / 30),
sounds: ['ref-whistle', 'rope-snap', 'crowd-cheer'],
event: (e, _me, sound) => {
  if (e.type === 'finish') sound.effect('ref-whistle');
},
```

Keep `sounds` to those the game uses. An effect requested without preloading is made on demand, so its first play may wait for the sound worker. `sound.effect(name, { gain, rate, pan, wait })` plays a non-spatial cue. The game can instead use `sound.piece(name)` to put a prepared buffer through its own spatial mixer.

The shared effect names are:

| Material or moment | Effects |
|---|---|
| Glass and ice | `glass-crack`, `glass-shatter`, `glass-clink`, `ice-split` |
| Water | `water-plop`, `splash-big`, `bucket-slosh`, `bubble-trail` |
| Hits and springs | `heavy-thud`, `soft-thud`, `rubber-bounce`, `spring-release` |
| Rope and squeaks | `rope-pull`, `rope-snap`, `rope-swing`, `rubber-squeak`, `toy-squeak` |
| Calls | `ref-whistle`, `fall-whistle`, `sheep-bleat`, `sleepy-snore` |
| Heat and fabric | `pan-sizzle`, `steam-jet`, `cloth-flap`, `cloth-rip` |
| Wood and metal | `wood-knock`, `wood-tumble`, `wood-creak`, `wood-split`, `metal-clang`, `metal-rattle`, `metal-drop`, `key-turn`, `gate-slam` |
| Snow and wind | `snow-crunch`, `snowball-hit`, `wind-gust` |
| Crowd | `crowd-cheer`, `crowd-groan`, `crowd-clap` |

All are synthesized from recipes in `src/audio/party.ts` and balanced against the existing bank. `node tools/sounds.mjs --party --out <directory> --sheet` writes measurement rows, WAVs and spectrograms outside the public repo.

The light is `{ ...day, … }` with any of these. `sun: [colour, strength]` and the `direction: [x, y, z]` it comes from. `sky: [above, below, strength]` is the soft light, `fog: [colour, density]`, `zenith` the top of the sky, or `false` indoors. `lamps: [reach, decay, count]` makes `scene.lights`, which you place and give an `intensity`. `exposure`, `saturation` and `contrast` are of the whole picture, and `glow` (from how bright on) and `bloom` (how much) of what shines. `skin: [r, g, b]` multiplies the light on faces: `[0.82, 1.08, 1.12]` keeps them from turning orange in a sunset.

Ready scenery is in `src/render/`: palms, bushes, ferns and rocks in `plants.ts`, `Fires` in `effects.ts`. They are shapes, so wrap them in `solid([…], surface)`.

**`walking({ … })` in rules.ts**

| | | Without it |
|---|---|---|
| `create()` | The state at the start of a round. JSON only | needed |
| `step(w, events)` | What happens. `w` has `players`, `clock` and your `state`. Push events for sounds and sparks | needed |
| `over(w)` | Whether the round is over | needed |
| `spawn(p, w)` | Where `p` starts | in a row on z = 0, facing −z |
| `bots` | With fewer people than this, bots take the seats that are left. A friend who comes late takes one over | none |
| `bot(p, w)` | The keys a bot presses now: `{ mx, mz, sprint, jump }`, with `mx` and `mz` a direction | they run about near the middle |
| `floor(w, x, z, seat)` | How high the ground is, [as below](#ground-that-is-not-level) | level, at 0 |
| `fence(p, w)` | Keep `p` inside. `p.id` is the seat, for whoever is slower or may go further. Host and guest both run it, so no luck in here | no edge |
| `valid(a)` | Whether an action from a button has the right shape | every action is refused |
| `act(w, seat, a, events)` | Do it, after checking whose turn it is | nothing |
| `visible(w, seat)` | The state this seat may see, for secrets | everything |
| `mend(w)` | The host vanished and the next one knows only what `visible` showed them: call off what hangs on a hidden part, and give stakes back | the state stays as they saw it |

For bots of your own, call `join(name, look)` in `start` of the [Rules](../src/games/party/types.ts) and move them with `stride` from `src/sim/stride.ts` in `step`.

A player's `id` is their seat and stays theirs. Skip those with `here` false: they left, and get their seat back when they return. Players and events are public, so secrets belong in the state. Whoever comes during a round plays the next one.

### Party effects

Every game made with `game({ … })` has these without a line of code: 3, 2, 1, Go! before each round, footprints, a puff of dust and a small squash on landing, a short slow finish, and confetti over the winner. Nobody moves and `clock` stays at 0 while it counts, so a test that plays through the screen has to wait 180 ticks.

For moments of your own, `event` and `scene` get `juice`. Push an event with its place from `step` in the rules, then answer it in `entrance.ts`. The places are in metres and `y` is the ground there. Use what fits:

```ts
event(e, me, sound, juice) {
  if (e.type === 'fell') juice.burst('splash', e.x, e.y, e.z);          // into the water
  if (e.type === 'scored') juice.burst('confetti', e.x, e.y + 1, e.z);  // a point, a goal
  if (e.type === 'bumped') {
    juice.burst('dust', e.x, e.y, e.z);                                 // two run into each other
    if (e.id === me) juice.kick();                                      // and only who was hit feels it
  }
  if (e.type === 'crashed') juice.shake();                              // something heavy lands
}
```

There are also `'sparks'` and `'leaves'`. A fifth argument to `burst` is its strength, from 0 to 3. `kick(strength)` pushes the camera back, up to 0.6 m, and `shake(strength)` rolls it, up to 0.5 radians. Both are gone after a third of a second. Burst once when something happens, never in every picture. With a camera of your own from `view` they work as well: the camera is put back after each picture.

With less motion (Camera shake in the settings, or else what the device asks for) the camera stays still, the finish is not slowed, nobody squashes and a burst has a third of its pieces. The countdown, sounds and events stay, so never let an effect be the only sign of something. It is all local: nothing goes over the line and the rules never hear of it.

It costs little: up to three draw calls while something is in the air or somebody walks, none otherwise. On an RTX 3060 Ti at the size of a phone (585 × 1266), eight people running and hopping took 0.2 ms more for a picture than without any effects, and 0.7 to 2 ms with three double bursts ten times a second. With the processor slowed to a quarter, running was within the noise of ±1 ms. That is one busy machine, not a real phone. `node tools/juice.mjs <directory outside the repository>` measures it again, and `--film` saves pictures of a round.

## Carry, throw, catch and shove

Give your walking state a `things` array and a `moves` record with the helpers from
`src/games/party/things.ts`. Keep item indices stable for the round.

```ts
const rules = walking<Things, ThingAction>({
  create: () => things(thing(0, -0.8), thing(2, -1, 2, 0.38)),
  valid: validThing, act: actThing, step: stepThings,
  over: w => held(w.state, 1) === w.state.things[0],
});
```

The first object takes one person. The second needs two and has a 0.38 m radius.
Grab beside a friend to lift it together. Putting it down, walking too far apart or
leaving releases both grips. With empty hands, grab within reach or press just before
a throw arrives to catch it. Shove picks the closest loose object or friend in front.
Motion assumes level ground at y = 0. A game with walls can constrain loose objects
in its own `step` after `stepThings(w)`.

In `game({ … })`, spread the options returned by `thingView` from
`src/games/party/thing-view.ts`. Supply a Three.js model centred on its origin for
each index. Pass `true` as the second argument for a first-person camera with
the player's own hands during actions.

```ts
...thingView((t, i) => i === 0 ? makeBall(t.radius) : makeCrate(t.radius)),
buttons: [
  { label: 'Grab / drop', key: 'KeyE', action: { k: 'grab' } },
  { label: 'Throw', key: 'KeyF', action: { k: 'throw' } },
  { label: 'Shove', key: 'KeyQ', action: { k: 'shove' } },
],
```

The host chooses every target. The guest draws its own action immediately, follows
the drawn carriers and reconciles loose objects with snapshots. The normal walking
checkpoint includes both grips, velocities and pending catches. See the pass-the-ball
round in `test/things/rules.ts` and the delayed host-and-guest session test in
`test/things.test.ts`.

## When the host leaves

Another friend's browser goes on with the round: same clock, same seats, same state. With `walking` that is there already, as everything is in the world. If you write your own Rules and they know more than the world, fill in two functions:

- `save(game)` returns the rest as plain JSON: what is planned, hidden, on its way or not yet paid.
- `load(world, more)` builds the game again from both.

| The host | What the next one has |
|---|---|
| presses Leave, closes or reloads the tab | Everything as it was at that moment. |
| vanishes, two or more friends stay | Everything of at most about a second before. It was sealed, and each friend has a share of the key (`src/net/heir.ts`). |
| vanishes, one friend stays | What that friend saw last. `more` is `undefined`. |

The last row is the honest rule for one: a single friend with the key could read your cards while you play, so they never get a sealed copy, only the room and who sits where. `load` must not invent what is hidden. The casino gives the stakes of such a poker hand back and plays everything else on.

Whoever left comes back by the same link, into their own seat, as a guest. If only one person is left, they play on alone.

## If walking is not enough

Write [Rules](../src/games/party/types.ts) yourself for another way of moving, with the same movement in `drive` and `predict`. For your own screens and cameras extend `Round` from [gate.ts](../src/games/gate.ts), which keeps the lobby, the pause menu and the network. [Broke by Midnight](broke-by-midnight.md) does both and still has only its line. Hungry Totem is older: its line has no `model`, and `code` instead of `load`, as its shrine is part of the plaza and its match lives in `src/main.ts`.

## What needs a second place

- **New clothes**: a builder in `CLOTHES` in `src/render/cast.ts`, then the bake described in [AGENTS.md](../AGENTS.md) and a pattern under your game's name in `special` in `tools/packs.mjs`, so only your players download them.
- **New sounds**: the bank in `src/audio/bank.ts`. Let `only` give them the name of your gate, and they are made when somebody walks up to it.

## What is downloaded, and kept

Nobody downloads a game before they come near its gate, and the page itself grows by a few hundred bytes for each. Whoever goes in keeps the whole game for playing offline, and it is renewed after a release. Games never visited are not kept.

`tools/packs.mjs` makes this pack from your line: code, styles and pictures only your game imports, your gate and its picture round Slop. What two games need is in the pack of both, and downloaded once. A pack may weigh 1 MB (`gameLimit`), of which the physics engine alone takes 0.9. A game that needs more says so in `special` in the same file.

## Check

Put your tests in your folder, as in [test/hop.test.ts](../test/hop.test.ts).

```sh
npm run typecheck
npx vitest run src/games/hop test/plaza.test.ts test/newgate.test.ts
```

To measure the plaza with extra games, run `node tools/plaza-gates.mjs <original-checkout> <output-directory>` on a machine with Chrome and a GPU. Both checkouts need their dependencies installed. The fixture adds copies of Hop in memory and keeps the first two gates. For the old layout, which had only four places, the fixture continues the ring for the 8- and 12-gate runs.

Measured looking east from the middle at 800 × 450 on an RTX 3060 Ti. Each value is the median of 60 frames after 20 warm-up frames. Frame time includes shadows, post-processing and a pixel readback to wait for the GPU.

| Registered games | Ring draw calls | Clearing draw calls | Ring frame (ms) | Clearing frame (ms) | Ring triangles | Clearing triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 55 | 55 | 9.3 | 9.1 | 278,370 | 278,370 |
| 8 | 63 | 60 | 7.9 | 6.6 | 255,018 | 293,108 |
| 12 | 69 | 60 | 9.0 | 6.6 | 249,251 | 308,375 |

Timing varies with machine load and gate models. The two-game runs draw the same geometry.

Then play it in two windows: reload one in the middle of a round, let the host leave, press Again, go back to the plaza. Look at it on a phone too.

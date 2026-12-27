# Add a game

From the repo root:

```sh
npm ci
npm run game -- ribbon-race
npm run dev
```

Open the local address with `/?test`, host a room and walk to your new gate. The command adds the gate, its picture, a playable round, a test and one line in `GAMES` in `src/games/load.ts`. That line is all the rest of the project knows of your game: its name, its gate, its code and what is kept for playing offline all come from it. Append yours and never reorder, as room numbers follow the list. New gates stand along the path to the east, two per clearing.

Edit `src/games/ribbon-race/`:

- `rules.ts` decides movement, bots, victory and what guests may see. It has no browser code. The host runs `step` 60 times a second. Put hidden state behind `visible`. Events go to everybody, so never put a secret in one. Use `mend` to settle it when another guest takes over as host.
- `gate.ts` builds the small model everybody sees on the plaza. Its feet are at the origin and the front points toward +z.
- `entrance.ts` sets the title, results, colours and scene. Shared `game()` supplies the room, people, walking, camera, light, touch, voice and way back. Keep the starter's `scene()` and change it piece by piece.

Edit `src/games/gates/ribbon-race.webp` if the gate changes. Its picture should show the actual game. To choose a different game name, replace `ribbon-race` in the command and paths above.

```sh
npm run game -- check ribbon-race
```

The check builds and tests the game, reports file, download and frame costs, plays a round on desktop and phone, and saves one sheet showing the gate, lobby, play and results outside the public repo. Review the sheet yourself. Add assertions for any private fields in your game: the generated test cannot know which values are secret. For a full network test, join a second browser, close the host during a round and check that the guest continues. The shared room has host transfer; `rules.mend` must be right for your state.

Only a player who comes near your gate downloads the game, and only one who goes in keeps it for playing offline. All of it together may weigh 1 MB, or the build stops and says so.

[The game kit](game-kit.md) has the rest: bots, scenery, sounds and music, carry and throw, cameras, secrets, and what happens when the host leaves. [Hop the Line](../test/hop.test.ts) is a fuller example of rules and network.

## Comfort

The shared camera uses the player's field of view and `swaying()` from `src/settings.ts`. Custom cameras must do the same. Read `reducedMotion()` each frame for decorative movement; it follows the system live unless the player overrides it. Keep essential game movement, but skip camera shake, roll, zoom punches and decorative travel when reduced. Never strobe: use steady markers or a slow pulse under three flashes a second.

Menu fonts use `--text-scale` (1 or 1.3). Let rows wrap and panels scroll at the larger size, including on a small phone and in landscape. Give every menu control an accessible name and expose selected states. Use names, shapes, numbers or patterns alongside colour for teams and choices. Check those cues in protanopia, deuteranopia and tritanopia simulations. Text needs 4.5:1 contrast, or 3:1 for large text, against its actual background.

Important sounds need an equivalent visible cue. `caption()` in `src/captions.ts` provides short, bounded signs; call it only when the local player could hear the event, using the same distance, walls and visibility rules as the sound. Sound signs remain available while muted. Never reveal hidden roles or speakers. Shared voice already shows the name of an audible, visible nearby speaker.

`test/everygame.test.ts` plays whole rounds of every game in the list by itself, yours too: with bots, idle hands, friends who leave and a host who goes. Whoever acts by a gesture instead of `buttons` adds a line to `GESTURES` in `test/everygame.ts`. For a table of many rounds, `npm run test:long -- everygame -t 'of ribbon-race'`. A role or a job that a seat gets by its number is the same person's every time: draw it with `chance(n)` in `create`.

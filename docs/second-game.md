# A second game

Walking through a gate changes one person's lobby. Starting a match takes the whole room, including anyone still walking or waiting at a different gate. Coming out of the lobby never leaves the room.

## What a game supplies

Each game implements `GateGame<S>` in `src/games/gate.ts`. The session type belongs to the game. Hungry Totem keeps its current functions in `main.ts`. Broke by Midnight lives under `src/games/broke-by-midnight/`.

- **Lobby** draws the game's own waiting screen. Give everyone a way back to the plaza. Only the host gets Start.
- **Start** checks the room and prepares a match for its members. The host assigns seats once. A guest leaving never shifts another player's seat.
- **Session** takes the local host or guest session when it is ready. The host runs the rules. A guest sends input and follows the host's snapshots. Keep secrets on the host.
- **Tick and frame** advance play at 60 steps a second and draw at the browser's pace. A hidden host still ticks. The game owns its camera, controls, models, overlay and effects.
- **Sound** takes the shared effects and music levels. Leave voice chat connected when the picture changes.
- **End** shows the result and leads back out. Stop controls, effects and game messages when leaving. Keep the room and invite code.

## What the library keeps

The plaza owns the gates and wipe. Load a game's drawing code on approach or when the host calls the room into play. The library supplies the clock, loading transition, settings, voice, invitations, room membership and existing peer connections. Pass only game messages between the host and admitted guests. Leave the room proof, player keys and host election in the room.

A player's look is the index in `PEOPLE`. Combine the shared head with a game outfit through `src/render/cast.ts`. A game can have its own staff and props. Leave Hungry Totem's island, roles, private snapshots and results there. The casino keeps its own floor, tables, loans, five nights and standings. Play money ends at the door.

## What the casino needs from the shared controls

On foot it needs a direction, sprint, jump, look angles and one-shot presses for use, shove and throw. The camera needs a first-person view with hands, plus a handoff to each table's fixed view. While seated, give the pointer and keyboard to the table. Keep the same settings, voice control and emote wheel available. An emote needs a stable player seat and a start time so it can play over the walk. Leave the round wipe and loading indicator on the page while the casino fetches its room and waits for the first snapshot.

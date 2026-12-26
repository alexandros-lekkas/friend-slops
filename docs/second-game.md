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

## Hands at the cabinets and counters

No idle first-person hands, including at the bar. Reach in for one act, touch and withdraw. These timings in milliseconds are animation targets from the local press. Never wait for the hand before sending an act or showing the host's result. Skip a late reach, cancel it when leaving, and keep the cards, tiles and numbers clear.

| Place | Act and contact |
| --- | --- |
| Rocket | Press Launch at 90 ms on a bet. Tap Take at 60 ms on a manual grab. No reach for a burst or automatic settlement. |
| Mines | Press Dig at 90 ms, or touch the chosen tile at release using the board's held state and tile centre. A first tile can place the bet too, so use one reach. Tap Take at 60 ms. |
| Plinko | Tap Drop at 70 ms. Retrigger from the current pose for repeated drops. Leave before the first bounce at 360 ms. |
| Hi-Lo | Lay one chip on the chosen box at 120 ms, left for Lower and right for Higher. The dealer turns the card. |
| Wash up | Touch the sponge to the plate at 80 ms. Alternate short strokes with each scrub, about 170 ms apart while held. Lift on release or when the plate pays. |
| Bar | Lift the glass on the local Cheers button (`.toast`). Clink at 140 ms, tip and lower by 650 ms. No cost. The host echoes a `toast` event so nearby friends hear the glasses and see the bartender respond. |
| Shop | Reach for the item on an accepted buy, contact at 120 ms, withdraw with it. For espresso, tip the cup once. |
| The Shark | Slide cash to his desk on Pay at 140 ms. No reach for an automatic midnight collection or a shortfall. |

# A second game

Going through a gate changes one person’s lobby. Start takes the whole room, including friends still on the plaza or at another gate. Plaza leaves the lobby and keeps the room.

## What each game supplies

Implement `GateGame<S>` from `src/games/gate.ts`. Each game chooses its session type. Hungry Totem’s adapter is in `src/main.ts`. The casino’s is in `src/games/broke-by-midnight/entrance.ts`.

- **Lobby** draws the game’s own waiting screen. Give the host Start and everyone Plaza.
- **Start** checks the roster and assigns seats. A guest leaving must leave the other seats in place.
- **Session** takes the host or guest session when ready. The host runs the rules. A guest sends input and follows snapshots. Keep private information such as hole cards on the appropriate side of the wire.
- **Tick and frame** advance the rules at 60 Hz and draw at the browser’s pace. A hidden host still ticks. The game supplies its scenery, lighting values, actions, prompts and any special camera shots.
- **Sound** takes the shared effects and music levels. Stop the game’s audio on exit and leave voice connected.
- **End** shows the results and brings the room back. Release the pointer, stop sending game messages and dispose of the scene’s temporary objects. Keep the same invite code.

## What the library supplies

Register a playable gate in `src/plaza/layout.ts`. Load its game on approach or when the host invites the room. The page owns loading, the wipe, the clock, settings, the renderer, the room and voice. Use the existing connections between the host and admitted guests. Leave proof, reconnection and host election to the room.

Keep each person’s index in `PEOPLE`. Combine the shared head and body with an outfit in `src/render/cast.ts`. Games can add staff and props. The plaza and both games use the same movement, camera and input helpers. See [Broke by Midnight](broke-by-midnight.md) for the casino’s exceptions.

## What stays inside

Hungry Totem keeps the island, secret roles and role cards. The casino keeps its tables, stakes, loans, five nights and receipts. Nothing earned at a table follows anybody onto the plaza.

## Casino table hands

[Table actions and contact times](casino-hands.md) cover each seat. Only a player holding private cards keeps a hand on screen between actions. The table owns the chips, cards, dice and lever, so it remains playable while the outfit loads.

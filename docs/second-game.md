# A second game

Start with [Add a game](adding-a-game.md) and its working sample. Register one line in `src/games/load.ts`. Going through a gate changes one person’s lobby. Start takes the whole room, including friends still on the plaza or at another gate. Plaza leaves the lobby and keeps the room.

## What each game supplies

Give `game` a title, player limits, rules, a scene and a result. The host decides everything. Keep private information such as hole cards in state and supply a view for each seat. The game can add actions, prompts, sounds, outfits and light.

[Broke by Midnight](broke-by-midnight.md) needs its own table cameras, controls, five nightly receipts and sound mix. Its `entrance.ts` extends the same `Round` as `game` and uses the same lobby and pause choices. Hungry Totem’s adapter in `src/main.ts` keeps the island session, secret roles and role cards.

## What the library supplies

- `src/games/shell.ts` loads a game on approach or invitation. It owns one visit at a time, routing packets, voice indicators, drawing and cleanup. The page supplies the wipe, clock, settings, renderer, room and voice.
- `src/games/party/` assigns seats, acknowledges invitations and sends checked inputs and snapshots. A guest leaving keeps the other seats in place. The host steps at 60 Hz even on a hidden page. Drawing follows the browser’s pace.
- `src/games/game.ts` handles the roster, camera, actors, prompts, controls, pause, results, replay and return. A visit can last several rounds. The room keeps the same invitation code.
- Keep each person’s index in `PEOPLE`. Combine the shared head and body with an outfit in `src/render/cast.ts`. Games can add staff and props. Nothing earned at a table follows anybody onto the plaza.

# Friend Slops

Party games for friends in the browser, in one place. Friends meet on a plaza, walk to the gate of a game, play it together and come back. Three.js, TypeScript, Vite, WebRTC through Trystero.

It began on 26 December 2026 as a copy of Hungry Totem 0.57.0, which is its first game. The live Hungry Totem moved over on 27 December 2026. Broke by Midnight is the second gate. Keep it simple: no prizes, coins or shops on the plaza.

## Layout

- [Add a game](docs/adding-a-game.md): one folder, one line in `src/games/load.ts`, from which the doors and the offline pack follow. `src/games/` holds what every game shares. [Broke by Midnight](docs/broke-by-midnight.md) lives in `src/games/broke-by-midnight/`. Keep the casino behind the dynamic import so the first visit stays light.
- [Athens Racing](docs/athens-racing.md) lives in `src/games/athens-racing/`. `race/` in it is a finished game in plain JS with its own three.js, built by `tools/athens-racing/vite.mjs` and shown in a frame. Do not tidy it up or move it to our three: its look hangs on it.
- `src/sim/` is the Hungry Totem match itself. Pure logic with no rendering, network or clock, so tests can run whole matches. `island.ts` is the map, `game.ts` the rules, `bots.ts` the computer players.
- The map in `src/sim/`: `terrain.ts` is coast, hills and ravine, `roads.ts` the roads, `landmarks.ts` the big places and `nooks.ts` the small ones, all built with the pieces in `site.ts`. `island.ts` puts them together. Use `exact.ts` for sin, cos and the like: `Math.sin` differs between browsers.
- `src/sim/school/` is How to play: one file for each chapter, all of the shape in `chapter.ts`. A step ends only when it is done, never by a clock, and only the door ends a chapter. `src/tutorial.ts` draws them, `src/school.ts` is the screen to choose one. No match and no room starts one by itself. How to play and Practice belong to Hungry Totem: they open from its camp, never from the start page. A lesson steps out of the room and comes back to it (`stepOut`, `toCamp`). A host with friends in the room is not offered one.
- `src/net/` connects browsers. `lobby.ts` finds friends, `session.ts` runs a match as host or guest, `wire.ts` is the message format.
- `src/render/` draws. `models.ts` builds every model in code, `view.ts` is the scene and camera.
- `src/audio/` makes all sounds in a worker, from the recipes in `bank.ts`. Those only one game has are named after it (`only`) and are made when somebody comes near its gate. `desk.ts` is the last step before the speakers for every game: volume, limiter, and room for a friend's voice.
- `src/voice.ts` is proximity voice chat. The speaker's browser decides who gets the sound; its rules must never look at roles.
- `src/loading.ts` is what you see while a match loads. `src/ui.css` is the look of all menus: boards from `tools/blender/boards.py`, letters from `tools/board/letters.py`.
- `src/plaza/` is what belongs to no game. `layout.ts` is where everything stands and what goes over the line (no three.js), `place.ts` the park, `board.ts` the buttons to pick a role with, `roles.ts` what comes of it. Going through a gate opens that game's own lobby, in its own look, and Plaza leads back out. A match starts for everybody in the room. Everybody moves themselves and tells the others.
- `src/plaza/slop.ts` is Slop, the star in a party hat who helps on the plaza and is the icon (`favicon.svg`): plain, two eyes, no mouth. It says few and short lines, most of them once, and `chirps.ts` makes a sound for every letter. Its lines are in `Plaza.greet` and `Plaza.watch`. A press on it is the menu: `patches.ts` lists what hangs round it (every gate from the list of games by itself) and `around.ts` finds the room for it. Nothing may be only there.
- The view leans after the mouse (`lean.ts`), on top of where a drag or the keys turned it, and holds still while something that can be pressed is under the cursor. Keys and friends never hear of the lean.
- The look outside the games belongs to the plaza's own world: felt sewn like Slop, hung from the treehouse's rope with pegs. Rope and pegs hold, felt is what one presses. Letters and signs lie on it solid and sharp, never of felt: text in Lexend, the title too, and one colour in SVG. The room code is the bunting. `src/plaza/felt.css` is what it is made of and the only file to change for another look; `neutral.css` and `plaza.css` are where things stand. It is on while `body` has `data-plaza` (`home`, `on`); in a game's lobby and its matches that is gone and `data-inside` is there. Each game keeps its own look for its lobby and its matches. The pictures are rendered: `tools/blender/felt.py`, then `tools/board/felt.py`, which say how at their top.
- Things stand by what they are about, on every device alike: the room at the top left (code, Invite, the way out; who may come in shows after Invite), you at the bottom in the middle (wave, name and person, microphone), the page at the top right (settings, with the sound inside), and by touch the jump at the bottom right. Put nothing in another corner.
- Append one person to `PEOPLE` in `src/people.ts`. Choose skin, hair, face details, optional gear, everyday cut, tints, print, manner (including resting pose and walk) and voice. Set a distinct walking tempo. It changes step length and cadence in the renderer while game speed stays the same. Gear comes from `src/render/accessories.ts` and travels with the person. Hats and hair follow only the head. Straps and bags follow the chest. Never reorder the list. Browsers save and exchange the index. `LOOKS` and `LOOK_IDS` come from it.
- In `src/render/cast.ts` everybody shares bones, height and head size. Sleeve and arm widths follow the cut. To add an outfit, register one builder under a lowercase name in `CLOTHES`. Follow `everyday` for the tint marks and skin. The plaza and island use the same builder, so they share geometry and paint. `wearing('plaza', look)` combines any person and outfit. A bake stores each head and each distinct cut once.
- With the dev server running, `sh tools/cast.sh http://localhost:5173` bakes the cast and all its pictures on a GPU. It uses Chrome, Playwright, Pillow, ImageMagick, ffmpeg and the WebP tools. For just the models run `npm run people -- --cast`. For the portraits, HUD heads, emotes and runners from existing models, run `sh tools/cast.sh --pictures http://localhost:5173`. Check the lineup at `/tools/cast.html`.
- After a change to the plaza, Slop, the light or a person, `npm run home:stills` builds in a temporary directory and retakes every home picture in all four sizes. It needs the GPU and no dev server. Use `npm run home:stills -- --check` to compare a sample without writing pictures.
- `reference/` holds films and pictures to look at, on one machine only. Git ignores it and it must stay so: the repository is public. `fetch.sh` in it gets them again.
- `src/games/load.ts` is the one way a game is loaded: the plaza comes first, each game at its gate, through `bring()`. `tools/packs.mjs` makes an offline pack of each from the same list and holds the size limits. Only games somebody has been in are kept offline.
- `src/start/photo.ts` and the first script in `index.html` show one picture of the title before anything else runs; the living plaza fades in under it. The first moment of the title must therefore be the same every time: no chance, no counting of frames. After changing the plaza, a body, the light or that camera, run `node tools/still.mjs` (with a graphics card) and commit the pictures.
- `src/main.ts` ties menus, clock and matches together. `src/hud.ts` is the overlay.

## Rules

- The host's browser decides everything. Guests send keys and get snapshots 20 times a second. A guest moves its own character at once with the same `movePlayer` and is corrected by the host, so movement code must stay in `movePlayer` and must not use randomness.
- Guests must never be sent the traitor's identity before the match ends. `visibleRole` handles it.
- Every match has its own island, made by `buildIsland(map)` from one number that the host sends to guests. All browsers must build the same one: draw random numbers only from its `rng`, and never sort with a random comparison. Never send guests the match `seed`, which gives the roles away.
- Leave the number at the end of `APP` in `link.ts` as it is, also when rules or messages change. `BUILD` already keeps different versions out of one match, and the old page then gets the new one by itself. With another number the two never find each other, and nobody is told why. Only a new shape of `hello`, `old` or the proof needs it.
- Models and sounds are made in code. Add downloaded assets only with a licence that allows sharing, and credit them in the README.
- As little on-screen text as possible.

## Checking

- `npm test` runs before every deploy, so it must be quick and never fail by luck: same numbers every time (`sameLuck()` for whatever uses `crypto`), no limits in real seconds, and `started()` from `test/play.ts` instead of playing the opening. More islands, more matches and how often each side wins are in `npm run test:long` (`LONG` in `test/play.ts`): run it after changing the map, the rules or the bots.
- After changing the map, `node tools/islands.mjs check --count 340` looks for faults on many islands, `same` compares Node, Chrome and Firefox, and `sheet` draws many maps in one picture.
- `tools/look.mjs` plays your dev server, or the address in `GAME_URL`, in Chrome, saves screenshots and joins two browsers in one room.
- `tools/party.mjs` plays two rounds with Chrome and Firefox in one room and checks offline play. `tools/phone.mjs` checks touch on an emulated phone. `tools/boards.mjs` changes every setting on both boards by touch, without a graphics card. Run both on a machine with a GPU: software rendering makes players look out of sync.
- Chrome restarts its graphics process about a second after launch, which logs a shader error and a lost context. It is not the game.
- `?test` in the address lets scripts use the keyboard without a mouse lock and exposes `window.game()`.
- Public relays come and go. If joining gets slow, time them again and update `RELAYS`.

## Going live

- At friend-slops.aflekkas.com. A push only checks. `gh workflow run deploy.yml --ref main -f target=live` checks and releases main, `-f target=back` gives everybody the version before, and the same again comes back. The first release and the later move of Hungry Totem are in `docs/cutover.md`.
- The addresses from before (hungry-totem, staging-hungry-totem and broke-by-midnight, all .aflekkas.com) only send people to Friend Slops since 27 December 2026: `deploy/moved.js`, published with `gh workflow run moved.yml -f place=totem|staging|casino`. `-f version=<back id of the run>` brings one back. `/carry/` on the first still hands a player's name and album over. Never release from the old repositories: it would overwrite this.
- If the old repository still gets fixes, take them over with `git fetch hungry-totem` and `git cherry-pick` or `git merge hungry-totem/main`, and leave its deploy files out.

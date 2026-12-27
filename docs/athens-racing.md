# Athens Racing

The third gate, along the path to the east. It was a finished game of its own before, and is brought here whole: ten kilometres of the coast road at Vouliagmeni, a roadster, a clock. One person drives against their own best time. With friends in the room the host starts a race for up to eight.

Drive with W A S D or the arrow keys, by thumb on a phone, or with a gamepad or a wheel. V changes the view, R starts again, Escape pauses. At the title Escape or Plaza goes back out. Everything else is in its own Settings.

## How it is brought in

It owns a page: the keys, the canvas, four workers, the styles, its own [three.js](https://threejs.org) 0.170 with patches. So it gets a page: `entrance.ts` puts one into a frame when somebody goes in and throws the frame away when they leave. That frees all of it, and nothing of the plaza has to be put back.

- `race/` is that game, with the folders and names it has at home, so the two can be compared. `race/Tools/play.js` is where it begins. Change its driving, road or look there first, not here.
- `tools/athens-racing/vite.mjs` builds it as it builds itself, into `assets/race-*`, and gives the entrance the page as text (`virtual:athens-racing`). The text is written into an empty frame (not `srcdoc`: Firefox blocks all files of such a frame once our service worker keeps the page), so page and files are always of one version. The dev server serves the same from memory.
- `race/Packed/` holds its models and what is worked out ahead about the coast, taken from a finished build with `node tools/athens-racing/bring.mjs <its dist/index.html>`. The plants fit one road and one ground only: whoever changes `race/Content/` has to bring these again.
- A frame made of text has no address. The build puts `raceAddress` from `race/Tools/address.js` wherever the game says `location`. The race against rivals and the reverse course are the same frame anew with another `#`.
- What it finds on its frame (`frameElement.friends`) is all it knows of us: the room, the volume, the way out, the notch of a phone.

What is not here: its site, leaderboard, telemetry, rooms on its own server and share links. Best times, ghosts and settings stay in the browser.

## Friends

`room.ts` runs in the plaza's page, so the room goes on while the game loads. Every browser simulates its own car and sends it to all others twenty times a second in thirty bytes, straight and without waiting for lost ones (`Lobby.cast`, `Visit.heard`). The host keeps the list of drivers, the start and the results, and passes on hits. Nothing in it is secret.

- The start comes when everybody has loaded, or a minute after the host has. Whoever is ready within a minute after it still drives, on the same clock. Later ones look on.
- Ghosts drive through each other. With Contact they touch, and start two by two.
- When the host leaves, the race goes on: the next one has the whole list, and whoever crossed the line meanwhile says so again.
- Leaving as a guest leads to the plaza and the others race on. The next start calls them in again. When the host goes to the plaza, all do.

`race/Tools/rooms.js` draws the board, the other cars and the podium.

## Check

```sh
npx vitest run --maxWorkers=2 test/athens-racing.test.mjs
node tools/athens-racing/driving.mjs            # its own tests: car, road, contact, controls
npm run build                                   # these need a graphics card:
node tools/athens-racing/look.mjs <folder>      # in and out three times, what is left behind
node tools/athens-racing/friends.mjs <folder>   # two browsers in one room; add: chrome potato leave
node tools/athens-racing/hands.mjs <folder> phone   # or pad
node tools/athens-racing/gate.mjs <folder>
```

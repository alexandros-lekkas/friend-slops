# Friend Slops

Party games for you and your friends, in the browser. Meet on a plaza, walk to a gate, play together.

![Five friends waving with Slop between the stone mouth and the casino](docs/media/plaza.webp)

**[Play now](https://friend-slops.aflekkas.com)**

| Gate | |
|---|---|
| **Hungry Totem** | Escape the island. Feed the totem. Don't trust what it says. |
| **[Broke by Midnight](docs/broke-by-midnight.md)** | Five nights at the casino. Pay the shark, or outrun your friends on the leaderboard. |
| **[Athens Racing](docs/athens-racing.md)** | Ten kilometres of coast road, alone against the clock or eight friends side by side. |

<p><img src="docs/media/hungry-totem.gif" width="49%" alt="Friends flee the killer in the jungle at night"> <img src="docs/media/broke-by-midnight.gif" width="49%" alt="Friends laugh after a lost hand of blackjack"></p>

Up to eight friends in a room. Share a code or a link. No account and nothing to install, on a computer or a phone.

![The plaza with touch controls on a phone](docs/media/phone.webp)

## Run it

You need [Node](https://nodejs.org) 24.

```sh
git clone --depth 1 https://github.com/alexandros-lekkas/friend-slops.git
cd friend-slops
npm install
npm run dev
```

Open the address it prints. To play with yourself, open it in two windows.

## How it is built

- [Three.js](https://threejs.org) draws it, TypeScript and [Vite](https://vite.dev) hold it together. A small library of our own, [three-speedrun](https://github.com/alexandros-lekkas/three-speedrun), keeps it quick on slow devices.
- Friends' browsers talk to each other over WebRTC. One of them is the host and decides what happens, so a host with a slow connection is felt by everybody. If the host leaves, another browser takes over.
- They find each other through public [Nostr](https://nostr.com) relays. Those come and go, so joining sometimes takes a few seconds.
- The rules of a game know nothing of screens or networks, so tests can play whole matches.
- The people, places, music and sounds are made by code in this repository. Voice chat goes from friend to friend and gets quieter with distance.

[AGENTS.md](AGENTS.md) says where everything is. Much of the code was written with AI agents, and that file is what they read too.

## Add a game

Every game is a gate on the plaza. The plaza brings the room, the people, voice, walking and the camera. You bring the rules and the place.

1. Make a folder `src/games/<name>/` with the rules in `rules.ts`, and a test that plays a round.
2. Beside it, put what stands on the plaza in `gate.ts` and how the game looks inside in `entrance.ts`.
3. Add one line to `GAMES` in [`src/games/load.ts`](src/games/load.ts). The plaza finds a place for the gate.

[Add a game](docs/adding-a-game.md) goes through it with a small example. Only have the idea? [Tell us](https://github.com/alexandros-lekkas/friend-slops/issues/new/choose). For anything else, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

*Hungry Totem* is based on *Escape! Curse of the Totem*, a game designed by [adavid05](https://github.com/adavid05). It is rebuilt from scratch with permission, with none of the original's models or sounds.

*Broke by Midnight* takes inspiration from the party game *Gamble With Your Friends*. The casino, rules, characters, artwork and sounds were made for our games. The money is fictional.

*Athens Racing* was a game of its own first and is brought here whole: the car, the coast and the driver are modelled for it. The coast road at Vouliagmeni is drawn from © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors' map, under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/), and its hills from EU-DEM v1.1, "produced using Copernicus data and information funded by the European Union: EU-DEM layers". The driver's hands, face and clothes come from [MakeHuman](https://github.com/makehumancommunity/makehuman) (CC0). Its sounds are recordings from [Freesound](https://freesound.org) (CC0) by editboy23, orlandorizo, peqdavid5, blaukreuz, audible-edge, OBXJohn, kyles, bsumusictech, FunWithSound, EwanPenman11, craigsmith, deerlord, colorsCrimsonTears, apinasaundi, emainta, Kinoton, LewisEmmott5 and sengjinn. The car is an approximation of a BMW Z4 M40i, with no assets of the manufacturer; we have no connection with them.

| Made with | Licence |
|---|---|
| [Three.js](https://threejs.org), with [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT |
| [three-speedrun](https://github.com/alexandros-lekkas/three-speedrun), with AMD FidelityFX Super Resolution 1.0 | MIT |
| [Trystero](https://github.com/dmotz/trystero), with [noble-secp256k1](https://github.com/paulmillr/noble-secp256k1) | MIT |
| [Rapier](https://rapier.rs) | Apache 2.0 |
| [gamepad-wrapper](https://github.com/felixtrz/gamepad-wrapper), in Athens Racing | MIT |
| [Inter](https://rsms.me/inter/), [Barlow Condensed](https://github.com/jpt/barlow), [Chakra Petch](https://github.com/cadsondemak/Chakra-Petch) and Cluster Semi Condensed, a part of [Saira](https://github.com/Omnibus-Type/Saira), in Athens Racing | OFL 1.1 |
| [Cabin](https://fonts.google.com/specimen/Cabin) by Impallari Type, [Nunito](https://fonts.google.com/specimen/Nunito) by Vernon Adams, [Lexend](https://github.com/googlefonts/lexend) by Bonnie Shaver-Troup and Thomas Jockin | OFL 1.1 |

Their full texts go out with the game in [`public/licences.txt`](public/licences.txt). The letters on the wooden boards are our own, painted by `tools/board/letters.py`.

The map data in `src/games/athens-racing/race/Content/` stays under the ODbL. Everything else here, code, art and sound, is [MIT](LICENSE).

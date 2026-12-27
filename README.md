# Friend Slops

Party games for you and your friends, in the browser. Meet on a plaza, walk to a gate, play together.

<!-- PICTURE 1: docs/media/plaza.webp, 1600x800, takes the place of the one below. -->
![Ten friends and Slop, a stitched star in a party hat, in a forest clearing between two game gates](public/art/share.jpg)

<!-- PLAY LINK, once it is live: **[Play now](https://friend-slops.aflekkas.com)** -->
**Play:** soon at `friend-slops.aflekkas.com`. Until then, [run it yourself](#run-it).

| Gate | |
|---|---|
| **Hungry Totem** | Escape the island. Feed the totem. Don't trust what it says. |
| **[Broke by Midnight](docs/broke-by-midnight.md)** | Five nights at the casino. Pay the shark, or outrun your friends on the leaderboard. |

<!-- PICTURES 2 and 3, side by side:
<p><img src="docs/media/hungry-totem.gif" width="49%" alt="Friends run from the killer through the jungle at night"> <img src="docs/media/broke-by-midnight.gif" width="49%" alt="Friends cheer round the roulette table"></p>
-->
Up to eight friends in a room. Share a code or a link. No account and nothing to install, on a computer or a phone.

<!-- PICTURE 4: docs/media/phone.webp, 1200x554, the plaza on a phone on its side. -->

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

| Made with | Licence |
|---|---|
| [Three.js](https://threejs.org), with [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT |
| [three-speedrun](https://github.com/alexandros-lekkas/three-speedrun), with AMD FidelityFX Super Resolution 1.0 | MIT |
| [Trystero](https://github.com/dmotz/trystero), with [noble-secp256k1](https://github.com/paulmillr/noble-secp256k1) | MIT |
| [Rapier](https://rapier.rs) | Apache 2.0 |
| [Cabin](https://fonts.google.com/specimen/Cabin) by Impallari Type, [Nunito](https://fonts.google.com/specimen/Nunito) by Vernon Adams, [Lexend](https://github.com/googlefonts/lexend) by Bonnie Shaver-Troup and Thomas Jockin | OFL 1.1 |

Their full texts go out with the game in [`public/licences.txt`](public/licences.txt). The letters on the wooden boards are our own, painted by `tools/board/letters.py`.

Everything else here, code, art and sound, is [MIT](LICENSE).

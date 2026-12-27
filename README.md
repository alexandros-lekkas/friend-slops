# Friend Slops

Party games to play with your friends in the browser. Meet on a plaza, walk to a gate, play together.

| Gate | |
|---|---|
| **Hungry Totem** | Escape the island. Feed the totem. Don't trust what it says. [Play it now](https://hungry-totem.aflekkas.com), on its own. |
| **[Broke by Midnight](docs/broke-by-midnight.md)** | Spend five nights at the casino. Pay the shark, or outrun your friends on the leaderboard. Play solo or with up to seven friends. |

The plaza is being built, and this has no address of its own yet.

```sh
npm install
npm run dev
```

## Checks

`npm run check` checks types, builds and runs the regular suite with up to four test workers.
`npm run test:changed` follows imports from staged, unstaged and new files with two workers.
Add `-- origin/main` to include changes committed on this branch. Use the full check for files read
directly from disk, which Vitest cannot trace through imports.

GitHub runs types, the bundle and six test shards in parallel. To repeat a shard, use
`npm test -- --shard=1/6`. The estimates in `tools/test-times.json` are rounded seconds from
GitHub's test output for files taking at least 6.5 seconds. Update them when the shards drift apart.
Unlisted files get three seconds each and always run.

## Credits

*Hungry Totem* is based on *Escape! Curse of the Totem*, a game designed by [adavid05](https://github.com/adavid05), rebuilt from scratch with permission and with none of the original's models or sounds.

*Broke by Midnight* takes inspiration from the party game *Gamble With Your Friends*. The casino, rules, characters, artwork and sounds were made for our games. The money is fictional.

[Three.js](https://threejs.org), [Trystero](https://github.com/dmotz/trystero) and [noble-secp256k1](https://github.com/paulmillr/noble-secp256k1) (MIT), [Rapier](https://rapier.rs) (Apache 2.0). Their licences go out with the game in `public/licences.txt`. [Cabin](https://fonts.google.com/specimen/Cabin) by Impallari Type and [Lilita One](https://fonts.google.com/specimen/Lilita+One) by Juan Montoreano, [Belleza](https://fonts.google.com/specimen/Belleza) by Eduardo Tunni and [Nunito](https://fonts.google.com/specimen/Nunito) by Vernon Adams (OFL). The letters on the boards are our own, painted by `tools/board/letters.py`.

Code is [MIT](LICENSE).

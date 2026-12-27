# Helping out

Thank you! Bugs, ideas, mends and whole games are all welcome.

For something small, open a pull request. For a new game or a big change, open an issue first, so nobody builds the same thing twice.

## Start

You need Node 24.

```sh
npm install
npm run dev
```

[AGENTS.md](AGENTS.md) says where everything is and which rules keep a match fair and the same in every browser. Read its Rules before you touch movement, the map or the network. For a new game, start with [Add a game](docs/adding-a-game.md).

## Before you send it

- `npm run typecheck`, and `npm run test:changed` for the tests your change touches.
- `npm run check` does everything: types, build and all tests. It takes a while.
- `npm run test:changed -- origin/main` includes what you have already committed. Tests that read a file straight from disk are only found by the full check.
- If it can be seen, look at it on a computer and at the size of a phone, and put a picture in the pull request.
- If it goes over the network, try it with two windows in one room.

GitHub runs types, the build and six parts of the tests once a change is on `main`. To repeat one part, use `npm test -- --shard=1/6`. The times in `tools/test-times.json` keep the parts even. They are rounded seconds from GitHub for files that take 6.5 seconds or more. When the parts drift apart, `node tools/test-times.mjs <run> <run>` writes them anew from the logs of green checks. Files that are not in the list count as three seconds and always run.

## What fits

- As little text on the screen as possible.
- No coins, prizes or shops on the plaza.
- Make models and sounds in code if you can. Anything downloaded needs a licence that lets us share it, and a line in the README and in `public/licences.txt`.
- Nothing taken from other games: no names, logos, characters, files or tunes.
- It has to run on a phone and on a laptop without a graphics card.

What you send is shared under the [MIT licence](LICENSE).

Found a hole someone could misuse? Please follow [SECURITY.md](SECURITY.md) instead of opening an issue.

# Working on this with many agents

How several agents work here at once. One thread steers: it hands out pieces, checks them and says what is merged.

## Where you work

- Your own worktree and your own branch: `git fetch origin && git switch -C swarm/<piece> origin/main`. Never the shared checkout, never `main`.
- `npm ci` if there is no `node_modules`. If you need a dev server, take a free port above 5300 (`npx vite --port <n> --strictPort`) and stop only the one you started.
- Stay with the files of your piece. If you must touch another piece's file, make the smallest change and say so at the end.
- Small commits. Before you finish: `git fetch origin && git rebase origin/main`, check again, `git push -u origin HEAD`. Once a branch is pushed, merge `origin/main` into it instead: nothing here is ever force pushed.
- Nothing goes live, no deploy, no DNS, no message to anybody. No branch but yours.
- Never kill a process you did not start, and never by name.

## Sharing the machines

- Tests: `npx vitest run --maxWorkers=2 <the files that matter>`. The whole suite runs once, at the merge.
- Look at what you make. Headless Chrome with `channel: 'chrome'`; with a graphics card add `--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist`. Look at each picture yourself, on a computer (1280 × 720) and a phone (390 × 844), before you call it good.
- Pictures and films for checking go outside the repository, in `~/.cache/friend-slops-swarm/<piece>/`.

## What it should be

- Read `AGENTS.md` first. It wins over this file.
- A place friends are happy to be in: full of detail, warm, funny, and it makes sense. As good to look at as the island of Hungry Totem.
- As little text as possible. Nothing from Nintendo or anybody else: no names, logos, characters, files or tunes. Everything is made in code by us.
- Simple: no coins, prizes or shops.
- It must run well on a phone and on a laptop without a graphics card. Measure draw calls, triangles and time per picture before and after.
- The repository is public: no private paths, addresses, names, keys or recordings.

## At the end

Say what you made, the branch and commit, which checks you ran and what came out, where the pictures are, and what is still wrong. Say plainly what you did not check.

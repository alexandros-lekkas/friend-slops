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

## Hill climbing

Whatever is looked at, heard or read is not done after one go. It is scored, the worst is mended, and it is scored again by fresh eyes. If you have a `hill-climb` skill, follow it; this is the short of it.

1. Keep the starting point (`r0`) and a log in `~/.cache/friend-slops-swarm/<piece>/log.md`: round, score of each line, what changed, what was raised and not done and why.
2. Each round: build, take every state (computer, phone upright, phone on its side, hover, focus, empty, error; films for what moves), look yourself, then ask two fresh judges at once. A judge is a new agent (`delegate_task`, shared checkout, read only) that gets the pictures, the rubric and the settled decisions, never code or earlier scores. One is Codex (`codex`, `gpt-6.3-astra`), the other Claude School (`claudeEnterprise`, `claude-opus-5-6`); if one of them is used up, take two of the other, each with a different eye: a craftsman, and a friend who opens the link for the first time. Grok (`cursor`, `grok-4.7`) neither designs nor judges looks; it does tests, chores and searches. They give a score for each line, and for each line under 10 the thing and the mending.
3. Mend three to six things, first what both named, then the lowest lines. Measure that each really changed.
4. Stop when two fresh judges give every line 9 or more, when two rounds in a row gain nothing, or after eight rounds. Say which it was. Never round up a score.

10 is as good as the best there is, 9 has one small flaw, 7 is good with flaws one sees, 6 is ordinary.

- **Places**: first look; makes sense as a place; detail near and far; ground, plants and water; light and colour; each gate leads into its world; life and motion; fun to be in; people stay readable; runs well (measured).
- **Menus**: where am I; what matters first; rhythm and lining up; type; colour; every state; touch, keys and gamepad; phone; belongs to the rest; craft.
- **Beings** (Slop and people): likeable at once; shape from every side; face and eyes; weight in motion; belongs with the others; told apart at twenty metres; surface and light; cost (measured).
- **Pictures and films for others**: stops a thumb; says what it is in two seconds; reads at the size of a stamp; true to the game; composition; craft.
- **Words**: plain and short; warm and funny; says what to do; nothing that could go; no boasting; no signs of a machine.
- **Code**: the number (time, size, faults); mended at the root; fewer lines; tests that would catch it again.

Settled, not for judges to undo: as little text as possible; no small lines above or below headings; restrained colour in menus; white cards with gold frames outside the games, each game its own look inside; Slop is a yellow star with a striped party hat, two eyes and no mouth; Slop keeps to the host; everybody has one body and one head size; bright day on the plaza, the same everywhere; no coins, prizes or shops.

# Brief for the swarm, from 27 December 2026

Read this, then AGENTS.md and docs/swarm.md (its rules on style, sharing and the public repository hold). For a new game also docs/adding-a-game.md and docs/style.md. This page wins where they differ.

## Start
- `git fetch origin && git switch -C swarm/<piece> origin/main` in your own worktree. If you are in the shared checkout `~/documents/friend-slops`, stop and say so.
- If package-lock.json is unchanged and `~/documents/friend-slops/node_modules` exists: `cp -a --reflink=auto ~/documents/friend-slops/node_modules .`, then `npx tsc --version`. Otherwise `npm ci`.
- `git show origin/swarm/brief:tools/slot.sh > ~/.cache/friend-slops-swarm/slot-<piece>.sh`. About fifty agents share two machines. EVERYTHING heavy goes through it: `bash <that file> heavy npm run typecheck`, `… heavy npx vitest run --maxWorkers=2 <files>`, `… heavy npm run build`, `… browser node <script>`. One heavy thing at a time for each agent. Scripts that measure last about a minute. The whole suite runs on GitHub: `gh workflow run check.yml --ref swarm/<piece>`, once, at the end.
- Chrome: `channel: 'chrome'`, on the machine with the graphics card `--use-angle=vulkan --enable-features=Vulkan --ignore-gpu-blocklist`. Close it after every run. Dev server: a free port above 5300, only 127.0.0.1; stop the one you started, by its own process id. Never software rendering (SwiftShader, no graphics card): one such window eats six cores and slows everybody; three hung the machine at a load of 100 today. No screenshots loop without a wait.

## Never
- Push main, deploy, force push, touch DNS or Cloudflare, post anywhere, buy anything, change GitHub settings.
- Kill a process you did not start in that same command; no pkill, killall, negative ids. Reset, stash or revert what is not yours.
- Put anything private in the repository: home paths, mail, keys, names of people. Paintings and check pictures stay in `~/.cache/friend-slops-swarm/<piece>/`.
- Names, characters, music or files of Nintendo or any other game. All of it is ours.

## Until midnight
The work goes on until midnight, 28 December 00:00 Athens. The account allows a fixed number of tokens a minute for all fifty agents together, so every request counts: put several commands into one call, print only what you need, never look at a file twice, let long commands run in one call. A pause of some minutes between answers is the limit, not a fault.
There is no image generation here. Where a brief says paint, use the pictures in `~/.cache/friend-slops-swarm/bar/` and docs/style.md as the target instead. Do not look for another way to a picture generator.

## Spend with care
- Paid credits. No subagents, except judges: at most two at a time and three rounds, only for what is looked at. Use Codex's own `spawn_agent` (read only; they get pictures and rubric, not your view), not `delegate_task`: that one stands in a queue of 40 minutes. If it is missing, judge yourself with a written score.
- Do not read long logs or whole big files into your context. Wait for long commands in one call, not by asking again and again.
- Commit and push whenever something works. If you are blocked twice by the same thing, push, say so and stop.

## A new game
- One folder in `src/games/<name>/` and one line in `load.ts`, 2 to 8 friends, bots so that one person can try it, a round of 1 to 4 minutes, understood in ten seconds without reading. Funny because of what friends do to each other.
- First prove the fun with plain shapes, then model it in the style of `docs/style.md` until it holds up beside the pictures in `bar/`. Own light, own place, detail near and far; not toys on a green plate.
- The host decides, no randomness in movement, everything survives the host leaving. Tests in `test/` as for hop. Works by touch and gamepad.
- Do not mend shared things yourself unless your game cannot run without it; write down what the guide or the kit lacked, in your last message. That list is worth as much as the game.
- It goes to the test link and the owner picks what goes live.

## End
Push, green check. Last message, at most 15 lines: what a player sees now; branch and commit; check link; scores; the path of one picture and one GIF of 3 to 6 seconds (at most 900 px wide, 6 MB) in `~/.cache/friend-slops-swarm/<piece>/`; what is not done or not checked.
Commits end with: Co-Authored-By: Codex <noreply@openai.com>

## New games: what four builders found out at the very end
- `src/games/gates/<name>.webp`, your gate drawn at 144 x 144, and a patch label of at most 7 letters, or `test/plazamenu` is red. Run that test before the one GitHub check.
- On origin/main now: `view` (own camera), `follow`, `floor`, `pose`, `stopped`, `freeCursor`, `visible` (secrets), and bots in `src/games/party/bots.ts`. Do not write your own; see docs/adding-a-game.md.
- Film from a production build: the dev server reloads in the middle of a film.

## Afternoon of 27 December (wins over everything above)
- You run on Claude, not on paid credits. No subagents unless your task says so. Commits end with: Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
- `origin/main` is live and green. `origin/swarm/games` is main plus thirteen new games. A piece about one of those games starts from it: `git switch -C swarm/<piece> origin/swarm/games`; every other piece starts from `origin/main`. Where your task names a `-wip` branch, merge that into yours first and settle the conflicts: it is good work that was stopped half way, not finished work.
- node_modules: copy from `~/.t3/worktrees/friend-slops/steer-merge/node_modules` if package-lock.json is the same.
- Push whenever something works; begin nothing large after 23:00 Athens. The steering thread merges and releases, nobody else.
- Never kill a process you did not start in that same command: before any `kill` print `ps -o pid,ppid,user,args -p <pid>` and check that it is yours. No `kill` of a parent PID, no pkill, killall, `kill 0`, `kill -1`, negative PIDs, never a systemd process.
- The graphics machine was at a load of 118 at 14:20. One browser for each agent, at most three pages in it, closed as soon as the look is done; EVERY browser and every build, test or simulation goes through slot.sh. Never `--enable-unsafe-swiftshader` with many pages.

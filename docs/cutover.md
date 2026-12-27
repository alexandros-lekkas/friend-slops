# Moving Hungry Totem

**Done on 27 December 2026 at 11:17 Athens** with `eec868bb`, Worker version `0d893b2b-2cb4-48be-b2c9-664bcae99808`. Going back: target `cutover-back`, version `9d4e87a5-5e64-4597-9e26-a0c919d17287`. Later that day the owner asked for the old addresses to go: they now send everybody to Friend Slops (`deploy/moved.js`). The rest of this page is how the move was prepared.

The owner approved both on 27 December 2026: Friend Slops at its own address now, the move later and under conditions.

**Two independent decisions.** First release Friend Slops at its own address. Only move the original after the migration changes from `8e15afd8` are on main, the combined build passes the rehearsal, the owner accepts the results and says go. Pushes cannot publish. This is an operator runbook. The local rehearsal does not grant permission to deploy.

The migration code is on main as of `01e4aaf`. The public handoff still requires a fresh rehearsal on the exact release. Keep the games on the same Workers Free account. Check its plan, other usage and available domain names first. Stop if any of those checks fail. Keep Builds, paid overages and new TURN keys off.

| Release target | Worker and custom domain | Effect |
| --- | --- | --- |
| live | `friend-slops` on `friend-slops.aflekkas.com` | Friend Slops alone. Both Hungry Totem sites, stores and release pipeline stay untouched. |
| cutover | existing `hungry-totem` on `hungry-totem.aflekkas.com` | Upgrade in place. Same domain, Worker, migration v1, SQLite class `Logs`, `LOGS` namespace, data, rate-limit IDs, secrets and scheduled trigger. No DNS change. |

## Why serve both

Stay on the address the player opened. Redirects strand browser storage, service workers, permissions and installed apps on the old origin. The public share picture and metadata use the new site. Room invitations use the **host's full address**, including the hash. `/#ABCDE` and `/?test#ABCDE` keep their fragments, which never reach the server. Never change the hostname on an invitation.

* The migration build selects Trystero application `hungry-totem.aflekkas.com/15` only on the old hostname. This keeps 0.58 and its successor on that origin in contact. The others use `friend-slop-collection/1`. A bare code entered on the wrong domain cannot bridge applications. On the new software, submitting a pasted production link in the Join field keeps the other host and discards query parameters. On an unmodified 0.58 page open the whole invitation directly.
* The proof and hello/old exchange happen before admitting a player. 0.58 and the migration build read BUILD from the page’s `/assets/index-*.js`, even if the check itself lives in another chunk. An incompatible guest or idle host verifies the other entry exists before reloading in place. A running match stays on its own version. A rejoining tab may use a one-use cached page for an earlier match with the exact build and room, including a saved host returning. A peer cannot supply an arbitrary URL. Missing versions, failed signalling or refused storage can still prevent joining. Stop the release on a silent split.
* The same `rooms` Durable Object on the existing Worker handles announcements across the move. The new address has its own list. Each list filters by exact entry filename. An old listing may disappear immediately from the new build’s view. Owners refresh on changes or every 30 seconds. Listings expire after 75 seconds. A temporary gap is normal. The list is optional for invitations.
* Keep manifest id, scope and start URL at `/` and the worker at `/sw.js`. The label and icons may take time to update. CACHE is `hungry-totem-${BUILD}`, where the digest covers the offline files and page. This digest differs from the network BUILD above. Install fills the cache before activation. Navigations prefer the network. The migration worker limits cleanup to the game's prefix and keeps the prior page and chunks. The unmodified rollback worker still has 0.58’s cleanup behaviour. Keep other apps off this origin. The release also carries the previous day’s hashed files, including lazy Ultra, up to 1,500. Both prepared versions must contain both builds’ hashed files. Avoid another release while matches are active.
* Preserve `look` for 0.58. Write the translated choice once under `friend-slops person`. For old slots 0 through 7 the new slots are **0, 1, 2, 3, 4, 7, 6, 5**. Keep that choice on a second move. The cast is redrawn. The same localStorage also keeps name, dealt, practice, lessons, nights, settings, voice, silence, quality, hints, filming, news, deck, house and visibility. See KEYS and STAYS in `src/carry.ts`. Room secrets, return tickets, held room, locks and transient messages stay local. The `evenings` album holds up to five small JPEGs and friends. Clips in progress live in the tab. Save them before any manual reload. Downloaded files stay on the device. There is no server album or video store.
* The iOS home-screen note is a host-only `carried` cookie, seven days, up to 3,600 encoded bytes. It omits the album and cannot cross domains. **After handoff**, visit [Copy my profile](https://friend-slops.aflekkas.com/carry/) in the same browser. Append a room hash only for a room hosted on the new address. Only the transfer page allows the specific frame. On a click it reads the old origin through an iframe, verifies the exact sender window and origin at both ends, and copies the allowlist plus album directly by postMessage. No uploads or profile in the URL. A chosen person, existing settings and existing album win. A random starter can be replaced. The original is unchanged. This is a one-time copy, with no ongoing sync or album merge. Blocked storage, a full disk, a separate installed-app sandbox or a different device may prevent copying. Keep playing at the original address in that case. Never clear site data or uninstall to fix a release.

## Free budget

Shared across the whole account. Capacity depends on the rest of the account. Spread 1,000 rooms over four hours, four people each, ten minutes each, under 150 concurrent listings. Allow 20 heartbeats, seven other updates and one close per room, two list reads and one ICE request per person. That is 28,000 posts + 8,000 reads + 4,000 ICE calls. Sampling 0.2% of 4,000 visits gives eight expected logged visits. At 32 batches each that adds about 256. Long waits, retries, test browsers, other games and abusive traffic can consume the rest.

| Resource and free limit | This evening and exhaustion |
| --- | --- |
| [Workers requests and CPU](https://developers.cloudflare.com/workers/platform/limits/) · 100,000/day, 10 ms CPU/request, 128 MB memory | About 40,256 dynamic requests before other traffic. Only `/rooms`, `/ice`, `/log`, `/logs` run Worker first. Existing files, even the cover movie, are served directly. Unknown paths can still fall through to a Worker 404. At quota Cloudflare refuses dynamic calls. A CPU overrun can also fail a request. The client backs off the list, keeps code entry and direct play, and drops telemetry. Practice works offline once cached. |
| [Worker configuration](https://developers.cloudflare.com/workers/platform/limits/) · 100 Workers, 5 cron schedules/account, 64 MiB script, 1 second startup, 64 variables of 5 KB each, 50 subrequests per invocation | Two new Workers, no new clocks. The old schedule stays. The dry run reported about 14 KiB compressed for the script. The public Worker has two configured variables, no external relay calls and a single object per room or log request. More rooms add no Worker definitions. An invalid configuration stops upload. A subrequest limit fails that call. |
| [Static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · unlimited matching reads, 20,000 files/version, 25 MiB/file | Zero dynamic requests for game files. 4,000 cold offline copies would be about 56 GB before compression. The local rehearsal with retained files used 505 files, largest 2,308,895 bytes. Wrangler refuses oversized uploads. |
| [SQLite Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) · 100,000 requests and 13,000 GB-s/day | At most about 36,256 list/log calls for these requests before caching. Two objects continuously active for four hours at 128 MiB each would use about 3,600 GB-s. Both public sites busy for the full four hours could double that. No alarms or sockets. Each new site uses one class out of the account’s 100 and two objects. The example averages about 2.5 object calls per second. Bursts can overload a single object near its soft limit of 1,000/s. Requests fail at quota. |
| [Object storage](https://developers.cloudflare.com/durable-objects/platform/limits/) · 5 million row reads and 100,000 writes/day, 5 GB total, 1 GB per Free object | Rooms normally stay in memory, with one saved record per list. Even a cold read per list request would be 36,000 record reads plus log queries and maintenance. At most 2,500 saves per production list per day. About 1,280 log row operations at five per report before index/maintenance costs. Tables stop accepting reports at configured limits. Account or object caps can refuse writes sooner. No Workers KV, D1, R2 or external database. |
| [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) · 3,000 minutes/month, one concurrent, 20 minutes/build | Zero. Only manual releases use this workflow, with [standard public GitHub Actions runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions) and local Wrangler uploads. No Workers Builds, paid runners or release artifacts. An optional manually requested rehearsal artifact expires after one day. If CI stops, the last deployment remains. |
| [TURN and SFU](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) · first 1,000 GB/month shared, then metered | Zero new TURN grants, zero relayed GB from this release. FREE_ONLY blocks issuance even with inherited secrets, and the retained 15-minute trigger becomes a no-op (allow 96 scheduled events per day). `/ice` returns an empty list. Direct WebRTC, public signalling and STUN remain. Some restricted networks cannot connect. No metered fallback. |

The list refuses excess new rooms (60/minute, six per sender, three simultaneous per sender, 150 total, 50 shown), backs off and empties at its daily budget (45,000 requests). These are application limits. They cannot stop a request from reaching Cloudflare. The [Free plan](https://developers.cloudflare.com/workers/platform/pricing/) is the hard stop. Verify remaining account headroom before each release. No automatic upgrade. Daily account allowances reset at 00:00 UTC. Storage does not reset daily.

The existing game keeps its own budgets until cutover. Afterward the existing Worker uses the lower cutover log limits in `wrangler.jsonc` while retaining its stored history. The file guard for the new log is 200 MB. The previous game configured 3 GB and 800 MB. The lower provider limit wins. The existing logs’ nominal daily write allowance is 92,000. The new site adds up to 1,800 for its log and 2,500 for its list. **Do not reserve those all at once.** The original lists, cleanup, indexes, tests and other games can put the sum over quota. The app samples real visits, keeps automated tests separate and stops sending on refusal. `/logs` requires a bearer key. The private play log excludes names, room codes, typed text and voices. A public room announcement does contain the displayed name and code.

The original Worker may still issue four-hour TURN credentials before handoff and again after rollback. Its watcher’s 60 GB/day and 450 GB/31-day gates, key deletion at 150/500 GB and two-hour freshness check are **not a hard billing cap**. The new Worker cannot revoke prior grants or control other games. Verify the existing account separately. Never enable metered relay service to resolve a failed smoke test.

## Rehearse on one machine

Run from the pushed branch with these tools. It needs Node 24, Git, a signed-in GitHub CLI with Actions access, Chrome, OpenSSL, tar and nothing else. It fetches the original's released commit from its public repository. With no argument it fetches main and pins its current commit. Use this same command after walks, the plaza and the casino land.

```sh
node tools/cutover-run.mjs
```

This dispatches Check on the current branch. GitHub builds both the pinned candidate and the original release and keeps their clean output for one day. The runner waits for that job, then uses the matching source archives, a fresh local directory, paired assets, two local-only Wrangler processes and Chrome. It checks the app, mixed rooms, saved people, offline copies and rollback. It never dispatches Release. Check the full test result separately. Check tests the workflow branch, while the optional packaging job builds the requested commit. To repeat an exact run during artifact retention, use `node tools/cutover-run.mjs 01e4aaf --run 52032888115`. Omit the run argument after expiry.

For a pre-cutover commit like `01e4aaf`, the runner uses its own original local Worker and its original preview metadata. That build has no transfer page. The checker allows this mode only on 127.0.0.1. Once the cutover files are merged, the runner uses the candidate’s cutover environment and requires the transfer page and public metadata. Keep the old address unchanged until a complete run passes on the exact release.

### Manual equivalent for a combined release

Use Bash, Node 24, npm, Chrome, OpenSSL and Playwright. Use a fresh temporary directory. This copies an exact commit without changing the checkout. The published tag `v0.58.0` resolves to `bd9ba04`. The deployed commit `ed05805c39bf1536b11501989df3b4f8b9def987` adds the news entry and can change the JavaScript hash. Use the deployed commit. Repeat against the final combined branch before approval.

```sh
export TMPDIR="$(if command -v box-scratch >/dev/null; then box-scratch; else mktemp -d; fi)"
export WRANGLER_SEND_METRICS=false WRANGLER_HIDE_BANNER=true
export WRANGLER_LOAD_DEV_VARS_FROM_DOT_ENV=false
git fetch --no-tags https://github.com/alexandros-lekkas/hungry-totem.git ed05805c39bf1536b11501989df3b4f8b9def987
mkdir "$TMPDIR/old"
git archive ed05805c39bf1536b11501989df3b4f8b9def987 | tar -x -C "$TMPDIR/old"
(cd "$TMPDIR/old" && npm ci && npm run build)
npm ci
npm run build
npx vitest run --maxWorkers=2 test/{cutover,newpage,whole,remembered,album,heirs,fullroom,waiting}.test.ts test/{keep,rooms,headers,ice,log,photo}.test.mjs
npm install --prefix "$TMPDIR" --no-save playwright
export PLAYWRIGHT_AT="$TMPDIR/node_modules/"
for env in live cutover; do
  npx wrangler deploy --dry-run --env "$env" --outdir "$TMPDIR/dry-$env"
done
```

For the standalone release use environment `live` and skip both the pairing commands and the migration-specific browser checks. For the combined release, prepare both local copies **before** starting the servers so both asset manifests see all files. The offline command comes from the migration changes.

```sh
node deploy/keep.mjs --both dist "$TMPDIR/old/dist"
node deploy/verify-pair.mjs "$TMPDIR/old" dist
```

Use two free ports. In two separate terminals with the same temporary directory and exports, leave these local processes running during the test. Start the original first.

```sh
(cd "$TMPDIR/old" && npx wrangler dev --local --infer-origin-from-routes=false --ip 127.0.0.1 --port 8791 --inspector-port 9231)
```

In a second shell start the candidate. Set the environment to `live` instead when rehearsing standalone.

```sh
npx wrangler dev --local --env cutover --infer-origin-from-routes=false --ip 127.0.0.1 --port 8792 --inspector-port 9232
```

From the original shell run the following. Stop both servers with Ctrl-C in their own terminals when finished.

```sh
node tools/cutover-check.mjs http://127.0.0.1:8791 --old --dist "$TMPDIR/old/dist"
node tools/cutover-check.mjs http://127.0.0.1:8792 --dist dist
# For the combined release only
node tools/cutover-rehearse.mjs 8791 8792
node tools/cutover-players.mjs 8791 8792
```

Chrome uses a disposable profile with a temporary self-signed certificate, a random HTTPS port and a local resolver rule pointing the old hostname to loopback. The proxy serves one Wrangler at a time. The test Chrome profile blocks public DNS. No external relay, existing browser profile, installed certificate or system DNS setting is needed. Drawing is stubbed like `tools/diary.mjs`. The first script leaves an active 0.58 Practice match moving while the new copy installs, compares name, look, settings, school and JPEG album, checks both caches and goes offline in both directions. The second installs the actual 0.58 app with Chrome DevTools, opens it as a standalone window, tries mixed builds with each side hosting, then checks all eight slots through old → new → old → new. The peer check uses Chrome WebRTC, an in-process signalling relay and no public STUN. It blocks service workers in the isolated peer contexts to test the version handshake separately.

## Operator steps after approval

1. Use the same Cloudflare account and the existing `aflekkas.com` zone. Confirm Workers Free, account headroom, no conflicting records/custom domains and no Builds integration. Protect the GitHub environments `live` and `cutover` for main only. Require a release reviewer for production. Leave cutover credentials unavailable during the first launch.
2. Each enabled GitHub environment needs only `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`. The [Workers permission table](https://developers.cloudflare.com/workers/authorization/workers/) requires **Workers product Admin** in this account to create a Worker and **Zone → Workers Routes → Write** for this zone to attach custom domains. Bootstrap with short-lived rights. For an existing Worker the deployment role is **Editor**. Custom Domains currently require product scope when managed by Wrangler. Keep Routes Write for domain changes. Use individual Worker Editor for version-only operations where supported. No general DNS edit, account administration, storage credentials, TURN or analytics token is required. Worker `LOG_KEY` is optional for private log reads. Keep any existing secrets on the original Worker. Verify the names against `deploy/MOVE.md` once it is on main. Preserve the `ASSETS`, `LOGS`, `EACH`, `ALL`, `READ`, `ICE_EACH` and `ICE_ALL` bindings. The workflow defines `LIMITS` and `FREE_ONLY` itself. Its legacy relay names are `TURN_KEY_ID`, `TURN_KEY_SECRET`, `TURN_WATCH_TOKEN`, `TURN_DELETE_TOKEN`, `CF_ACCOUNT_ID`. Do not copy these or set the optional combined TURN_CONFIG secret.
3. From a clean checkout of the approved **main** with GitHub CLI access and Node 24, prepare local verification. Commands below access public sites and deployment state. They belong to the release operator.

```sh
set -euo pipefail
git fetch origin main
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
test -z "$(git status --porcelain)"
npm ci
npm run build
site=https://friend-slops.aflekkas.com
original=https://hungry-totem.aflekkas.com
gh workflow run deploy.yml --ref main -f target=live -f first_launch=true
```

Wait for the Release run at that SHA to pass before moving on. A failed step or a different SHA stops promotion. The smoke test checks the page and invite URL without following redirects, the entry, CSP and inline hashes, headers, manifest, icons, all offline files and their digest, transfer policy, public list, denied cross-site calls, private logs and relay refusal. It never posts a room or a log, and skips requesting legacy relay credentials. Fragments stay client-side.

4. This is **Friend Slops alone**. It runs the same typecheck, build and six test shards as Check, then serves the build in a local Worker on the runner and looks at it. No address besides the real one is made. Only then it deploys. Use `-f target=live` without `first_launch` on later releases. Do not approve the handoff until the parity checks below pass.

```sh
node tools/cutover-check.mjs "$site" --dist dist
node tools/friends-check.mjs "$site" --gpu --shots "$(mktemp -d)" # two browsers, both gates, public relays
```

5. **Only for the separately approved handoff**, freeze releases from the original pipeline and keep a terminal ready for rollback. Use an authenticated Wrangler session authorized for the existing Worker and the same account, with jq installed. Require one active version at 100%. Save that ID independently before the release. Never use a Git SHA as a Worker version ID.

```sh
node tools/cutover-check.mjs "$original" --old
before=$(npx wrangler deployments status --env cutover --json |
  jq -er '.versions | select(length == 1 and .[0].percentage == 100) | .[0].version_id')
test -n "$before" && printf '%s\n' "$before"
gh workflow run deploy.yml --ref main -f target=cutover -f previous="$before"
```

The handoff checks the build in a local Worker and requires it already on Friend Slops. It checks the original page and service worker against an exact rebuild of ed05805c3. It verifies both sets of files and the original Worker configuration, then uploads **two versions without changing traffic**. Copy `back` and `next` from the upload step output into the prepared rollback terminal. The workflow rechecks the single active version and SHA before sending 100% of traffic to `next` in one operation. No route, schedule or migration update. The action is specific to the move from 0.58.0. Stop if another release got there first. For later updates replace the pinned predecessor and checks with those for the then-current version.

```sh
read -r back # paste the rollback version ID only
read -r next # paste the new version ID only
npx wrangler deployments status --env cutover --json |
  jq -e --arg id "$next" '.versions | length == 1 and .[0].version_id == $id and .[0].percentage == 100'
node tools/cutover-check.mjs "$original" --dist dist --retry
node tools/cutover-check.mjs "$site" --dist dist
```

Both pages must have the same entry and service worker digest. Require empty TURN lists. Finish the old match, use an old invite and confirm both players see one another. List a public room, join and close it on its host’s address. Test each address separately. On an installed device, check name, person, options, voice state, offline Practice, clips, album and optional copy. Keep the old release workflow frozen.

## Go back on Friend Slops

Cloudflare keeps the versions of a Worker. The release log prints each version ID, and its message is the commit. One command gives everybody the version before. The same command again comes back. Add `-f version=ID` for another one. It neither builds nor changes data or addresses.

```sh
gh workflow run deploy.yml --ref main -f target=back
```

A page opened on the newer version has its files in its own offline copy, except what only a gate or Ultra asks for. Such a page needs a reload.

## Ready for the move: state on 27 December 2026, 07:00 UTC

Read only. Nothing on the original was changed.

* **Live:** `hungry-totem` serves version `3b1430dd-1102-471b-8f40-cafc5abfaf43` at 100%, since 26 December 23:15 UTC. Its page, service worker and all 223 offline files are those of a fresh build of `ed05805c3`.
* **Settings:** the class `Logs` with SQLite, migration v1, the binding `LOGS`, all five rate-limit IDs, the address, the clock of 15 minutes and the compatibility date are the same as in `cutover`. New are only `FREE_ONLY` and `LIMITS`. The six secrets stay. `/art/cover.mp4` no longer goes through the Worker.
* **Dry runs:** both uploads pass with the files of both versions, and `verify-pair` too.
* **Key:** the environment `cutover` takes only main. Its token may only change Workers of this account and ends on 31 December 2026, 00:00 UTC. It has no right to the zone, because neither the uploads nor the switch touch an address. It can read the Worker's deployments. Whether it may upload shows only at the move, before any traffic changes.

The move needs the same build on Friend Slops first. If main has gone on since the last release, run `target=live` before it, or the workflow stops at that check. If the original got another release, `previous` is another ID and the pinned commit no longer fits.

```sh
gh workflow run deploy.yml --ref main -f target=live   # only if main is newer than the site
gh workflow run deploy.yml --ref main -f target=cutover -f previous=3b1430dd-1102-471b-8f40-cafc5abfaf43
gh workflow run deploy.yml --ref main -f target=cutover-back -f version=BACK   # BACK is printed by the move
```

`3b1430dd…` also works as the version to go back to if `BACK` is not at hand. It lacks the new files, so pages opened after the move may miss some until they reload.

**Rehearsal:** `ed05805c3` to main `afbfdca9` and back passed with exit code 0 ([build and tests](https://github.com/alexandros-lekkas/friend-slops/actions/runs/52072256577)). Name, all eight people, settings, album, open match, installed app and mixed rooms were right. Going there took 10 s. On the way back the page was right after 2 s and the offline copy after 305 s, the lag described below.

### What players of Hungry Totem lose

* **The relay.** Cloudflare counts 1.2 MB sent through it in the two days it has existed (25 and 26 December), shared by the live site, staging and our own tests. 282 accesses opened a way through it, nearly all with 6 to 8 KB or less, which fits a browser only trying it. The largest used 116 KB, and five used more than 40 KB. The game sends 20 snapshots a second, so even the largest carried a minute or so at most. No whole match went through it. How many joins ended on the relay, or failed without it, is in the private log only, and that needs `LOG_KEY`.
* **Our own view of problems.** After the move 1 visit in 500 is logged, instead of every one. A fault on some phones can stay unseen. For the first days it may be worth logging more on the original address.
* **The guard of the relay.** With `FREE_ONLY` the clock does nothing. Accesses given out before the move work for up to four hours without anybody counting. At 1.2 MB in two days that is no risk to the free 1,000 GB.
* The log itself keeps its history: it is 4 MB now and the new limit is 500 MB.
* The bigger start, the changed people and the lost film preview are under Differences below.

## What nobody has tried yet

The rehearsal runs two local Workers and swaps them behind a local proxy. It shows what happens to a player's page, storage and room. It does not run `target=cutover`, `target=cutover-back` or `target=back`, because those need Cloudflare. So these can still go wrong at the real move:

* **The upload is refused.** The token may lack a right, or Cloudflare may reject the settings or two uploads in a row. This happens before any traffic changes. Players notice nothing.
* **The switch works, but the real Worker behaves differently.** Local Workers have no real domain, stored data, secrets, quotas or places around the world. A bad page would be live until the way back has run. The check afterwards only finds it. It does not go back by itself.
* **The way back fails or is slow.** This is the worst one: players stay on a bad version. The job installs packages first, so allow a few minutes. The five minutes below are a goal, not a measurement. Keep `before`, `back` and `next` at hand, and somebody signed in to the Cloudflare dashboard, who can pick the earlier version there.
* **Stored data does not go back.** Versions carry code and files only. Both use the same class and tables today. Check that again if `deploy/worker.js` changes.

Before the move, do `target=back` and return once on friend-slops.aflekkas.com. It uses the same Cloudflare commands on a Worker with few players. That leaves the two uploads and the original's data and secrets as the untried part. Move at a quiet hour with nobody in a match.

## Roll back the original address within five minutes

At a bad page, missing file, failed smoke check, split room or missing profile, stop further releases. Use the paired **back** ID from the upload step log or summary. It runs 0.58 with the new chunks included. `before` is the original unpaired version and lacks those chunks. Do not rebuild, purge caches, switch DNS or change data.

```sh
[[ "$back" =~ ^[a-f0-9-]{36}$ && "$back" != "$next" ]] &&
  npx wrangler versions deploy "$back@100%" --env cutover --yes --message "Restore Hungry Totem"
npx wrangler deployments status --env cutover --json |
  jq -e --arg id "$back" '.versions | length == 1 and .[0].version_id == $id and .[0].percentage == 100'
node tools/cutover-check.mjs "$original" --old --retry
node tools/cutover-check.mjs "$site" --dist dist
```

Without an authenticated Wrangler the same switch is `gh workflow run deploy.yml --ref main -f target=cutover-back -f version="$back"`.

Issue the command in minute one. By minute five check the old entry, cache, saved profile, lazy file from the other build and a working invitation. Keep both tabs open until matches finish. `friend-slops` stays up with its own storage. [Worker versions](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) restore code and assets. Data and account settings persist across the switch. Version retention is 30 days. Confirm the prepared rollback version is still available. Check the original relay watcher and usage before relying on TURN. Cloudflare propagation, offline devices and browser refresh timing are outside this five-minute target.

## Parity and local results

**Latest full run, 27 December 2026.** From the live 0.58.0 `ed05805c3` to `76e93ca6`, which is main `13932dd4` (plaza with the oak, walks and casino) with these release changes, and back. [GitHub](https://github.com/alexandros-lekkas/friend-slops/actions/runs/52042962473) built both. Chrome ran on a machine with room to spare, against two local Workers. An open 0.58 match went on after the switch. Name, person, settings, lessons and album stayed the same in both directions, also offline. All eight old people came out right after there, back and there again. The installed app stayed an app. A 0.58 guest met a new host, and the other way round, in one room. Publishing and installing took 14 s, going back 6 s, without Cloudflare's own time. The new version has 265 offline files and 15,016,918 bytes, and 27 files that only a gate or a setting asks for. Drawing was off and no real phone took part.

**The offline copy can lag.** In three of five runs one switch took about five minutes until the new offline copy was in charge (380 s going there on a busy machine, 305 s going back, twice). The page itself came from the right version in 28 s and 1.4 s. Chrome lets a request that hangs in the old service worker run for up to five minutes, which would fit, but we have not proved it. Until then somebody who goes offline may get the version before.

Earlier run, before the walks and the casino. On 27 December 2026 the two Wrangler processes served 0.58.0 `ed05805c3` and main `01e4aaf0` built together by [GitHub Actions](https://github.com/alexandros-lekkas/friend-slops/actions/runs/52032888115). This includes the new people, migration and phone fixes. Each used its own source and Worker with empty local data. The combined build at [`b21da91a`](https://github.com/alexandros-lekkas/friend-slops/actions/runs/52032746069) passed all six test shards, typecheck, build and the local cutover Worker smoke check (261 offline files, 14,898,743 bytes). Its upload rehearsal retained 23 old chunks forward and 44 new chunks in rollback. A separate cross-origin test copied a synthetic album larger than a cookie between isolated local sites. Repeat on the exact combined release before approval.

| Production output | 0.58.0 | Migration candidate |
| --- | ---: | ---: |
| Entry | index-DFqv8gT5.js | index-B0GX4688.js |
| Cache digest | 02f529e41cd5 | 1df2c70d5288 |
| Files before retention | 431 | 481 |
| Build bytes | 27,689,137 | 28,582,743 |
| Unique assets linked directly in HTML | 9 | 11 |
| Linked bytes | 3,958,403 | 4,058,102 |
| Linked bytes gzip, one stream per asset | 1,322,976 | 1,356,551 |
| Offline files including page | 223 | 258 |
| Offline bytes | 14,269,053 | 14,895,499 |
| Largest file, physics Wasm | 2,308,895 | 2,308,895 |
| Paired files including kept.json | 473 | 505 |
| Test files in source | 488 | 502 |

Count regular files, excluding the retention manifest and previous-only chunks. Count the shared 22,097-byte Ultra chunk once per build. Sum unique `/assets/` src and href values in HTML before scripts execute. For offline size sum FILES in sw.js with index.html for the root. The paired candidate occupied 34,532,906 bytes. Both contained byte-identical copies of each other’s hashed files. Retention adds no offline downloads.

**Earlier isolated migration run on box.** With [the migration branch `8e15afd8`](https://github.com/alexandros-lekkas/friend-slops/actions/runs/52031239445), a moving 0.58.0 Practice game continued ticking after the candidate installed. On the same profile, name, look, school, settings and a JPEG evening stayed byte-identical. Both offline reloads passed. The first old tab and the new tab stayed open through rollback. From navigation to the game API, online times were 5.14 s old, 13.33 s new, 11.97 s on return. Offline times were 7.72 s new and 18.24 s on return. Installing the new offline copy took 26.46 s including navigation and going back took 20.17 s. These are one run on a busy CPU with drawing disabled. All eight saved slots were correct after both moves and rollback. The installed Chrome app opened in standalone mode on all four visits and read 5 → 7 → 5 → 7. A 0.58 guest with a new host and a 0.58 host with a new guest each converged to the same two-person room and code on Friend Slops.

**Rendering remains unverified.** In an earlier 320 × 180 SwiftShader run against Friend Slops `2ac28e9`, game API startup took 20.93 s old and 48.62 s new. Both exceeded 720 s waiting for visible play. No credible frame times, draw counts or triangle counts came out of that run. A separate CPU-only sample (map 7, seed 13, five players, idle input, 180 warmup steps, 1,200 host ticks each followed by frame interpolation at 0.5) averaged 0.622 ms old and 0.676 ms new per step. This excludes drawing and predates the 0.58 merge. It cannot establish a frame rate. Measure both games on one GPU and on a phone before claiming parity.

### Differences that can still hurt a round

Compare `git diff --no-index "$TMPDIR/old/src" src` and the same for `test` on the release commit. Exit 1 means differences. Against the migration snapshot the map generator, bots, session engine, wire format, voice module and album implementation agree. The 0.58 rescue, revival, hook, throw and replay fixes are present. The remaining differences and required device checks follow.

* More startup requests and 33,575 more compressed linked bytes. The plaza, gate and role board add steps and rendering work. Test a cold start, direct invitation, late arrival, host departure, a second round, returning to the plaza and rejoining on a slow phone. Check fallback camp and closed-room membership.
* The new host can consider role wishes. Check privacy, turn fairness, saved seats, previous rounds and guest handoff. Movement now shares stride logic. The phone handshake waits longer for a busy host. Cached path costs and preparing terrain colliders in stages change how work is spread across frames. Exact trigonometry and recovery of loose parts in deep currents can change outcomes. Test prediction, landing, steering on touch, taps versus drags, jumps, carrying, throwing, swimming and recovery.
* Redrawn people, clothes, shoulders, hair, gestures, disguise and escape portraits can obscure an action or show the wrong person. Check all eight migrations visually, low quality, foliage, first-person tools and the tutorial. Check camera changes, poor frame pacing, gamepad focus, landscape and portrait. Verify audio balance, voice with muted music, and clips including replay and export.
* The new tests add cast, camera, hop, migration, music, plaza, touch, room, guide, first-person, rope, physics and loading coverage. The old hairchoice and hairlow files are gone. The shorter bodies, hair, looks, home and photo tests no longer exercise all the original art and fallback paths. A larger suite alone cannot establish parity.
* The old preview movie’s special Worker Range handler no longer runs. The new share card is a static image. Check link unfurls and seeking in any player still using the old movie URL. The original installed app may retain the old label. Chrome on Linux cannot test iOS storage isolation, app updating, microphone permission or backgrounding.
* A pair that requires TURN may no longer connect. The direct-only room test on loopback cannot measure that loss. Try different networks, including a restrictive one. Reduced telemetry also makes failures harder to diagnose. Keep the original release in place until these tradeoffs and the end-to-end checks are accepted.

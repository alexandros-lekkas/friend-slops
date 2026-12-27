# Broke by Midnight

Walk through the casino gate. The host can start alone or bring the entire room, up to eight players. Approach a stool, look at its table and press E. Press E again to stand. Space jumps on the floor and plays the main action at a table. Click to shove, F to throw a shoe and V to switch views. The phone has a stick, a look area and action buttons.

At roulette, move across the cloth with the D-pad and press A to place a chip. Use the shoulder buttons to reach the stakes or Undo, and Y to spin.

At Mines, pick a tile directly or press Dig to stake first. The blue diamond shows what the next safe tile would pay. Take banks the current prize. On a controller, choose a stake and press Dig with A, move between tiles with the D-pad, open one with A and take with Y. On a keyboard use the arrow keys and Enter, then Tab to return to the buttons.

## One evening

Each of the five nights lasts four minutes plus settlement. Everyone starts the night with the same new loan. At midnight the shark collects the loan plus 10%. Unpaid balances carry over. Nobody gets knocked out. The highest net worth wins, including ties. Solo players compete with the house regulars. From night 4 a stranger walks in off the street whenever a person would have fewer than two others to play poker with. Strangers only play poker, bring their own money and are not in the ranking.

| Night | Loan | Due at midnight |
|---|---:|---:|
| 1 | $250 | $275 |
| 2 | $500 | $550 |
| 3 | $1,000 | $1,100 |
| 4 | $2,500 | $2,750 |
| 5 | $5,000 | $5,500 |

The spotlight doubles the profit on a winning round. During happy hour it covers all tables for 60 seconds. The sink starts each night with five plates per player, capped at 30. Scrub twelve times for enough change to work towards another bet. Late arrivals never refill the sink. The night’s receipt shows what was paid and what is still owed. Everyone can ready up early. After the last receipt the host can go straight back to the plaza or wait for the automatic return.

The last spin stays open. Everybody stakes at least half, whoever chose nothing included. The wheel always stops on a colour with money on it, and a win is paid like the largest stake on the wheel. Between the last two, a colour belongs to whoever took it first. If only one friend is still in, the others come back for it with half of that purse, at most $800.

If the host leaves, the evening goes on in a friend's browser within seconds, with every purse, debt, bet, seat and the clock. Whoever left finds their seat and purse again by the same link. Only when the host's browser dies without a word and a single friend is left, hands with cards or dice nobody has seen are called off and their stakes go back. See [When the host leaves](game-kit.md#when-the-host-leaves).

## Where to change things

Paths here start at `src/games/broke-by-midnight/`.

- `sim/world.ts` defines the amounts, clock, state and messages. `sim/game.ts` handles actions, the closing bell and settlement. `sim/settle.ts` combines one person’s bets before it applies the spotlight. Use its payout calculation when quoting a cash-out.
- `games/<kind>/` keeps each table’s rules, tests, panel and drawings together. Register a new table in the lists in `games/` and place it in `sim/room.ts`. The bar, shop, sink and shark use the same layout. See [table interactions](casino-hands.md) for the timing of each action. Only a player holding private cards keeps a hand on screen between actions. The table owns the chips, cards, dice and lever, so it remains playable while the outfit loads.
- `../party/match.ts` handles seats and acknowledgements in the plaza room. `../party/session.ts` sends snapshots and predicts movement. `save` and `load` in `sim/game.ts` are what goes to the next host beside the world: golden hour, shoes in the air, the ball under the cups. Whatever you add to `Game` or keep beside a table belongs in them. The first snapshot is complete. Following snapshots include positions and changed fields. Each peer gets its own view of private cards.
- `render/finale.ts` is the last spin: the money wheel built once more and larger, everybody still in before it. Cash is settled the moment the wheel is let go, so anything that shows a purse, a rank or a crown must wait for `stands()` in `sim/final.ts`. `ui/stake.ts` is the stake. Whoever is thrown out follows the clock along one way in `sim/shark.ts`; `eviction` in `render/view.ts` films it.
- `party/input.ts` uses the shared steering and thumb controls. `sim/move.ts` runs the same stride on the host and the predicting guest. Espresso changes horizontal speed. A shove temporarily takes away steering. The floor uses the shared shoulder camera, with walls and tall cabinets limiting its reach. Seated players get a close view of their table and the pointer back.
- `audio.ts` places sounds in the room. What they are made of is in `src/audio/casino.ts`; steps, blows and buttons are the island’s. `games/sounds.ts` answers every event and `tablesound.ts` what changes on a table without one, so everybody near hears it, never only the panel. A turn of a machine is one recording, or a full room uses up all voices. `band.ts` is the trio. `node tools/broke-by-midnight/listen.mjs` plays each table and moment to a tape and measures it. All money and prizes stay inside one match.

## Rebuild and check

From the repository root, use `npm run people -- --cast` for the shared cast and casino clothes. Rebuild stationary light after moving lamps or furniture with `npm run light`. The bake needs Chrome, Playwright, Blender with Cycles and ImageMagick. Use `DRAFT=1` for a quick pass.

Run `npx vitest run --maxWorkers=2 src/games/broke-by-midnight test/plaza.test.ts`. Add `--mode long` for seeded table returns, strategy comparisons and full evenings. `node tools/broke-by-midnight/trace.mjs` prints a repeatable trace for comparing two versions of the rules. Check the room with two browsers too. Start while a friend is still outside, play a hand, leave and rejoin, finish all five nights and start again from the same plaza.

# What changes at a gate

Measured on flat ground at 60 ticks per second. The first two columns are from `c0fad9d`. The last column also records which differences are deliberate. Broke by Midnight was still a separate branch. Its first measurements used `e90d811`. Its later controls and camera are from `8ed81c0`. That column describes the casino branch, not changes to it.

| Measure | Plaza before | Hungry Totem before | Broke by Midnight | Plaza and Hungry Totem after, and why |
|---|---|---|---|---|
| Walk / sprint, m/s | 4.4 / 7 | 4.4 / 7 | 4.4 / 6.8 | 4.4 / 7. Keep tiredness, weight, roles and coffee in each game. |
| Walk to 90%, stopping distance | 217 ms, 36.4 cm | 133 ms, 24.1 cm | 167 ms, 27.9 cm | 133 ms, 24.1 cm. Less drift past a gate. |
| Sprint to 90%, stopping distance | 217 ms, 58 cm | 217 ms, 64.2 cm | 167 ms, 43.1 cm | 217 ms, 64.2 cm. Same momentum into a turn or jump. |
| Turning, traction | Exponential rates 12 turn, 11 ground, 3 air | 9.4 rad/s, acceleration 31, brake 35, reverse 40 m/s² | Aim yaw, rates 14 ground, 4 air | Island traction, 30% steering and 15% braking in air. Match actions still decide where to face. |
| Jump, pull, height | 5.4 m/s, 15 m/s², 93 cm, repeats | 7.85, 23 up / 30 down / 38 on release, 127.5 cm | 6.3, 19, 110 cm | Island jump, 98.6 cm after a four-tick tap. A held key jumps once. A tap up to 120 ms before landing counts. |
| Steps | Speed into a wall kept the feet moving | Person gait, audible steps | First-person hands | Both slide along the wall and animate the remaining speed. Leave gameplay sounds to the island. |
| Shoulder view, default vertical field | 4.8 m / 58°, upright 5.6 / 68° | 3.15 / 60°, upright phone 3.591 / 88° | Own eyes 74° / 88°, table framing | Island shoulder, pivot 1.66 m, same phone margins and up to 4° running lift. The gate stays in view beside the head. |
| Follow and walls | Rate 16 on all axes, 3 out, probes every 20 cm | Direct horizontal, 9 vertical, 2.6 out, wall cuts | Direct on foot, 13 sitting | Island rates. The plaza checks both shoulder and back rays against circles. Keep island cutaways, aim and first person, and staged lobby shots. |
| Opposite keys, mouse | Cancel, drag 0.005 rad/px | Latest, pointer lock 0.0022 | Cancel, lock 0.0022 / 0.002 | Latest, 0.0022 both axes with look and invert settings. The plaza keeps drag so the buttons stay usable. |
| Fingers | 0.0075, run above 69 px, no jump | 0.0046–0.007, run 84 / release 66 px | 0.006 / 0.005, stick 56 px | Island curve, scaled ring, edge assist and jump under the right thumb. |
| Pad | First, per-axis 0.18, 2.6 rad/s | Most recent, radial 0.16–0.94, up to 5.2 | No pad in party input | One poll, island curves, click stick to run. A jumps until a menu button has focus. |
| Emotes and pointing | Actor, stop at 0.6 m/s or 14 s | Camp duplicates the stop. Host checks match emotes and point pitch | Seat and time belong to the game | One actor plays and stops lobby emotes. Match authority and pitch remain private to play. |
| Names and speech | DOM at 1.90 m, room mic, overlaps | Camp 1.76 m, match sprite 2.05 m within 12 m, audible waves within 20 m | Sprite 2.12 m or seated 1.95 m | One projection and nearest-name rule. Keep heights for different artwork and visibility checks before showing roles or speakers. |
| Prompts | Gate pad radius 2.3 m and Slop | Offer decides sign, key and thumb action | E use, click shove, F throw | Project through the same camera. Keep the decision local, including automatic entry. |
| Settings and volume | One store, effects/music/voices 0–1 | Same | Two game gains, room voice | Already shared. The room keeps voice when a game ends. |
| Loading and waiting | Wipe 340 ms, guard 9 s | Same gate, readiness and role card | Wait for first snapshot | The page owns transitions. A lobby waits for the host, a match for the room. Keep hidden roles on their own cards. |
| Results and exit | Return by the same gate | Results → room, Plaza exits lobby | Five nights then standings | Keep seats and code. Each game decides the result. |
| Lifetime and cost | Own outfit swap and release, menu Governor | Camp repeats swap, match Fit | Human and tag disposal | Actor owns old body and lamp through repeated swaps. Reuse projection scratch space. Drawing, frame budget and lights belong to the shared renderer work. |

For a new game use [the one-page guide](adding-a-game.md). The walking regression compares every tick of a turn, reversal and two jumps with a survivor. The camera checks include phone rotation, clearance and 30 versus 120 frames per second.

## Cost in the same walkthrough

Headless Chrome on a desktop GPU. The two phone sizes are emulated. For each scene, 100 animation frames, median calls and triangles, mean time between fresh pictures. Before is `c0fad9d`, after is `5353695` including the changes to the cast on main. Both runs drew at full resolution.

| Scene | Calls, before → after | Triangles, before → after | ms, before → after |
|---|---:|---:|---:|
| Plaza 1280 × 720 | 73 → 53 | 270,036 → 240,876 | 35.0 → 27.6 |
| Plaza 390 × 844 | 60 → 43 | 240,210 → 216,674 | 18.4 → 20.4 |
| Plaza 844 × 390 | 63 → 43 | 245,834 → 216,674 | 21.5 → 21.9 |
| Camp 1280 × 720 | 65 → 64 | 453,789 → 326,933 | 24.4 → 19.1 |
| Camp 390 × 844 | 48 → 48 | 129,394 → 131,308 | 17.1 → 17.2 |
| Camp 844 × 390 | 49 → 50 | 145,586 → 157,979 | 17.5 → 17.0 |
| Island 1280 × 720 | 98 → 98 | 435,110 → 436,742 | 20.0 → 17.1 |

The closer camera shows less of the plaza. Timing varied with other work on the same machine. On a busier run at `8d764a6`, the plaza had the same counts but took 34.7, 28.3 and 28.8 ms respectively. These timings cannot establish a speedup or a regression on a phone.

TypeScript and CSS in `src` totalled 113,222 lines at the start, 112,865 on the merged main branch (`b5fecb1`) and 112,860 here. Tests and guides are counted separately.

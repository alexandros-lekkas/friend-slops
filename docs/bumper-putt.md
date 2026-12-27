# Bumper Putt

Everybody putts together through five holes in a rusty fairground. A round lasts at most 3 minutes 39 seconds. A lone player gets four bots.

Drag back on the putt pad and release. A longer drag rolls farther. Walk with the usual keys, left stick or touch control. Your body blocks friends' rolling balls; running into one adds a nudge. Resting balls stay put, and jumping lets a ball pass underneath. Your own body does not block your ball.

Use left and right arrows or the right stick to aim; hold E or the right trigger for power, then release. Sink a first shot for six points, down to one point after six shots. Everybody keeps moving after holing out, until the next hole.

`src/games/golf/rules.ts` runs only on the host. Constant rolling resistance, two collision samples per tick, fixed collision order and the shared exact maths make the roll repeatable. Snapshots carry every ball, hole timer and bot delay; a replacement host resumes that state. Shot counters reject delayed and repeated actions. The view never predicts ball motion independently.

Models, signs and materials are procedural. The shared game shell supplies the room, roster, results, replay, return to plaza, movement, characters and audio.

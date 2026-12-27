# Bumper Putt

Minigolf by the sea at the end of the day. Everybody putts at once, and a ball that hits another sends it off faster than it came. Five holes, a round of one and a half to three and a half minutes. A lone player gets three bots.

Pull back and let go: a thumb on the round button, or a mouse anywhere in the picture. The hand on the button shows it until you have putted once. Left and right arrows or the right stick aim, E or the right trigger fills up and lets go. Let go while your ball still rolls and it goes as soon as it rests.

You walk with the usual keys. Without them you stroll after your own ball. Your body stops the rolling balls of friends, a quick one throws you into the air, and resting balls stay put. The first putt into the cup is worth six points, down to one from the sixth on. A friend who knocks your ball in gives you the points. Once every friend is in, the bots have seven seconds left.

| Hole | What moves |
|---|---|
| 1 | The big wheel: its cars sweep past the ground |
| 2 | The mill: straight through its door, between the sails |
| 3 | The whale swims to and fro and shoves whatever is in its way |
| 4 | Three teacups go round the pot |
| 5 | A dragon runs round the cup after its own tail |

`bumpers(time)` in `rules.ts` says where all of that is, as circles, and `place.ts` draws from the same numbers. A radius of 0 is what hangs too high to touch. It goes by the clock alone, so a guest needs nothing from the host for it.

The rules run on the host only, apart from walking. Even friction, two samples a tick, a fixed order and the shared exact maths make a roll repeatable. Snapshots carry every ball, so another host goes on from there. A shot names its hole and its stroke, so a late or doubled one is refused. A guest's picture lets balls roll on between two snapshots and never decides anything.

The holes lie side by side along the beach, and the park slides past from one to the next.

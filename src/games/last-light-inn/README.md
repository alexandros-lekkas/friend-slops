# Last Light Inn

Friends light all twelve lamps of a crooked inn and keep them lit together for five seconds. One of them, drawn by lot,
is the ghost: it puts lamps out, lets an oak flap fall across the terrace and says boo, and whoever hears it jumps and
throws the lantern away. After 150 seconds the ghost has won.

One to eight people, and bots fill up to four. With four, friends win about 73 % (2,400 rounds of bots).
Measure again after touching `breath` in `rules.ts`: bots press every half second, so 0.1 s more there makes it 98 %.
E lights, puts out or picks up. F is boo and G the flap, for the ghost alone.

- `rules.ts`: movement, actions, bots and who sees the ghost. `visible` takes its place and speed out of every snapshot
  of somebody who cannot see it. Lamplight, a lantern, a mirror or its own boo (for a moment, close by) shows it.
  Events go to everybody, so a boo names the friend who jumped and never the ghost's place.
- `house.ts`: the inn. Every window in it belongs to one lamp, so the front of the house is the score.
- `ghost.ts`: a friend under a bedsheet. `scene.ts`: lamps, flaps, mirrors, arrow, the little house at the top.
- What belongs to the ghost and the house hangs under one root, or the kit fades it like any loose thing before the camera.

If the host vanishes and one guest is left, the ghost begins again in the attic. The mirrors show only the ghost.
Furniture and the hanging things have no walls of their own.

Missing in the shared kit: the camera for `scene` (here taken from `onBeforeRender` of the sea), height in `inside`
(terraces above each other), a cheer for a side that wins together, names and people of a hidden body in the results,
and sprites that fade before the camera.

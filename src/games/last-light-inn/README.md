# Last Light Inn

A 150-second chase through a seaside hotel's three verandas. Friends light all
twelve lamps and keep them lit together for five seconds. The ghost snuffs lamps,
folds corridor doors shut and says boo to make friends drop their lanterns.
Dropped lanterns can be collected after one second and return after eight.
Side stairs connect the floors. Mirrors reveal a nearby ghost even in the dark.

One to eight people can enter; bots fill a party to four. Keyboard actions are
E (light, snuff or collect), F (boo) and G (slam). Touch has the same action
buttons; a gamepad uses X, Y and B. Only the ghost sees the last two actions.

`rules.ts` owns movement, interactions, bot routes and visibility. `visible`
removes the ghost's position, velocity and facing from every hidden snapshot.
Only a lit or reflected ghost is transmitted to other players. The render hook
also suppresses the ordinary character and name, including on the host.
Visibility changes must be sent even when the hidden player stands still.

Departed players become bots. A recovered complete world continues the round.
If host migration has only a single guest's incomplete view, the round ends in a
draw rather than reconstructing a hidden position. The mirrors are stylized
ghost reflections, not full scene reflections. Furniture is decorative.

The shared kit needed per-viewer fast snapshots, visibility-only delta updates,
and a local body/name visibility hook. Role-specific action labels currently
adapt the kit's buttons inside the game's scene wrapper. The pack generator
still classifies all `entrance` chunks as casino content; it needs a game-aware
classification before individual offline game packs are offered.

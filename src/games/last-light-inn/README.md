# Last Light Inn

A 150-second chase through a seaside hotel, shown as a three-floor cutaway. Friends light all
twelve lamps and keep them lit together for five seconds. The ghost snuffs lamps,
folds corridor doors shut and says boo to make friends drop their lanterns.
Dropped lanterns can be collected after one second and return after eight.
Side stairs connect the floors. Mirrors reveal a nearby ghost even in the dark.

One to eight people can enter; bots fill a party to four. Keyboard actions are
E (light, snuff, collect or slam) and F (boo). Only actions that fit the spot
appear. Touch has the same buttons; a gamepad uses X and Y. The portrait camera
follows the player; the wide view shows the whole inn. Lamps warm entire rooms,
a snuff leaves a puff, and a scare sends friends hopping away with raised hair.
The ghost can drift straight through floors; friends use the side staircases.

`rules.ts` owns movement, interactions, bot routes and visibility. `visible`
removes the ghost's position, velocity and facing from every hidden snapshot.
Only a lit or reflected ghost is transmitted to other players. The render hook
also suppresses the ordinary character and name, including on the host.
Visibility changes must be sent even when the hidden player stands still.

Departed players become bots. A recovered complete world continues the round.
If host migration has only a single guest's incomplete view, the round ends in a
draw with a floating ghost and packed suitcase, rather than reconstructing a
hidden position. The mirrors are stylized
ghost reflections, not full scene reflections. Furniture is decorative.

The shared kit needed per-viewer fast snapshots, visibility-only delta updates,
and a local body/name visibility hook. Role-specific action labels currently
adapt the kit's buttons inside the game's scene wrapper. The pack generator
still classifies all `entrance` chunks as casino content; it needs a game-aware
classification before individual offline game packs are offered.

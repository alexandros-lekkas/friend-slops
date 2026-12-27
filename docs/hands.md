# First-person hands

A hand comes into view for an action and leaves when it is done. A thing that matters to play can stay visible by itself near the side. This is local presentation. The match decides whether an action happened, when a hit lands, and where an item goes.

Use one `ActionHands` per simultaneous action. Give it the player's finished cast body, after `body.ready`. It reads the same wrist proportions, skin, garment and bracelet as the body.

```ts
import { ActionHands, type HandAction } from './render/hands';

const hand = new ActionHands(body);
camera.add(hand);
hand.play('chips');                // once, on the bet
hand.update(camera, dt);           // each frame, dt in seconds
if (hand.visible) hand.contact('pinch', chip.position); // chip in the same camera space
```

The game decides when the chip lets go. A second argument of 0 plays on the left. The default is 1, the right. Use `cancel()` when switching views, and remove and `dispose()` the group when changing people. To use a game clock, call `hand.sample(camera, action, seconds, side)` each frame. It returns false outside the action. A new action is a list of beats.

```ts
const tap: HandAction = [
  [0,    'palm',  0.6, -1.72, 0.43, 35, 18, 19],
  [0.15, 'point', 0.3, -0.54, 0.51, 58,  8, 24],
  [0.23, 'point', 0.3, -0.56, 0.52, 61,  8, 24],
  [0.45, 'palm',  0.6, -1.72, 0.42, 43, 18, 17],
];
hand.play(tap);
```

Each row gives increasing seconds, pose, wrist x and y, distance in metres, then pitch, palm turn and inward roll in degrees. The centre is zero, the outer edge is x = 1 and the bottom is y = −1. Portrait framing keeps the gesture near the lower edge. Use `open`, `grip`, `pinch`, `fist`, `point`, `palm`, `thumb`, `crook` or `fan`. Turn the wrist to show the palm. The prop contact points are `fan`, `grip`, `pinch`, `palm` and `point`.

## Shared actions

Milliseconds from the local cue. The last column is when the hand is gone.

| Action | Entry | Contact | Weight and follow-through | Out |
|---|---|---|---|---:|
| Take | Open to 130 | Grip at 210 | Draw up toward the chest at 340 | 570 |
| Put | Grip up to 150 | Set down at 270 | Fingers open over it at 360 | 580 |
| Throw | Cock at 130, draw back to 210 | Open by 320 | Wrist carries on to 390 | 650 |
| Push a button | Point at 90 | Press at 180 | Hold to 240 and lift | 470 |
| Pull a lever | Reach at 170 | Close at 250 | Take up slack to 360, pull to 540 | 780 |
| Place chips | Pinch at 130 | Reach over at 250, set at 370 | Release to 450 | 710 |
| Take cards | Open at 170 | Pinch the corner at 250 | Sweep sideways at 340 and lift at 440 | 690 |
| Knock | Fist raised at 120 | Tap at 200 and 360 | Rebound at 285 and 430 | 650 |
| Pay | Palm up at 170 | Offer at 290 | Open at 410 | 700 |
| Eat | Cup at 180 | Bring to mouth at 370 | Pause to 480 | 740 |
| Dig | Raise at 140 | Cut down at 250 | Scoop to 350 and haul up at 500 | 710 |
| Strike | Draw back at 90 | Land at 170 | Hold to 230 | 490 |
| Wave | Spread at 200 | Sweep at 390 and 650 | Smaller return at 910 and 1150 | 1440 |
| Thumbs up | Fist at 160 | Thumb up at 280 | Bounce to 420, settle by 730 | 1020 |

## Hungry Totem

Island actions follow the existing player, item and emote clocks. The shared moves above also work in games with different clocks.

| Situation | What appears and when |
|---|---|
| Idle, walking, sprinting, floating, down and still | No hands. Running moves the load. |
| Fuel can, battery, propeller, totem, cake and musket | Reach over the fuel can by its handle, support the others from below. Rise in 200 ms, follow through 460, leave by 680. Keep the load low. Aiming alone brings the sights toward centre. Recoil and reload use the gun clock. |
| Coconut, fish, bandage and powder | Follow the pickup from the ground to the support at 240 ms. Keep food low. Stow bandage and powder over 500–780. With a lamp, briefly show food across from it. |
| Throw | Catch the underside by 38 ms, lift at 77, fingers spread at 128, sweep across by 200, turn the wrist down at 255 and exit at 410. The local object joins its flight at 260. |
| Put down | Meet the weight at 63 ms, descend to 162, loosen at 335, spread by 385, exit at 510. The object settles by 500. |
| Feed | Cup at 72 ms, open at 135, follow to 195, exit at 420. The bite reaches the totem at 200. The totem does the eating. |
| Punch | Draw back to 30 ms, land on the existing 62 ms hit cue, hold through 145, withdraw by 360. Use the actual striking side. |
| Wave, high five, point, beckon, hush, thumbs up | Enter over 240 ms for a wave or beckon, turn the wave in for a high five. Point at 210, repeat at 1290. Beckon twice at 810 ms intervals. Hush at 280, lift again at 1160. The thumb follows the shared track. End at 2400, 2800, 2500, 2700 and 2200 respectively. |
| Swim and crawl | Only while moving. Alternate reaches half a stroke apart, build to full reach over 167 ms. Skip the occupied hand. |
| Ledge and haul | Grip the actual wall or stone over 90 ms. Stay planted while the camera rises. Release over 120 ms. |
| Free a part, help a friend, start the boat or cast off | One pull on the hold clock. To cast off, grip at 220 ms, turn through 560, open at 680 and leave at 920. Stop on cancellation. Boarding and escape use the game's own camera. |
| Lantern, torch, umbrella | The lantern swings by itself and lowers for the totem. Torches stay in the scenery. Keep the umbrella low while grounded and overhead while sailing. |
| Coin, drink, crackers, hive and walkie | Only the item stays out. The can moves toward the mouth and tilts on the sip clock. Thrown gadgets follow the release cue. |
| Dive, slide, get up, illness, cough, dying, ghost | No extra hand layer. The camera, effects and outside poses carry these moments. Hiding, shivering, sitting, dancing and the killer's own emote already use the outside camera. |
| Fisherman, hermit, clown and junkman | Keep the custom weapons, hook cast and return, hammer, snare and bush rake on their existing clocks. Bring the mechanical claw up only to act. |
| Digging | The island's digging belongs to animals. The shared scoop is available to games with a player dig action. |

## Poker

The player keeps one hand in view while holding private cards. The fan moves left during a bet to keep the other hand visible beside the chips. Attach the table's own card meshes to the two sockets. Each card is 0.2 × 0.28 with the face towards +Z and its top towards +Y. Use `inFront(mesh, true)` from `foreground.ts` so fingers and cards share a depth range.

```ts
const seat = new PokerHands(body);
camera.add(seat);
seat.cards[0].add(firstCard);
seat.cards[1].add(secondCard);
seat.play('push'); // once on the bet
seat.update(camera, dt, hasPrivateCards, lookingCloser);
```

On fold or showdown, call `play('fold')` or `play('open')` before updating with an empty hand. Keep the two faces for the 720 ms release. The table owns the chips and the final resting cards. Cancel on leaving the seat, dispose on changing person.

| Action | Entry | Contact | Follow-through and exit |
|---|---|---|---|
| Hold two cards | Draw up in 340 ms | Left thumb rests on the lower corners | Stay fanned above the controls while held |
| Lift to look | Lift and spread for 260 ms | Turn the faces toward the eye | Lower in 220 ms on release |
| Fold | Wind left for 120 ms | Let go over 260–360 | Flick faces down, withdraw by 720 |
| Knock | Fist raised at 120 ms | Tap at 200 and 360 | Rebound, withdraw by 650 |
| Push chips | Cup at 160 ms | Push from 240 to 410 | Fingers trail to 490, out by 780 |
| Push all | Sweep wide at 220 ms | Gather at 360, push to 640 | Reach across to 750, out by 1050 |
| Lay open | Draw back for 120 ms | Let go over 260–360 | Spread face up over the felt, out by 720 |
| Rake in | Reach over at 260 ms | Hook fingers by 360 | Draw back to 720, out by 940 |

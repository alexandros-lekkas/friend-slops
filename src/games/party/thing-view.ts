import type { Object3D } from 'three';
import { makeBody } from '../../render/bodies';
import { ACTIONS, ActionHands, type HandAction } from '../../render/hands';
import type { Game } from '../game';
import { ThingPicture, type DrawnRound } from './thing-picture';
import { validThing, type Thing, type Things } from './things';
import type { Field } from './walking';

const shove: HandAction = [
  [0, 'open', 0.55, -1.72, 0.4, 30, 18, 20],
  [0.10, 'palm', 0.46, -0.55, 0.36, 42, 30, 16],
  [0.20, 'palm', 0.25, -0.38, 0.59, 65, 18, 10],
  [0.46, 'open', 0.60, -1.72, 0.43, 30, 20, 20],
];
const gestures = { ...ACTIONS, shove, catch: ACTIONS.take };

/** The game supplies one model per stable item index. The scene owns the models. */
export function thingView(model: (t: Thing, index: number) => Object3D, firstPerson = false):
  Pick<Game<Field<Things>, unknown, unknown>, 'firstPerson' | 'props'> {
  return { firstPerson, props(scene, camera, signal) {
    const models: Object3D[] = [], picture = new ThingPicture();
    let round: DrawnRound | undefined, hand: ActionHands | undefined, key: string | undefined;
    function clearHand() { hand?.removeFromParent(); hand?.dispose(); hand = undefined; }
    if (firstPerson) scene.add(camera);
    signal.addEventListener('abort', clearHand, { once: true });
    return {
      press(s, action) { if (validThing(action)) picture.press(s, action); },
      frame(s, dt) {
        round = s;
        if (s) picture.frame(s, dt);
        models.forEach((o, i) => o.visible = !!s && i < picture.items.length);
        if (!s) { hand?.cancel(); return; }
        picture.items.forEach((t, i) => {
          if (!models[i]) scene.add(models[i] = model(t, i));
          const p = picture.points[i];
          models[i].position.set(p.x, p.y, p.z);
        });
        return picture.poses;
      },
      pose(actor, id) {
        const item = round && picture.items.find(t => t.by.includes(id));
        const move = round && picture.moves[id], age = round && move ? round.world.clock - move.at : Infinity;
        actor.p.carry = item?.need === 1 ? 0 : -1;
        actor.p.grip = item?.need === 2 || (move?.k === 'catch' && age < 0.42) ? 0 : -1;
        const motion = actor.person.motion;
        // Reach out at contact, then draw the catch back toward the chest.
        motion.holds.ahead = item?.need === 1 && move?.k === 'take' && age >= 0
          ? 0.15 * Math.max(0, 1 - age / 0.2) : 0;
        if (age >= 0 && age < 0.55) {
          if (move?.k === 'throw') { motion.toss = age; motion.overarm = true; }
          if (move?.k === 'shove') motion.punch = age;
        }
        if (!firstPerson || id !== round?.me) return;
        if (key !== actor.key) { clearHand(); key = actor.key; }
        if (!move || age < 0 || age > 0.65) { hand?.cancel(); return; }
        if (!hand && actor.person.ready) camera.add(hand = new ActionHands(makeBody(actor.key)));
        hand?.sample(camera, gestures[move.k], age);
      },
    };
  } };
}

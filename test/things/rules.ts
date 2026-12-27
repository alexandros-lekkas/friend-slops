import { actThing, stepThings, thing, things, validThing, type ThingAction, type Things } from '../../src/games/party/things';
import { walking } from '../../src/games/party/walking';

/** Pass the ball to seat one. Two people can move the crate out of the way. */
export const pass = walking<Things, ThingAction>({
  create: () => things(thing(0, -0.8), thing(2, -1, 2, 0.38)),
  spawn(p) {
    if (p.id === 1) Object.assign(p, { x: 0, z: -5, yaw: 0 });
  },
  valid: validThing, act: actThing, step: stepThings,
  over: w => w.state.things[0].by[0] === 1,
});

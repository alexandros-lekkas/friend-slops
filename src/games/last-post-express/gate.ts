import { box, shape, solid, tube } from '../../render/kit';
import { IRON, WOOD_X } from '../../render/patterns';

/** A brass-framed carriage doorway, with the suspicious post waiting beside it. */
export default () => solid([
  ...[-1, 1].flatMap((side) => [
    shape(box(1.6, 3.7, .75), '#234b48', WOOD_X, { at: [side * 2.35, 1.85, 0] }),
    shape(box(.12, 3.9, .9), '#b89758', IRON, { at: [side * 1.5, 1.95, 0] }),
    shape(box(.98, 1.2, .06), '#223948', IRON, { at: [side * 2.35, 2.5, .41] }),
    shape(tube(.42, .42, .35, 12), '#292a2b', IRON, { at: [side * 2.5, .25, 0], turn: [Math.PI / 2, 0, 0] }),
  ]),
  shape(box(6.4, .45, 1), '#234b48', WOOD_X, { at: [0, 3.9, 0] }),
  shape(box(3, .15, 1.7), '#816d4d', IRON, { at: [0, .075, .4] }),
  shape(box(.8, .65, .7), '#c89856', WOOD_X, { at: [2.3, .8, .9], turn: [0, -.15, 0] }),
  shape(box(.09, .68, .74), '#ecd7a9', 0, { at: [2.3, .8, .9], turn: [0, -.15, 0] }),
]);

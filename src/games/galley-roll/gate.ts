import { box, shape, solid, surface, tube } from '../../render/kit';
import { PLASTER, WOOD_X } from '../../render/patterns';
/** A riveted ferry doorway, with a copper funnel and a hanging skillet. */
export default () => solid([
  ...[-1, 1].flatMap((side) => [
    shape(box(1.4, 4, 0.8), '#294b51', PLASTER, { at: [side * 2.6, 2, 0] }),
    shape(box(0.16, 3.6, 0.94), '#c8a66a', PLASTER, { at: [side * 1.84, 1.8, 0] }),
    ...[0.4, 1.2, 2, 2.8, 3.6].map((y) => shape(tube(0.055, 0.055, 0.07), '#c8a66a', PLASTER, { at: [side * 3.1, y, 0.44], turn: [Math.PI / 2, 0, 0] })),
  ]),
  shape(box(6.7, 0.8, 1), '#294b51', PLASTER, { at: [0, 4, 0] }),
  shape(box(6.9, 0.18, 1.2), '#c8a66a', WOOD_X, { at: [0, 4.48, 0] }),
  shape(tube(0.44, 0.6, 1.4), '#ad633d', PLASTER, { at: [-2.5, 4.7, -0.3], turn: [0, 0, -0.12] }),
  shape(tube(0.47, 0.47, 0.15), '#232b2e', PLASTER, { at: [-2.42, 5.4, -0.3] }),
  shape(tube(0.46, 0.42, 0.16), '#202d31', PLASTER, { at: [0, 4.06, 0.6], turn: [Math.PI / 2, 0, 0] }),
  shape(box(0.16, 0.6, 0.15), '#202d31', PLASTER, { at: [0, 4.58, 0.6] }),
], surface);

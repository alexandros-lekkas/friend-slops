import { box, shape, surface, solid, tube } from '../../src/render/kit';
import { WOOD_X } from '../../src/render/patterns';

/** A hurdle. Feet at the origin, front towards +z. */
export default () => solid([
  ...[-1, 1].flatMap((side) => [
    shape(tube(0.17, 0.22, 4), '#f9c448', WOOD_X, { at: [3 * side, 2, 0] }),
    shape(box(1, 0.3, 1.5), '#134879', WOOD_X, { at: [3 * side, 0.15, 0] }),
  ]),
  ...Array.from({ length: 11 }, (_, i) => shape(box(0.6, 0.54, 0.4), i % 2 ? '#ee5145' : '#fffcec', WOOD_X, { at: [(i - 5) * 0.6, 3.8, 0] })),
], surface);

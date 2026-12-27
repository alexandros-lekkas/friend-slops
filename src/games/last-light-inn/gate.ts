import { Group } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';

/** A weathered seaside porch, with a brass bell and one suspicious bedsheet. */
export default function gate() {
  const g = new Group();
  g.add(solid([
    ...[-1, 1].flatMap((side) => [
      shape(box(.48, 4.3, .48), '#b5b7a0', WOOD_X, { at: [side * 2.6, 2.15, 0] }),
      shape(box(.75, .24, .8), '#526c70', WOOD_X, { at: [side * 2.6, .12, 0] }),
      shape(box(1.4, 2.9, .24), '#344c56', WOOD_X, { at: [side * 3.4, 1.45, -.2] }),
      shape(box(1.1, .12, 1.5), '#886a4d', WOOD_X, { at: [side * 3.2, .7, .6] }),
    ]),
    shape(box(5.8, .72, .5), '#345158', WOOD_X, { at: [0, 3.7, 0] }),
    shape(box(6.4, .2, 2.5), '#53626b', WOOD_X, { at: [0, 4.23, -.2], turn: [-.12, 0, 0] }),
    ...Array.from({ length: 15 }, (_, i) => shape(box(.33, .055, 2.5), '#8a9290', WOOD_X, { at: [(i - 7) * .42, 4.36, -.2], turn: [-.12, 0, 0] })),
    shape(tube(.12, .26, .25), '#c29c56', 0, { at: [2.9, .9, .6] }),
    shape(ball(.065), '#dec285', 0, { at: [2.9, 1.08, .6] }),
    shape(tube(.25, .48, .7), '#e0d8b9', 0, { at: [-3.3, 1.15, .6] }),
    shape(ball(.27), '#e0d8b9', 0, { at: [-3.3, 1.55, .6] }),
    ...[-1, 1].map((s) => shape(ball(.046), '#24363f', 0, { at: [-3.3 + s * .09, 1.58, .84], size: [1, 1.4, .45] })),
  ], surface));
  return g;
}

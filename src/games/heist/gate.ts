import { ball, box, shape, solid, surface, tube } from '../../render/kit';

/** A little stone museum façade in the plaza, with an open doorway. */
export default () => solid([
  ...[-1, 1].flatMap(s => [
    shape(box(1.2, 4.0, 1.3), '#817b85', undefined, { at: [s * 2.65, 2, 0] }),
    shape(box(0.82, 3.55, 0.84), '#ded1bb', undefined, { at: [s * 2.65, 2, 0.37] }),
    shape(box(1.42, 0.33, 1.4), '#d6aa5d', undefined, { at: [s * 2.65, 4.04, 0.2] }),
    shape(box(1.46, 0.35, 1.44), '#b1a2a0', undefined, { at: [s * 2.65, 0.18, 0.2] }),
    shape(ball(0.23, 12), '#ffe2a1', undefined, { at: [s * 3.55, 3.05, 0.54] }),
  ]),
  shape(box(6.6, 0.75, 1.35), '#ddd1bd', undefined, { at: [0, 4.42, 0] }),
  shape(box(7.15, 0.22, 1.52), '#d4a959', undefined, { at: [0, 4.85, 0] }),
  shape(box(3.2, 0.55, 0.17), '#343142', undefined, { at: [0, 4.42, 0.76] }),
  shape(tube(0.08, 0.34, 0.50, 10), '#e3bf6e', undefined, { at: [0, 4.45, 0.89] }),
  shape(ball(0.18, 10), '#efd387', undefined, { at: [0, 4.73, 0.89] }),
], surface);

import { ball, block, box, shape, smooth, solid, surface, tube } from '../../render/kit';
import { CANVAS, GLOW, METAL, PLASTER, SMOOTH, TRUNK, WOOD_X } from '../../render/patterns';

const { sin, PI } = Math, BRASS = '#e0ac4e', TEAL = '#1f5d5b', WOOD = '#8a4f33';

/** The door of the night mail, lit from inside, and on its roof the parcel nobody wants. */
export default () => {
  const root = solid([
    ...[-1, 1].flatMap((s) => [
      block(1.9, 1.5, 1.1, TEAL, WOOD_X, .05, { at: [s * 2.45, 1.15, 0] }), block(1.4, .85, 1.16, '#2c7470', WOOD_X, .04, { at: [s * 2.45, 1.1, 0] }),
      block(1.9, .5, 1.1, TEAL, WOOD_X, .05, { at: [s * 2.45, 3.6, 0] }), block(.24, 3.6, 1.2, WOOD, TRUNK, .05, { at: [s * 1.55, 2.05, 0] }), block(.24, 3.4, 1.12, WOOD, TRUNK, .05, { at: [s * 3.35, 2.1, 0] }),
      block(2, .1, 1.24, BRASS, METAL, .02, { at: [s * 2.45, 1.95, 0] }), block(2, .1, 1.24, BRASS, METAL, .02, { at: [s * 2.45, 3.32, 0] }),
      shape(box(1.6, 1.3, .7), '#ffbd62', GLOW, { at: [s * 2.45, 2.64, 0] }), block(.07, 1.3, .84, WOOD, TRUNK, .02, { at: [s * 2.45, 2.64, 0] }),
      ...[-.6, 0, .6].map((x) => shape(ball(.2, 8), '#a5322e', CANVAS, { at: [s * 2.45 + x, 3.24, .45], size: [1.5, .7, .3] })),
      ...[-.55, .55].flatMap((x) => [shape(tube(.36, .36, .22, 18), '#2a2325', METAL, { at: [s * 2.45 + x, .36, .4], turn: [PI / 2, 0, 0] }), shape(tube(.13, .13, .26, 12), BRASS, METAL, { at: [s * 2.45 + x, .36, .41], turn: [PI / 2, 0, 0] })]),
      shape(tube(.03, .03, .8), BRASS, METAL, { at: [s * 1.36, 1.6, .66] }),
    ]),
    // A rounded roof with snow on it.
    ...Array.from({ length: 9 }, (_, i) => { const x = (i - 4) * .84; return shape(box(.9, .2, 1.7), '#ead7ae', PLASTER, { at: [x, 4.28 - .028 * x * x, 0], turn: [0, 0, -.056 * x] }); }),
    block(6.9, .16, 1.5, BRASS, METAL, .03, { at: [0, 3.86, 0] }), block(2.8, .16, 1.9, WOOD, WOOD_X, .04, { at: [0, .08, .3] }),
  ], surface);
  const S = .95;
  const post = solid([
    block(S, S * .86, S, '#d79a58', CANVAS, .07), block(S * 1.02, .11, S * 1.02, '#f0e2bd', CANVAS, .02, { at: [0, .22, 0] }), block(.11, S * .88, S * 1.02, '#f0e2bd', CANVAS, .02, { at: [.31, 0, 0] }),
    ...[-1, 1].flatMap((s) => [
      shape(ball(1, 16), '#fff6e2', SMOOTH, { at: [s * .2, .05, S / 2], size: [.165, .18, .08] }), shape(ball(1, 12), '#231512', SMOOTH, { at: [s * .165, .02, S / 2 + .065], size: [.06, .07, .04] }),
      block(.38, .11, .11, '#3a2018', CANVAS, .035, { at: [s * .2, .19, S / 2 + .06], turn: [0, 0, s * .45] }), shape(ball(1, 12), BRASS, METAL, { at: [s * .18, .98, 0], size: [.13, .09, .13], turn: [0, 0, -s * .45] }),
    ]),
    shape(ball(1, 16), '#34110d', SMOOTH, { at: [0, -.25, S / 2], size: [.27, .11, .035] }), ...[-.16, -.05, .06, .17].map((x) => shape(tube(.05, .006, .09, 4), '#fff1d2', SMOOTH, { at: [x, -.18 - Math.abs(x) * .15, S / 2 + .035] })),
    shape(tube(.26, .26, .2, 22), '#c8413a', METAL, { at: [0, .7, 0], turn: [PI / 2, 0, 0] }), shape(tube(.22, .22, .215, 22), '#fff3d6', SMOOTH, { at: [0, .7, 0], turn: [PI / 2, 0, 0] }), shape(box(.035, .18, .23), '#231512', SMOOTH, { at: [sin(-.5) * .08, .77, 0], turn: [0, 0, .5] }),
  ], smooth);
  post.position.set(0, 4.78, .1); post.rotation.set(0, -.12, .06); root.add(post);
  return root;
};

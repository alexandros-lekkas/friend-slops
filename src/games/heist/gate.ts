import { ball, block, box, shape, smooth, solid, surface, tube } from '../../render/kit';
import { GLOW, PLASTER, SMOOTH } from '../../render/patterns';
import { gilt, GOLD, statue } from './goose';

const CREAM = '#e4d8c2', BRASS = '#dba645', RED = '#a72c3b', TEAL = '#2f6a68';

/** The front of the museum, with its pride on the roof. */
export default () => {
  const root = solid([
    ...[-1, 1].flatMap(s => [
      block(1.5, 0.4, 1.5, '#9d968a', PLASTER, 0.04, { at: [s * 2.75, 0.2, 0.15] }),
      shape(box(1.1, 3.7, 0.7), TEAL, PLASTER, { at: [s * 2.85, 2.2, -0.2] }),
      ...[-0.36, 0.36].flatMap(x => [
        shape(tube(0.24, 0.28, 3.3, 16), CREAM, SMOOTH, { at: [s * 2.75 + x, 2.15, 0.4] }),
        shape(tube(0.34, 0.25, 0.2, 16), BRASS, SMOOTH, { at: [s * 2.75 + x, 3.86, 0.4] }),
        shape(tube(0.29, 0.34, 0.16, 16), BRASS, SMOOTH, { at: [s * 2.75 + x, 0.48, 0.4] }),
      ]),
      // Ropes on both sides of the carpet.
      ...[1, 2.1].flatMap(z => [shape(tube(0.035, 0.035, 0.85, 8), BRASS, SMOOTH, { at: [s * 1.75, 0.43, z] }), shape(ball(0.09, 10), BRASS, SMOOTH, { at: [s * 1.75, 0.9, z] })]),
      shape(ball(1, 12), RED, SMOOTH, { at: [s * 1.75, 0.68, 1.55], size: [0.045, 0.05, 0.53] }),
      shape(ball(0.2, 12), '#ffd58a', GLOW, { at: [s * 3.55, 3.0, 0.62] }),
    ]),
    shape(box(2.9, 0.03, 2.6), RED, PLASTER, { at: [0, 0.02, 1.0] }),
    block(7, 0.72, 1.4, CREAM, PLASTER, 0.05, { at: [0, 4.3, 0.1] }),
    block(7.3, 0.18, 1.6, BRASS, SMOOTH, 0.05, { at: [0, 4.74, 0.1] }),
    shape(tube(0.72, 0.86, 0.3, 24), CREAM, SMOOTH, { at: [0, 4.95, 0.1] }),
    shape(ball(1, 16), RED, SMOOTH, { at: [0, 5.1, 0.1], size: [0.66, 0.13, 0.66] }),
  ], surface);
  root.add(solid(statue(GOLD, { spread: 0.35 }).map(p => p.scale(1.05, 1.05, 1.05).translate(0, 5.12, 0)), gilt));
  root.add(solid([-1, 1].flatMap(s => [
    shape(ball(1, 12), '#fffaf0', SMOOTH, { at: [s * 0.165, 6.93, 0.58], size: [0.075, 0.085, 0.05] }),
    shape(ball(1, 10), '#241712', SMOOTH, { at: [s * 0.175, 6.93, 0.625], size: [0.036, 0.046, 0.02] }),
  ]).concat(shape(ball(1, 14), '#ef7a24', SMOOTH, { at: [0, 6.85, 0.8], size: [0.12, 0.07, 0.24] })), smooth));
  return root;
};

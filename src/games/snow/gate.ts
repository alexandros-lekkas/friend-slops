import { Group } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { COAT, pack, snowhead, snowman, topHat } from './props';
import { GLOW, SHINGLES, SNOW, WOOD_X } from '../../render/patterns';

/** An inn roof and two snowmen mark the mountain pass from the plaza. */
export default function gate() {
  const pass = new Group();
  pass.add(solid([
    ...[-1, 1].flatMap(side => [
      shape(box(0.3, 3.2, 0.36), '#805b4d', WOOD_X, { at: [side * 2.58, 1.6, 0] }),
      shape(box(0.35, 1.08, 0.26), '#ad7c5c', WOOD_X, { at: [side * 2.25, 2.74, 0], turn: [0, 0, side * -0.65] }),
      shape(box(3.05, 0.23, 1.35), '#3a505d', SHINGLES, { at: [side * 1.43, 3.6, 0], turn: [0, 0, side * -0.31] }),
      shape(box(3.11, 0.19, 1.43), '#eff8ff', 1, { at: [side * 1.45, 3.78, 0], turn: [0, 0, side * -0.31] }),
      shape(ball(0.8, 10), '#e0efff', 1, { at: [side * 2.72, 0.04, 0], size: [1, 0.35, 0.85] }),
      shape(tube(0.13, 0.17, 0.31, 4), '#ffc27b', GLOW, { at: [side * 2.06, 2.84, 0.3] }),
    ]),
    shape(box(5.55, 0.29, 0.45), '#7b503e', WOOD_X, { at: [0, 3.05, 0] }),
    shape(box(0.9, 0.1, 0.53), '#d3e7f2', 1, { at: [0, 4.31, 0] }),
  ], surface));
  COAT.forEach((color, i) => {
    const pal = snowman(color), head = snowhead(true), hat = topHat(color);
    pal.scale.setScalar(0.85);
    pal.rotation.y = (i ? -1 : 1) * 0.27;
    pal.position.set(i ? 3.34 : -3.34, 0, 0.25);
    head.position.y = 1.62;
    hat.position.y = 0.62;
    pal.add(head);
    head.add(hat);
    pass.add(pal);
  });
  // Somebody was in the way.
  const stuck = solid([
    shape(pack(0.62, 18, 0.05), '#e8f3ff', SNOW, { at: [0, 0.56, 0] }),
    ...[-1, 1].flatMap(side => [
      shape(tube(0.095, 0.1, 0.4, 9), '#39527c', 1, { at: [side * 0.17, 1.24, 0.1], turn: [0.25 * side, 0, side * -0.22] }),
      shape(ball(0.14, 10), '#c8503a', 1, { at: [side * 0.22, 1.48, 0.19], size: [0.85, 0.75, 1.45], turn: [-0.5 + 0.25 * side, 0, 0] }),
    ]),
  ], surface);
  stuck.position.set(2.1, 0, 1.25);
  pass.add(stuck);
  return pass;
}

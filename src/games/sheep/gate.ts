import { Group, Mesh } from 'three';
import { ball, block, box, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, MOSSY, STONE, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { animal, dye } from './models';

/** A farm gate between two ends of field wall. The flock is already wearing somebody's colours. */
export default function gate() {
  const root = new Group(), parts = [], greys = ['#8f8a78', '#a39c86', '#7d7a6d', '#b1a78c'];
  for (const side of [-1, 1]) {
    parts.push(shape(tube(.15, .2, 3.5, 10), '#8a6743', WOOD_Z, { at: [side * 1.95, 1.75, 0], turn: [0, 0, -side * .03] }), shape(ball(.2, 12), '#f3d98d', WORN, { at: [side * 1.9, 3.55, 0] }));
    for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row > 1 ? 1 : 0); i++) parts.push(block(.5, .32, .5 - row * .05, greys[(i + row) % 4], row === 2 || i === 2 ? MOSSY : STONE, .07,
      { at: [side * (2.42 + i * .46 + row % 2 * .1), .16 + row * .3, 0], turn: [0, Math.sin(i * 5 + row) * .09, Math.sin(i * 3 + row) * .05] }));
  }
  parts.push(block(4.5, .5, .2, '#c1965d', WOOD_X, .06, { at: [0, 3.05, 0], turn: [0, 0, .02] }), block(4.2, .09, .24, '#8a6743', WOOD_X, .03, { at: [0, 2.75, 0], turn: [0, 0, .02] }));
  // Pennants in everybody's colours.
  ['#ee6a2c', '#2f9fd0', '#c4479f', '#f2c230', '#7fbf3a'].forEach((color, i) => parts.push(shape(tube(0, .22, .42, 3), color, CANVAS, { at: [-1.4 + i * .7, 2.5 - .12 * Math.cos((i - 2) * .7), .1], turn: [Math.PI, 0, 0] }).scale(1, 1, .96)));
  // On the beam, a sheep that looks where it is going.
  for (const [x, y, r] of [[-.22, 3.1, .13], [0, 3.17, .15], [.2, 3.1, .13], [-.08, 3.03, .13], [.1, 3.03, .13]]) parts.push(shape(ball(r, 9), '#fbf1da', WORN, { at: [x, y, .11], size: [1, 1, .3] }));
  parts.push(shape(ball(.1, 9), '#3a322b', WORN, { at: [.38, 3.12, .14], size: [1.2, .9, .4] }));
  for (const x of [-.16, .14]) parts.push(shape(box(.05, .14, .03), '#3a322b', WORN, { at: [x, 2.9, .12] }));
  root.add(solid(parts, surface));
  const place = (black: boolean, owner: number, x: number, z: number, turn: number) => {
    const one = animal(black);
    if (owner >= 0) one.body.add(new Mesh(dye(owner), one.body.material));
    one.root.position.set(x, 0, z); one.root.rotation.y = turn; root.add(one.root);
  };
  place(false, 0, -2.5, 1.05, .55); place(false, 1, 2.35, 1.15, -.45); place(true, -1, 3.35, .75, -.8);
  return root;
}

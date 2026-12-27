import { Bench, carton, furniture } from './woodwork';
import { BRICKS, GLOW, IRON, STONE, WOOD_X } from '../../render/patterns';

/** A front door gone crooked, and the sofa that did it. */
export default function model() {
  const b = new Bench(), teal = '#2f706b', oak = '#8f5c39';
  b.put('#b9a58a', STONE, [0, 0.08, 0.2], [5.9, 0.28, 2.9], 0.06).put('#cbb99b', STONE, [0, 0.12, 1.5], [4.4, 0.2, 0.7], 0.05);
  for (const x of [-2.2, 2.2]) {
    b.put('#a5573f', BRICKS, [x * 1.13, 1.6, -0.1], [0.85, 3.1, 0.6], 0.05);
    b.put(teal, WOOD_X, [x * 0.93, 1.65, 0.12], [0.4, 3.1, 0.66], 0.05, [0, 0, x < 0 ? -0.05 : 0.05]);
    b.put(oak, WOOD_X, [x * 0.94, 0.42, 0.12], [0.58, 0.5, 0.8], 0.04);
    b.put('#3a3638', IRON, [x * 1.15, 2.42, 0.3], [0.1, 0.1, 0.3], 0.03).turned('#ffce75', GLOW, [x * 1.15, 2.1, 0.45], 0.14, 0.1, 0.3).turned('#3a3638', IRON, [x * 1.15, 2.4, 0.45], 0.03, 0.2, 0.14);
  }
  b.put('#a5573f', BRICKS, [0, 3.35, -0.1], [5.8, 0.5, 0.6], 0.05).put(teal, WOOD_X, [0, 3.2, 0.14], [4.7, 0.44, 0.74], 0.05, [0, 0, 0.045]);
  b.put('#c79049', WOOD_X, [0, 3.62, 0.08], [6.1, 0.17, 0.95], 0.04, [0, 0, 0.02]);
  b.place(carton(0.8, 0.55, 0.6), [-2.35, 0.22, 1.05], 0.3).place(carton(0.55, 0.4, 0.45, '#cda06a'), [-2.3, 0.77, 1.05], -0.2).place(carton(0.7, 0.5, 0.55), [2.45, 0.22, 1.1], -0.35);
  const gate = b.mesh(), stuck = furniture(0);
  stuck.position.set(0, 0.3, 0.52);
  stuck.rotation.set(0.1, 0.44, -0.19);
  gate.add(stuck);
  return gate;
}

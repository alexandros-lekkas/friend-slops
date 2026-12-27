import { Group, TorusGeometry } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { IRON, GROUND } from '../../render/patterns';
export default function gate() {
  const g = new Group();
  g.add(solid([shape(box(3.4, .15, 2.8), '#657257', GROUND), shape(tube(.24, .24, .04), '#263c34', IRON, { at: [.65, .1, -.5] }), shape(tube(.025, .025, 1.7), '#d6b986', IRON, { at: [.65, .9, -.5] }), shape(box(.7, .38, .05), '#8d4c36', IRON, { at: [1, 1.5, -.5] }), shape(ball(.2), '#f0d39a', IRON, { at: [-.6, .25, .55] }), shape(new TorusGeometry(1.1, .09, 7, 24), '#8d4c36', IRON, { at: [-.8, 1.5, -1] }), shape(box(.13, 2.6, .13), '#b3976b', IRON, { at: [-.8, 1.3, -1] })], surface));
  return g;
}

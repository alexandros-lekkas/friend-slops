import { ball, box, join, shape, solid, surface, tube } from '../../render/kit';
import { WOOD_X } from '../../render/patterns';

export function pencil(ink: string) {
  return join([
    shape(tube(.08,.045,1.2), '#263b4a', WOOD_X, { at: [0,.6,0] }),
    shape(tube(.09,.08,.26), '#deb26c', 0, { at: [0,1.3,0] }),
    shape(ball(.1), ink, 0, { at: [0,1.56,0], size: [1,2,1] }),
    shape(tube(.012,.09,.18), ink, 0, { at: [0,1.74,0] }),
  ]);
}

export default () => solid([
  ...[-1,1].flatMap(side => [
    shape(box(.44,4.8,.5), '#935131', WOOD_X, { at: [side*2.1,2.35,0], turn: [0,0,side*.18] }),
    shape(box(3.4,.36,.85), '#4b3028', WOOD_X, { at: [side*1.47,4.66,0], turn: [0,0,-side*.4] }),
    shape(tube(.56,.45,1), '#207578', 0, { at: [side*3,.5,.3] }),
    ...[0,1,2].map(i => pencil(['#e7a126','#c93634','#2a6598'][i]).rotateZ((i-1)*.37).translate(3*side,.62,.3)),
  ]),
  shape(box(4.4,.42,.58), '#c27a41', WOOD_X, { at: [0,3.79,0] }),
  shape(ball(1), '#f7d496', WOOD_X, { at: [0,4.19,.37], size: [1.4,.89,.17], turn: [0,0,.18] }),
  ...['#dc4f32','#e8a028','#307960','#375789'].map((c,i) => shape(ball(.23), c, 0, { at: [i*.56-.85,4.42-.13*Math.abs(i-2),.53], size: [1,1,.45] })),
  pencil('#c93634').scale(1.6,1.6,1.6).rotateZ(-1.04).translate(-1.23,3.28,.66),
], surface);

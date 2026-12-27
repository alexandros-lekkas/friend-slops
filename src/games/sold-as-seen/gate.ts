import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, GLOW, IRON, PLANKS, SMOOTH, WOOD_X } from '../../render/patterns';
import { brass, cream, eyes, furniture, leg, metal, plank, timber } from './models';

/** A market stall one walks through, where the vase is on its way out. */
export default function gate() {
  const red = '#b8473a';
  const root = solid([
    ...[-3, 3].flatMap((x) => [
      plank(x, 1.8, -0.3, 0.2, 3.6, 0.2, brass, IRON), plank(x * 1.24, 1.5, 0.75, 0.13, 3, 0.13, brass, IRON),
      plank(x, 0.42, 0.2, 1.5, 0.84, 1.15, timber, PLANKS), plank(x, 0.88, 0.2, 1.66, 0.09, 1.32, '#c89a68'),
      ...[-1, 0, 1].map((k) => plank(x + k * 0.5, 0.5, 0.79, 0.4, 0.5, 0.025, k ? red : cream, CANVAS)),
      shape(ball(0.27, 14), x < 0 ? '#f3b04f' : '#e8623f', GLOW, { at: [x * 0.78, 2.62, 0.86], size: [1, 0.86, 1] }),
      ...[-1, 1].map((k) => shape(tube(0.12, 0.12, 0.05, 10), metal, SMOOTH, { at: [x * 0.78, 2.62 + k * 0.23, 0.86] })),
    ]),
    plank(0, 3.5, -0.3, 7.7, 0.2, 0.24, timber, WOOD_X),
    ...Array.from({ length: 19 }, (_, i) => [
      shape(box(0.43, 0.04, 1.75), i % 2 ? cream : red, CANVAS, { at: [(i - 9) * 0.425, 3.28, 0.48], turn: [0.32, 0, 0] }),
      shape(box(0.43, 0.2, 0.035), i % 2 ? cream : red, CANVAS, { at: [(i - 9) * 0.425, 2.93, 1.3] }),
      shape(tube(0.215, 0.215, 0.035, 12), i % 2 ? cream : red, CANVAS, { at: [(i - 9) * 0.425, 2.83, 1.3], turn: [Math.PI / 2, 0, 0] }),
    ]).flat(),
  ], surface);
  const lamp = furniture(0, 0), vase = furniture(1, 1), box2 = furniture(3, 0);
  lamp.position.set(-3, 0.93, 0.25);
  vase.position.set(2.85, 1.27, 0.3);
  vase.rotation.set(0, -0.35, 0.1);
  vase.add(eyes(1));
  for (const s of [-1, 1]) {
    const l = leg();
    l.position.set(s * 0.14, 0.02, 0.02);
    l.rotation.x = s * 0.45;
    vase.add(l);
  }
  box2.position.set(-1.95, 0, 0.55);
  box2.scale.setScalar(0.8);
  box2.rotation.y = 0.4;
  root.add(lamp, vase, box2);
  return root;
}

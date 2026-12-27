import { solid, surface } from '../../render/kit';
import { CANVAS, IRON } from '../../render/patterns';
import { brass, cream, furniture, metal, plank } from './models';

export default function gate() {
  const frame = solid([
    ...[-3, 3].flatMap(x => [plank(x, 1.75, 0, .24, 3.5, .36, metal, IRON),
      plank(x, .14, 0, .65, .28, .68, brass), plank(x, .9, .1, 1.25, .15, 1.05, '#79513c')]),
    plank(0, 3.4, 0, 6.65, .6, .42, metal, IRON),
    ...Array.from({length: 15}, (_,i) => plank((i-7)*.45, 3.06, .33, .45, .36, .83, i%2 ? cream : '#ab503e', CANVAS)),
  ], surface);
  for (const [x, k] of [[-3,0],[3,1]]) {
    const thing = furniture(k, k);
    thing.position.set(x, .99, .13); frame.add(thing);
  }
  return frame;
}

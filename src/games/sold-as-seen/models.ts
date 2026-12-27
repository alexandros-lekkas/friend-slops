import { ball, box, shape, solid, tube, type Vec3 } from '../../render/kit';
import { CANVAS, GLOW, IRON, SMOOTH, WOOD_X } from '../../render/patterns';

export const timber = '#92563a', metal = '#354c51', brass = '#bb8d55', cream = '#ffe1aa';
const paint = ['#3d827b', '#c88143', '#ac514c', '#698096'];

export function plank(x: number, y: number, z: number, w: number, h: number, d: number, c: string, material = WOOD_X, tilt = 0) {
  return shape(box(w, h, d), c, material, { at: [x, y, z], turn: [0, 0, tilt] });
}
function lathe(y: number, top: number, bottom: number, h: number, color: string, material = SMOOTH, sides = 16) {
  return shape(tube(top, bottom, h, sides), color, material, { at: [0, y, 0] });
}
export function furniture(kind: number, variant: number) {
  const c = paint[variant % paint.length];
  const tag = (at: Vec3) => shape(box(.17, .21, .014), cream, CANVAS, { at, turn: [0, 0, -.14] });
  if (kind === 0) return solid([
    lathe(.055, .22, .27, .11, brass, IRON), lathe(.16, .1, .17, .13, c),
    lathe(.55, .036, .05, .72, brass, IRON), lathe(.96, .11, .07, .17, brass),
    lathe(1.21, .22, .4, .42, c, CANVAS, 12), lathe(1.01, .4, .4, .035, cream, GLOW, 12),
    lathe(1.43, .225, .225, .025, cream), lathe(1.47, .026, .04, .08, brass), tag([.1, .77, .08]),
  ]);
  if (kind === 1) return solid([
    lathe(.07, .23, .2, .14, c), lathe(.24, .355, .23, .23, c),
    lathe(.49, .31, .355, .27, c), lathe(.69, .125, .31, .14, c),
    lathe(.81, .13, .125, .11, c), lathe(.88, .175, .15, .05, cream),
    lathe(.908, .124, .124, .008, metal), lathe(.48, .35, .35, .041, cream),
    ...Array.from({ length: 12 }, (_, i) => shape(ball(.034, 6), cream, SMOOTH, { at: [.34 * Math.sin(i * Math.PI / 6), .4, .34 * Math.cos(i * Math.PI / 6)] })),
  ]);
  if (kind === 2) return solid([
    ...[-.25, .25].flatMap(x => [-.23, .23].map(z => plank(x, z < 0 ? .56 : .24, z, .075, z < 0 ? 1.12 : .48, .075, timber))),
    plank(0, .48, 0, .66, .11, .62, timber), plank(0, .56, 0, .59, .09, .55, c, CANVAS),
    plank(0, 1.06, -.23, .64, .16, .09, c), plank(0, .81, -.23, .54, .08, .07, timber),
    plank(0, .21, -.23, .49, .06, .06, timber), tag([.19, .46, .32]),
  ]);
  return solid([
    plank(0,.31,0,.88,.62,.68,'#ab774e'), plank(0,.63,0,.91,.06,.7,'#be8c5f'),
    ...[-.27,.27].flatMap(x => [plank(x,.665,0,.082,.014,.71,'#dbba83',CANVAS),plank(x,.31,.346,.082,.62,.018,'#d3ac76',CANVAS)]),
    plank(0,.3,.355,.26,.155,.014,cream,CANVAS), ...[-.065,-.04,.01,.05,.08].map(x => plank(x,.31,.365,.014,.075,.008,metal,IRON)),
  ]);
}

import { Mesh, type BufferGeometry } from 'three';
import { arch, blade, ball, box, shape, smooth, solid, tube, type Vec3 } from '../../render/kit';
import { CANVAS, GLOW, IRON, SMOOTH, WOOD_X } from '../../render/patterns';

export const timber = '#92563a', metal = '#354c51', brass = '#bb8d55', cream = '#ffe1aa';
const paint = ['#3d827b', '#c88143', '#ac514c', '#698096'];

export function plank(x: number, y: number, z: number, w: number, h: number, d: number, c: string, material = WOOD_X, tilt = 0) {
  return shape(box(w, h, d), c, material, { at: [x, y, z], turn: [0, 0, tilt] });
}
function lathe(y: number, top: number, bottom: number, h: number, color: string, material = SMOOTH, sides = 16) {
  return shape(tube(top, bottom, h, sides), color, material, { at: [0, y, 0] });
}
const made = new Map<string, BufferGeometry>();
/** Every thing of one kind and colour shares its shape. */
export function furniture(kind: number, variant: number) {
  const key = kind + '/' + variant % paint.length;
  if (!made.has(key)) made.set(key, build(kind, variant).geometry);
  const mesh = new Mesh(made.get(key), smooth);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function build(kind: number, variant: number) {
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
  if (kind === 4) return solid([
    plank(0,.32,0,.84,.56,.34,c), plank(0,.34,.18,.75,.43,.03,cream),
    ...Array.from({length:7},(_,i)=>plank(-.19,.18+i*.047,.205,.31,.018,.025,metal)),
    plank(.16,.42,.207,.27,.08,.02,'#b45839'), plank(.19,.25,.212,.1,.09,.04,brass),
    plank(0,.75,0,.41,.055,.06,metal), ...[-.18,.18].map(x=>plank(x,.67,0,.045,.15,.06,metal)),
    plank(-.31,.96,-.08,.019,.8,.019,brass,IRON,.18),
  ]);
  if (kind === 5) return solid([
    lathe(.21,.28,.17,.42,'#a85e49'), lathe(.4,.3,.3,.09,cream), lathe(.45,.26,.26,.02,timber),
    ...Array.from({length:13},(_,i)=>blade(arch(i*2.4,.31+i%3*.075,.55+i%4*.15,.23,[0,.45,0]),
      t=>Math.sin(t*Math.PI)*.095, i%2 ? '#456753' : '#64804d')),
  ]);
  if (kind === 6) return solid([
    lathe(.34,.26,.2,.68,c), lathe(.65,.28,.28,.06,brass), lathe(.69,.23,.23,.016,metal),
    ...[-.13,.02,.14].flatMap((x,i)=>[
      shape(tube(.10,.04,.62,7),paint[i],CANVAS,{at:[x,.96,i*.07-.07],turn:[0,0,-x]}),
      plank(x*1.4,1.35,i*.07-.07,.033,.24,.035,brass), plank(x*1.4+.038,1.47,i*.07-.07,.1,.037,.04,brass),
    ]),
  ]);
  return solid([
    plank(0,.31,0,.88,.62,.68,'#ab774e'), plank(0,.63,0,.91,.06,.7,'#be8c5f'),
    ...[-.27,.27].flatMap(x => [plank(x,.665,0,.082,.014,.71,'#dbba83',CANVAS),plank(x,.31,.346,.082,.62,.018,'#d3ac76',CANVAS)]),
    plank(0,.3,.355,.26,.155,.014,cream,CANVAS), ...[-.065,-.04,.01,.05,.08].map(x => plank(x,.31,.365,.014,.075,.008,metal,IRON)),
  ]);
}

/** How high each thing is, and where its eyes come out: height, forward, apart. */
export const TALL = [1.47, 0.92, 1.12, 0.66, 0.78, 0.95, 0.72];
const EYES = [[1.17, 0.36, 0.13], [0.5, 0.36, 0.12], [0.98, -0.15, 0.15], [0.46, 0.37, 0.17], [0.42, 0.22, 0.2], [0.24, 0.3, 0.12], [0.46, 0.27, 0.11]];

/** Two eyes that look out of a thing. */
export function eyes(kind: number) {
  const [y, z, x] = EYES[kind];
  return solid([-1, 1].flatMap((side) => [
    shape(ball(0.098, 14), '#fffaf0', SMOOTH, { at: [side * x, y, z], size: [1, 1.12, 0.7] }),
    shape(ball(0.05, 10), '#1d1412', SMOOTH, { at: [side * x * 0.86, y - 0.012, z + 0.045] }),
    shape(ball(0.015, 6), '#ffffff', SMOOTH, { at: [side * x * 0.86 + 0.02, y + 0.018, z + 0.088] }),
  ]));
}

/** One leg on tiptoe: trousers too short, a sock and a big shoe. Hip at the origin. */
export const leg = () => solid([
  shape(tube(0.075, 0.068, 0.17, 10), '#3f5570', CANVAS, { at: [0, -0.07, 0] }),
  shape(tube(0.082, 0.08, 0.035, 10), '#52698a', CANVAS, { at: [0, -0.15, 0] }),
  shape(tube(0.046, 0.046, 0.1, 10), '#e4644c', CANVAS, { at: [0, -0.2, 0] }),
  shape(ball(0.1, 12), '#5a3423', SMOOTH, { at: [0, -0.28, 0.05], size: [0.72, 0.62, 1.35] }),
  shape(box(0.13, 0.025, 0.25), cream, SMOOTH, { at: [0, -0.337, 0.055] }),
]);

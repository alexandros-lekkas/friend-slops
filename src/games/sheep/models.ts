import { CatmullRomCurve3, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, RingGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { ball, block, box, shape, solid, surface, tube } from '../../render/kit';
import { CANVAS, GROUND, WORN, WOOD_X, WOOD_Z } from '../../render/patterns';

export const COLORS = ['#ee6a2c', '#2f9fd0', '#c4479f', '#f2c230', '#4f62d6', '#7fbf3a', '#d8374a', '#8d62d8'];
const fleece = (black: boolean) => {
  const parts = [shape(ball(.56, 12), black ? '#302b29' : '#cfc3a6', WORN, { at: [0,.66,0], size: [.92,.94,1.25] })];
  for (let i=0;i<24;i++) {
    const y = 1-2*(i+.5)/24, a=i*2.39996, r=Math.sqrt(1-y*y);
    parts.push(shape(ball(.24+(i%3)*.012, 10), black ? ['#34302d','#3b352f','#302b29'][i%3] : ['#e8dcc2','#eadeca','#e0d3ba'][i%3], WORN,
      { at: [r*Math.sin(a)*.47,.68+y*.43,r*Math.cos(a)*.64], size:[1,.95,1] }));
  }
  const head=[];
  head.push(shape(ball(.25,12), '#423a30', WORN, {at:[0,.77,.64],size:[.77,1.12,1.4]}));
  for(const side of [-1,1]) {
    head.push(shape(ball(.16,8), '#665343', WORN,{at:[side*.25,.84,.65],size:[1.5,.36,.65],turn:[0,0,side*.23]}));
    head.push(shape(ball(.064,10), '#fff5d8', WORN,{at:[side*.16,.86,.846],size:[1,1,.6]}));
    head.push(shape(ball(.029,8), '#1e201d', WORN,{at:[side*.164,.86,.882]}));
    if(black) {
      const points=Array.from({length:24},(_,i)=>{const t=i/23,a=t*Math.PI*2.1;return new Vector3(side*(.20+.16*t),.86+Math.cos(a)*(.22-.12*t),.64+Math.sin(a)*(.22-.12*t));});
      head.push(shape(new TubeGeometry(new CatmullRomCurve3(points),24,.065,7,false),'#ad8c5e',WORN));
    }
  }
  parts.push(shape(ball(.12,8),black?'#34302d':'#e8dcc2',WORN,{at:[0,.77,-.69],size:[1,.9,1.5]}));
  return {body:solid(parts,surface),head:solid(head,surface)};
};
/** The top of the coat in its shepherd's colour, as farmers mark their own. */
const dyed = COLORS.map((color): Mesh | undefined => void color);
export function dye(owner: number) {
  return (dyed[owner] ??= solid(Array.from({ length: 7 }, (_, i) => {
    const y = 1 - 2 * (i + .5) / 24, a = i * 2.39996, r = Math.sqrt(1 - y * y);
    return shape(ball(.252 + (i % 3) * .012, 10), COLORS[owner], WORN, { at: [r * Math.sin(a) * .47, .69 + y * .43, r * Math.cos(a) * .64], size: [1, .95, 1] });
  }), surface)).geometry;
}
let white: ReturnType<typeof fleece>, ram: ReturnType<typeof fleece>, legs: Mesh;
export function animal(black=false) {
  white ??= fleece(false); ram ??= fleece(true);
  legs ??= solid([-1,1].flatMap(side=>[
    shape(tube(.055,.045,.38,7),'#4b4032',WORN,{at:[side*.29,.22,0]}),
    shape(box(.13,.10,.16),'#292c28',WORN,{at:[side*.29,.05,.025]}),
  ]),surface);
  const root=new Group(), body=(black?ram:white).body.clone(), head=(black?ram:white).head.clone(), front=legs.clone(), back=legs.clone();
  front.position.z=.39;back.position.z=-.39;
  root.add(body,head,front,back);
  return {root,body,head,front,back};
}

export function enclosure(color: string) {
  const parts = [], posts = 13, at = (i: number) => { const a = (i / (posts - 1) * 1.7 + .15) * Math.PI; return [Math.sin(a) * 2.35, Math.cos(a) * 2.35]; };
  // Woven hurdles. The open side points into the field, wide enough to run through together.
  for (let i = 0; i < posts; i++) {
    const [x, z] = at(i);
    parts.push(shape(tube(.07, .09, 1.12, 8), '#8a6743', WOOD_Z, { at: [x, .56, z], turn: [0, 0, Math.sin(i) * .05] }), shape(tube(.082, .082, .2, 8), color, WORN, { at: [x, 1.06, z], turn: [0, 0, Math.sin(i) * .05] }));
    if (i === posts - 1) continue;
    const [xx, zz] = at(i + 1), long = Math.hypot(xx - x, zz - z), turn = -Math.atan2(zz - z, xx - x);
    for (let k = 0; k < 6; k++) parts.push(block(long + .1, .1, .06, ['#b98f5c', '#a57c4d', '#c9a26d'][(k + i) % 3], WOOD_X, .03,
      { at: [(x + xx) / 2 + Math.sin(turn) * (k % 2 ? .045 : -.045), .19 + k * .135, (z + zz) / 2 + Math.cos(turn) * (k % 2 ? .045 : -.045)], turn: [0, turn, (Math.sin(i * 3 + k) * .02)] }));
  }
  // Straw, trodden flat.
  const straw = new RingGeometry(0, 2.28, 40, 6), p = straw.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, .02 + .03 * Math.abs(Math.sin(i * 7.3)));
  parts.push(shape(straw, '#c8a350', GROUND, { turn: [-Math.PI / 2, 0, 0] }));
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4, r = 2.2 * Math.sqrt((i + .5) / 90);
    parts.push(shape(box(.34, .018, .028), ['#e2c06b', '#b98f3e', '#f0d68c'][i % 3], WOOD_X, { at: [Math.sin(a) * r, .06, Math.cos(a) * r], turn: [0, i * 1.7, .05] }));
  }
  // A trough at the back, and a tall cloth flag one can see over any flock.
  parts.push(block(1.3, .26, .42, '#8a6743', WOOD_X, .04, { at: [.3, .2, -1.85] }), block(1.14, .05, .28, '#7fc0cc', WORN, .02, { at: [.3, .33, -1.85] }));
  parts.push(shape(tube(.045, .065, 3.5, 8), '#8a6743', WOOD_Z, { at: [-1.35, 1.75, -1.98] }), shape(ball(.1, 10), '#f3d98d', WORN, { at: [-1.35, 3.55, -1.98] }));
  const root = new Group(); root.add(solid(parts, surface));
  const cloth = new PlaneGeometry(1.5, .95, 12, 2).translate(-.75, 0, 0);
  const flag = new Mesh(cloth, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .32, roughness: .95, side: DoubleSide })), rest = Float32Array.from(flag.geometry.attributes.position.array);
  flag.castShadow = true; flag.position.set(-1.39, 2.98, -1.98); root.add(flag);
  const rim = solid([shape(new RingGeometry(2.45, 2.72, 56), color, WORN, { turn: [-Math.PI / 2, 0, 0], at: [0, .03, 0] })], surface);
  rim.castShadow = false; root.add(rim);
  const gate = new Group(); gate.position.set(-1.067, 0, 2.094);
  gate.add(solid([
    ...[.25, .55, .85].map(y => block(2.1, .12, .07, '#d3ab72', WOOD_X, .03, { at: [1.065, y, 0] })),
    block(2.05, .09, .06, '#c1965d', WOOD_X, .03, { at: [1.065, .55, .03], turn: [0, 0, .28] }),
    ...[.03, 2.1].map(x => block(.12, 1, .11, color, WORN, .03, { at: [x, .55, 0] })),
  ], surface)); root.add(gate);
  return { root, gate, wave(seconds: number) {
    const at = flag.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) { const x = -rest[i * 3]; at.setZ(i, Math.sin(x * 4.2 - seconds * 5) * .1 * x); at.setY(i, rest[i * 3 + 1] - x * x * .06); }
    at.needsUpdate = true;
  } };
}

/** A neckerchief, knotted in front, with its point down the back. */
export function kerchief(color: string) {
  const point = new PlaneGeometry(.42, .34, 6, 3), p = point.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + .17) / .34, x = p.getX(i) * y; p.setXYZ(i, x, p.getY(i), -.17 + x * x * 1.1 - (1 - y) * .09); }
  return solid([shape(new TorusGeometry(.145, .05, 8, 20), color, CANVAS, { turn: [Math.PI / 2 - .12, 0, 0], at: [0, .3, .01], size: [1.12, .95, .9] }), shape(point, color, CANVAS, { at: [0, .13, 0] })], surface);
}

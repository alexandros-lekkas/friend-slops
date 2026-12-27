import { CatmullRomCurve3, Group, Mesh, RingGeometry, TubeGeometry, Vector3 } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { WORN, WOOD_X, WOOD_Z } from '../../render/patterns';

export const COLORS = ['#c97639', '#4d91a0', '#a05e85', '#d7b84f', '#697eaa', '#89a365', '#ae6358', '#8c73a5'];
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
  const parts=[];
  // The open side points into the field. Wide enough to run through together.
  for(let i=0;i<11;i++) {
    const a=(i/10*1.7+.15)*Math.PI, x=Math.sin(a)*2.35,z=Math.cos(a)*2.35;
    parts.push(shape(tube(.065,.09,1.1,7),'#766049',WOOD_Z,{at:[x,.55,z],turn:[0,0,Math.sin(i)*.05]}));
    if(i<10) {
      const b=((i+1)/10*1.7+.15)*Math.PI, xx=Math.sin(b)*2.35,zz=Math.cos(b)*2.35;
      for(const y of [.39,.81]) parts.push(shape(box(Math.hypot(xx-x,zz-z),.105,.085),'#a28a64',WOOD_X,{at:[(x+xx)/2,y,(z+zz)/2],turn:[0,-Math.atan2(zz-z,xx-x),0]}));
    }
  }
  parts.push(shape(box(.68,.33,.09),color,WORN,{at:[0,.84,-2.39]}));
  parts.push(shape(tube(.035,.055,2.7,7),'#766049',WOOD_Z,{at:[-1.25,1.35,-1.95]}));
  // A tall cloth flag matches the ring above its friend's head and each stolen bell.
  for(let i=0;i<8;i++) parts.push(shape(box(.13,.5,.025),color,WORN,{at:[-.74+i*.12,2.35,-1.95+Math.sin(i*.65)*.07]}));
  const root=new Group();root.add(solid(parts,surface));
  const floor=solid([shape(new RingGeometry(1.93,2.05,48),color,WORN,{turn:[-Math.PI/2,0,0],at:[0,.012,0]})],surface);
  floor.castShadow=false;root.add(floor);
  const gate=new Group();gate.position.set(-1.067,0,2.094);
  gate.add(solid([
    ...[.39,.81].map(y=>shape(box(2.13,.105,.09),'#ad926d',WOOD_X,{at:[1.065,y,0]})),
    shape(box(2.17,.085,.085),'#ad926d',WOOD_X,{at:[1.065,.6,0],turn:[0,0,.19]}),
    ...[0,2.13].map(x=>shape(box(.09,.85,.10),color,WORN,{at:[x,.6,0]})),
  ],surface));root.add(gate);
  return {root,gate};
}

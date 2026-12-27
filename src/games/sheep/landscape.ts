import { BufferGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { ball, blade, box, shape, solid, surface, tube } from '../../render/kit';
import { FOLIAGE, GROUND, STONE, WOOD_X, WOOD_Z } from '../../render/patterns';
import { tone } from '../../render/sculpt';

const noise=(i:number)=>{const n=Math.sin(i*127.13+31.1)*43758.5453;return n-Math.floor(n);};
export default function landscape() {
  const root=new Group(), stone=[], plants=[], grass=[], earth=[];
  // Broad, grazed ground gives way to a wind-combed fringe over a broken cliff.
  const ground=new PlaneGeometry(30,30,64,64);ground.rotateX(-Math.PI/2);
  const p=ground.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),edge=13.6+.3*Math.sin(Math.atan2(z,x)*7);
    p.setY(i,r<13?-.025:-.03-Math.max(0,r-edge)*2.5);
  }
  ground.computeVertexNormals();
  const turf=shape(ground,'#526838',GROUND),paint=turf.attributes.color;
  const grassTone=tone('#526838'),wornTone=tone('#8a8250');
  for(let i=0;i<paint.count;i++) {
    const x=turf.attributes.position.getX(i),z=turf.attributes.position.getZ(i),r=Math.hypot(x,z);
    const patch=(Math.sin(x*.63+Math.sin(z*.4))+Math.cos(z*.77-x*.2)+2)*.12;
    const worn=Math.max(0,1-r/7)*.45+patch;
    const c=grassTone.clone().lerp(wornTone,worn);
    paint.setXYZ(i,c.r,c.g,c.b);
  }
  earth.push(turf);
  for(let i=0;i<80;i++) {
    const a=i*Math.PI*2/80,r=14.2+noise(i)*.6,x=Math.sin(a)*r,z=Math.cos(a)*r;
    stone.push(shape(ball(1,7),['#6a6251','#81705b','#5b594e','#9c876a'][i%4],STONE,{at:[x,-2.3-noise(i+3)*.8,z],size:[1.2+noise(i+2),2.6+noise(i+1)*1.4,1.1]}));
    if(i%3===0) stone.push(shape(ball(1,9),'#77745a',STONE,{at:[x*.99,-.7,z*.99],size:[1.1+noise(i)*.7,.25+noise(i+1)*.3,1.1]}));
  }
  // Horizontal strata and sea stacks make the drop visible from walking height.
  for(let i=0;i<17;i++) {
    const a=i*2.399,r=24+noise(i+500)*19,x=Math.sin(a)*r,z=Math.cos(a)*r;
    const h=1.5+noise(i+501)*4;
    stone.push(shape(tube(1.1+noise(i+502),2.2,h,7),'#716c5b',STONE,{at:[x,-5+h/2,z],turn:[0,i,.1]}));
    earth.push(shape(ball(1,8),'#686b40',GROUND,{at:[x,-5+h,z],size:[1.4,.26,1.6]}));
  }
  for(let i=0;i<1450;i++) {
    const a=noise(i+33)*Math.PI*2,r=Math.sqrt(noise(i+40))*13.9,x=Math.sin(a)*r,z=Math.cos(a)*r;
    // Keep the trampled middle short and the paths into the pens legible.
    if(r<8&&noise(i+8)>.12)continue;
    const tall=(r>12?.3:.12)+noise(i+31)*.32;
    for(let j=0;j<3;j++) {
      const b=j*2.4+i,w=.025+noise(i+12)*.025;
      const leaf=blade([[0,0,0],[Math.sin(b)*.1,tall*.55,Math.cos(b)*.1],[.22+Math.sin(b)*.15,tall,.1+Math.cos(b)*.16]],t=>w*(1-t)+.001,['#6a7540','#808849','#a29d58','#4c6236'][i%4]);
      const col=leaf.attributes.color;
      for(let k=0;k<col.count;k++)col.setW(k,FOLIAGE+Math.max(0,leaf.attributes.position.getY(k))*1.5);
      leaf.translate(x,0,z);grass.push(leaf);
    }
    if(i%23===0&&r>8) {
      plants.push(shape(ball(.08,6),'#d1bb91',GROUND,{at:[x,.32,z],size:[1,.6,1]}));
      plants.push(shape(tube(.012,.018,.32,5),'#56643a',FOLIAGE+.5,{at:[x,.15,z]}));
    }
    if(i%27===0) stone.push(shape(ball(.23,7),'#85836a',STONE,{at:[x,.04,z],size:[1,.5,1.2]}));
  }
  // Low gorse shelters the old field walls. Nothing tall hides a sheep.
  for(let i=0;i<42;i++) {
    const a=i*2.399,r=13.7+noise(i+900)*.8;
    for(let j=0;j<4;j++)plants.push(shape(ball(.35,7),j%2?'#4d5733':'#68713b',FOLIAGE+.25,{at:[Math.sin(a)*r+noise(i+j)*.6,.19,Math.cos(a)*r+noise(i+j+5)*.6],size:[1.3,.9,1]}));
  }
  const hills=[];
  for(let i=0;i<12;i++) {
    const a=i<6?.8+i*.13:3.8+(i-6)*.14,r=85+noise(i)*24,h=5+noise(i+18)*7;
    hills.push(shape(ball(1,14),i%2?'#646f65':'#768272',GROUND,{at:[Math.sin(a)*r,-6,Math.cos(a)*r],size:[20,h,15]}));
  }
  // A small white watchtower is a landmark on the far headland.
  const lighthouse=new Group();
  lighthouse.add(solid([
    shape(tube(.7,1.2,5,12),'#d3c6a7',STONE,{at:[0,2.5,0]}),
    shape(tube(.9,.9,.25,12),'#60584a',WOOD_X,{at:[0,5.1,0]}),
    shape(tube(.6,.6,.9,10),'#4e6e73',STONE,{at:[0,5.6,0]}),
    shape(tube(0,1,1,12),'#695347',WOOD_Z,{at:[0,6.5,0]}),
    shape(box(.4,.9,.05),'#464a3d',WOOD_Z,{at:[0,.45,1.1]}),
  ],surface));lighthouse.position.set(-30,.5,-42);root.add(lighthouse);
  const water=new Mesh(new PlaneGeometry(260,260,1,1),new MeshStandardMaterial({color:'#527c79',roughness:.32,metalness:.23}));
  water.rotation.x=-Math.PI/2;water.position.y=-5;water.receiveShadow=true;root.add(water);
  // Long, broken ribbons catch the low sun rather than a flat blue plane.
  const ripples:BufferGeometry[]=[];
  for(let i=0;i<310;i++) {
    const x=(noise(i+1000)-.5)*160,z=(noise(i+2000)-.5)*160;
    if(Math.hypot(x,z)<15)continue;
    ripples.push(shape(box(.6+noise(i)*3,.012,.025+noise(i+9)*.09),i%3?'#819b8c':'#c5af7f',GROUND,{at:[x,-4.97,z],turn:[0,.08,0]}));
  }
  const gleam=solid(ripples,surface);gleam.castShadow=false;
  stone.push(shape(tube(3,5,6,9),'#716c5b',STONE,{at:[-30,-2.5,-42]}));
  earth.push(shape(ball(1,12),'#52683b',GROUND,{at:[-30,.4,-42],size:[3.2,.45,3]}));
  root.add(solid(earth,surface),solid(stone,surface),solid(hills,surface),solid(plants,surface),solid(grass,surface),gleam);
  // Gulls wheel beyond the field, with a bent pair of wings.
  const birds=new Group();
  for(let i=0;i<7;i++) {
    const bird=solid([-1,1].map(s=>shape(box(.65,.025,.12),'#c2bd9f',GROUND,{at:[s*.28,0,0],turn:[0,0,s*.17]})),surface);
    bird.castShadow=false;birds.add(bird);
  }
  root.add(birds);
  return {root,update(seconds:number){
    gleam.position.x=Math.sin(seconds*.17)*.25;
    birds.children.forEach((b,i)=>{const a=seconds*.035+i*.8;b.position.set(Math.sin(a)*32,7+Math.sin(a*2+i)*2,Math.cos(a)*32);b.rotation.set(Math.sin(seconds*1.8+i)*.08,-a,Math.sin(a)*.15);});
  }};
}

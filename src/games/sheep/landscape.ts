import { BufferGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from 'three';
import { ball, blade, box, shape, solid, surface, tube } from '../../render/kit';
import { FOLIAGE, GROUND, STONE, WOOD_X, WOOD_Z } from '../../render/patterns';
import { tone } from '../../render/sculpt';
import { height } from './terrain';
import { rock } from '../../render/plants';

const noise=(i:number)=>{const n=Math.sin(i*127.13+31.1)*43758.5453;return n-Math.floor(n);};
export default function landscape() {
  const root=new Group(), stone=[], plants=[], grass=[], earth=[];
  // Broad, grazed ground gives way to a wind-combed fringe over a broken cliff.
  const ground=new PlaneGeometry(30,30,64,64);ground.rotateX(-Math.PI/2);
  const p=ground.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),edge=13.6+.3*Math.sin(Math.atan2(z,x)*7);
    p.setY(i,height(x,z)-.025-Math.max(0,r-edge)*2.5);
  }
  ground.computeVertexNormals();
  const turf=shape(ground,'#528438',GROUND),paint=turf.attributes.color;
  const grassTone=tone('#528438'),wornTone=tone('#80a448');
  for(let i=0;i<paint.count;i++) {
    const x=turf.attributes.position.getX(i),z=turf.attributes.position.getZ(i);
    const patch=(Math.sin(x*.63+Math.sin(z*.4))+Math.cos(z*.77-x*.2)+2)*.12;
    const worn=patch*.6;
    const c=grassTone.clone().lerp(wornTone,worn);
    paint.setXYZ(i,c.r,c.g,c.b);
  }
  earth.push(turf);
  for(let i=0;i<80;i++) {
    const a=i*Math.PI*2/80,r=14.2+noise(i)*.6,x=Math.sin(a)*r,z=Math.cos(a)*r;
    root.add(solid([shape(ball(1,7),['#6a6251','#81705b','#5b594e','#9c876a'][i%4],STONE,{at:[x,-2.3-noise(i+3)*.8,z],size:[1.2+noise(i+2),2.6+noise(i+1)*1.4,1.1]})],surface));
    if(i%7===0) root.add(solid([shape(ball(1,9),'#77745a',STONE,{at:[x*.99,-.8,z*.99],size:[1.5+noise(i)*.8,.18+noise(i+1)*.2,1.3]})],surface));
  }
  // Horizontal strata and sea stacks make the drop visible from walking height.
  const seaRock=rock();
  for(let i=0;i<9;i++) {
    const a=i*2.399,r=24+noise(i+500)*19,x=Math.sin(a)*r,z=Math.cos(a)*r;
    const h=5+noise(i+501)*7;
    stone.push(seaRock.clone().scale(2.8,h/1.45,2.5).rotateY(i).translate(x,-5+.35*h/1.45,z));
  }
  for(let i=0;i<4800;i++) {
    const a=noise(i+33)*Math.PI*2,r=Math.sqrt(noise(i+40))*13.9,x=Math.sin(a)*r,z=Math.cos(a)*r;
    // Keep the trampled middle short and the paths into the pens legible.

    const tall=(r>12?.24:.065)+noise(i+31)*.14;
    for(let j=0;j<3;j++) {
      const b=j*2.4+i,w=.025+noise(i+12)*.025;
      const leaf=blade([[0,0,0],[Math.sin(b)*.1,tall*.55,Math.cos(b)*.1],[.22+Math.sin(b)*.15,tall,.1+Math.cos(b)*.16]],t=>w*(1-t)+.001,['#739b42','#81a64b','#a3b85d','#467a34'][i%4]);
      const col=leaf.attributes.color;
      for(let k=0;k<col.count;k++)col.setW(k,FOLIAGE+Math.max(0,leaf.attributes.position.getY(k))*1.5);
      leaf.translate(x,height(x,z),z);grass.push(leaf);
    }
    if(i%11===0) {
      const y=height(x,z)+.09;
      for(let k=0;k<3;k++)plants.push(shape(ball(.055,5),'#579445',FOLIAGE+.1,{at:[x+Math.sin(k*2.094)*.045,y,z+Math.cos(k*2.094)*.045],size:[1,.25,1]}));
      if(i%33===0){
        for(let k=0;k<5;k++)plants.push(shape(ball(.035,5),'#f5efcf',FOLIAGE+.2,{at:[x+Math.sin(k*1.257)*.045,y+.08,z+Math.cos(k*1.257)*.045],size:[1,.4,1]}));
        plants.push(shape(ball(.025,5),'#e8ba4b',GROUND,{at:[x,y+.09,z],size:[1,.6,1]}));
      }
    }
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
  // The old boundary has a timber stile, a brook and a narrow plank bridge.
  const field=[];
  for(let row=0;row<3;row++)for(let i=0;i<30;i++) {
    const x=-9+i*.62,z=-14.8;
    if(Math.abs(x-2)<.85)continue;
    field.push(shape(box(.62,.3,.55),['#76796b','#8b8e79','#a2a18a'][(i+row)%3],STONE,{at:[x+row%2*.22,.15+row*.27,z],turn:[0,noise(i)*.12,.03*Math.sin(i)]}));
  }
  for(const x of [1.1,2.9])for(const z of [-14.4,-15.2])field.push(shape(box(.08,1.1,.08),'#8a7455',WOOD_Z,{at:[x,.55,z]}));
  for(let j=0;j<3;j++)field.push(shape(box(1.65,.12,.24),'#b49a6d',WOOD_X,{at:[2,.2+j*.23,-14.25-j*.33]}));
  const brook=[];
  for(let i=0;i<25;i++){
    const x=-12+i,z=-17+Math.sin(i*.4)*.8;
    brook.push(shape(box(1.12,.025,.9),'#71aaa3',GROUND,{at:[x,-.07,z]}));
    for(const side of [-1,1])field.push(shape(ball(.26,7),'#859181',STONE,{at:[x,-.05,z+side*.6],size:[1,.5,1]}));
  }
  for(let i=0;i<4;i++)field.push(shape(box(.28,.12,2.2),'#ab8c5e',WOOD_Z,{at:[-3+i*.3,.09,-17.3]}));
  // A second grassy shoulder supports the working farm above the cliff.
  earth.push(shape(ball(1,24),'#58853a',GROUND,{at:[0,-1.6,-18],size:[15,1.7,6]}));
  root.add(solid(field,surface),solid(brook,surface));
  const hut=new Group();hut.add(solid([
    shape(box(3,2.2,2.5),'#b7ac8f',STONE,{at:[0,1.1,0]}),
    ...[-1,1].map(side=>shape(box(1.92,.18,3),'#667364',WOOD_Z,{at:[side*.8,2.55,0],turn:[0,0,-side*.48]})),
    shape(box(.7,1.5,.1),'#7a654b',WOOD_Z,{at:[-.6,.75,1.3]}),
    shape(box(.6,.6,.1),'#526e74',GROUND,{at:[.7,1.35,1.3]}),
    shape(box(.4,1.1,.4),'#8b8771',STONE,{at:[1.05,2.8,-.5]}),
  ],surface));hut.position.set(-7,0,-18);hut.rotation.y=.25;root.add(hut);
  const mill=new Group();mill.add(solid([
    shape(tube(.7,1.15,4.7,12),'#c7bfa1',STONE,{at:[0,2.35,0]}),
    shape(tube(0,1.1,1.2,12),'#7f6952',WOOD_Z,{at:[0,5.25,0]}),
    shape(box(.48,1.3,.12),'#69583e',WOOD_Z,{at:[0,.65,1.07]}),
  ],surface));mill.position.set(6,0,-18);root.add(mill);
  const sails=new Group();sails.position.set(0,4.2,1);
  for(let i=0;i<4;i++){
    const arm=new Group();arm.rotation.z=i*Math.PI/2;
    arm.add(solid([shape(box(.11,3.3,.12),'#816849',WOOD_Z,{at:[0,1.5,0]}),shape(box(.65,2,.045),'#d9cc9f',GROUND,{at:[.28,2.05,0]})],surface));sails.add(arm);
  }
  mill.add(sails);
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
    sails.rotation.z=-seconds*.28;
    gleam.position.x=Math.sin(seconds*.17)*.25;
    birds.children.forEach((b,i)=>{const a=seconds*.035+i*.8;b.position.set(Math.sin(a)*32,7+Math.sin(a*2+i)*2,Math.cos(a)*32);b.rotation.set(Math.sin(seconds*1.8+i)*.08,-a,Math.sin(a)*.15);});
  }};
}

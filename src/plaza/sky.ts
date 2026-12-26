import { rand } from '../render/kit';
import { GLOW, PLASTER, WORN } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { Bed, DARK, GOLD, HONEY, MILK, RED, TAU, TEAL, WOOD, type Point } from './garden-kit';
import { ground } from './layout';

const { sin, cos } = Math;

function balloon(b:Bed,x:number,y:number,z:number,r:number,color:string) {
  const at=(a:number,h:number):Point=>[x+sin(a)*cos(h)*r,y+r*(3.25+1.23*sin(h)),z+cos(a)*cos(h)*r];
  for(let i=0;i<16;i++) {
    const a=TAU*i/16;
    for(let n=0;n<10;n++){
      const lo=-1.24+n*0.28,hi=lo+0.28;
      b.face(at(a,lo),at(a+TAU/16,lo),at(a+TAU/16,hi),n===1||n===8?GOLD:i%2?MILK:color,WORN,at(a,hi));
    }
    if(i%4===0)b.beam(at(a,-1.24),[x+0.32*r*sin(a),y+0.51*r,z+0.32*r*cos(a)],0.014*r,DARK);
  }
  b.beam([x,y,z],[x,y+0.58*r,z],0.29*r,WOOD,WORN,0.37*r,10);
  b.beam([x,y+0.53*r,z],[x,y+0.66*r,z],0.39*r,HONEY,WORN,0.39*r,10);
}

export function harbour(){
  const b=new Bed();
  balloon(b,0,0.04,23.5,3.54,RED);
  for(const s of [-1,1]) {
    for(let n=0;n<4;n++){
      const x=2.1*s,z=16.48+n*1.52;
      b.beam([x,-0.5,z],[x,1.05,z],0.112,WOOD);
      b.oval(x,1.08,z,0.16,0.15,0.16,GOLD,WORN,1);
      if(n)b.beam([x,0.78,z],[x,0.78,z-1.52],0.046,MILK);
    }
    b.beam([2.1*s,0.92,21],[1.1*s,1.81,23.5],0.063,MILK);
  }
  // Waylights are painted, with no coloured light cast on a passer-by.
  for(const [x,z] of [[-2.56,10.15],[2.56,10.15],[-5.7,4.76],[-8.26,-1.33],[-10.6,-7.41]]){
    const y=ground(x,z);
    b.box(x,y+0.83,z,0.17,1.91,0.17,WOOD);
    b.box(x,y+1.92,z,0.38,0.16,0.38,DARK);
    b.oval(x,y+2.25,z,0.28,0.34,0.28,'#ffb74c',GLOW);
    b.beam([x,y+2.53,z],[x,y+2.8,z],0.43,RED,PLASTER,0.055,8);
    b.oval(x,y+2.78,z,0.078,0.13,0.078,GOLD);
  }
  return b.mesh();
}

export function skylands(){
  const b=new Bed();
  for(let i=0;i<18;i++) {
    const a=TAU*i/18,x=cos(a)*53,z=sin(a)*53,y=rand(i)*11-7;
    b.oval(x,y-5,z,6,6,5,'#80928b',PLASTER,2,a);
    b.oval(x,y-0.8,z,6,1.92,5.2,'#83bd67',PLASTER,2,a);
    for(let j=0;j<4;j++)b.beam([x+j*1.6-2,y,z],[x+j*1.6-2,y+2+rand(j+i*16)*5,z],1.46,TEAL,PLASTER,0.012,7);
    if(i%3===0)balloon(b,x-9,y+3,z,2+rand(4+i),i%2?TEAL:RED);
  }
  return b.mesh(false);
}

export function clouds(){
  const b=new Bed();
  for(let i=0;i<(PLAIN?27:46);i++){
    const a=i*2.39,r=36+rand(i)*48;
    const x=r*sin(a),z=r*cos(a),y=i%3===1?10+rand(i+43)*14:-10-rand(i+43)*10;
    for(let j=-3;j<=3;j++)b.oval(x+j*3,y+rand(i+j*80)*1.6,z,5,1.3+rand(j+i*23)*2.8,5.6,'#efffff',PLASTER,PLAIN?1:0);
  }
  const mesh = b.mesh(false);
  mesh.receiveShadow=false;
  return mesh;
}

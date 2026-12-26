/** All gates are built facing +z. A closed gate has no pad, light or moving part. */
import { rand } from '../render/kit';
import { IRON, MOSSY, PLASTER, STONE, WORN } from '../render/patterns';
import { Bed, GOLD, MILK, TAU } from './garden-kit';
import { sprig } from './lawns';
import { PLAIN } from '../render/surface';

const { sin, cos, PI } = Math;
const brass = '#cf9646', ink = '#171a37', velvet = '#9b1d3d';
export function foot(b:Bed,grass:string) {
  b.beam([0,-6,-2],[0,-0.05,-2],2.7,'#716052',STONE,6.8,16);
  b.beam([0,-0.63,-2],[0,0,-2],6.9,grass,WORN,6.95,20);
  for(let i=0;i<17;i++)b.oval(sin(i)*6.32,-1.7,-2+cos(i)*6.32,1.31,1.78,1.28,'#857265',STONE,2,i);
}

export function jungle() {
  const b = new Bed();
  foot(b,'#42713a');
  for(const s of [-1,1]){
    for(let i=0;i<28;i++) {
      const z=rand(i)*12-1,x=s*(2.76+rand(144+i)*2.62+Math.max(0,z-7)*0.45),y=-0.19-Math.max(0,z-7)*0.055;
      const r=0.36+rand(i+11)*0.64;
      b.oval(x,y,z,r*1.35,r*1.16,r*1.12,'#817568',MOSSY,PLAIN?1:2,i);
      for(let j=0;j<9;j++) sprig(b,x,y+r*0.52,z,r*1.6,j*2.39,'#124528',j%3?'#458233':'#96bb33');
    }
    for(let i=0;i<3;i++) {
      const x=s*(3.92+i*0.42),z=5.28-i*2.3,h=1.7+i*1.16;
      b.box(x,h/2,z,1.48,h,1.43,'#685c4d',MOSSY,0.12*i);
      b.box(x,h,z,1.72,0.39,1.72,'#736554',STONE);
      for(let j=0;j<5;j++)sprig(b,x,h+0.12,z,1.15,j*1.3,'#26722a','#77ad34');
    }
    for(let i=0;i<7;i++){
      const x=s*(2.36+0.33*rand(i)),z=4.72+0.83*i;
      b.box(x,0,z,0.42,0.25,0.79,'#857156',MOSSY,0.11*i);
    }
  }
  for(let i=0;i<3;i++) b.box(0,0.04+i*0.13,4.24-i*0.5,3.98-i*0.26,0.23,0.55,'#97816c',MOSSY);
  return b.mesh();
}

/** A miniature night skyline, a bank of ten safe doors and a velvet rope under the clock. */
export function midnight(){
  const b=new Bed();
  foot(b,'#5b5365');
  for(let i=-6;i<=6;i++){
    const x=i*0.87,h=4+rand(i)*4.3;
    b.box(x,h/2,-3,0.85,h,1,ink,PLASTER);
    for(let j=0;j<5;j++)for(const s of [-1,1])if(rand(i*10+j+s)>0.42)b.box(x+s*0.17,h-0.42-j*0.55,-2.48,0.18,0.27,0.04,'#b58659',PLASTER);
  }
  for(const s of [-1,1]) {
    const x=s*2.67;
    b.box(x,2.1,0,3.29,4.2,2.03,'#29224c',PLASTER);
    for(let j=0;j<3;j++) b.box(x,4.26+0.24*j,0,3.47-j*0.4,0.22,2.29-j*0.15,j===0?brass:ink,PLASTER);
    for(let j=0;j<5;j++) {
      const u=x+(j%3-1+(j>=3?0.5:0))*1.02,y=j<3?1.38:2.55;
      b.box(u,y,1.04,0.99,1.13,0.15,'#605273',IRON);
      b.beam([u,y,1.12],[u,y,1.19],0.44,brass,PLASTER,0.44,14);
      b.beam([u,y,1.19],[u,y,1.23],0.36,ink,PLASTER,0.36,14);
      for(let k=0;k<3;k++)b.box(u,y,1.26,0.46,0.054,0.04,brass,PLASTER,0,k*PI/3);
      b.oval(u,y,1.31,0.12,0.12,0.08,brass,PLASTER,1);
    }
    // A fan of playing cards in the cornice.
    for(let k=-1;k<=1;k++){
      const u=x+0.46*k, y=4.87-0.15*Math.abs(k);
      b.box(u,y,0.6-0.12*k,0.72,1.14,0.08,'#f1debb',PLASTER,0,-k*0.34);
      b.box(u,y,0.66-0.12*k,0.32,0.32,0.06,k?velvet:ink,PLASTER,0,PI/4-k*0.34);
    }
  }
  for(let i=0;i<4;i++) b.box(0,3.51+0.56*i,0,3.43-i*0.32,6.99-i*0.42,2.8-i*0.1, i%2?ink:brass,PLASTER);
  b.box(0,1.74,1.52,2.35,3.46,0.35,velvet,PLASTER);
  for(const x of [-1.22,-1.03,0,1.03,1.22])b.box(x,1.73,1.75,0.082,3.46,0.12,brass,PLASTER);
  for (const [i,r] of [1.71,1.53,1.39].entries())b.beam([0,5.75,1.3+i*0.13],[0,5.75,1.46+i*0.13],r,i===1?brass:ink,PLASTER,r,36);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    b.box(1.17*sin(a),5.75+1.17*cos(a),1.75,0.087,i%3?0.23:0.38,0.082,MILK,PLASTER,0,-a);
  }
  for(const a of [0,0.17])b.box(-sin(a)*0.5,5.75+cos(a)*0.5,1.84,0.095,1.09,0.13,GOLD,PLASTER,0,a);
  b.oval(0,5.75,1.88,0.16,0.16,0.08,brass);
  b.box(0,0.005,3.48,3.06,0.046,4.28,velvet,WORN);
  for(const s of [-1,1]){
    b.box(1.36*s,0.032,3.48,0.05,0.022,4.28,brass);
    b.beam([s*1.63,0,3],[s*1.63,1.23,3],0.08,brass);
    b.oval(s*1.63,1.26,3,0.17,0.17,0.17,brass);
    b.beam([s*1.63,1.16,3],[0,0.83,3],0.075,velvet,WORN);
    b.beam([s*0.23,1.91,1.83],[s*0.23,2.26,1.83],0.073,brass);
  }
  b.box(0,2.29,1.83,0.58,0.14,0.16,brass);
  b.box(0,1.76,1.85,0.83,0.66,0.18,GOLD,PLASTER);
  b.box(0,1.73,1.97,0.13,0.31,0.07,ink,PLASTER);
  b.oval(0,1.82,1.98,0.13,0.13,0.04,ink);
  return b.mesh();
}

/** The meeting tree. Steps curl up the trunk to a balcony with a view over the green. */
import { rand } from '../render/kit';
import { FOLIAGE, GLOW, LIVING, PLASTER, WORN } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { Bed, DARK, GOLD, HONEY, MILK, RED, TAU, TEAL, WOOD, type Point } from './garden-kit';
import { BENCHES, DECK, LANDING, OAK, RISERS, SPIRAL, STEP, SWINGS, TERRACE, ground } from './layout';
import { bloom, sprig } from './lawns';

const { sin, cos, PI } = Math;
const porch = TERRACE + RISERS * STEP;

function crown(b:Bed,x:number,y:number,z:number,r:number,i:number) {
  const palette=['#246945','#388337','#60982e','#91b932','#bdd43b'];
  b.oval(x,y,z,r,r*0.68,r*0.91,palette[i%3],FOLIAGE+0.12,2,i);
  for(let n=0;n<10;n++){
    const a=2.4*n+i, v=rand(n+i*40), h=v*0.92-0.32;
    const px=x+r*0.77*sin(a), py=y+h*r, pz=z+0.76*r*cos(a);
    const color=palette[1+Math.floor(v*3)];
    b.oval(px,py,pz,0.59*r,0.42*r,0.56*r,color,FOLIAGE+0.29,PLAIN?1:2,a);
    for(let k=0;k<(PLAIN?5:21);k++){
      const angle=k*2.39+n, u=px+r*0.5*sin(angle), w=pz+r*0.5*cos(angle);
      sprig(b,u,py+0.42*r*(rand(i+n*27+k*12)-0.58),w,r*0.32,PI/2-angle,color,v>0.6?'#dce95a':'#a7cf3b');
      if(k===3 && n%3===0)b.oval(u,py-0.33*r,w,0.16,0.21,0.16,'#ff7541',FOLIAGE+0.5,1);
    }
  }
}

export function tree() {
  const b=new Bed();
  b.beam([0,1,OAK],[-0.24,6.1,OAK-0.65],1.74,'#985631',LIVING,1.05,16);
  b.beam([-0.24,5.95,OAK-0.65],[0.84,10,OAK-1.6],1.1,WOOD,LIVING,0.62,13);
  for(let i=0;i<13;i++){
    const a=i/13*TAU, u=sin(a),v=cos(a);
    b.beam([u*1.67,1.1,OAK+v*1.67],[u*0.91,4.7,OAK+v*0.9-0.4],0.61,i%2?WOOD:'#80401f',LIVING,0.37,8);
    b.beam([u*1.6,1.57,OAK+v*1.6],[u*3.1,1.18,OAK+v*3.1],0.5,WOOD,LIVING,0.09);
  }
  for(let i=0;i<9;i++){
    const a=0.86+i*0.59, u=sin(a),v=cos(a), y=8.1+rand(i)*2.65;
    const fork:Point=[u*2.86,6.9+rand(i)*0.82,OAK+v*2.4-0.82], end:Point=[u*5.13,y,OAK+v*4.4-0.65];
    b.beam([0,4.48,OAK-0.76],fork,0.87,WOOD,LIVING,0.62,9);
    b.beam(fork,end,0.66,WOOD,LIVING,0.28,8);
    crown(b,...end,1.83+rand(i+49)*0.85,i);
  }
  crown(b,0,11,OAK-1.8,3.8,29);
  for(const x of SWINGS) {
    b.beam([x*0.64,6.94,OAK+0.46],[x,6.31,OAK+2.18],0.48,WOOD,LIVING,0.31,9);
    b.beam([x,6.31,OAK+2.18],[x*1.44,6.93,OAK+2.28],0.36,WOOD,LIVING,0.16,9);
    crown(b,x*1.51,7.17,OAK+2.28,1.34,14);
  }
  return b.mesh();
}

function house(b:Bed) {
  const h=porch,z=OAK+0.47;
  for(let i=0;i<11;i++) b.box(0,h+0.11+i*0.216,z,3.24,0.207,2.1,i%3===0?'#ed9a4f':'#e7ae60');
  for(const s of [-1,1]){
    for(const k of [-1,1]) b.box(s*1.54,h+1.23,z+k,0.19,2.54,0.18,DARK);
    b.face([-1.66,h+2.31,z+s*1.05],[1.66,h+2.31,z+s*1.05],[0,h+3.99,z+s*1.05],MILK,PLASTER);
    // Lapped tiles with a cream bargeboard.
    for(let j=0;j<9;j++){
      const u=j*0.235;
      b.box(u*s,h+4.05-u,z,0.43,0.15,2.96,j%2?'#b32c20':RED,2,0,-s*PI/4);
      for(let k=0;k<8;k++) b.box(u*s,h+4.16-u,z+(k-3.5)*0.37,0.4,0.075,0.355,(k+j)%4?'#e04321':'#f46128',PLASTER,0,-s*PI/4);
    }
    b.box(s*1.04,h+3.01,z+1.51,3.11,0.22,0.18,MILK,2,0,-s*PI/4);
    b.box(s*0.98,h+1.28,z+1.09,0.79,1,0.12,DARK);
    for(const k of [-1,1]) {
      b.box(s*0.98+0.19*k,h+1.28,z+1.18,0.33,0.84,0.09,'#ffcf6a',GLOW);
      b.box(s*0.98+0.51*k,h+1.28,z+1.11,0.205,1,0.15,TEAL);
    }
    b.box(s*0.98,h+1.3,z+1.24,0.88,0.075,0.07,MILK);
    b.box(s*0.98,h+0.72,z+1.22,1.11,0.26,0.4,RED);
    for(let i=0;i<7;i++) {
      const x=s*0.98+(i-3)*0.145;
      sprig(b,x,h+0.83,z+1.23,0.22,i*1.62,TEAL,'#93b62b');
      bloom(b,x,h+1,z+1.33,0.12,[MILK,RED,GOLD][i%3]);
    }
  }
  b.box(0,h+0.95,z+1.1,1,1.9,0.12,DARK);
  for(let i=-2;i<=2;i++) b.box(i*0.168,h+0.94,z+1.21,0.156,1.84,0.12,TEAL);
  b.oval(0.28,h+0.94,z+1.33,0.092,0.092,0.088,GOLD);
  for(let i=0;i<10;i++){
    const star=(j:number):Point=>[sin(j*TAU/10)*(j%2?0.235:0.51),h+2.96+cos(j*TAU/10)*(j%2?0.235:0.51),z+1.09];
    b.face([0,h+2.96,z+1.2],star(i),star(i+1),'#ffa62e',GLOW);
  }
  b.box(-1.16,h+3.72,z-0.45,0.46,1.8,0.48,'#854232');
  b.box(-1.16,h+4.58,z-0.45,0.59,0.17,0.61,DARK);
  b.beam([0,h+4,z],[0,h+5.25,z],0.044,WOOD);
  b.face([0,h+5.21,z],[0,h+4.58,z],[1.29,h+5.1,z+0.1],RED,FOLIAGE+0.84);
}

export function clubhouse() {
  const b=new Bed();
  let last:Point|undefined;
  const n=RISERS+11;
  for(let i=0;i<n;i++) {
    const a=SPIRAL+i*(LANDING-SPIRAL)/RISERS, h=TERRACE+STEP*Math.min(i+1,RISERS);
    const p=(a:number,r:number,y:number):Point=>[r*sin(a),y,OAK+r*cos(a)];
    const end=a+(LANDING-SPIRAL)/RISERS;
    const u=p(a,DECK,h),v=p(end,DECK,h);
    b.face(p(a,1,h),u,v,i%2?HONEY:'#d88b47',2,p(end,1,h));
    b.face(u,v,p(end,DECK,h-0.25),WOOD,2,p(a,DECK,h-0.25));
    b.face(p(a,1,h),u,p(a,DECK,h-0.25),DARK,2,p(a,1,h-0.25));
    if(i%2!==0) continue;
    const post=p(a,DECK-0.07,h+0.84);
    b.beam(p(a,DECK-0.07,h-0.23),post,0.067,WOOD);
    if(last)b.beam(last,post,0.058,HONEY);
    if(i%4===0){
      b.oval(post[0],post[1]+0.11,post[2],0.108,0.14,0.108,GOLD,GLOW);
      b.beam(p(a,DECK,h-0.14),p(a,1.3,Math.max(1.13,h-1.43)),0.13,DARK);
    }
    last=post;
  }
  house(b);
  return b.mesh();
}

export function swing() {
  const b=new Bed();
  for(const s of [-1,1]){
    b.beam([s*0.58,0,0],[s*0.58,-4.59,0],0.034,'#eec88a');
    b.oval(s*0.58,-4.49,0,0.08,0.095,0.08,RED,WORN,2);
  }
  b.box(0,-4.57,0,1.37,0.13,0.62,TEAL);
  b.box(0,-4.57,0.32,1.37,0.11,0.025,GOLD);
  return b.mesh();
}

export function seats() {
  const b=new Bed();
  for(const [x,z] of BENCHES) {
    const y=ground(x,z);
    for(const s of [-1,1]) {
      b.box(x+s*1.62,y+0.08,z,0.21,0.77,0.61,DARK);
      b.box(x+s*1.62,y+0.6,z-0.32,0.14,1.13,0.13,DARK);
    }
    for(let i=0;i<3;i++)b.box(x,y+0.45,z+(i-1)*0.2,4.5,0.12,0.19,HONEY);
    for(let i=0;i<2;i++)b.box(x,y+0.81+i*0.24,z-0.38,4.5,0.19,0.1,TEAL);
  }
  return b.mesh();
}

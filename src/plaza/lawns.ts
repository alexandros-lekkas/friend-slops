/** The grassy terraces, the yellow brick walk, and the quieter side trails. */
import * as THREE from 'three';
import { rand, surface } from '../render/kit';
import { FOLIAGE, PLASTER, STONE, WORN } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { Bed, DARK, GOLD, HONEY, MILK, RED, TAU, WOOD, type Point } from './garden-kit';
import { BRIDGES, FLOOR, GATES, PINES, TERRACE, arch, brook, hillside, soil, span, wet } from './layout';

const { sin, cos, abs, hypot, max, min, atan2 } = Math;
const trail = (points: number[][]) => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const ways = [
  trail([[0, 5.94], [-2.7, 5.25], [-4.6, 3.5], [-6.4, -2], [-9.55, -10.7], [-13, -15]]),
  trail([[1.7, 4], [4, 3.6], [11, 3.6], [14, 2.8], [17.6, 3.1]]),
  trail([[-4.5, 3.4], [-8, 2], [-13, 3.6], [-17.6, 3.1]]),
  trail([[-6.3, -2], [-5, -6.3], [-1.6, -9.6], [3, -10], [8, -10], [11.4, -13.1]]),
  trail([[0, 13], [5, 14], [12, 14], [15.3, 10.1], [14, 3]]),
];
const lines = ways.map((w) => w.getSpacedPoints(21));
function edge(x: number, z: number) {
  let d = min(hypot(x, z - 1.65) - FLOOR - 0.4, z > 5 ? abs(x) - 2 : 20);
  for (let i = 0; i < lines.length; i++) {
    let best = 100;
    for (const p of lines[i]) best = min(best, (x - p.x) ** 2 + (z - p.z) ** 2);
    d = min(d, Math.sqrt(best) - (i ? 1.05 : 1.62));
  }
  return d;
}
const turf = new THREE.Color('#8ebd47'), moss = new THREE.Color('#40835a'), sand = new THREE.Color('#c59255'), pebbles = new THREE.Color('#466863');
const patch = (x: number, z: number) => 0.49 + 0.23 * sin(0.86 * x + 0.5 * z) + 0.17 * cos(z * 1.3 - x * 0.47) + 0.1 * sin(x * 3 + z);

/** Keep the edge lumpy but the earth unbroken, including underneath the brook and stairs. */
export function lawn() {
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const rings = PLAIN ? 54 : 86, count = PLAIN ? 128 : 212, c = new THREE.Color();
  for (let j = 0; j <= rings + 3; j++) for (let i = 0; i < count; i++) {
    const a = i * TAU / count, lip = 22.4 + 0.52 * sin(9*a) + 0.42 * cos(15*a);
    const r = j > rings ? lip - [0, 0.15, 2, 15][j-rings] : j / rings * (21.5 + (lip - 21.5) * (j / rings) ** 7);
    const x = sin(a)*r, z = cos(a)*r, p = patch(x, z);
    const road = edge(x, z), bank = wet(x, z);
    const y = soil(x, z) - (abs(x) < 1.96 && z > 5.85 && z < 9.65 ? 0.19 : 0);
    pos.push(x, y - (j > rings ? [0, 0.6, 3.5+p, 9+p][j-rings] : 0), z);
    c.copy(turf).lerp(moss, min(1, p + 0.32 * max(0, -z / 12)));
    c.lerp(sand, min(1, max(0, 0.48 - 1.9 * road + rand(i+j*count)*0.4)));
    c.lerp(pebbles, min(1, max(0, 0.65 - bank * 1.5)));
    if (j > rings) c.set(j === rings + 1 ? '#645035' : '#6d5957');
    c.multiplyScalar((0.82 + 0.32*rand(i+j*count)) * (0.65 + 0.35 * min(1, r / 7 + z / 9 + 0.65)));
    colors.push(c.r, c.g, c.b, j > rings ? STONE : WORN);
    const v = j * count + i, n = j * count + (i+1)%count;
    if (j) indices.push(v-count, v, n, v-count, n, n-count);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, surface);
  mesh.receiveShadow = true;
  return mesh;
}

function pave(b: Bed, curve: THREE.CatmullRomCurve3, wide: boolean) {
  const count = Math.ceil(curve.getLength() / (wide ? 0.54 : 0.74));
  const stone = (t: number, aside: number): Point => {
    const v = curve.getPointAt(t), dir = curve.getTangentAt(t);
    const x = v.x + dir.z * aside, z = v.z - dir.x * aside;
    return [x, hillside(x,z) + (wide ? 0.06 : 0.04), z];
  };
  for (let i = 0; i < count; i++) {
    const [x,y,z] = stone((i+0.5)/count,0);
    if (wet(x,z) < 1.35 || (!wide && (hypot(x,z-1.65) < 4 || i%7===6))) continue;
    const cols = wide ? [-1.57,-1.34,-0.48,0.48,1.34,1.57] : [-0.77,0.76];
    for (let n=1; n<cols.length; n++) {
      const kerb = wide && (n === 1 || n === 5);
      const left = cols[n-1]+0.014, right = cols[n]-0.014, t0=(i+0.025)/count, t1=(i+0.975)/count;
      const a=stone(t0,left), d=stone(t0,right), c=stone(t1,right), e=stone(t1,left);
      const color = kerb ? i%4===0 ? '#e37a32' : '#f7be62' : wide ? ['#ffe2a1','#edc487','#f9d895'][Math.floor(rand(i+n*28)*3)] : '#d1b281';
      b.face(a,d,c,color,WORN,e);
      if (kerb) {
        const [u,v] = n===1 ? [a,e] : [d,c];
        b.face(u,v,[v[0],v[1]-0.14,v[2]],'#c08b52',WORN,[u[0],u[1]-0.14,u[2]]);
      }
    }
    if (wide && i%5===3) {
      const dir = curve.getTangentAt((i+0.5)/count), a = atan2(dir.x,dir.z);
      for (const s of [-1,1]) b.box(x+s*0.17*cos(a),y+0.012,z-s*0.17*sin(a),0.46,0.03,0.11,'#cc5525',PLASTER,a+s*-0.58);
    }
  }
}

export function paths() {
  const b = new Bed();
  ways.forEach((c,i) => pave(b,c,i===0));
  for (let i=0;i<7;i++) {
    const y = (i+1)*0.18, z = 9.34-i*0.53;
    b.box(0,y-0.18,z,3.85,0.36,0.56,'#e1ab6f',WORN);
    b.box(0,y-0.03,z+0.24,3.89,0.06,0.13,'#ffe7b6',WORN);
    for(const s of [-1,1]) b.box(s*2.03,y-0.17,z,0.28,0.69,0.56,'#b5926d',STONE);
  }
  for(let i=0;i<19;i++) {
    const z=9.95+i*0.64;
    for(let n=-2;n<=2;n++) b.box(n*0.82,-0.068,z,0.806,0.19,0.63,n===-2||n===2?'#e4ab63':i>9?HONEY:i%3===0?'#f4d493':'#f9dea9',i>9?2:WORN);
  }
  for (let i=0;i<68;i++){
    const a=i/68*TAU;
    b.box(3.84*sin(a),TERRACE,1.65+3.84*cos(a),0.34,0.065,0.29,i%4?MILK:GOLD,WORN,a);
  }
  for(const z of BRIDGES) {
    const x=brook(z), l=span(z), n=20;
    for(let i=0;i<n;i++) {
      const k=x-l+(i+0.5)*2*l/n, h=arch(k,z);
      b.box(k,h-0.08,z,2*l/n-0.008,0.16,2.52,i%3 ? HONEY : '#c87c3e',3,0,Math.atan((x-k)/l**2));
    }
    for(const s of [-1,1]) {
      const end=(i:number, height:number):Point=>{const k=x-l+i*l/4;return [k,arch(k,z)+height,z+1.12*s]};
      for(let i=0;i<=8;i++) {
        const [u,y,v]=end(i,0);
        if(i%2===0) {
          b.box(u,y+0.15,v,0.17,1.42,0.17,RED);
          b.oval(u,y+0.9,v,0.145,0.115,0.145,GOLD,PLASTER,1);
        }
        if(i) for (const h of [0.76,-0.19]) b.beam(end(i-1,h),end(i,h),h>0?0.065:0.14,h>0?RED:DARK);
      }
    }
  }
  return b.mesh();
}

/** Folded leaves, grass tips, five-petal flowers. */
export function sprig(b: Bed, x:number,y:number,z:number,r:number,a:number,color:string,tip:string) {
  const u=cos(a)*r,v=sin(a)*r;
  const mid:Point=[x+u*0.4,y+r*0.84,z+v*0.4], end:Point=[x+u,y+r*0.66,z+v];
  for(const s of [-1,1]) b.face([x,y,z],[x+u*0.52-s*v*0.21,y+r*0.61,z+v*0.52+s*u*0.21],end,color,FOLIAGE+0.35,mid,tip);
}
export function bloom(b: Bed, x:number,y:number,z:number,r:number,color:string) {
  for(let i=0;i<5;i++){
    const a=i*TAU/5, u=sin(a)*r,v=cos(a)*r;
    b.face([x,y,z],[x+u*0.72-v*0.4,y+0.22*r-v*0.55,z+v*0.72+u*0.4],[x+u,y+0.4*r-v*0.78,z+v],color,FOLIAGE+0.15,[x+u*0.72+v*0.4,y+0.22*r-v*0.55,z+v*0.72-u*0.4]);
  }
  b.oval(x,y+0.1*r,z,r*0.31,r*0.24,r*0.31,GOLD,PLASTER,1);
}
export function meadow(start:number) {
  const b = new Bed();
  for(let i=start;i< (PLAIN?2300:5200);i+=4) {
    const a=rand(i)*TAU,r=21.5*Math.sqrt(rand(i+23008)),x=sin(a)*r,z=cos(a)*r,y=soil(x,z),d=edge(x,z);
    if (wet(x,z)<0.06 || d < -0.19 || hypot(x,z-1.65)<FLOOR || (d>0.8 && patch(x,z)<0.35)) continue;
    const green = i%2?'#4f9e3d':'#70ae36';
    for(let j=0;j< (PLAIN?4:7);j++) {
      const k=a+j*2.4, h=0.07+rand(i+j)*0.22, u=x+sin(k)*0.15,v=z+cos(k)*0.15;
      b.face([u-0.04,y-0.04,v],[u+0.04,y-0.04,v],[u+cos(k)*h*0.5,y+h,v+sin(k)*0.13],green,FOLIAGE+0.45,undefined,'#cdda53');
    }
    if (i%6<2 && patch(x,z)>0.42) {
      const h=0.14+rand(i+8)*0.18;
      for(let j=0;j<4;j++) sprig(b,x,y,z,h,j*1.58+a,'#1c713c','#94c342');
      bloom(b,x,y+h,z,0.115+0.06*rand(i+7),[MILK,'#ff815e','#ffbc28','#fff8e4','#bf8bff'][Math.floor((sin(x)+sin(z)+2)*1.24)]);
    }
    if(d<0.24 && i%5===0)b.oval(x,y,z,0.17,0.08,0.12,'#ba965e',WORN,1,a);
  }
  return b.mesh(false);
}

export function outskirts() {
  const b=new Bed();
  for(let i=0;i<112;i++) {
    const a=i/112*TAU,r=21.4+rand(i),x=sin(a)*r,z=cos(a)*r,y=hillside(x,z);
    if(wet(x,z)<0.4) continue;
    b.oval(x,y-2.7,z,1.55,2.72+rand(i)*0.52,1.68,'#847365',STONE,2,a);
    if(GATES.some(g=>cos(g.turn-atan2(x,-z))>0.96)||abs(x)<3)continue;
    b.oval(x,y,z,1.1,0.52+rand(i+61),1.1,'#398156',FOLIAGE,2,a);
  }
  for(const [x,z] of PINES) {
    const y=soil(x,z), h=4.5+rand(x+z)*3;
    b.beam([x,y-0.35,z],[x,y+h*0.87,z],0.42,WOOD,13,0.1,9);
    for(let i=0;i<4;i++) {
      const w=(4.8-i)*h*0.068, low=y+h*(0.26+0.15*i);
      b.beam([x,low,z],[x,low+0.39*h,z],w,['#19645a','#258058','#449442','#7db33b'][i],FOLIAGE+0.35,0.07,9);
      for(let j=0;j<9;j++) {
        const a=j*TAU/9+i;
        sprig(b,x+sin(a)*w*0.9,low-0.22,z+cos(a)*w*0.9,w*0.36,1.57-a,'#2b7453','#6dac48');
      }
    }
    for(let i=0;i<7;i++) {
      const a=i*2.4;
      b.oval(x+sin(a)*0.8,y+0.2,z+cos(a)*0.8,0.68,0.4,0.56,i%2?'#42852f':'#729c36',FOLIAGE,1,a);
    }
  }
  return b.mesh();
}

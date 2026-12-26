/** A spring at the head of the brook, a shallow ford below each spill, and a last plunge into cloud. */
import * as THREE from 'three';
import { rand } from '../render/kit';
import { FOLIAGE, MOSSY, STONE, WORN } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { Bed, GOLD, MILK, RED, type Point } from './garden-kit';
import { bank, brook, hillside, soil, wet, BRIDGES, TERRACE } from './layout';
import { bloom, sprig } from './lawns';

const { sin, cos, abs } = Math;
const level = (z: number) => hillside(brook(z), z) - 0.13;
export function stream() {
  const pos: number[] = [], flow: number[] = [], indices: number[] = [];
  let length = 0, last: Point | undefined;
  const row = (z: number, y: number, r: number, foam: number, x = brook(z)) => {
    const start = pos.length / 3;
    if (last) length += Math.hypot(x-last[0], y-last[1], z-last[2]);
    for (let j=0;j<=10;j++) {
      const t = (j-5)/5;
      pos.push(x+t*r, y, z);
      flow.push(t,length,foam);
      const n = start + j;
      if(j && start) indices.push(n-12,n-1,n,n-12,n,n-11);
    }
    last=[x,y,z];
  };
  const top = 2*TERRACE;
  for(let i=0;i<20;i++) {
    const t=i/19;
    row(-15.9+1.69*t,top+4.8-4.97*t*t,1.25-0.24*sin(t*3.14),0.8,brook(-14.21));
  }
  for(let i=0;i<=170;i++){
    const z=-14.2+i*0.2;
    row(z, level(z),bank(z)+0.13,Math.max(0,1-(z+14.2)*0.63,0.66-abs(z+5.1)*0.4,0.63-abs(z-8)*0.4));
  }
  for(let i=1;i<=26;i++) {
    const t=i/26;
    row(19.8+3.1*t,level(19.8)-14*t*t,bank(19.8)+0.13-0.3*t,0.76,brook(19.8));
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('flow',new THREE.Float32BufferAttribute(flow,3));
  geo.setIndex(indices);
  return new THREE.Mesh(geo,new THREE.ShaderMaterial({
    side:THREE.DoubleSide, uniforms:{ time: WIND },
    vertexShader:`
      attribute vec3 flow;
      uniform float time;
      varying vec3 uvw;
      varying float glint;
      void main(){
        uvw = flow;
        vec3 p = position;
        p.y += .022*sin(flow.y*4.-time*2.+p.x) + .014*cos(p.x*7.+time*2.);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        glint = 1.-abs(normalize(eye.xyz).y);
        gl_Position = projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform float time;
      varying vec3 uvw;
      varying float glint;
      void main() {
        float s = uvw.x, foam = uvw.z;
        float t = uvw.y-time*(.72+3.*step(.7,foam));
        float a = sin(t*5.+sin(t*3.+s*7.)+s*4.) + .42*cos(t*11.+s*6.-time);
        float b = sin(s*40.+sin(t*3.+s*7.))*.28+sin(t*2.7+s*11.)*.34;
        float rim = smoothstep(.47,1.,abs(s));
        vec3 c = mix(vec3(.016,.32,.38),vec3(.07,.77,.62),.56+.18*a+.5*rim);
        c = mix(c,vec3(.3,.72,.95),glint*.34+foam*.54);
        float white = smoothstep(1.16,1.26,a+b*.38)*.7+smoothstep(.76,.91,abs(s)+a*.05)*.55;
        white += smoothstep(.81,1.1,foam+b*.85);
        gl_FragColor=vec4(mix(c,vec3(.84,1.,1.),min(white,.94)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
}

/** Little islands of reeds, stepping stones and lilies. */
export function spring() {
  const b = new Bed(), x=brook(-14.21);
  for(let i=0;i<27;i++) {
    const u=(i%9)-4,z=-15.3-Math.floor(i/9)*1.46;
    const h=(z<-16.6?5.7:3.74)+rand(i)*2-abs(u)*0.9;
    if(z>-16.5 && abs(u)<2)continue;
    b.oval(x+u,2.1,z,1.42,h,1.5,'#746964',STONE,2,i);
    b.oval(x+u,h+1.85,z,1.1,0.58,1,'#699339',FOLIAGE,2,i);
    for(let n=0;n<5;n++)sprig(b,x+u,h+2.03,z,1.1,n*1.35,'#317342','#86b740');
  }
  for(let i=0;i<(PLAIN?85:155);i++) {
    const z=-14+rand(i+941)*33.6,s=i%2?1:-1,x=brook(z)+s*(bank(z)-0.07+rand(i)*0.48);
    if(BRIDGES.some(at=>abs(z-at)<1.36))continue;
    const y=soil(x,z),r=0.1+rand(i+430)*0.38;
    b.oval(x,y-0.08,z,r*1.17,r,r,'#776c53',MOSSY,PLAIN ? 1:2,i);
    if(i%3)for(let k=0;k<6;k++)sprig(b,x+s*0.36,y,z,r+0.29,k*1.18,'#135440','#8dbb45');
    if(i%6===0){
      b.beam([x,y,z],[x,y+0.99,z],0.017,'#518330');
      b.oval(x,y+0.91,z,0.068,0.22,0.068,'#9b4b2b',WORN,1);
    }
    if(i%4===0 && abs(hillside(x,z)-level(z))<0.24){
      const u=x-s*0.84, h=level(z)+0.046;
      if(wet(u,z)>-0.28)continue;
      b.oval(u,h,z,0.29,0.025,0.23,'#75ae34',FOLIAGE,1,i);
      if(i%8===0)bloom(b,u,h+0.05,z,0.19,'#ffb2b0');
    }
  }
  for(const z of [-1.25,10.66])for(let i=-2;i<=2;i++)
    b.oval(brook(z)+i*0.93,level(z)-0.14,z+sin(i)*0.26,0.45,0.23,0.4,'#a0987a',STONE,2,i);
  for(let i=0;i<28;i++)b.oval(x+(rand(i)*2-1)*1.34,level(-14),-14+rand(i+52)*0.6,0.3,0.28,0.29,'#c9ffff',FOLIAGE+0.85,1,i);
  return b.mesh(false);
}

/** One duck insists on travelling in a paper boat. */
export function ducks() {
  const b = new Bed();
  for(let i=0;i<3;i++) {
    const x=sin(i*4)*0.36,z=-i*0.65,k=i===0?1:0.66;
    b.oval(x,0.11,z,0.23*k,0.2*k,0.33*k,i?GOLD:MILK);
    b.oval(x,0.12+0.24*k,z+0.22*k,0.18*k,0.18*k,0.18*k,i?GOLD:MILK);
    b.oval(x,0.12+0.21*k,z+0.41*k,0.115*k,0.053*k,0.115*k,'#fc7b12',WORN,1);
    for(const s of [-1,1]) {
      b.oval(x+s*0.108*k,0.12+0.28*k,z+0.356*k,0.031,0.038,0.03,'#271b30',WORN,1);
      if(i===2)b.face([x+s*0.13,0,z-0.25],[x+s*0.13,0,z+0.25],[x+s*0.26,0.19,z+0.48],RED,WORN,[x+s*0.26,0.19,z-0.48]);
    }
  }
  const mesh=b.mesh(false);
  return {mesh, update(time:number) {
    const z=1.38+0.46*sin(time*0.68);
    mesh.position.set(brook(z)+sin(time)*0.36,level(z)+sin(time*3)*0.035,z);
    mesh.rotation.set(0.055*sin(time*3),0.24*cos(time),0.05*sin(time*2));
  }};
}

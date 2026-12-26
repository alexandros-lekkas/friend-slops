/** A spring at the head of the brook, with two falls into a shallow pool. */
import * as THREE from 'three';
import { rand } from '../render/kit';
import { FOLIAGE, MOSSY, WORN } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { Bed, TAU } from './garden-kit';
const { sin, cos } = Math;
export function stream() {
  const pos: number[] = [],
    flow: number[] = [],
    indices: number[] = [];
  // Give each chute its own lip, turns and point of impact. Negative foam marks a
  // droplet. Its age goes in flow.x and its flight time in flow.y.
  const side=PLAIN?9:14;
  function sheet(i:number, x:number,y:number,z:number,r:number,travel:number,foam:number) {
    for(let j=0;j<=side;j++){
      const t=2*j/side-1;
      const n=pos.length/3, fold=foam>0 ? .047*sin(t*9.3+x)+.088*cos(t*4.1):0;
      pos.push(x+t*r,y+fold*.38,z+fold);
      flow.push(t,travel,foam);
      if(i && j)indices.push(n-side-2,n-1,n,n-side-2,n,n-side-1);
    }
  }
  for(const [x,y,z,drop,w,curve,reach] of [
    [-.92,5.08,-14.88,2.38,.49,.42,1.93],
    [.11,5.12,-14.89,2.54,.41,.69,1.72],
    [.89,4.59,-14.63,1.76,.18,.39,1.67],
    [-.81,2.68,-13.57,1.95,.28,.23,1.79],
    [.17,2.86,-13.51,2.18,.54,.53,2.38],
    [1.32,2.77,-13.55,2.09,.38,.16,2.15],
    [2.01,2.23,-13.19,1.58,.22,-.17,1.81]
  ]){
    for(let i=0;i<15;i++){
      const t=i/14;
      sheet(i,x+curve*t,y-drop*t*t,z+reach*t,w*(1.12-.33*sin(t*3.42)+.45*t*t),t*drop,.21+.65*t*t);
    }
    for(let j=0;j<20;j++){
      const px=x+curve+(2*rand(j*3)-1)*w,py=y-drop+.06,pz=z+reach-.14+rand(61+j)*.38;
      const n=pos.length/3,r=.011+.043*rand(j+67);
      pos.push(px-r,py,pz, px+r,py,pz, px,py+1.6*r,pz);
      for(let k=0;k<3;k++)flow.push(rand(j*47),1.6+rand(j*6),-1);
      indices.push(n,n+1,n+2);
    }
  }
  for(let i=0;i<=30;i++) {
    const t=(i/30-.5)*Math.PI;
    sheet(i,.65,.78,-10.06+sin(t)*3.11,cos(t)*3.96,t*3.11,0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3));
  geo.setIndex(indices);
  return new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time: WIND },
      vertexShader: `
      attribute vec3 flow;
      uniform float time;
      varying vec3 uvw;
      varying float glint;
      varying vec3 v;
      void main(){
        v = position;
        uvw = flow;
        vec3 p = position;
        if(flow.z<0.){
          float age=fract(flow.x+time*flow.y);
          p.y+=1.46*age*(1.-age);
          p.z+=age*.45;
          p.x+=age*.23*sin(64.*flow.x);
        }
        p.y += .022*sin(flow.y*4.-time*2.+p.x) + .014*cos(p.x*7.+time*2.);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        glint = 1.-abs(normalize(eye.xyz).y);
        gl_Position = projectionMatrix*eye;
      }`,
      fragmentShader: `
      uniform float time;
      varying vec3 uvw;
      varying float glint;
      varying vec3 v;
      void main() {
        float s = uvw.x, foam = uvw.z;
        float fall = smoothstep(.8,1.22,v.y);
        float t=uvw.y-time*mix(.58,3.54,fall);
        vec2 st = vec2(v.x*8.+.42*sin(t*5.+v.x*3.2),t);
        float rip = sin(st.x+sin(2.4*t)+1.4*cos(t*4.3+st.x*.72));
        float a = sin(t*5.+sin(t*3.+s*7.)+s*4.) + .42*cos(t*11.+s*6.-time);
        float b = sin(s*66.+sin(t*3.+s*7.))*.28+sin(t*2.7+s*23.)*.34;
        float rim = smoothstep(.47,1.,abs(s));
        vec3 c = mix(vec3(.016,.052,.04),vec3(.039,.19,.15),.53+.12*a+.36*rim);
        c = mix(c,vec3(.124,.275,.26),glint*.49+foam*.36);
        float d=distance(v.xz,vec2(1.33,-11.72));
        float crest=sin(d*18.-time*5.+rip*.53);
        float white = smoothstep(1.08,1.41,a+b*.31+rip*.41)*.37 + .22*smoothstep(.71,.99,crest)*exp(-.65*d);
        float ribbon=.48+.23*sin(st.x*4.+.55*rip)+.085*sin(st.x*12.+.46*rip)+.18*b;
        c=mix(c,vec3(.041,.086,.084)+ribbon*vec3(.23,.365,.36),fall);
        white += smoothstep(.79,1.13,foam+.23*rip+.14*b)+.57*fall*smoothstep(.65,.94,ribbon);
        gl_FragColor=vec4(mix(c,vec3(.71,.85,.82),min(white,.82)),1.);
        if(foam<0.)gl_FragColor.rgb=vec3(.57,.74,.72);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    })
  );
}

export function spring() {
  const b = new Bed();
  for (let i = 0; i < 50; i++) {
    const a = (TAU * i) / 50,
      r = 0.09 + rand(i) * 0.32;
    b.oval(0.65 + cos(a) * 3.96, 0.69, -10.06 + sin(a) * 3.07, r * 1.52, r, r, '#746555', MOSSY, 2, i);
    if (i % 3 === 0) {
      b.oval(0.65 + cos(a) * 3.12, 0.82, -10.06 + sin(a) * 2.46, 0.26, 0.033, 0.211, '#709433', FOLIAGE, 1, a);
    }
  }
  for (let i = 0; i < 30; i++) {
    const n = i % 10,
      u = n - 4.5,
      z = -12.3 - Math.floor(i / 10) * 1.46;
    const h = (z < -14.8 ? 4.96 : z < -13.3 ? 2.45 : 1.04) + rand(i) * 0.92;
    if (z > -14.8 && Math.abs(u) < 2) continue;
    b.oval(u + 0.65, h - 1.6, z, 1.44, 1.68, 1.27, '#786859', MOSSY, 2, i);
  }
  for(const [x,y,z,r] of [[-.31,2.04,-13.48,.89],[.77,1.92,-13.42,.84],[1.68,1.89,-13.38,.78],[-.17,.54,-11.91,.73],[2.44,.63,-11.64,.52],[-1.43,1.83,-12.78,1.08],[2.26,1.38,-12.89,.96]]) {
    b.oval(x,y,z,r*1.12,r,r*.75,'#454139',MOSSY,2,x);
  }
  return b.mesh(false);
}

/** Pair of frogs on a lily pad, one with an improbably large crown. */
export function frogs() {
  const b = new Bed();
  for (const s of [-1, 1]) {
    const x = s * 0.37;
    b.oval(x, 0, 0, 0.43, 0.05, 0.34, '#597b26', WORN);
    b.oval(x, 0.15, 0, 0.21, 0.17, 0.18, '#568338', WORN);
    for (const k of [-1, 1]) {
      b.oval(x + k * 0.108, 0.28, 0.112, 0.076, 0.071, 0.07, '#e1ba54');
      b.oval(x + k * 0.108, 0.28, 0.17, 0.034, 0.046, 0.024, '#271f1a');
    }
    if (s === 1)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        b.beam([x + sin(a) * 0.08, 0.29, cos(a) * 0.08], [x + sin(a) * 0.13, 0.47, cos(a) * 0.13], 0.07, '#f3ac28', WORN, 0.016);
      }
  }
  const mesh = b.mesh(false);
  const at=mesh.geometry.attributes.position,rest=at.array.slice();
  let jumped=false;
  return {
    mesh,
    update(t:number) {
      // The uncrowned frog tries to jump high enough to be king.
      const hop=Math.max(0,1-((t%4.5-2)*3.5)**2);
      if(hop || jumped){
        for(let i=0;i<at.count;i++) if(rest[i*3]<0 && rest[i*3+1]>.032)at.setY(i,rest[i*3+1]+.36*hop);
        at.needsUpdate=true;
      }
      jumped=!!hop;
      mesh.position.set(1.46 + 0.16 * sin(t), 0.81 + 0.024 * cos(t * 3), -8.38 + 0.13 * sin(t + 0.4));
      mesh.rotation.y = -0.42 + 0.27 * cos(t * 1.34);
    },
  };
}

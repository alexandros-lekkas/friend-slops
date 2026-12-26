/** A spring at the head of the brook, with two falls into a shallow pool. */
import * as THREE from 'three';
import { rand } from '../render/kit';
import { FOLIAGE, MOSSY, WORN } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { Bed, TAU, type Point } from './garden-kit';
const { sin, cos } = Math;
export function stream() {
  const pos: number[] = [],
    flow: number[] = [],
    indices: number[] = [];
  let length = 0,
    last: Point | undefined;
  const row = (z: number, y: number, r: number, foam: number, x: number) => {
    const start = pos.length / 3;
    if (last) length += Math.hypot(x - last[0], y - last[1], z - last[2]);
    for (let j = 0; j <= 10; j++) {
      const t = (j - 5) / 5;
      pos.push(x + t * r, y, z);
      flow.push(t, length, foam);
      const n = start + j;
      if (j && start) indices.push(n - 12, n - 1, n, n - 12, n, n - 11);
    }
    last = [x, y, z];
  };
  // Two shelves. The falling sheet rolls over the rock before breaking up.
  for (const [x, y, z, drop, w] of [
    [0.1, 5.17, -14.5, 2.52, 1.43],
    [0.65, 2.65, -13.02, 1.86, 1.92],
  ]) {
    for (let i = 0; i < 19; i++) {
      const t = i / 18;
      row(z + 1.23 * t, y - drop * t * t, w + 0.12 * cos(t * 5), 0.51 + 0.31 * t, x + 0.18 * t);
    }
  }
  for (let i = 0; i <= 30; i++) {
    const t = (i / 30 - 0.5) * Math.PI;
    row(-10.06 + sin(t) * 3.11, 0.78, cos(t) * 3.96, Math.max(0, 0.7 - i * 0.095), 0.65);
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
      void main(){
        uvw = flow;
        vec3 p = position;
        p.y += .022*sin(flow.y*4.-time*2.+p.x) + .014*cos(p.x*7.+time*2.);
        vec4 eye = modelViewMatrix*vec4(p,1.);
        glint = 1.-abs(normalize(eye.xyz).y);
        gl_Position = projectionMatrix*eye;
      }`,
      fragmentShader: `
      uniform float time;
      varying vec3 uvw;
      varying float glint;
      void main() {
        float s = uvw.x, foam = uvw.z;
        float t = uvw.y-time*(.72+3.*step(.7,foam));
        float a = sin(t*5.+sin(t*3.+s*7.)+s*4.) + .42*cos(t*11.+s*6.-time);
        float b = sin(s*66.+sin(t*3.+s*7.))*.28+sin(t*2.7+s*23.)*.34;
        float rim = smoothstep(.47,1.,abs(s));
        vec3 c = mix(vec3(.015,.078,.073),vec3(.05,.24,.21),.56+.18*a+.5*rim);
        c = mix(c,vec3(.096,.26,.32),glint*.49+foam*.75);
        float white = smoothstep(1.14,1.34,a+b*.38)*.32+smoothstep(.76,.91,abs(s)+a*.05)*.55;
        white += smoothstep(.81,1.1,foam+b*.56);
        gl_FragColor=vec4(mix(c,vec3(.84,1.,1.),min(white,.94)),1.);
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
    const h = (z < -14.8 ? 4.91 : z < -13.3 ? 2.45 : 1.04) + rand(i) * 0.69;
    if (z > -14.8 && Math.abs(u) < 2) continue;
    b.oval(u + 0.65, h - 1.6, z, 1.44, 1.68, 1.27, '#786859', MOSSY, 2, i);
  }
  for (let i = 0; i < (PLAIN ? 16 : 37); i++) {
    const x = 0.85 + (rand(i) * 2 - 1) * 1.9;
    b.oval(x, 0.81, -11.65 + rand(i + 24) * 0.5, 0.18, 0.14, 0.18, '#c7dee1', FOLIAGE + 0.84, 1);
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
  return {
    mesh,
    update(t: number) {
      mesh.position.set(1.46 + 0.16 * sin(t), 0.81 + 0.024 * cos(t * 3), -8.38 + 0.13 * sin(t + 0.4));
      mesh.rotation.y = -0.42 + 0.27 * cos(t * 1.34);
    },
  };
}

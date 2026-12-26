import * as THREE from 'three';
import { CANVAS, GLOW, PLASTER } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { LEVEL, SPRING } from './layout';
import { BLUE, BRASS, Batch, INK, PAPER, RED, TAU, TEAL, around, luck, sides, type Point } from './workshop';

/** A short wave breaks over the long one. The same water in the harbour and the bowls. */
export function water() {
  const b = new Batch();
  b.drum([0, -0.56, 0], 28, 0.18, BLUE, undefined, 28, 100);
  b.drum([0, LEVEL + 0.57, SPRING], 2.46, 0.06, BLUE, undefined, 2.46, 64);
  b.drum([0, LEVEL + 2.27, SPRING], 1.26, 0.06, BLUE, undefined, 1.26, 48);
  const m = new THREE.ShaderMaterial({
    uniforms: { t: WIND },
    vertexShader: `varying vec3 p;
      void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float t; varying vec3 p;
      void main(){
        vec2 u = p.xz * vec2(3.2,6.3);
        float a = sin(u.x+t+cos(u.y+t)) + sin(u.y-t*1.6+cos(u.x*.5+t));
        float w = sin(u.y*2.+t*2.+sin(u.x+a)) + cos(u.x*1.3-t+a);
        float r=length(p.xz - vec2(0.,p.y > 0. ? ${SPRING} : 0.));
        float foam = p.y < 0. ? max(r-27.4,15.5-p.z) : abs(r-(p.y<3.?1.85:1.));
        vec3 c=mix(vec3(.006,.22,.35),vec3(.01,.58,.54),.5+.2*a+.12*w);
        c+=vec3(.56,.82,1.) * (smoothstep(1.48,1.93,w)+smoothstep(1.5,2.,a));
        if(p.y > 0.) c+=.4*smoothstep(.15,.0,foam)*max(0.,w);
        else c+=.34*smoothstep(.22,.57,foam+.12*a)*max(0.,w);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(b.mesh('Water').geometry, m);
}

/** The harbour's patron whale, forever blowing a spout. */
export function fountain() {
  const b = new Batch();
  const drum = (r: number, y: number, h: number, c: string, top = r) => b.drum([0, LEVEL + y, 0], r, h, c, PLASTER, top, 48);
  drum(3.12, 0.06, 0.24, '#c7804e');
  drum(2.88, 0.25, 0.24, PAPER);
  drum(2.66, 0.43, 0.22, TEAL, 2.56);
  drum(2.62, 0.55, 0.055, BRASS);
  for (const [y, r] of [[0.66, 2.54], [2.28, 1.27]]) b.rim([0, LEVEL + y, 0], r, 0.135, PAPER, [Math.PI / 2, 0, 0], 56);
  drum(0.94, 1.12, 1.1, PAPER, 0.43);
  drum(0.59, 1.63, 0.16, BRASS);
  drum(0.6, 1.97, 0.58, BLUE, 1.35);
  drum(1.36, 2.16, 0.11, BRASS);
  drum(0.39, 2.49, 0.49, PAPER, 0.24);
  for (let i = 0; i < 32; i++) b.at([0, LEVEL, 0], i * TAU / 32, () => {
    b.box([0, 0.46, 2.62], [0.105, 0.105, 0.048], BRASS, undefined, [0, 0, 0.785]);
    if (i % 4) return;
    b.oval([0, 1.92, 0.97], [0.15, 0.15, 0.2], BRASS);
    for (let j = 0; j < 12; j++) b.pole(jet(j / 12), jet((j + 1) / 12), 0.058, '#69dcfa', GLOW);
  });
  b.at([0, LEVEL + 3.25, 0], -0.85, () => {
    b.oval([0, 0, 0], [0.73, 0.66, 1.12], '#1287b2', undefined, [0.15, 0, 0], 20);
    b.oval([0, -0.26, 0.18], [0.64, 0.44, 0.94], PAPER, undefined, [0.12, 0, 0], 16);
    b.oval([0, 0.32, -0.93], [0.32, 0.28, 0.62], BLUE, undefined, [0.62, 0, 0], 12);
    for (const s of sides) {
      b.oval([s * 0.29, 0.77, -1.32], [0.49, 0.12, 0.25], BLUE, undefined, [0, 0, 0.45 * s], 12);
      b.oval([s * 0.78, -0.24, -0.17], [0.49, 0.15, 0.3], '#1d719f', undefined, [0, 0, -0.43 * s], 12);
      b.oval([s * 0.47, 0.01, 0.82], [0.092, 0.131, 0.098], INK);
      b.oval([s * 0.5, 0.065, 0.896], [0.03, 0.03, 0.03], PAPER);
    }
  });
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5;
    for (let j = 0; j < 10; j++) {
      const flow = (t: number) => around(a, 0.79 * t, LEVEL + 3.84 + 3.55 * t - 2.4 * t * t);
      b.pole(flow(j / 10), flow((j + 1) / 10), 0.085 - j * 0.004, '#83e7ff', GLOW);
    }
  }
  return b.mesh('Whale fountain');
}
const jet = (t: number): Point => [0, 1.92 + 1.61 * t - 2.94 * t * t, 1 + t * 1.02];

export function spray() {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1), new THREE.MeshBasicMaterial({ color: '#b5f6ff' }), PLAIN ? 68 : 146);
  mesh.position.y = LEVEL;
  const m = new THREE.Object3D();
  mesh.frustumCulled = false;
  return { mesh, move(time: number) {
    for (let i = 0; i < mesh.count; i++) {
      const t = (time * 1.35 + luck(i)) % 1;
      const [, y, z] = jet(t);
      m.position.set(...(i < 25 ? around(i * TAU / 5, 0.8 + t * 0.55, 5 - 2.8 * t * t) : around(i * TAU / 8 + 0.08 * luck(i), z + 0.06, y + 0.072)));
      m.scale.set(0.037, 0.074, 0.037);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  } };
}

export function wheel() {
  const stand = new Batch(), wheel = new Batch(), radius = 7.7, n = 12;
  const root = new THREE.Group();
  root.position.set(0, LEVEL + 9.6, -19);
  for (const s of sides) for (const dz of sides) {
    stand.pole([s * 4.5, -10, dz * 1.6], [0, 0, dz * 0.9], 0.24, TEAL);
    stand.pole([s * 4.5, -10, dz * 1.6], [s * 0.5, 0, dz * 0.9], 0.09, BRASS);
  }
  for (const [r, w, c] of [[radius, 0.16, RED], [radius - 0.9, 0.095, PAPER], [radius * 0.47, 0.1, BRASS]] as const) wheel.rim([0, 0, 0], r, w, c, undefined, 72);
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, px = Math.sin(a) * radius, py = Math.cos(a) * radius;
    for (const s of sides) wheel.pole([px, py, 0], [s * Math.cos(a), -s * Math.sin(a), 0.5], 0.052, PAPER);
    for (let j = 0; j < 4; j++) {
      const u = a + (j + 0.5) * TAU / (4 * n);
      wheel.oval([Math.sin(u) * radius, Math.cos(u) * radius, 0.16], [0.105, 0.105, 0.105], '#ffe771', GLOW, undefined, 5);
    }
  }
  for (const [r, z, c] of [[1.52, 0.85, RED], [1.32, 1, PAPER], [1.19, 1.14, BRASS]] as const) wheel.drum([0, 0, z], r, 0.23, c, undefined, r, 32, [Math.PI / 2, 0, 0]);
  const turning = wheel.mesh('Wheel', false);
  root.add(stand.mesh('Trestles'), turning);
  const car = new Batch();
  car.drum([0, -1.17, 0], 0.65, 0.86, '#ffffff', CANVAS, 0.87, 8);
  car.drum([0, -0.7, 0], 0.91, 0.08, PAPER);
  for (const s of sides) car.pole([s * 0.68, -1, 0], [s * 0.68, 0.17, 0], 0.052, INK);
  car.drum([0, 0.17, 0], 1.04, 0.5, '#ffffff', CANVAS, 0.26, 8);
  const made = car.mesh('Gondola');
  const cars = new THREE.InstancedMesh(made.geometry, made.material, n);
  cars.frustumCulled = false;
  for (let i = 0; i < n; i++) cars.setColorAt(i, new THREE.Color([RED, BRASS, TEAL, '#e47883'][i % 4]));
  root.add(cars);
  const m = new THREE.Matrix4();
  return { root, move(time: number) {
    turning.rotation.z = -time * 0.087;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n - turning.rotation.z;
      cars.setMatrixAt(i, m.makeTranslation(Math.sin(a) * radius, Math.cos(a) * radius, 0.93));
    }
    cars.instanceMatrix.needsUpdate = true;
  } };
}

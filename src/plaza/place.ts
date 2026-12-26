/** One harbour for all the games. The sun and the clock belong to Plaza. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ball, rand } from '../render/kit';
import { PLAIN } from '../render/surface';
import { breathe } from '../render/warm';
import { SPRING } from './layout';
import { ferry, pier, tents } from './harbour';
import { grove, island, square, verge } from './garden';
import { midnight, temple, yard } from './gates';
import { fountain, spray, water, wheel } from './fair';

const { sin, cos } = Math;
const WHITE = '#fffefa';

/** Fat clouds round about and below, and a sky from deep to pale. */
export function clouds(): THREE.InstancedMesh {
  const puff = (seed: number) => Array.from({ length: 7 }, (_, i) => ball(1, PLAIN ? 6 : 8).scale(1 + rand(seed + i) * 0.8, 0.8 + rand(seed + i + 9) * 0.5, 0.9).translate((i - 3) * 1.05, 0.35 * sin(i * 0.9), rand(seed + i + 20) * 1.1));
  const mesh = new THREE.InstancedMesh(mergeGeometries(puff(3))!, new THREE.MeshStandardMaterial({ color: WHITE, roughness: 1, emissive: '#bfe4ff', emissiveIntensity: 0.35, fog: false }), PLAIN ? 14 : 32);
  const m = new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    const a = i * 2.4, low = i % 3 !== 0, r = low ? 30 + rand(i) * 55 : 58 + rand(i) * 40;
    m.position.set(sin(a) * r, low ? -6 - rand(i + 40) * 9 : 9 + rand(i + 40) * 24, cos(a) * r);
    m.rotation.y = rand(i + 70) * 6;
    m.scale.setScalar((low ? 2.4 : 1.7) * (0.8 + rand(i + 90)));
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}
export function heaven(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 way; void main() {
      float y = normalize(way).y;
      vec3 c = mix(vec3(0.42, 0.80, 0.95), vec3(0.035, 0.24, 0.80), smoothstep(-0.02, 0.62, y));
      c = mix(c, vec3(0.62, 0.89, 0.97), smoothstep(0.06, -0.35, y));
      gl_FragColor = vec4(c * 0.62, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}


export type Built = Awaited<ReturnType<typeof build>>;

/** Let the page draw and answer taps between jobs, including on the way to a match. */
export async function build() {
  const root = new THREE.Group();
  for (const make of [island, square, verge, grove, pier, tents, midnight, () => yard(true), () => yard(false)]) {
    root.add(make());
    await breathe();
  }
  const boat = ferry(), fair = wheel(), cloud = clouds();
  await breathe();
  const spout = spray(), spring = fountain(), sea = water();
  spring.position.z = spout.mesh.position.z = SPRING;
  await breathe();
  const hungry = temple();
  root.add(hungry.root, fair.root, spring, spout.mesh, boat, sea, cloud);
  return { root, totem: hungry.totem, fires: hungry.fires, move(time: number) {
    fair.move(time);
    spout.move(time);
    boat.position.y = Math.sin(time * 1.5) * 0.075;
    boat.rotation.z = Math.sin(time * 0.94) * 0.042;
    cloud.rotation.y = time * 0.004;
  } };
}

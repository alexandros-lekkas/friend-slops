/** The island's crab got here first. It copies every jump made at the top. */
import * as THREE from 'three';
import { makeBeast } from '../render/beasts';
import { Clay } from '../render/clay';
import { hide } from '../render/hide';
import { CANVAS } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { ROCKS } from './layout';

const summit = ROCKS[ROCKS.length - 1];
export function lookout() {
  const root = new THREE.Group(), rail = new Clay(415);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  const b = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  const g = makeBeast('crab', true, PLAIN);
  g.setAttribute('turnA', a).setAttribute('turnB', b);
  const crab = new THREE.InstancedMesh(g, hide, 1);
  crab.setMatrixAt(0, new THREE.Matrix4());
  crab.receiveShadow = true;
  const hat = new Clay(51);
  hat.lathe([0, 0.35, -0.07], [[0.15, 0], [0.008, 0.37]], 10, { pattern: CANVAS, color: '#cf3a2a' });
  hat.blob([0, 0.73, -0.07], [0.056, 0.056, 0.056], { color: '#ffe49a', fine: 5 });
  crab.add(hat.mesh());
  for (let i = 0; i <= 6; i++) {
    if (i === 3) continue;
    const turn = 1.76 + i * 0.48;
    const x = 1.96 * Math.sin(turn), z = 1.96 * Math.cos(turn);
    rail.tube([[x, -0.34, z], [x, 0.87, z]], 0.085, { color: '#795237' });
    rail.lathe([x, 0.63, z], [[0.09, 0], [0.14, 0.06], [0.09, 0.12]], 8);
    if (i && i !== 4) rail.rope([x, 0.69, z], [1.96 * Math.sin(turn - 0.48), 0.69, 1.96 * Math.cos(turn - 0.48)], 0.13);
  }
  root.add(rail.mesh(), crab);
  root.position.set(summit.x, summit.top, summit.z);
  return { root, move(time: number, jump: number) {
    const wave = Math.sin(time * 5), walk = Math.sin(time * 9);
    a.setXYZW(0, walk * 0.42, Math.max(wave, 0) * 0.42, Math.max(-wave, 0) * 0.42, 0.59 + wave * 0.57);
    b.setXYZW(0, 0.76 - wave * 0.45, 0.23 + walk * 0.23, wave * 0.08, 0);
    a.needsUpdate = b.needsUpdate = true;
    crab.position.set(1.05 + 0.37 * Math.sin(time * 1.5), 0.014 + Math.abs(walk) * 0.036 + jump, 0.19);
    crab.rotation.y = -0.53 + 0.3 * Math.sin(time * 1.5);
  } };
}

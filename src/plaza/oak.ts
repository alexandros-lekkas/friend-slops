/** Cross-cut logs in the clearing and a run from rock to root to the high bough. */
import * as THREE from 'three';
import { hanging, bundle, stem, mixed } from '../render/leaf';
import { LIVING, MOSSY, TRUNK, WOOD_Z, WORN } from '../render/patterns';
import { Bed, WOOD, type Point } from './garden-kit';
import { CLIMB, LOGS, BRIDGE, deck, soil } from './layout';

const { cos, sin } = Math;
const bark = '#62432c',
  end = '#bb8851',
  cord = '#ad8556';
export function timber() {
  const b = new Bed();
  for (const [x, z, yaw] of LOGS) {
    const y = soil(x, z);
    const at = (d: number, h: number): Point => [x + cos(yaw) * d, y + h, z - sin(yaw) * d];
    b.beam(at(-2.16, 0.21), at(2.16, 0.21), 0.36, bark, WOOD_Z, 0.34, 16);
    for (const s of [-1, 1]) {
      b.beam(at(s * 2.16, 0.21), at(s * 2.18, 0.21), 0.292, end, WORN, 0.283, 14);
      for (let i = 0; i < 4; i++)
        b.beam(at(s * (2.18 + i * 0.004), 0.2), at(s * (2.184 + i * 0.004), 0.2), 0.19 - i * 0.043, i % 2 ? end : '#875535', WORN, 0.19 - i * 0.043, 11);
    }
  }
  const parts: THREE.BufferGeometry[] = [];
  // Buttress roots reach past the last stump and bind the exposed steps to the bank.
  for(const side of [-1,1]){
    const path:Point[]=[[-9.26,6.47,-14.3],[-7.76+side*.88,3.8,-13.25],[-5.73+side,2.87,-11.91],[-4.67+side*.86,1.73,-9.6],[-4.4+side,1.04,-6.84],[-3.72+side*.96,.14,-5.54]];
    parts.push(stem(path,(t,a)=>(.83-.72*t)*(1+.12*sin(5*a+3*t)),(t,a)=>mixed('#36281c','#745234',.44+.25*cos(a*7+t*2)),{rows:23,sides:10}));
  }
  for (const [i, p] of CLIMB.entries()) {
    const { x, y, z, r, kind } = p,
      h = soil(x, z) - 0.25;
    if (kind === 'rock') {
      b.beam([x, h, z], [x, y - 0.18, z], r * 1.35, '#736a5b', MOSSY, r, 9);
      b.beam([x, y - 0.18, z], [x, y, z], r, '#79775c', MOSSY, r * 0.93, 9);
    } else if (kind === 'log' || kind === 'root') {
      b.beam([x, h, z], [x, y - 0.025, z], r * 1.16, bark, LIVING, r, 12);
      b.beam([x, y - 0.025, z], [x, y, z], r * 0.93, end, TRUNK, r * 0.92, 12);
      for(let j=0;j<3;j++){
        const d=y+.002*(j+1);
        b.beam([x,d-.002,z],[x,d,z],r*(.78-.13*j),j===1?'#bd9157':'#aa7b4c',TRUNK,r*(.78-.13*j),13);
      }
      for (let j = 0; j < 4; j++) {
        const a = j * 1.58;
        b.beam([x + sin(a) * r * 1.29, h, z + cos(a) * r * 1.29], [x+sin(a)*r*.8, y - 0.19, z+cos(a)*r*.8], 0.24, bark, LIVING, 0.12);
      }
    } else {
      for (let j = -4; j <= 4; j++) b.box(x + (r * j) / 4.5, y - 0.105, z, r * 0.217, 0.21, 2 * r * Math.sqrt(1 - (j / 4.7) ** 2), j % 2 ? WOOD : end, 3);
      for (const s of [-1, 1]) {
        const u = x + r * s * 0.58;
        b.box(u, y - 0.26, z, 0.14, 0.18, 1.7 * r, bark);
        b.beam([u - 0.28 * s, h, z - 0.15], [u, y - 0.3, z], 0.28, bark, LIVING, 0.13);
      }
      parts.push(hanging([x + r * 0.83, y, z], 1.5, i));
    }
  }
  // The ropes follow the dip of the deck. Separate ties at every third plank.
  const { x: middle, z, half, width } = BRIDGE;
  const n = 21,
    step = (half * 2) / n;
  for (let i = 0; i < n; i++) {
    const x = middle - half + (i + 0.5) * step;
    b.box(
      x,
      deck(x) - 0.073,
      z,
      step * 0.94,
      0.15,
      width + 0.08 * sin(i * 1.6),
      i % 3 ? end : WOOD,
      WORN,
      0,
      Math.atan((deck(x + step) - deck(x - step)) / (2 * step))
    );
  }
  for (const s of [-1, 1]) {
    const at = (i: number, h: number): Point => [middle - half + step * i, deck(middle - half + step * i) + h, z + s * width * 0.47];
    for (let i = 0; i < n; i += 3) {
      for (const h of [-0.18, 1.08]) b.beam(at(i, h), at(i + 3, h), 0.064, cord);
      b.beam(at(i, -0.18), at(i, 1.08), 0.035, cord);
    }
    for (const i of [0, n]) {
      b.beam(at(i, -0.54), at(i, 1.4), 0.15, bark, LIVING, 0.12, 9);
      for (const h of [-0.27, 1.07]) for (let k = -1; k <= 1; k++) b.beam(at(i, h + k * 0.08), at(i, h + k * 0.08 + 0.07), 0.19, cord);
    }
  }
  // Raking buttresses from each bank carry the bridge posts.
  for(const s of [-1,1]) {
    const x=middle+s*(half+.44);
    for(const k of [-1,1]) {
      b.beam([x+s*1.25,2.62,z+k*.62],[x,6.51,z+k*.62],.94,bark,LIVING,.37,9);
      parts.push(hanging([x+k*.47,6.53,z+.96],1.45+k*.33,k+5,'#35421b','#93a434',.24));
    }
  }
  const mesh = b.mesh();
  mesh.geometry = bundle([mesh.geometry, ...parts]);
  return mesh;
}

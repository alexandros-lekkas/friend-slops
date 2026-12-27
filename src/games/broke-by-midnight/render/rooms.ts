/** The circuit round the pit, the raised salon and the rooms off the public floor. */
import * as THREE from 'three';
import { Kit } from '../party/kit';
import { isOpen } from '../sim/evening';
import { BARRIERS, CUPS, gated, HALF_X, HALF_Z, LIARS, PIT, PUSHER, SALON, SHARK, TRACK, type Box } from '../sim/room';
import type { World } from '../sim/world';
import { BRASS, DEEP, HIDE, WALNUT } from './fittings';
import { moving, pipe } from './deco';

/** One continuous weave across three levels. Vertical risers are finished separately. */
export function floorPlan() {
  const x = [-HALF_X, -PIT.x, -SALON.x, SALON.x, PIT.x, HALF_X];
  const z = [-HALF_Z, SALON.front, PIT.north, PIT.south, HALF_Z];
  const p: number[] = [], uv: number[] = [];
  for (let i = 1; i < x.length; i++) for (let j = 1; j < z.length; j++) {
    const y = j === 1 && i === 3 ? SALON.y : j === 3 && i > 1 && i < 5 ? PIT.y : 0;
    for (const [a, b] of [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]]) {
      const px = x[i - 1 + a], pz = z[j - 1 + b];
      p.push(px, -pz, y);
      uv.push(0.5 + px / (2 * HALF_X), 0.5 - pz / (2 * HALF_Z));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

function rope(k: Kit, b: Box) {
  const width = Math.max(b.w, b.d);
  const n = Math.ceil(width / 2.45), span = width / n;
  k.from(b.x, 0, b.z, b.w > b.d ? 0 : Math.PI / 2);
  for (let i = 0; i <= n; i++) {
    const x = i * span - width / 2;
    k.turned('metal', BRASS, [[0.185, 0], [0.18, 0.042], [0.07, 0.1], [0.04, 0.18], [0.036, 0.84], [0.069, 0.87], [0.046, 0.91]], { x }, 8);
    k.ball('metal', BRASS, 0.094, { x, y: 0.96 }, 8);
    if (i < n) k.add('leather', 0xa21532, pipe([[x, 0.86, 0], [x + span / 2, 0.58, 0], [x + span, 0.86, 0]], 0.049, 8, 5));
  }
}

/** Sink the rope into the nosing when a room opens. No separate animation state on the wire. */
export class Gates {
  readonly root = new THREE.Group();
  private runs = gated.map(area => {
    const kit = new Kit();
    for (const b of BARRIERS[area]) rope(kit, b);
    const mesh = moving(kit);
    mesh.castShadow = false;
    this.root.add(mesh);
    return { mesh, area };
  });
  frame(dt: number, w?: World) {
    for (const { area, mesh } of this.runs) {
      const open = !w || isOpen(w, area);
      mesh.scale.y = open ? Math.max(0.001, mesh.scale.y - dt * 1.8) : 1;
      mesh.visible = mesh.scale.y > 0.001;
    }
  }
}

export function rooms(k: Kit): void {
  for (const b of BARRIERS.pit) {
    k.from(b.x, 0, b.z, b.w > b.d ? 0 : Math.PI / 2);
    k.box('wood', WALNUT, Math.max(b.w, b.d), 0.16, 0.08, { y: -0.08 }, 0);
    k.box('metal', BRASS, Math.max(b.w, b.d), 0.027, 0.11, { y: -0.005 }, 0);
  }
  k.from(0, 0, SALON.front);
  for (let i = 0; i < 3; i++) {
    const h = (3 - i) * 0.14;
    k.box('wood', DEEP, SALON.x * 2, h, 0.3, { y: h / 2, z: 0.12 + i * 0.28 }, 0);
    k.box('metal', BRASS, SALON.x * 2, 0.035, 0.075, { y: h - 0.015, z: 0.258 + i * 0.28 }, 0);
    k.box('felt', 0x174439, 3.2, h + 0.016, 0.3, { y: h / 2, z: 0.12 + i * 0.28 }, 0);
  }
  for (const side of [-1, 1]) {
    k.from(side * SALON.x, 0, -11.58);
    k.box('wood', DEEP, 0.17, 1.23, 6.85, { y: 0.615 }, 0);
    k.box('metal', BRASS, 0.22, 0.06, 6.85, { y: 1.26 }, 0);
    k.from(side * 6.7, 0, 14, Math.PI);
    k.box('wood', DEEP, 5.6, 1, 1.9, { y: 0.5 }, 0.09);
    k.box('wood', WALNUT, 5.72, 0.12, 2.02, { y: 1.04 }, 0.05);
    k.box('metal', BRASS, 5.74, 0.05, 2.04, { y: 0.96 }, 0);
    k.box('wood', WALNUT, 5.6, 0.18, 1.9, { y: 2.85 }, 0);
    for (let i = -10; i <= 10; i++) {
      if (side > 0 && Math.abs(i) > 2) k.tube('metal', BRASS, 0.025, 0.025, 1.73, { x: i * 0.25, y: 1.94, z: 0.76 }, 6);
      if (side < 0 && !(i % 2)) k.box('felt', [0x303447, HIDE, 0x754421, 0x123830][(10 + i) / 2 % 4], 0.38, 1.18, 0.47, { x: i * 0.24, y: 1.87, z: -0.25, rz: Math.sin(i) * 0.14 }, 0.13);
    }
    for (const x of [-2.68, 2.68]) k.tube('metal', BRASS, 0.07, 0.1, 1.7, { x, y: 1.94, z: 0.76 }, 10);
  }
  k.from(SHARK.x, 0, SHARK.z);
  for (const x of [-2.4, 2.4]) k.box('wood', DEEP, 0.23, 4.65, 2.6, { x, y: 2.32, z: -0.92 }, 0);
  k.box('wood', DEEP, 5, 1.5, 0.36, { y: 3.94, z: -0.1 }, 0);
  k.from();
  for (const [x, z, w, d] of [[12.65, -12.5, 0.24, 5.25], [16.45, -10, 3.1, 0.25], [12.85, -10, 0.5, 0.25], [12.65, -6.94, 0.24, 1.9], [15.35, -6.35, 5.3, 0.2]]) {
    k.box('matte', 0x655b54, w, 5.6, d, { x, z, y: 2.8 }, 0);
  }
  k.box('wood', 0x134039, 0.15, 2.85, 2.08, { x: 12.65, z: -8.97, y: 1.425 }, 0);
  k.box('wood', DEEP, 0.25, 2.75, 2.2, { x: 12.65, z: -8.97, y: 4.22 }, 0);
  k.box('matte', 0x273650, 5.2, 0.04, 5, { x: 15.3, z: -12.5 }, 0);
  k.box('glow', 0xff2369, 1.9, 0.12, 0.12, { x: CUPS.x, z: -14.6, y: 2.5, bright: 3 }, 0);
  k.from(-17.54, 0, TRACK.z, Math.PI / 2);
  for (let i = -2; i <= 2; i++) {
    k.box('wood', DEEP, 2.24, 1.44, 0.13, { x: i * 2.25, y: 2.63 }, 0);
    k.box('glow', 0x6bb2b4, 2.08, 1.24, 0.04, { x: i * 2.25, y: 2.63, z: 0.08, bright: 0.6 }, 0);
  }
  // Volumes for the games still being installed.
  k.from(PUSHER.x, 0, PUSHER.z).box('wood', DEEP, 3.2, 2.5, 1.8, { y: 1.25 }, 0.05);
  k.from(CUPS.x, 0, CUPS.z).box('wood', WALNUT, 2.2, 0.86, 1.3, { y: 0.43 }, 0.02);
  k.from(LIARS.x, SALON.y, LIARS.z).tube('wood', DEEP, 1.48, 1.48, 0.87, { y: 0.44 }, 36).tube('felt', 0x164838, 1.34, 1.34, 0.02, { y: 0.89 }, 32);
}

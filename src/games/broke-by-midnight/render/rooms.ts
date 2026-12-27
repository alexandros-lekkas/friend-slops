/** The circuit round the pit, the raised salon and the rooms off the public floor. */
import * as THREE from 'three';
import { Kit } from '../party/kit';
import { isOpen } from '../sim/evening';
import { BARRIERS, CUPS, gated, HALF_X, HALF_Z, PIT, PLACES, RAILS, SALON, SHARK, TRACK, type Box } from '../sim/room';
import type { World } from '../sim/world';
import { BRASS, DEEP, HIDE, panel, WALNUT } from './fittings';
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
    for (const b of BARRIERS[area]) {
      const across = b.w > b.d;
      // The fixed rails remain. Only the ropes across the openings retract.
      if (area !== 'pit') rope(kit, b);
      else rope(kit, { ...b, w: across ? b.w - 9.8 : b.w, d: across ? b.d : b.d - 5.32 });
    }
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

/** The two attendants' counters turn in to face the player as the doors open. */
function booth(k: Kit, side: number) {
  k.from(side * 3.78, 0, 12.88, -side * Math.PI / 2);
  k.box('wood', DEEP, 3.72, 0.96, 1.94, { y: 0.48 }, 0.06);
  for (const x of [-1.22, 0, 1.22]) panel(k, x, 0.54, 0.97, 1.1, 0.65);
  for (const y of [0.11, 0.93, 1.07, 2.82]) k.box('metal', BRASS, 3.86, 0.048, 2.02, { y }, 0);
  k.box('wood', WALNUT, 3.92, 0.12, 2.12, { y: 1.01 }, 0.035);
  k.box('wood', DEEP, 3.92, 0.23, 2.06, { y: 2.96 }, 0.04);
  k.box('wood', WALNUT, 3.7, 1.84, 0.18, { y: 1.95, z: -0.91 }, 0);
  k.box('glow', 0xffc97e, 3.64, 0.035, 0.086, { y: 2.83, z: 0.6, bright: 2 }, 0);
  for (let i = -5; i <= 5; i++) {
    const h = 0.68 - Math.abs(i) * 0.105;
    k.box('metal', BRASS, 0.09, h, 0.085, { x: i * 0.16, y: 3 + h / 2, z: 0.98, rz: -i * 0.085 }, 0);
  }
  for (const x of [-1.78, 1.78]) {
    k.turned('metal', BRASS, [[0.135, 1.05], [0.14, 1.17], [0.085, 1.25], [0.07, 2.67], [0.15, 2.74], [0.15, 2.85]], { x, z: 0.83 }, 10);
    k.box('wood', WALNUT, 0.12, 1.85, 1.74, { x, y: 1.94 }, 0);
    for (let i = 0; i < 7; i++) {
      const h = 0.87 + Math.sin(i / 6 * Math.PI) * 0.48;
      k.box('metal', BRASS, 0.05, h, 0.06, { x: x + Math.sign(x) * 0.069, y: 1.89, z: (i - 3) * 0.18 }, 0);
    }
  }
  if (side > 0) {
    for (let i = -10; i <= 10; i++) {
      const base = Math.abs(i) < 3 ? 1.56 + 0.24 * Math.sqrt(1 - (i / 3) ** 2) : 1.08;
      k.tube('metal', BRASS, 0.025, 0.026, 2.84 - base, { x: i * 0.16, y: (2.84 + base) / 2, z: 0.57 }, 6);
      if (i % 3 === 0) k.ball('metal', BRASS, 0.064, { x: i * 0.16, y: 2.56, z: 0.57 }, 7);
    }
    for (const y of [2.41, 2.66]) k.box('metal', BRASS, 3.54, 0.038, 0.042, { y, z: 0.57 }, 0);
    k.add('metal', BRASS, new THREE.TorusGeometry(0.454, 0.055, 6, 24, Math.PI), { y: 1.335, z: 0.57 });
    for (const x of [-0.454, 0.454]) k.tube('metal', BRASS, 0.055, 0.055, 0.28, { x, y: 1.2, z: 0.57 }, 8);
    for (let i = 0; i < 10; i++) {
      const h = 0.08 + i * 7 % 9 * 0.039;
      k.tube('metal', 0xf0af32, 0.103, 0.1, h, { x: (i % 5 - 2) * 0.225 + 0.8, z: i > 4 ? -0.31 : -0.08, y: 1.08 + h / 2 }, 12);
    }
    k.box('wood', 0x251916, 0.7, 0.42, 0.52, { x: -0.95, y: 1.29, z: -0.25 }, 0.075);
    for (let i = -2; i <= 2; i++) k.box('metal', BRASS, 0.082, 0.07, 0.14, { x: -0.95 + i * 0.12, y: 1.27, z: 0.05 }, 0);
  } else {
    k.tube('metal', BRASS, 0.028, 0.028, 3.45, { y: 2.57, z: -0.49, rz: Math.PI / 2 }, 8);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.443, ry = i * 0.13 - 0.56, coat = [0x27323d, 0x73162a, 0x79502c, 0x10342e][(i + 3) % 4];
      k.ring('metal', BRASS, 0.066, 0.014, { x, y: 2.54, z: -0.49, ry });
      k.box('felt', coat, 0.54, 1.21 - (i % 2) * 0.19, 0.32, { x, y: 1.81, z: -0.46, ry }, 0.145);
      k.box('felt', coat, 0.36, 0.18, 0.32, { x, y: 2.4, z: -0.46, ry }, 0.067);
      k.box('felt', coat, 0.19, 0.81, 0.22, { x: x + 0.17, y: 1.88, z: -0.27, ry, rz: 0.15 }, 0.08);
    }
    k.turned('felt', 0x4c271d, [[0, 0], [0.34, 0], [0.34, 0.045], [0.21, 0.05], [0.185, 0.255], [0, 0.26]], { x: 0.8, y: 1.08, z: 0.46 }, 16);
    k.tube('satin', 0x251a19, 0.211, 0.213, 0.067, { x: 0.8, y: 1.17, z: 0.46 }, 16);
  }
  const lamp = side * 1.48;
  k.turned('metal', BRASS, [[0.16, 1.08], [0.15, 1.12], [0.03, 1.19], [0.025, 1.68]], { x: lamp, z: 0.73 }, 10);
  k.tube('glow', 0xffbc6b, 0.16, 0.26, 0.34, { x: lamp, y: 1.62, z: 0.73, bright: 1.55 }, 12);
}

export function rooms(k: Kit): void {
  for (const b of BARRIERS.pit) {
    k.from(b.x, 0, b.z, b.w > b.d ? 0 : Math.PI / 2);
    k.box('wood', WALNUT, Math.max(b.w, b.d), -PIT.y, 0.08, { y: PIT.y / 2 }, 0);
    k.box('metal', BRASS, Math.max(b.w, b.d), 0.027, 0.11, { y: -0.005 }, 0);
  }
  for (const b of RAILS) {
    k.from(b.x, 0, b.z, b.w > b.d ? 0 : Math.PI / 2);
    const span = Math.max(b.w, b.d), count = Math.ceil(span / 1.75);
    for (let i = 0; i <= count; i++) {
      const x = span * (i / count - 0.5);
      k.turned('metal', BRASS, [[0.106, -0.02], [0.11, 0.09], [0.059, 0.14], [0.046, 0.52], [0.091, 0.58], [0.091, 0.69]], { x }, 8);
      k.ball('metal', BRASS, 0.096, { x, y: 0.72 }, 8);
      if (i !== count) k.add('leather', HIDE, pipe([[x, 0.61, 0], [x + span / (2 * count), 0.43, 0], [x + span / count, 0.61, 0]], 0.052, 6, 5));
    }
    k.box('wood', WALNUT, span, 0.14, 0.14, { y: 0.073 }, 0);
    k.box('metal', BRASS, span, 0.03, 0.165, { y: 0.16 }, 0);
  }
  for (const place of PLACES) if (place.area === 'salon') for (const seat of place.seats) {
    k.from(seat.x, SALON.y, seat.z, seat.yaw);
    k.box('leather', 0x64172a, 0.67, 0.69, 0.154, { y: 0.927, z: -0.308, rx: -0.1 }, 0.075);
    for (const x of [-0.25, 0.25]) k.tube('metal', BRASS, 0.023, 0.024, 0.65, { x, y: 0.74, z: -0.231, rx: -0.19 }, 7);
    for (const x of [-0.129, 0.129]) k.ball('metal', BRASS, 0.021, { x, y: 1.032, z: -0.395 }, 6);
    k.box('metal', BRASS, 0.5, 0.025, 0.046, { y: 1.27, z: -0.346 }, 0);
  }
  k.from(0, 0, SALON.front);
  for (let i = 0; i < 3; i++) {
    const h = (3 - i) * SALON.y / 3;
    k.box('wood', DEEP, SALON.x * 2, h, 0.3, { y: h / 2, z: 0.12 + i * 0.28 }, 0);
    k.box('metal', BRASS, SALON.x * 2, 0.035, 0.075, { y: h - 0.015, z: 0.258 + i * 0.28 }, 0);
    k.box('felt', 0x174439, 3.2, h + 0.016, 0.3, { y: h / 2, z: 0.12 + i * 0.28 }, 0);
  }
  for (const side of [-1, 1]) {
    k.from(side * SALON.x, 0, -11.58);
    k.box('wood', DEEP, 0.17, 1.23, 6.85, { y: 0.615 }, 0);
    k.box('metal', BRASS, 0.22, 0.06, 6.85, { y: 1.26 }, 0);
    booth(k, side);
    k.from(side * 6.85, 0, SALON.front + 0.3);
    k.turned('metal', BRASS, [[0.36, 0], [0.36, 0.18], [0.28, 0.24], [0.22, 0.64], [0.2, 4.65], [0.31, 4.83], [0.35, 4.97], [0.35, 5.34]], {}, 12);
    k.tube('wood', WALNUT, 0.24, 0.25, 4.15, { y: 2.63 }, 12);
    k.from(0, 0, SALON.front + 0.77);
    for (let i = 0; i < 3; i++) {
      const y = 3.29 + i * 0.14;
      k.box('metal', BRASS, 5.45 - i * 0.26, 0.056, 0.1, { x: side * 3.71, y, z: 0.078 }, 0);
    }
  }
  k.from(0, 0, SALON.front + 0.6);
  k.box('wood', DEEP, 13.78, 2.27, 0.22, { y: 4.46, z: -0.1 }, 0);
  for (let i = -2; i <= 2; i++) panel(k, i * 2.56, 4.45, 0.02, 2.32, 1.78, 0x17442e);
  for (let i = -2; i <= 2; i++) k.add('felt', HIDE, new THREE.TorusGeometry(1.38, 0.164, 6, 16, Math.PI), { x: i * 2.57, y: 3.54, z: 0.14, rz: Math.PI, sy: 0.31 });
  // The brass fan rising behind the salon, directly in line with the front door.
  k.from(0, SALON.y, -HALF_Z + 0.4);
  for (let i = -4; i <= 4; i++) {
    const h = 2.25 - Math.abs(i) * 0.21, tilt = i * Math.PI / 16;
    k.box('metal', BRASS, 0.079, h, 0.12, { x: Math.sin(tilt) * h / 2, y: 1.26 + Math.cos(tilt) * h / 2, rz: -tilt }, 0);
  }
  k.from(SHARK.x, 0, SHARK.z);
  for (const x of [-2.27, 2.27]) k.box('metal', BRASS, 0.09, 3.2, 0.06, { x, y: 1.61, z: 0.34 }, 0);
  for (let i = 0; i < 10; i++) k.box('wood', WALNUT, 4.55, 0.057, 0.17, { y: 3.46 - 0.113 * i, z: 0.24, rx: 0.28, rz: 0.014 }, 0);
  for (const x of [-1.77, 1.77]) k.tube('metal', BRASS, 0.012, 0.012, 1.25, { x, y: 2.84, z: 0.34 }, 5);
  for (const i of [-1, 1]) {
    const x = i * 1.95;
    k.box('wood', WALNUT, 0.89, 0.96, 0.79, { x, y: 0.48 }, 0.04);
    k.box('metal', BRASS, 0.9, 0.05, 0.84, { x, y: 0.94 }, 0);
  }
  k.turned('metal', BRASS, [[0.185, 0.968], [0.15, 1.02], [0.025, 1.09], [0.028, 1.51]], { x: 1.89 }, 10);
  k.box('satin', 0x145333, 0.72, 0.25, 0.38, { x: 1.89, y: 1.57, rx: -0.16 }, 0.108);
  k.box('glow', 0xffc777, 0.63, 0.043, 0.265, { x: 1.89, y: 1.457, rx: -0.16, bright: 1.86 }, 0);
  for (let i = 0; i < 5; i++) k.box('matte', i % 2 ? 0x9b805b : 0xe7d59e, 0.37, 0.075, 0.43, { x: -1.92, y: 1 + 0.078 * i, ry: 0.32 * Math.sin(i * 3.81) }, 0);

  for (const x of [-2.4, 2.4]) k.box('wood', DEEP, 0.23, 4.65, 2.6, { x, y: 2.32, z: -0.92 }, 0);
  k.box('wood', DEEP, 5, 1.5, 0.36, { y: 3.94, z: -0.1 }, 0);
  k.from();
  for (const [x, z, w, d] of [[12.65, -12.5, 0.24, 5.25], [16.62, -10, 2.76, 0.25], [12.73, -10, 0.26, 0.25], [12.65, -6.94, 0.24, 1.9], [15.35, -6.35, 5.3, 0.2]]) {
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
}

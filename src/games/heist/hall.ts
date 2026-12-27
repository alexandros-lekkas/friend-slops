import * as THREE from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { beamOn, displays, goose, lasers, type Hall } from './rules';

type Part = THREE.BufferGeometry;
const dark = '#282739', gold = '#d7a956';
const cube = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
  shape(box(w, h, d), c, undefined, { at: [x, y, z] });
const orb = (x: number, y: number, z: number, r: number, c: string) =>
  shape(ball(r, 12), c, undefined, { at: [x, y, z] });

/** A small brass bird is the shared prize. Its shape is also on the front gate. */
export function bird(): THREE.Mesh {
  return solid([
    orb(0, 0.85, 0, 0.56, '#e7b74b'),
    orb(0, 1.28, -0.37, 0.29, '#f1cf78'),
    orb(0, 1.50, -0.52, 0.23, '#edc66a'),
    orb(0, 1.45, -0.77, 0.12, '#c77a3f'),
    ...[-1, 1].flatMap(s => [
      orb(s * 0.44, 0.95, 0.08, 0.27, '#f4d27c'),
      orb(s * 0.13, 1.56, -0.72, 0.028, '#2f2631'),
      shape(tube(0.04, 0.04, 0.36), '#c58d42', undefined, { at: [s * 0.24, 0.30, 0.15] }),
    ]),
    orb(0, 1.05, 0.58, 0.23, '#c79749'),
  ]);
}

function jewel(x: number, z: number, i: number) {
  const color = ['#65e4e5', '#ed708b', '#d2aaff'][i % 3];
  const thing = solid([
    cube(0, 0.37, 0, 1.25, 0.74, 1.25, '#575363'),
    cube(0, 0.73, 0, 1.37, 0.10, 1.37, gold),
    cube(0, 0.83, 0, 1.15, 0.10, 1.15, '#e1d9ca'),
    shape(tube(0.15, 0.31, 0.47, 7), color, undefined, { at: [0, 1.14, 0] }),
    orb(0, 1.40, 0, 0.13, '#fff9df'),
    ...[-1, 1].flatMap(s => [-1, 1].map(t =>
      cube(s * 0.53, 1.21, t * 0.53, 0.045, 0.73, 0.045, '#d5c5a6'))),
    cube(0, 1.59, 0, 1.18, 0.06, 1.18, gold),
  ]);
  thing.position.set(x, 0, z);
  return thing;
}

function guard() {
  const group = new THREE.Group();
  group.add(solid([
    shape(tube(0.32, 0.48, 1.16, 10), '#363747', undefined, { at: [0, 0.63, 0] }),
    orb(0, 1.48, 0, 0.30, '#d6c5aa'),
    cube(0, 1.70, 0, 0.72, 0.13, 0.57, '#262b39'),
    cube(0, 1.56, 0.30, 0.77, 0.08, 0.25, '#242635'),
    ...[-1, 1].flatMap(s => [
      cube(s * 0.18, 0.18, 0, 0.19, 0.36, 0.24, '#222431'),
      cube(s * 0.43, 0.99, 0, 0.17, 0.75, 0.19, '#363747'),
    ]),
    orb(0.49, 0.72, 0.13, 0.13, '#ffe2a1'),
  ]));
  const lamp = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.2, 16),
    new THREE.MeshBasicMaterial({ color: '#f7d789', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(0.49, 0.72, 1.75);
  group.add(lamp);
  return group;
}

export function hall(scene: LitScene) {
  const parts: Part[] = [];
  // The floor is a worn marble grid with brass joints and a long red runner.
  for (let zi = 0; zi < 19; zi++) for (let xi = 0; xi < 14; xi++) {
    const x = (xi - 6.5) * 1.55, z = 6 - zi * 1.34;
    parts.push(cube(x, -0.12, z, 1.53, 0.18, 1.32,
      (xi + zi) % 2 ? '#777889' : '#aaa7aa'));
  }
  for (const x of [-10.85, 10.85]) {
    parts.push(cube(x, 3.2, -6, 0.32, 6.4, 26, dark));
    parts.push(cube(x - Math.sign(x) * 0.11, 0.23, -6, 0.27, 0.46, 26, gold));
    for (const z of [-16, -11, -6, -1, 4]) {
      parts.push(cube(x - Math.sign(x) * 0.55, 2.9, z, 0.68, 5.8, 0.74, '#c8bcb2'));
      parts.push(cube(x - Math.sign(x) * 0.55, 5.80, z, 1.04, 0.3, 1.05, gold));
      parts.push(cube(x - Math.sign(x) * 0.55, 0.28, z, 1.04, 0.55, 1.05, '#776f77'));
    }
    for (const z of [-13.5, -8.5, -3.5, 1.5]) {
      // Painted panels recede between the columns.
      parts.push(cube(x - Math.sign(x) * 0.21, 3.15, z, 0.09, 2.9, 2.5, gold));
      parts.push(cube(x - Math.sign(x) * 0.27, 3.15, z, 0.09, 2.54, 2.2, '#504259'));
      parts.push(cube(x - Math.sign(x) * 0.33, 2.70, z - 0.2, 0.09, 0.58, 1.75, '#355268'));
      parts.push(cube(x - Math.sign(x) * 0.34, 3.55, z + 0.38, 0.09, 0.68, 0.8, '#c89177'));
      parts.push(cube(x - Math.sign(x) * 0.34, 3.05, z + 0.70, 0.09, 1.1, 0.15, '#312c39'));
    }
  }
  parts.push(cube(0, 6.35, -6, 22, 0.32, 26, '#343747'));
  parts.push(cube(0, 0.06, -6, 3.35, 0.025, 24, '#744750'));
  for (const x of [-1.8, 1.8]) parts.push(cube(x, 0.08, -6, 0.10, 0.04, 24, gold));
  for (const z of [-16, -11, -6, -1, 4]) {
    parts.push(cube(0, 6.08, z, 21.6, 0.24, 0.42, '#a79b9a'));
    parts.push(cube(0, 5.93, z, 21.6, 0.08, 0.12, gold));
  }
  parts.push(cube(0, 3.1, -19.0, 22, 6.2, 0.32, dark));
  parts.push(cube(0, 3.2, -18.7, 4.8, 4.5, 0.1, gold));
  parts.push(cube(0, 3.2, -18.6, 4.3, 4.1, 0.1, '#344658'));
  parts.push(orb(0, 3.2, -18.48, 1.3, '#e4b55c'));
  // Squeaky wooden strips along both side aisles.
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
    parts.push(cube(s * 8.35, 0.035, 5.5 - i, 3.0, 0.045, 0.91,
      i % 2 ? '#756058' : '#8c705e'));
    parts.push(cube(s * 8.35, 0.064, 5.05 - i, 2.9, 0.01, 0.03, '#46383c'));
  }
  // Door frame and brass exit marker. The gap stays walkable.
  for (const x of [-2.35, 2.35]) parts.push(cube(x, 2.5, 6.05, 0.42, 5.0, 0.50, '#c6b6a5'));
  parts.push(cube(0, 5.03, 6.05, 5.1, 0.38, 0.55, gold));
  parts.push(cube(0, 4.55, 6.04, 4.2, 0.12, 0.27, '#6adebc'));
  scene.add(solid(parts, surface));

  scene.lights.forEach((light, i) => {
    light.color.set(i % 2 ? '#8fbbff' : '#fbc991');
    light.intensity = i % 2 ? 16 : 28;
    light.position.set(i % 2 ? 7 : -7, 4.7, 4 - i * 5.5);
  });
  const jewels = displays.map((p, i) => { const v = jewel(p.x, p.z, i); scene.add(v); return v; });
  const prize = bird();
  prize.scale.setScalar(1.22);
  prize.position.set(goose.x, 0.9, goose.z);
  const pedestal = solid([
    cube(0, 0.42, 0, 2.4, 0.84, 2.4, '#5f5962'),
    cube(0, 0.89, 0, 2.55, 0.12, 2.55, gold),
  ]);
  pedestal.position.set(goose.x, 0, goose.z);
  scene.add(prize, pedestal);
  const shutter = solid([
    cube(0, 2.2, 0, 4.6, 4.4, 0.12, '#4d505c'),
    ...Array.from({ length: 11 }, (_, i) => cube(0, 0.2 + i * 0.4, 0.09, 4.6, 0.035, 0.05, gold)),
  ], surface);
  shutter.position.set(0, 5.2, 5.98);
  scene.add(shutter);
  const beams = lasers.map(z => {
    const b = solid([
      cube(0, 0.77, 0, 12, 0.045, 0.045, '#ff3d61'),
      ...[-1, 1].map(s => orb(s * 6, 0.77, 0, 0.17, '#ff7a85')),
    ]);
    b.position.z = z;
    scene.add(b);
    return b;
  });
  const guards = [guard(), guard()];
  guards.forEach(g => scene.add(g));
  return ({ clock, state, players }: Hall) => {
    jewels.forEach((j, i) => { j.visible = clock >= state.refill[i]; });
    prize.visible = clock >= state.returned;
    const [a, b] = state.lift.map(id => players[id]);
    prize.position.set(b ? (a.x + b.x) / 2 : goose.x, b ? 0.8 + Math.max(a.y, b.y) : 0.9,
      b ? (a.z + b.z) / 2 : goose.z);
    prize.scale.setScalar(b ? 0.65 : 1.22);
    shutter.position.y = clock >= 90 ? 0 : 5.2;
    beams.forEach((b, i) => { b.visible = beamOn(clock, i); });
    guards.forEach((g, i) => {
      g.position.set(state.guards[i].x, 0, state.guards[i].z);
      g.rotation.y = state.guards[i].yaw;
      g.children[1].visible = !state.guards[i].asleep;
    });
  };
}

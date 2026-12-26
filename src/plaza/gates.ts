/** The doors are seen first from the pier, then from the square. Only one is awake. */
import * as THREE from 'three';
import { BRICKS, CANVAS, GLOW, MOSSY, PLASTER, STONE, WOOD_X } from '../render/patterns';
import { surface } from '../render/kit';
import { fern, palm } from '../render/plants';
import { makeTotem } from '../render/models';
import { PLAIN } from '../render/surface';
import { GATES, LEVEL, RADIUS, along, type Gate } from './layout';
import { BLUE, Batch, INK, PAPER, RED, TAU, TEAL, WOOD, luck, sides, type Point } from './workshop';
import { gull } from './harbour';

const upright: Point = [Math.PI / 2, 0, 0];
function site(g: Gate) {
  const root = new THREE.Group(), [x, z] = along(g.turn, 20);
  root.position.set(x, LEVEL, z);
  root.rotation.y = -g.turn;
  return root;
}

export function temple() {
  const root = site(GATES[0]), totem = makeTotem(), b = new Batch();
  totem.root.scale.setScalar(7);
  totem.root.position.set(0, -1.6, 20 - RADIUS - 2.6);
  root.add(totem.root);
  b.drum([0, -0.75, -3.1], 6.8, 1.48, '#608a38', MOSSY, 8, 32);
  b.drum([0, -3.92, -3.1], 3, 5, '#855336', STONE, 6.8, 24);
  const fires = [];
  for (const s of sides) {
    for (let j = 0; j < 17; j++) {
      const z = 7 - j * 0.7, h = 0.35 + luck(j * s) * (j / 6);
      b.rock([s * (3 + j * 0.23), h * 0.29, z], [1 + j * 0.077, h, 1.14], '#766950', STONE, [0.2, j, 0]);
      b.rock([s * (3 + j * 0.23), h * 1.09, z], [0.81 + j * 0.04, 0.32, 1], '#61962f', MOSSY, [0, j, 0]);
    }
    const a = 3 * s;
    b.drum([a, 0.82, 4], 0.21, 2.23, '#69382a', WOOD_X, 0.14);
    for (const y of [0.38, 1.32, 1.67]) b.drum([a, y, 4], 0.25, 0.14, '#d7a24e');
    b.drum([a, 1.96, 4], 0.21, 0.55, INK, undefined, 0.45);
    b.drum([a, 2.23, 4], 0.46, 0.09, '#ff7825', GLOW);
    const [x, z] = along(GATES[0].turn, 16, a);
    fires.push({ x, z, y: LEVEL + 2.19, size: 1.14 });
  }
  for (let i = 0; i < 10; i++) b.box([0, -0.066, 0.47 + i * 0.8], [3.7 - luck(i) * 0.26, 0.18, 0.755], '#9c8866', STONE, [0, (luck(i) - 0.5) * 0.024, 0]);
  root.add(b.mesh('Jungle'));
  for (const tall of [true, false]) {
    const n = tall ? 8 : 26;
    const mesh = new THREE.InstancedMesh(tall ? palm(true) : fern(PLAIN), surface, n);
    const m = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      m.position.set(side * (tall ? 5.3 + luck(i) : 2.4 + luck(i) * 1.7), tall ? 0 : 0.3, (tall ? 3 : 10) - Math.floor(i / 2) * (tall ? 3 : 0.9));
      m.rotation.y = 1.4 * i;
      m.scale.setScalar((0.8 + luck(i + 11) * 0.6) * (tall ? 1.18 : 1));
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    }
    mesh.receiveShadow = true;
    mesh.castShadow = tall && !PLAIN;
    root.add(mesh);
  }
  const map = new THREE.TextureLoader().load('/art/logo.webp');
  map.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(8, 3.47), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, fog: false }));
  logo.position.set(0, 8.53, -1.65);
  logo.name = 'logo';
  root.add(logo);
  return { root, totem, fires };
}

/** Ten vaults in the wings. Both hands ticked their last at midnight. */
export function midnight() {
  const root = site(GATES[1]), b = new Batch();
  const gold = '#c29556', night = '#202044', wine = '#8e2841';
  b.box([0, 1.12, -0.6], [12, 6.8, 3.6], night, BRICKS);
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const x = s * (1.72 + i * 0.58), h = 10.1 - i * 1.34;
      b.box([x, h / 2, -0.38], [0.59, h, 3.32], night, PLASTER);
      b.box([x, h / 2, 1.32], [0.11, h, 0.08], gold);
      b.box([x, h, -0.25], [0.6, 0.26, 3.24], gold);
    }
    for (let j = 0; j < 5; j++) {
      const x = s * (3.4 + j * 0.52), h = 5.66 - j * 0.28;
      b.box([x, 2.2, 1.43], [0.48, 4.3, 0.49], '#373559', PLASTER);
      b.box([x, h, 0.21], [0.55, 0.25, 2.68], gold);
      for (let k = 0; k < 4; k++) b.box([x, 0.74 + k * 0.7, 1.7], [0.28, 0.51, 0.12], k % 2 ? night : '#705075');
      b.drum([x, 3.85, 1.76], 0.234, 0.14, gold, undefined, 0.234, 12, upright);
      b.drum([x, 3.85, 1.85], 0.186, 0.1, INK, undefined, 0.186, 12, upright);
      for (const a of [0, 1.57]) b.box([x, 3.85, 1.93], [0.29, 0.05, 0.08], gold, undefined, [0, 0, a]);
    }
    for (let i = 0; i < 3; i++) b.drum([s * 2, 0.59, 2.63 + i * 1.23], 0.093, 1.45, gold);
  }
  b.box([0, 4.62, -0.56], [4.1, 10.99, 3.78], night);
  b.box([0, 2.14, 1.43], [4.52, 4.18, 0.26], wine, CANVAS);
  for (const [y, r] of [[2.27, 1.91], [7.89, 2.23]]) {
    b.drum([0, y, 1.74], r, 0.31, y < 5 ? INK : night, undefined, r, 36, upright);
    b.rim([0, y, 1.94], r, 0.14, gold, undefined, 48);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      b.box([Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82, 1.97], [0.11, 0.37, 0.12], PAPER, undefined, [0, 0, -a]);
    }
  }
  b.box([0, 8.73, 2.16], [0.11, 1.84, 0.08], PAPER);
  b.oval([0, 7.89, 2.19], [0.22, 0.22, 0.1], gold);
  b.rim([0, 2.39, 2.14], 0.63, 0.14, gold);
  b.box([0, 1.89, 2.28], [1.71, 1.19, 0.36], gold);
  b.oval([0, 2, 2.49], [0.18, 0.19, 0.11], night);
  b.box([0, 1.83, 2.5], [0.18, 0.39, 0.07], night);
  b.box([0, 0.027, 3.55], [3, 0.05, 4.1], wine, CANVAS);
  root.add(b.mesh('Midnight'));
  return root;
}

export function yard(east: boolean) {
  const root = site(GATES[east ? 2 : 3]), b = new Batch();
  const paint = east ? '#c2762e' : '#497876';
  b.box([0, -0.61, 0], [11, 1.2, 6], WOOD, WOOD_X);
  for (let i = -10; i <= 10; i++) b.box([0.49 * i, 0.98, 1.37], [0.469, 1.89 + 0.34 * luck(i), 0.18], i % 3 ? '#ad7951' : '#cd9560', WOOD_X);
  for (const y of [0.34, 1.58]) b.box([0, y, 1.49], [10.4, 0.17, 0.14], WOOD, WOOD_X);
  for (const s of sides) {
    const x = s * 3;
    for (const dx of [-1, 1]) b.box([x + dx, 3.34, 0.3], [0.18, 7.64, 0.18], INK);
    for (let j = 0; j < (east ? 3 : 2); j++) {
      b.box([x, 2.2 + j * 2, 0.4], [2.83, 0.15, 1.59], paint, WOOD_X);
      b.pole([x - 1, 0.2 + j * 2, 0.46], [x + 1, 2.2 + j * 2, 0.46], 0.09, INK);
    }
    b.box([s * 1.04, 1.12, 1.7], [0.19, 2.24, 0.16], INK);
    for (const y of [0.86, 1.6]) {
      b.box([0, y, 1.84], [3.94, 0.35, 0.125], PAPER);
      for (let i = -3; i <= 3; i++) b.box([i * 0.51, y, 1.92], [0.26, 0.39, 0.04], RED, undefined, [0, 0, -0.46]);
    }
  }
  if (east) {
    b.box([-3, 4.68, -1], [1.3, 9.4, 1.3], paint);
    b.box([0, 9.49, -1], [11, 0.89, 0.8], paint);
    b.box([-3, 8.1, -0.24], [2.07, 1.71, 1.67], '#486574');
    for (const s of sides) b.pole([3 + s * 0.3, 9.2, -0.92], [3, 5.8, 0.48], 0.04, INK);
    b.rim([3, 5.51, 0.48], 0.25, 0.06, INK);
  } else {
    for (let j = 0; j < 5; j++) b.box([0, 1 + j * 1.1, -0.67], [7 - j * 0.36, 1.08, 2.8], j % 2 ? TEAL : BLUE, BRICKS);
    for (const s of sides) b.box([s * 1.8, 6.3, 0], [5.06, 0.38, 3.85], WOOD, WOOD_X, [0, 0, -s * 0.59]);
    b.at([0.8, 2, 1.4], 0, () => gull(b), 1.5);
  }
  root.add(b.mesh(east ? 'Crane' : 'Builders'));
  return root;
}

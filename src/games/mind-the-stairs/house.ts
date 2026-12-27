import { Color, Group, InstancedMesh, MeshStandardMaterial, BoxGeometry, Object3D, CylinderGeometry, Mesh, Matrix4 } from 'three';
import { DOORS, height, JAMBS, OPENING, PROPS, VAN, WALLS } from './course';
import type { Cut } from './woodwork';

const wood = '#825b40', trim = '#604539', plaster = '#c4b090', teal = '#547b70';
const tile = ['#8e7558', '#a79070', '#958162', '#aa8c66'];

function batchBoxes(root: Group) {
  const boxes: Mesh<BoxGeometry, MeshStandardMaterial>[] = [];
  root.updateMatrixWorld(true);
  root.traverse((part) => {
    if (part instanceof Mesh && !(part instanceof InstancedMesh) && part.geometry instanceof BoxGeometry) boxes.push(part);
  });
  if (!boxes.length) return;
  const batch = new InstancedMesh(boxes[0].geometry, new MeshStandardMaterial({ roughness: 0.88 }), boxes.length);
  const inverse = root.matrixWorld.clone().invert(), matrix = new Matrix4();
  boxes.forEach((box, i) => {
    batch.setMatrixAt(i, matrix.multiplyMatrices(inverse, box.matrixWorld));
    batch.setColorAt(i, box.material.color);
    box.removeFromParent();
  });
  batch.castShadow = batch.receiveShadow = true;
  root.add(batch);
}

function floors(root: Group, cut: Cut) {
  const blocks: { x: number; y: number; z: number; w: number; d: number; tint: number }[] = [];
  const run = (x: number, from: number, to: number, steps: number) => {
    const d = (to - from) / steps;
    for (let i = 0; i < steps; i++) {
      const z = from + (i + 0.5) * d, y = height(x, z);
      for (let j = 0; j < 11; j++) blocks.push({ x: x - 2 + (j + 0.5) * 4 / 11, y, z, w: 4 / 11, d, tint: (i * 11 + j * 7) % 4 });
      cut(root, trim, x, y - 0.3, z, 4.06, 0.46, d + 0.012);
    }
  };
  run(0, -5.44, -0.66, 17);
  run(0, -0.66, 2.25, 7);
  run(6, -6, -1, 17);
  const landing = (x: number, z: number, w: number, d: number, nx: number, nz: number) => {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const px = x + (i + 0.5) * w / nx, pz = z + (j + 0.5) * d / nz;
      blocks.push({ x: px, z: pz, y: height(px, pz), w: w / nx, d: d / nz, tint: (i * 7 + j * 13 + Math.floor(i * j / 2)) % 4 });
    }
    cut(root, trim, x + w / 2, height(x + w / 2, z + d / 2) - 0.32, z + d / 2, w, 0.48, d);
  };
  landing(-2, -10.1, 10.12, 4.66, 28, 12);
  landing(4, -1, 10, 4.07, 25, 10);
  landing(10, -9, 4, 8, 11, 20);
  const boards = new InstancedMesh(new BoxGeometry(), new MeshStandardMaterial({ roughness: 0.92 }), blocks.length);
  const dummy = new Object3D();
  blocks.forEach(({ x, y, z, w, d, tint }, i) => {
    dummy.position.set(x, y - 0.067, z);
    dummy.scale.set(w - 0.013, 0.12, d - 0.014);
    dummy.updateMatrix();
    boards.setMatrixAt(i, dummy.matrix);
    boards.setColorAt(i, new Color(tile[tint]));
  });
  boards.receiveShadow = true;
  root.add(boards);
}

function walls(root: Group, cut: Cut) {
  WALLS.forEach(({ x, z, w, d }, id) => {
    const along = w > d, span = along ? w : d;
    const sections = Math.ceil(span / 0.73);
    for (let i = 0; i < sections; i++) {
      const offset = ((i + 0.5) / sections - 0.5) * span;
      const px = x + (along ? offset : 0), pz = z + (along ? 0 : offset);
      const y = height(px, pz);
      const tall = id === 0 || id === 2 || id === 3 || id === 8;
      const h = tall ? 1.95 : 0.52;
      cut(root, tall ? plaster : teal, px, y + h / 2 - 0.12, pz, along ? span / sections + 0.01 : w, h, along ? d : span / sections + 0.01);
      cut(root, teal, px, y + 0.25, pz, along ? span / sections : w + 0.025, 0.51, along ? d + 0.025 : span / sections);
      cut(root, trim, px, y + h - 0.10, pz, along ? span / sections : w + 0.10, 0.07, along ? d + 0.10 : span / sections);
    }
  });

  for (const { x, z, y, w, d } of JAMBS) {
    cut(root, plaster, x, y + 1.05, z, w, 2.23, d);
    cut(root, teal, x, y + 0.26, z, w + 0.023, 0.63, d + 0.023);
  }
  for (const { x, z, across } of DOORS) {
    const frame = new Group();
    frame.position.set(x, height(x, z), z);
    if (!across) frame.rotation.y = Math.PI / 2;
    root.add(frame);
    for (const side of [-1, 1]) {
      cut(frame, trim, side * (OPENING / 2 + 0.06), 1.09, 0, 0.15, 2.26, 0.37, 0.025);
      cut(frame, wood, side * (OPENING / 2 + 0.081), 1.09, 0.192, 0.11, 2.22, 0.043);
    }
    cut(frame, trim, 0, 2.24, 0, OPENING + 0.4, 0.18, 0.41, 0.03);
    cut(frame, '#9e794f', 0, 2.34, 0, OPENING + 0.5, 0.065, 0.46, 0.022);
    cut(frame, '#9e794f', 0, 0.015, 0, OPENING, 0.045, 0.26);
    cut(frame, '#bd8e55', 0, 2.25, 0.23, 0.27, 0.095, 0.047, 0.012);
  }

  for (const z of [0.95, -0.78, -4.4, -6.14]) {
    const x = -1.875, y = height(x, z) + 1.2, tint = z < -2 ? '#9e7951' : '#7e9b8e';
    cut(root, trim, x, y, z, 0.10, 0.48, 0.60, 0.025);
    cut(root, '#e1cba2', x + 0.055, y, z, 0.018, 0.39, 0.49);
    cut(root, tint, x + 0.067, y, z, 0.018, 0.28, 0.35);
    cut(root, '#d6af78', x + 0.079, y + 0.03, z - 0.06, 0.014, 0.075, 0.075, 0.026);
  }
  for (const x of [0.4, 1.8, 4.4, 6.1]) {
    const z = -9.97, y = -1.34;
    cut(root, trim, x, y, z, 0.94, 1.19, 0.12);
    cut(root, '#90aeb0', x, y, z + 0.075, 0.81, 1.06, 0.065);
    cut(root, '#d8c5a0', x, y, z + 0.12, 0.051, 1.07, 0.038);
    cut(root, '#d8c5a0', x, y + 0.02, z + 0.12, 0.84, 0.05, 0.038);
  }
}

function town(root: Group, cut: Cut) {
  cut(root, '#565b57', 5, -5.96, -9, 57, 0.6, 45);
  cut(root, '#b0a392', 6, -5.64, -8.75, 22, 0.27, 2.5);
  cut(root, '#9e967e', 4, -5.65, 2.68, 26, 0.27, 0.64);
  for (let i = 0; i < 34; i++) {
    const x = (i - 7) * 0.78;
    cut(root, '#938b79', x, -5.48, -10.02, 0.75, 0.08, 0.22);
    for (let row = 0; row < 3; row++) {
      const tint = ['#aaa08a', '#b8ab93', '#a69a87'][(i * 7 + row + Math.floor(i / 3)) % 3];
      cut(root, tint, x + (row % 2) * 0.39, -5.493, -9.56 + row * 0.55, 0.752, 0.025, 0.526);
    }
    if (i % 3 === 0) cut(root, '#a99971', x, -5.649, -15.6, 0.91, 0.025, 0.096);
  }
  const faces = ['#ad8469', '#9da29a', '#b39b79', '#8b9485'];
  for (let i = 0; i < 10; i++) {
    const side = i < 6, x = side ? (i - 1.55) * 5.1 : -5.7 - (i % 2) * 0.35;
    const z = side ? -21.0 - (i % 2) * 0.55 : 1.8 - (i - 6) * 4.5;
    const h = 7.8 + (i % 3) * 1.1, y = -5.65 + h / 2;
    const b = new Group();
    b.position.set(x, y, z);
    if (!side) b.rotation.y = Math.PI / 2;
    root.add(b);
    cut(b, faces[i % 4], 0, 0, 0, 4.76, h, 2.4);
    for (let row = 0; row < 3; row++) for (const j of [-1.27, 0, 1.27]) {
      const py = h * (row / 4.2 - 0.28);
      cut(b, '#e0c6a4', j, py, 1.25, 0.78, 1.15, 0.12);
      cut(b, '#60787b', j, py, 1.33, 0.65, 1.01, 0.07);
      cut(b, '#b1a38d', j, py, 1.38, 0.66, 0.045, 0.036);
      cut(b, '#baaa93', j, py - 0.62, 1.31, 0.91, 0.10, 0.26);
      if ((i * 7 + row + Math.round(j)) % 4 === 0) {
        cut(b, '#795a43', j, py - 0.52, 1.47, 0.68, 0.13, 0.29);
        for (let leaf = 0; leaf < 5; leaf++) {
          const dx = (leaf - 2) * 0.12, rise = 0.12 + ((i + row + leaf * 3) % 4) * 0.037;
          cut(b, leaf % 2 ? '#708165' : '#59715c', j + dx, py - 0.46 + rise / 2, 1.49, 0.15, rise, 0.16).rotation.z = dx * 1.5;
        }
      }
    }
    cut(b, '#675a4a', -0.98, -h / 2 + 1.02, 1.25, 0.92, 2.03, 0.19);
    cut(b, i % 2 ? '#576c61' : '#86634e', -0.98, -h / 2 + 0.99, 1.36, 0.74, 1.93, 0.09);
    cut(b, '#6a6055', 0, h / 2, 0, 5.03, 0.19, 2.62);
    cut(b, '#816653', 0, h / 2 + 0.37, 0, 4.65, 0.78, 1.88);
    cut(b, '#6b6253', (i % 3 - 1) * 1.3, h / 2 + 0.78, -0.5, 0.36, 1.10, 0.48);
  }
}

function van(root: Group, cut: Cut) {
  const group = new Group(), green = '#42736e', cream = '#d9c79e', rubber = '#343733';
  group.position.set(VAN.x, -5.59, VAN.z - 0.65);
  root.add(group);
  cut(group, green, 0, 0.26, 0, 2.8, 0.34, 4.8, 0.13);
  cut(group, cream, 0, 0.50, 0.09, 2.61, 0.15, 3.21, 0.035);
  cut(group, green, 0, 1.01, -1.78, 2.68, 1.27, 1.21, 0.14);
  cut(group, '#415f64', 0, 1.38, -2.39, 2.29, 0.54, 0.06, 0.029);
  for (const x of [-1.31, 1.31]) {
    cut(group, green, x, 1.18, -0.12, 0.15, 1.53, 3.18, 0.045);
    cut(group, cream, x * 1.05, 1.14, -0.14, 0.035, 0.33, 2.93);
    cut(group, '#a6634f', x, 0.58, 1.51, 0.16, 0.18, 0.08, 0.019);
    for (const z of [-1.55, 0.88]) {
      const tyre = new Mesh(new CylinderGeometry(0.43, 0.43, 0.24, 16), new MeshStandardMaterial({ color: rubber }));
      tyre.rotation.z = Math.PI / 2;
      tyre.position.set(x, 0.43, z);
      group.add(tyre);
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.36;
    cut(group, i % 2 ? '#b29b72' : '#a38b65', x, 0.38, 2.18, 0.31, 0.13, 1.47).rotation.x = 0.24;
  }
}

export function house(cut: Cut) {
  const root = new Group();
  for (const build of [town, floors, walls]) {
    const section = new Group();
    build(section, cut);
    batchBoxes(section);
    root.add(section);
  }
  van(root, cut);
  const props = PROPS.map(({ x, z }, i) => {
    const intact = new Group(), shards = new Group(), y = height(x, z);
    cut(intact, wood, x, y + 0.38, z, 0.45, 0.12, 0.43, 0.021);
    for (const a of [-0.16, 0.16]) for (const b of [-0.14, 0.14]) cut(intact, trim, x + a, y + 0.17, z + b, 0.08, 0.36, 0.08);
    const clay = ['#c17b5c', '#789e97', '#dfbd79'][i % 3];
    const pot = new Mesh(new CylinderGeometry(0.12, 0.20, 0.35, 10), new MeshStandardMaterial({ color: clay, roughness: 0.71 }));
    pot.position.set(x, y + 0.62, z);
    pot.castShadow = true;
    intact.add(pot);
    cut(intact, clay, x, y + 0.805, z, 0.27, 0.063, 0.24, 0.027);
    cut(intact, trim, x, y + 0.841, z, 0.15, 0.009, 0.13, 0.004);
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4, r = 0.15 + j * 0.046;
      cut(shards, j % 3 ? clay : wood, x + Math.cos(a) * r, y + 0.037, z + Math.sin(a) * r, 0.12, 0.065, 0.075).rotation.set(a, a / 2, 0.3);
    }
    shards.visible = false;
    root.add(intact, shards);
    return { intact, shards };
  });
  return { root, props };
}

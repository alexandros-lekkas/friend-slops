import * as T from 'three';
import { ball, box, rand, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import type { LitScene, Mood } from '../../render/light';
import { BRICKS, GLOW, PLANKS, SHINGLES, STONE, TRUNK, WOOD_X } from '../../render/patterns';
import { COAT, pack } from './props';

export const blueHour: Mood = {
  sun: ['#b8ceff', 1.85], direction: [-12, 18, 27],
  sky: ['#b0cbff', '#817581', 1.22], zenith: '#233b79', fog: ['#7e91bb', 0.021],
  exposure: 1.18, saturation: 1.08, contrast: 1.08, glow: 0.9, bloom: 0.65, air: 0.012,
  lamps: [7, 1.75, 4],
};

const snow = '#e7f3ff', wood = '#705043', shadow = '#263c53';
const tint = new T.Color();
const groundLevel = (x: number, z: number) => {
  const bank = Math.max(Math.abs(x) - 9.9, Math.abs(z) - 14.1, 0);
  const wave = 0.38 + 0.23 * Math.sin(z * 0.6 + x * 0.4) + 0.24 * Math.cos(x * 0.8 - z * 0.28);
  return Math.min(3.6, bank * 0.16) * (0.45 + wave) - 0.028;
};

function terrain() {
  const geo = new T.PlaneGeometry(115, 115, 96, 96).rotateX(-Math.PI / 2);
  const colors: number[] = [];
  const position = geo.attributes.position;
  const base = new T.Color('#cadcf0'), packed = new T.Color('#94adc7');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    position.setY(i, groundLevel(x, z));
    const path = Math.min(1, Math.abs(x - 1.8 * Math.sin(z * 0.19)) / 3);
    const shade = Math.sin(x * 0.67 + Math.cos(z * 0.9)) * Math.cos(z * 0.52 + Math.sin(x * 0.83));
    const ripples = Math.sin(x * 1.8 + z * 0.88 + Math.sin(z * 0.45) * 2);
    tint.copy(base).lerp(packed, (1 - path) * 0.56).multiplyScalar(0.94 + shade * 0.11 + ripples * 0.032);
    colors.push(tint.r, tint.g, tint.b);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const ground = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  ground.receiveShadow = true;
  return ground;
}

type Part = ReturnType<typeof shape>;
function cabin(cladding: string, trim: string) {
  const triangle = new T.Shape();
  triangle.moveTo(-2.17, 0);
  triangle.lineTo(2.17, 0);
  triangle.lineTo(0, 1.55);
  triangle.closePath();
  const gable = new T.ExtrudeGeometry(triangle, { depth: 3.55, bevelEnabled: false }).translate(0, 0, -1.775);
  const oak: Part[] = [
    shape(box(4.46, 0.48, 3.65), '#576175', STONE, { at: [0, 0.15, 0] }),
    shape(box(4.34, 2.42, 3.55), cladding, PLANKS, { at: [0, 1.44, 0] }),
    shape(box(4.68, 0.17, 0.21), trim, WOOD_X, { at: [0, 2.61, 1.82] }),
    shape(gable, trim, PLANKS, { at: [0, 2.63, 0] }),
    shape(box(0.73, 1.46, 0.77), '#695763', BRICKS, { at: [1.33, 3.54, -0.85] }),
    shape(box(0.91, 0.18, 0.91), '#473d4a', STONE, { at: [1.33, 4.3, -0.85] }),
    shape(pack(0.48, 10), snow, 1, { at: [1.33, 4.42, -0.85], size: [1, 0.32, 1] }),
    shape(box(0.87, 1.69, 0.17), '#344957', PLANKS, { at: [0, 1.13, 1.81] }),
    shape(box(1.15, 0.23, 0.61), '#9399a5', STONE, { at: [0, 0.24, 2] }),
  ];
  for (const s of [-1, 1]) {
    const turn: Vec3 = [0, 0, -s * 0.62];
    oak.push(
      shape(box(3.02, 0.22, 4.3), shadow, SHINGLES, { at: [s * 1.19, 3.36, 0], turn }),
      shape(box(3.07, 0.21, 4.36), snow, 1, { at: [s * 1.26, 3.53, 0], turn }),
      shape(box(0.15, 2.4, 0.17), trim, WOOD_X, { at: [s * 2.12, 1.48, 1.82] }),
      shape(box(3.02, 0.16, 0.2), '#b59379', WOOD_X, { at: [s * 1.19, 3.28, 2.16], turn }),
    );
    for (let i = 0; i < 8; i++) {
      oak.push(shape(pack(0.23, 7), snow, 1, {
        at: [s * (2.43 + 0.06 * Math.cos(i * 9)), 2.69 - 0.07 * Math.sin(i * 6), -1.92 + i * 0.55],
        size: [1.05, 0.5, 1.58],
      }));
    }
  }

  function window(x: number, y: number, z: number, side = 0, scale = 1) {
    const at: Vec3 = [x, y, z], turn: Vec3 = [0, side * Math.PI / 2, 0];
    oak.push(shape(box(0.91, 1.02, 0.105), '#5c3d33', WOOD_X, { at, turn, size: scale }));
    for (const row of [-1, 1]) for (const col of [-1, 1]) {
      const h = col * 0.167 * scale;
      oak.push(shape(box(0.3, 0.38, 0.048), row === -1 ? '#ffb45f' : '#ffd299', GLOW, {
        at: [x + (side ? side * 0.075 : h), y + row * 0.208 * scale, z + (side ? -side * h : 0.075)], turn, size: scale,
      }));
    }
    oak.push(shape(box(1.08, 0.095, 0.24), snow, 1, { at: [x, y - 0.49 * scale, z], turn, size: scale }));
  }

  window(-1.24, 1.57, 1.795);
  window(1.24, 1.57, 1.795);
  window(-2.18, 1.64, 0.63, -1);
  window(2.18, 1.64, 0.63, 1);
  window(0, 3.06, 1.795, 0, 0.69);
  oak.push(shape(box(0.18, 0.26, 0.2), '#ffbe78', GLOW, { at: [0.57, 2.14, 1.84] }));
  return solid(oak, surface);
}

function bough(width: number, height: number, phase: number, drift = false) {
  const branch = tube(0, width, height, 9);
  const rim = branch.attributes.position;
  for (let i = 0; i < rim.count; i++) {
    const x = rim.getX(i), z = rim.getZ(i), y = rim.getY(i);
    if (Math.hypot(x, z) < 0.001) continue;
    const angle = Math.atan2(z, x), fan = Math.sin(3 * angle + phase) + 0.6 * Math.cos(5 * angle - phase);
    const spread = 1 + fan * (drift ? 0.16 : 0.11);
    rim.setXYZ(i, x * spread, y + fan * height * (drift ? 0.16 : 0.08), z * spread);
  }
  return branch;
}

function firs(scene: LitScene) {
  const near: Part[] = [], far: Part[] = [];
  let next = 977;
  const random = () => rand(next++);
  for (let i = 0; i < 104; i++) {
    const phase = i * 2.39996, r = (i < 34 ? 16.2 : 24) + random() * (i < 34 ? 9 : 27);
    const x = Math.cos(phase) * r, z = Math.sin(phase) * r;
    if (Math.abs(x) < 12.8 && Math.abs(z) < 19.3 || Math.abs(x) > 9 && Math.abs(x) < 19 && Math.abs(z) < 11) continue;
    const y = groundLevel(x, z), h = 3.3 + random() * 5.8, size = 0.65 + random() * 0.52;
    const parts = i < 34 ? near : far;
    parts.push(shape(tube(0.08, 0.18, h * 0.85, 7), '#514a4e', TRUNK, { at: [x, y + h * 0.425, z] }));
    const greens = ['#1d3543', '#253e4d', '#2b4e5c'];
    for (let k = 0; k < 4; k++) {
      const width = h * size * (0.21 - k * 0.035), turn: Vec3 = [0, i * 1.98 + k * 0.49, 0];
      const at: Vec3 = [x + 0.06 * k * Math.sin(i), y + h * (0.4 + k * 0.17), z];
      const flutter = i * 5.63 + k * 1.27;
      parts.push(shape(bough(width, h * 0.57, flutter), greens[(i + k) % 3], 1, { at, turn }));
      parts.push(shape(bough(width * 0.82, h * 0.467, flutter + 0.71, true), i < 34 ? '#a3bbd4' : '#7f9ab5', 1, {
        at: [at[0] - 0.012 * k, at[1] + h * 0.068, at[2]], turn,
      }));
    }
  }
  const trees = solid(far, surface);
  trees.castShadow = false;
  scene.add(trees, solid(near, surface));
}

function ridge(x: number, z: number, height: number, width: number, seed: number) {
  let next = seed * 19;
  const random = () => rand(next++);
  const geometry = new T.CylinderGeometry(0.1, width, height, 19, 7, true).translate(x, height / 2 - 2, z);
  const position = geometry.attributes.position, colors: number[] = [];
  const strata = Array.from({ length: 19 }, () => [0.78 + random() * 0.44, 0.75 + random() * 0.36]);
  const rock = new T.Color('#455978'), ice = new T.Color('#b5c8df');
  for (let i = 0; i < position.count; i++) {
    const band = strata[i % 20 % 19], y = position.getY(i), peak = (y + 2) / height;
    position.setXYZ(i, x + (position.getX(i) - x) * band[0] + peak * peak * width * 0.26,
      y * (0.9 + (band[1] - 0.82) * Math.sin(peak * Math.PI)),
      z + (position.getZ(i) - z) * band[1]);
    const drift = Math.max(0, Math.min(1, (peak + (band[0] - 1) * 0.76 - 0.41) * 1.85));
    tint.copy(rock).lerp(ice, drift).multiplyScalar(band[1]);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

function mountainRing(scene: LitScene) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  for (let i = 0; i < 19; i++) {
    const phase = i * 2.39996, radius = 41 + (i * 7 % 15);
    scene.add(new T.Mesh(ridge(radius * Math.cos(phase), radius * Math.sin(phase), 13 + (i * 13 % 21), 10 + i % 9, 19 + i), material));
  }
}

function fences() {
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-12, -9, -6, -3, 0, 3, 6, 9, 12]) {
      const x = side * (10.15 + 0.12 * Math.sin(z));
      parts.push(
        shape(box(0.21, 0.87, 0.21), wood, WOOD_X, { at: [x, 0.44, z] }),
        shape(pack(0.154, 8), snow, 1, { at: [x, 0.9, z], size: [1, 0.47, 1] }),
        shape(pack(0.59, 10), '#d1e7f9', 1, { at: [x, 0.045, z], size: [0.64, 0.45, 1.56] }),
      );
      if (z === 12) continue;
      for (const h of [0.38, 0.69]) {
        parts.push(shape(box(0.13, 0.11, 3.03), '#5d4750', WOOD_X, { at: [x, h, z + 1.5] }));
      }
      parts.push(shape(box(0.13, 0.043, 3.05), '#d2e5f7', 1, { at: [x, 0.765, z + 1.5] }));
    }
  }
  return solid(parts, surface);
}

function wayposts() {
  const parts: Part[] = [];
  for (const end of [-1, 1]) {
    const color = COAT[end > 0 ? 0 : 1];
    for (const side of [-1, 1]) {
      const x = side * 3.6, z = end * 11.7;
      parts.push(
        shape(box(0.16, 2.95, 0.18), '#6e5550', WOOD_X, { at: [x, 1.47, z] }),
        shape(box(0.83, 0.48, 0.13), color, PLANKS, { at: [x, 2.32, z] }),
        shape(box(0.92, 0.07, 0.22), snow, 1, { at: [x, 2.61, z] }),
        shape(box(0.27, 0.34, 0.24), '#ffca8c', GLOW, { at: [x, 1.77, z] }),
        shape(tube(0.17, 0.29, 0.08, 4), '#425261', 1, { at: [x, 1.98, z], turn: [0, Math.PI / 4, 0] }),
      );
    }
    for (let i = 0; i < 19; i++) {
      const x = (i - 9) * 0.4;
      parts.push(shape(ball(0.055, 8), i % 3 ? '#ffc998' : '#ffe3b1', GLOW, { at: [x, 2.5 + x * x * 0.036, end * 11.7] }));
    }
  }
  return solid(parts, surface);
}

export function village(scene: LitScene) {
  scene.add(terrain(), fences(), wayposts());
  mountainRing(scene);
  firs(scene);
  const homes = [
    [-14.5, -5.8, 0.99, 1.08], [14.0, -6.7, -0.98, 1.13],
    [-14.7, 5.8, 1.9, 1.17], [14.5, 6.4, -1.99, 1.03],
    [-6.8, -18.9, 0.1, 1.18], [7.1, -20.4, -0.31, 1.14],
    [-7.2, 19.6, 2.95, 1.15], [6.3, 19.1, -2.91, 1.19],
  ];
  const siding = ['#854e47', '#886452', '#567179', '#74615d'];
  homes.forEach(([x, z, yaw, size], i) => {
    const home = cabin(siding[i % 4], i % 2 ? '#4c464d' : '#5e4144');
    home.scale.setScalar(size);
    home.position.set(x, groundLevel(x, z), z);
    home.rotation.y = yaw;
    scene.add(home);
  });
  for (const [i, lamp] of scene.lights.entries()) {
    const [x, z] = [[-3.6, 11.7], [3.6, 11.7], [-3.6, -11.7], [3.6, -11.7]][i];
    lamp.position.set(x, 1.68, z);
    lamp.intensity = 21;
  }
}

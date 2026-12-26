/** A glimpse through the velvet curtains, before any of the game has loaded. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { watch } from '../games/broke-by-midnight/render/watch';
import { drape, swag } from '../games/broke-by-midnight/render/finery';
import { shape, solid, blade } from '../render/kit';
import { IRON, LEAF, SMOOTH, WOOD_X, WORN } from '../render/patterns';
import { RADIUS, along, type Gate } from './layout';

const wood = 0x6a3620, deep = 0x391c17, gold = 0xe9a64a, bronze = 0x985326, ruby = 0xab1835, green = 0x115342;
const lathe = (points: number[][], n = 16) => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), n);
const round = (r: number) => new THREE.SphereGeometry(r, 10, 7);

/** The scalloped cornice. Each strip runs up the same curve. */
function brim(rise: number, height: number, deep: number) {
  const shape = new THREE.Shape();
  const edge = (i: number) => Math.pow(Math.cos(i * Math.PI / 14), 2) * 0.94 + Math.cos(i * Math.PI / 3.5) * 0.09;
  shape.moveTo(-4.27, rise + edge(-7));
  for (let i = -6; i <= 7; i++) shape.lineTo(i * 0.61, rise + edge(i));
  for (let i = 7; i >= -7; i--) shape.lineTo(i * 0.61, rise + height + edge(i));
  return new THREE.ExtrudeGeometry(shape, { depth: deep, bevelSize: 0.036, bevelThickness: 0.044, bevelSegments: 1 });
}

export function marquee(g: Gate): THREE.Group {
  const root = new THREE.Group(), parts: THREE.BufferGeometry[] = [], bulbs: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, turn = 0, light = 0) => {
    const pattern = color === bronze || color === gold ? IRON : color === ruby || color === 0x92132f ? WORN : color === wood || color === deep ? WOOD_X : color === green ? LEAF : SMOOTH;
    const piece = shape(geo, color, pattern, { at: [x, y, z], turn: [0, 0, turn] });
    const { position: p, color: tint } = piece.attributes;
    for (let i = 0; i < p.count; i++) {
      const t = light || (0.92 + 0.1 * Math.cos(p.getY(i) * 4 + p.getX(i) * 2)) * Math.min(1, 0.54 + p.getY(i));
      tint.setXYZ(i, tint.getX(i) * t, tint.getY(i) * t, tint.getZ(i) * t);
      if (light) tint.setW(i, 1);
    }
    (light ? bulbs : parts).push(piece);
  };
  const beam = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, tilt = 0) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z, tilt);

  // The two front posts stand at the same places as the torches at the island gate.
  for (const s of [-1, 1]) {
    const x = 3.48 * s;
    beam(1.47, 3.76, 2, deep, x, 1.88, -0.75);
    beam(1.36, 3.48, 0.18, wood, x, 1.86, 0.28);
    beam(1.08, 2.64, 0.07, green, x, 2.08, 0.39);
    for (const a of [-1, 1]) {
      beam(0.13, 3.8, 0.17, bronze, x + a * 0.62, 1.94, 0.42);
      beam(0.05, 3.55, 0.06, gold, x + a * 0.58, 1.97, 0.53);
    }
    for (let i = -2; i <= 2; i++) {
      const top = 3.25 - 0.32 * Math.abs(i), dx = i * 0.234;
      beam(0.04, Math.hypot(dx, top - 1), 0.045, gold, x + dx / 2, (top + 1) / 2, 0.448, -Math.atan2(dx, top - 1));
    }
    add(new THREE.TorusGeometry(0.5, 0.046, 5, 20, Math.PI), gold, x, 1, 0.48);
    for (const y of [0.12, 0.78, 3.5, 3.72]) {
      beam(1.58, 0.16, 1.67, bronze, x, y, -0.22);
      beam(1.61, 0.042, 1.7, gold, x, y + 0.076, -0.22);
    }
    const pull = s * 2.37;
    add(drape(s, 1.88, 3.86), ruby, s * 2.69, 0.025, 0.21);
    add(swag(2.78, 0.98), 0x92132f, 1.38 * s, 3.99, 0.55);
    for (let j = 0; j <= 25; j++) {
      const u = j / 25, sag = Math.sin(u * Math.PI) ** 0.82;
      beam(0.059, 0.13 + 0.038 * Math.sin(j), 0.05, gold, 1.38 * s + 2.76 * (u - 0.5), 3.72 - 0.74 * sag, 0.68 + 0.1 * sag, (0.5 - u) * 0.64);
    }
    for (const dy of [0, 0.07]) add(new THREE.TorusGeometry(0.48, 0.041, 5, 20).rotateX(1.57).scale(1, 1, 0.58), gold, pull, 1.27 + dy, 0.29, -s * 0.23);
    add(lathe([[0, -0.66], [0.16, -0.64], [0.06, -0.26], [0.115, -0.18], [0.035, -0.1], [0.024, 0]]), gold, pull, 1.32, 0.58);
    const hook = 2.81 * s;
    add(new THREE.TorusGeometry(0.16, 0.035, 6, 12).rotateY(1.57), gold, hook, 3.23, 0.65);
    add(round(0.165), 0xffc448, hook, 2.95, 0.815, 0, 3.8);
    add(lathe([[0.18, 0], [0.13, 0.08], [0.055, 0.11], [0.055, 0.2]]), bronze, hook, 3.03, 0.815);
    // Fluted urns with arching leaves.
    for (const [at, z, size] of [[4.01, 0.56, 1], [3.39, 0.88, 0.61]]) {
      add(lathe([[0.4, 0], [0.49, 0.07], [0.35, 0.17], [0.54, 0.42], [0.56, 0.62], [0.44, 0.83], [0.52, 0.9], [0.46, 0.95], [0, 0.91]]).scale(size, size, size), bronze, at * s, 0, z);
      for (const y of [0.1, 0.77, 0.92]) add(new THREE.TorusGeometry((y < 0.9 ? 0.46 : 0.51) * size, 0.027 * size, 5, 20).rotateX(Math.PI / 2), gold, at * s, y * size, z);
      for (let j = 0; j < 12; j++) {
        const a = 2.4 * j + s, scale = size * (1.32 - j * 0.035);
        const leaf = blade([[0, 0, 0], [0.22, 0.65, 0], [0.66, 0.89, 0], [1.01, 0.81, 0], [1.29, 0.53, 0]],
          (t) => 0.215 * Math.sin(Math.PI * t) ** 0.7, ['#759333', '#376b27', '#5a882a'][j % 3], { cuts: 6, fold: 0.36, tip: '#a5b242' });
        parts.push(leaf.scale(scale, scale, scale).rotateZ(0.55 - j * 0.1).rotateY(a).translate(at * s, size * 0.87, z));
      }
    }
  }
  // Under the awning a miniature version of the real room continues behind the walk-through.
  beam(7.1, 4.45, 0.3, 0x311a1c, 0, 2.2, -5.8);
  beam(7.3, 0.12, 4.75, 0x53152d, 0, -0.02, -3.2);
  beam(7.4, 0.24, 5.85, deep, 0, 3.86, -2.54);
  for (const s of [-1, 1]) {
    beam(0.35, 3.94, 4.73, deep, s * 3.17, 1.94, -3.42);
    for (let i = 0; i < 3; i++) {
      const z = -1.7 - 1.67 * i;
      beam(0.5, 3.7, 0.15, wood, s * 3.08, 1.84, z);
      add(round(0.104), 0xff9239, s * 2.75, 2.38, z, 0, 2.6);
    }
    const x = s * 1.58;
    add(lathe([[0.29, 0], [0.26, 0.05], [0.09, 0.11], [0.075, 0.49], [0.33, 0.51]]), bronze, x, 0, -3.44);
    add(new THREE.CylinderGeometry(0.36, 0.36, 0.15, 16), ruby, x, 0.57, -3.44);
  }
  beam(4.5, 2.14, 0.12, gold, 0, 2.25, -5.59);
  add(new THREE.PlaneGeometry(4.33, 1.96), 0x0b7f89, 0, 2.25, -5.51, 0, 0.75);
  const fin = new THREE.Shape().moveTo(-1.3, 0.38).lineTo(-0.88, 0.04).lineTo(-0.32, 0.14).lineTo(-0.36, 0.48)
    .lineTo(0.06, 0.19).quadraticCurveTo(0.77, 0.19, 0.94, -0.04).quadraticCurveTo(0.32, -0.36, -0.89, -0.063).lineTo(-1.29, -0.24);
  add(new THREE.ShapeGeometry(fin), 0x183541, 0.15, 2.2, -5.46, 0, 0.82);
  add(round(0.025), 0xfff1b3, 0.8, 2.22, -5.41, 0, 1.4);
  for (let i = 0; i < 13; i++) add(round(0.028).scale(1.7, 1, 1), 0xffb446, 1.78 * Math.sin(i * 2.43), 2.25 + 0.72 * Math.cos(i * 2.43), -5.4, 0.2, 1);
  add(lathe([[0.72, 0], [0.62, 0.14], [0.75, 0.79], [1.32, 0.9], [1.34, 1.02], [1.21, 1.04]], 28), wood, 0, 0, -4.06);
  add(new THREE.CircleGeometry(1.22, 28).rotateX(-Math.PI / 2), 0x146849, 0, 1.03, -4.06, 0, 0.75);
  add(new THREE.TorusGeometry(1.28, 0.068, 6, 32).rotateX(Math.PI / 2), gold, 0, 1.012, -4.06);
  beam(0.04, 0.92, 0.04, gold, 0, 3.34, -2.7);
  add(lathe([[0.43, 0], [0.32, 0.18], [0.05, 0.28], [0, 0.33]]), 0xffac41, 0, 2.82, -2.7, 0, 2);
  add(round(0.136), 0xffdc98, 0, 2.82, -2.7, 0, 3);

  beam(5.8, 0.68, 0.92, deep, 0, 4.12, 0.19);
  add(brim(3.69, 0.8, 1.75), wood, 0, 0, -1.02);
  add(brim(3.77, 0.6, 0.16), 0x911e22, 0, 0, 0.67);
  for (const y of [3.7, 4.43]) add(brim(y, 0.066, 1.92), gold, 0, 0, -1.05);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (2.43 + 0.48 * i), y = 4.085 + 0.94 * Math.cos(x * Math.PI / 8.54) ** 2 + 0.09 * Math.cos(x * Math.PI / 2.135);
      add(round(0.159), bronze, x, y, 0.845);
      add(round(0.125), 0xffb52b, x, y, 0.93, 0, 4);
    }
    for (let i = -1; i < 3; i++) add(new THREE.CylinderGeometry(0.145, 0.056, 1, 5).scale(1, 1, 0.45), gold, s * (1.45 + i * 0.084), 4.54 + 0.175 * i, 0.9, s * (-1.88 + 0.34 * i));
  }
  // Two aces tucked behind the fascia.
  for (const [x, y, z, tilt, suit] of [[-2.35, 5.25, 0.29, 0.45, 0x281622], [-1.68, 5.64, 0.12, 0.14, ruby]]) {
    add(new RoundedBoxGeometry(1.06, 1.41, 0.13, 2, 0.12), 0xffe6be, x, y, z, tilt);
    const pip = new THREE.Shape().moveTo(0, 0.33).bezierCurveTo(0.04, 0.22, 0.3, 0.05, 0.3, -0.075)
      .bezierCurveTo(0.3, -0.26, 0.08, -0.276, 0, -0.124).bezierCurveTo(-0.08, -0.276, -0.3, -0.26, -0.3, -0.075)
      .bezierCurveTo(-0.3, 0.05, -0.04, 0.22, 0, 0.33);
    if (suit !== ruby) {
      const stem = new THREE.Shape().moveTo(0, 0).lineTo(0.105, -0.3).lineTo(-0.105, -0.3);
      add(new THREE.ShapeGeometry(stem), suit, x, y, z + 0.072, tilt);
    }
    add(new THREE.ShapeGeometry(pip, 6), suit, x, y, z + 0.069, tilt + (suit === ruby ? Math.PI : 0));
  }
  for (const [x, y, size, rz] of [[1.87, 5.28, 0.96, -0.32], [2.67, 4.85, 0.69, 0.28]]) {
    const turn = (part: THREE.BufferGeometry) => part.scale(size, size, size).rotateY(-0.37).rotateX(0.16).rotateZ(rz);
    add(turn(new RoundedBoxGeometry(1, 1, 1, 2, 0.14)), 0xffe2b6, x, y, 0.19);
    for (const [u, v] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) {
      add(turn(new THREE.CircleGeometry(0.082, 9).translate(0.24 * u, 0.24 * v, 0.502)), deep, x, y, 0.19);
      if (u === v) add(turn(new THREE.CircleGeometry(0.082, 9).translate(0.24 * u, 0.24 * v, 0.502).rotateY(Math.PI / 2)), deep, x, y, 0.19);
    }
  }
  const clock = watch(true).root;
  clock.scale.setScalar(1.28);
  clock.position.set(0, 4.86, 1.12);
  const casework = solid(parts);
  root.add(casework, new THREE.Mesh(mergeGeometries(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true })), clock);
  const [x, z] = along(g.turn, RADIUS - 3);
  root.position.set(x, 0, z);
  root.rotation.y = -g.turn;
  return root;
}

/** A glimpse through the velvet curtains, before any of the game has loaded. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Clay } from '../render/clay';
import { WORDMARK } from './wordmark';
import { watch } from '../render/watch';
import { drape, swag } from '../render/finery';
import { shape, solid, blade } from '../render/kit';
import { GLOW, IRON, LEAF, SMOOTH, WOOD_X, WORN } from '../render/patterns';
import { WIND } from '../render/surface';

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

/** A little of the same deep blue water as the tank behind the shark's desk. */
function aquarium() {
  const panel = document.createElement('canvas');
  panel.width = 512; panel.height = 256;
  const g = panel.getContext('2d')!;
  const water = g.createRadialGradient(214, -50, 20, 214, -50, 328);
  water.addColorStop(0, '#80e7ce'); water.addColorStop(0.42, '#187e89'); water.addColorStop(1, '#052133');
  g.fillStyle = water;
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 13; i++) {
    const x = (i * 193) % 512;
    g.fillStyle = '#9bfcf217';
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + i * 3, 0); g.lineTo(x - 118, 248); g.fill();
  }
  for (let i = 0; i < 55; i++) {
    const x = i * 9.8, y = 257 - (20 + 55 * Math.cos(i * 3.27) ** 2) * (1 - 0.83 * Math.sin(x / 165));
    g.fillStyle = i % 2 ? '#0c4041' : '#08333a';
    g.beginPath(); g.moveTo(x - 15, 256); g.quadraticCurveTo(x + 5, y + 22, x - 10, y);
    g.quadraticCurveTo(x + 16, y + 20, x + 10, 256); g.fill();
    g.strokeStyle = '#8ff7ff80'; g.beginPath(); g.arc((i * 113) % 512, (i * 53) % 256, (i * 27) % 4, 0, 7); g.stroke();
  }
  const map = new THREE.CanvasTexture(panel);
  map.colorSpace = THREE.SRGBColorSpace;
  const tank = new THREE.Mesh(new THREE.PlaneGeometry(4.33, 1.96), new THREE.MeshBasicMaterial({ map }));
  tank.position.set(0, 2.25, -5.51);

  const shoal: THREE.BufferGeometry[] = [];
  const fish = (geo: THREE.BufferGeometry, color: number) => shoal.push(shape(geo, color, 1));
  fish(round(1).scale(0.72, 0.22, 0.19), 0x417588);
  fish(round(1).scale(0.64, 0.134, 0.175).translate(0.08, -0.082, 0.019), 0xb5e2da);
  for (const side of [-1, 1]) {
    fish(round(0.062).translate(0.482, 0.04, 0.142 * side), 0xffeed0);
    fish(round(0.04).translate(0.509, 0.041, 0.185 * side), 0x101b23);
  }
  const fin = (x: number, y: number, w: number, h: number, z = 0) => {
    const f = new THREE.Shape().moveTo(x, y).lineTo(x - w, y + h).lineTo(x - w * 0.78, y);
    fish(new THREE.ShapeGeometry(f).translate(0, 0, z), 0x336071);
  };
  fin(0.15, 0.14, 0.34, 0.3); fin(-0.49, 0, 0.46, 0.31); fin(-0.49, 0, 0.46, -0.22); fin(0.16, -0.05, 0.41, -0.29, 0.192);
  for (let i = 0; i < 9; i++) fish(round(0.035).scale(2, 1, 1).translate((i % 5 - 2) * 0.57, Math.cos(i * 3.14) * (0.44 + (i % 3) * 0.12), -0.08), i % 2 ? 0xf49b33 : 0xffd164);
  const shark = new THREE.Mesh(mergeGeometries(shoal), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  shark.onBeforeRender = () => {
    const t = calm.matches ? 0 : WIND.value * 0.57;
    shark.position.set(0.77 * Math.sin(t), 0.073 * Math.cos(3 * t), 0.4);
    shark.rotation.y = Math.PI / 2 * (Math.tanh(4 * Math.cos(t)) - 1);
    shark.updateMatrixWorld();
  };
  tank.add(shark);
  return tank;
}

export default function marquee(): THREE.Group {
  const root = new THREE.Group(), parts: THREE.BufferGeometry[] = [], bulbs: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, turn = 0, light = 0) => {
    const pattern = color === bronze || color === gold ? IRON : color === ruby || color === 0x92132f ? WORN : color === wood || color === deep ? WOOD_X : color === green ? LEAF : SMOOTH;
    const piece = shape(geo, color, pattern, { at: [x, y, z], turn: [0, 0, turn] });
    const { position: p, color: tint, normal } = piece.attributes;
    for (let i = 0; i < p.count; i++) {
      let grain = 0.92 + 0.1 * Math.cos(p.getY(i) * 4 + p.getX(i) * 2);
      if (pattern === IRON) {
        // The upward edges have been rubbed bright. Old brass goes brown in the flutes.
        const rim = Math.max(0, 0.72 * normal.getY(i) - 0.54 * normal.getX(i) + 0.42 * normal.getZ(i));
        const glint = Math.sin(6.7 * p.getX(i) - 2.8 * p.getY(i) + 0.5 * p.getZ(i));
        const wear = 0.54 + 0.18 * glint + 1.27 * rim ** 3;
        grain *= wear;
        tint.setY(i, tint.getY(i) * (0.78 + 0.32 * rim));
        tint.setZ(i, tint.getZ(i) * (0.73 + 0.58 * rim));
      }
      // The room behind the threshold is already at night. Light it from its pendant.
      if (z < -1.4 && !light) {
        const d = 0.4 * p.getX(i) ** 2 + (p.getZ(i) + 2.7) ** 2 * 0.25;
        const pool = (0.61 + 0.48 * normal.getY(i) + 0.33 * normal.getZ(i) - 0.22 * normal.getX(i)) / (1 + d);
        const sheen = color === ruby ? 0.52 + 0.92 * Math.max(0, normal.getY(i)) : 1;
        const t = grain * sheen * (0.25 + 1.13 * pool);
        tint.setXYZW(i, tint.getX(i) * t, tint.getY(i) * t * 0.74, tint.getZ(i) * t * 0.54, 1);
      } else {
        const t = light || 0.48 * grain * Math.min(1, 0.4 + p.getY(i));
        tint.setXYZ(i, tint.getX(i) * t, tint.getY(i) * t * (light ? 1 : 0.61), tint.getZ(i) * t * (light ? 1 : 0.66));
        if (light) tint.setW(i, 1);
      }
    }
    (light || z < -1.4 ? bulbs : parts).push(piece);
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
      // A fern hangs over the rim. The small pot on the sunny side has grown farther.
      const count = s > 0 ? 9 : 6;
      for (let j = 0; j < count; j++) {
        const a = 1.49 + j * 2.4, length = size * (0.68 + 0.2 * Math.cos(j) + 0.2 * Math.sign(s));
        const sprig = blade(Array.from({ length: 19 }, (_, i): [number, number, number] => {
          const t = i / 18;
          return [0.87 * Math.sin(1.72 * t), t * (1.16 - 1.79 * t), 0.16 * t * Math.sin(a)];
        }), (t) => 0.181 * Math.sin(t * Math.PI) ** 0.5, '#355521', { cuts: 9, fold: 0.65, tip: '#a29131' });
        parts.push(sprig.scale(length, length, length).rotateY(a).translate(at * s, size * 0.95, z));
      }
      // Three crowns, each hanging a little farther over the lip of the pot.
      for (let j = 0; j < 18; j++) {
        const a = 2.4 * j + s + 1.61 * size, layer = Math.floor(j / 6);
        const scale = size * (1.32 - layer * 0.105 + 0.23 * Math.sin(j * 3.2 + s));
        const arch = Array.from({ length: 25 }, (_, i): [number, number, number] => {
          const t = i / 24;
          return [1.49 * t - 0.32 * t ** 4, 3.26 * t * (1 - 0.94 * t) + 0.21 * t * Math.sin(a), t * t * 0.38 * Math.cos(a)];
        });
        const leaf = blade(arch, (t) => (j % 4 ? 0.143 : 0.165) * Math.sin(Math.PI * t ** 1.08) ** 0.95,
          ['#426024', '#225036', '#3e6c27'][j % 3], { cuts: j % 2 ? 12 : 0, fold: 0.78, tip: '#a6ae3d' });
        const tint = leaf.attributes.color;
        for (let i = 0; i < tint.count; i++) {
          const shade = (0.95 - layer * 0.22) * (0.54 + 0.35 * leaf.attributes.position.getX(i));
          tint.setXYZW(i, tint.getX(i) * shade, tint.getY(i) * shade * 0.77, tint.getZ(i) * shade, LEAF);
        }
        parts.push(leaf.scale(scale, scale, scale).rotateZ(0.65 - layer * 0.43 + 0.12 * Math.cos(a)).rotateY(a).translate(at * s, size * 0.87, z));
      }
    }
  }
  // Under the awning a miniature version of the real room continues behind the walk-through.
  beam(7.1, 4.45, 0.3, 0x311a1c, 0, 2.2, -5.8);
  beam(7.3, 0.12, 4.75, 0x831932, 0, -0.02, -3.2);
  for (const [radius, color] of [[2.28, gold], [2.23, green], [2.17, gold], [2.14, ruby]]) {
    add(new THREE.CircleGeometry(radius, 36).rotateX(-Math.PI / 2), color, 0, 0.08 - radius * 0.014, -3.34);
  }
  beam(7.4, 0.24, 5.85, deep, 0, 3.86, -2.54);
  for (const s of [-1, 1]) {
    beam(0.35, 3.94, 4.73, deep, s * 3.17, 1.94, -3.42);
    beam(0.08, 2.67, 4.73, green, s * 2.97, 2.52, -3.42);
    beam(0.65, 3.5, 0.09, green, s * 2.58, 1.75, -5.57);
    for (let i = 0; i < 4; i++) {
      const x = (2.37 + i * 0.13) * s;
      beam(0.06, 1.5 + 0.3 * i, 0.11, bronze, x, 2.29, -5.42);
    }
    for (const y of [0.11, 0.92, 1.13, 3.47]) beam(0.21, 0.058, 4.78, bronze, s * 2.89, y, -3.36);
    for (let i = 0; i < 3; i++) {
      const z = -1.7 - 1.67 * i;
      beam(0.5, 3.7, 0.15, wood, s * 3.08, 1.84, z);
      beam(0.065, 3.6, 0.07, gold, s * 2.8, 1.84, z);
      beam(0.09, 0.085, 1.75, bronze, s * 2.9, 1.2, z - 0.6);
      add(lathe([[0.08, 0], [0.19, 0.17], [0.16, 0.19], [0.08, 0.17]]), 0xffbb60, s * 2.75, 2.23, z, 0, 1.6);
      add(round(0.104), 0xff9239, s * 2.75, 2.38, z, 0, 2.6);
    }
    const x = s * 1.5;
    add(lathe([[0.29, 0], [0.28, 0.04], [0.26, 0.05], [0.1, 0.11], [0.07, 0.14], [0.065, 0.44], [0.091, 0.49], [0.33, 0.51]]), gold, x, 0.05, -2.72);
    add(new THREE.TorusGeometry(0.23, 0.018, 6, 18).rotateX(Math.PI / 2), gold, x, 0.255, -2.72);
    add(lathe([[0.29, 0.54], [0.36, 0.58], [0.37, 0.65], [0.36, 0.701], [0.31, 0.74], [0, 0.75]]), ruby, x, 0, -2.72);
    add(lathe([[0.35, 0.65], [0.376, 0.66], [0.36, 0.67]]), gold, x, 0, -2.72);
  }
  beam(4.5, 2.14, 0.12, gold, 0, 2.25, -5.59);
  root.add(aquarium());
  for (const y of [1.1, 3.4]) {
    beam(4.85, 0.13, 0.28, wood, 0, y, -5.53);
    beam(4.73, 0.024, 0.32, gold, 0, y + 0.057, -5.49);
  }
  for (const x of [-2.26, 2.26]) beam(0.13, 2.33, 0.32, bronze, x, 2.25, -5.48);
  for (const s of [-1, 1]) {
    const x = s * 1.5;
    add(new THREE.TorusGeometry(0.22, 0.022, 5, 16).rotateX(Math.PI / 2), gold, x, 0.28, -2.72);
    add(new THREE.CylinderGeometry(0.37, 0.37, 0.045, 16), gold, x, 0.54, -2.72);
    for (let j = 0; j < 4; j++) add(new THREE.CylinderGeometry(0.068, 0.068, 0.044, 10), j % 2 ? 0xffe6bc : ruby, 0.71 * s, 1.065 + j * 0.044, -3.35);
  }
  add(lathe([[0.72, 0], [0.62, 0.14], [0.75, 0.79], [1.32, 0.9], [1.34, 1.02], [1.21, 1.04]], 28), wood, 0, 0, -4.06);
  for (const y of [0.16, 0.71, 0.85]) add(lathe([[0.77, y], [0.79, y + 0.02], [0.76, y + 0.04]]), gold, 0, 0, -4.06);
  add(new THREE.CircleGeometry(1.22, 28).rotateX(-Math.PI / 2), 0x1b7049, 0, 1.03, -4.06, 0, 1.22);
  add(new THREE.TorusGeometry(1.28, 0.068, 6, 32).rotateX(Math.PI / 2), gold, 0, 1.012, -4.06);
  beam(0.04, 0.92, 0.04, gold, 0, 3.34, -2.7);
  add(lathe([[0.43, 0], [0.32, 0.18], [0.05, 0.28], [0, 0.33]]), 0xffac41, 0, 3.04, -2.7, 0, 2);
  add(round(0.136), 0xffdc98, 0, 3.04, -2.7, 0, 3);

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
  for (const [x, y, z, tilt, suit] of [[-2.44, 5.56, 0.29, 0.45, 0x160b12], [-1.65, 5.88, 0.12, 0.14, ruby]]) {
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
  for (const [x, y, size, rz] of [[1.87, 5.61, 1.08, -0.32], [2.74, 5.21, 0.86, 0.28]]) {
    const turn = (part: THREE.BufferGeometry) => part.scale(size, size, size).rotateY(-0.37).rotateX(0.16).rotateZ(rz);
    add(turn(new RoundedBoxGeometry(1, 1, 1, 2, 0.14)), 0xffe2b6, x, y, 0.19);
    for (const [u, v] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) {
      add(turn(new THREE.CircleGeometry(0.082, 9).translate(0.24 * u, 0.24 * v, 0.502)), deep, x, y, 0.19);
      if (u === v) add(turn(new THREE.CircleGeometry(0.082, 9).translate(0.24 * u, 0.24 * v, 0.502).rotateY(Math.PI / 2)), deep, x, y, 0.19);
    }
  }
  // Keep the name above Slop's speech bubble. The lower edge slips behind the winding loop.
  for (const x of [-2.7, 2.7]) beam(0.18, 2.8, 0.21, bronze, x, 5.96, -0.74);
  for (const [w, h, z, color] of [[7.56, 2.86, -0.59, bronze], [7.47, 2.76, -0.51, gold], [7.33, 2.62, -0.43, 0x681b28]]) {
    add(new RoundedBoxGeometry(w, h, 0.28, 2, 0.13), color, 0, 7.82, z);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) beam(0.13, 2.21 - i * 0.49, 0.17, gold, side * (3.77 + i * 0.15), 7.82, -0.34);
  const svg = WORDMARK.replace('<svg ', '<svg width="723" height="230" color="#fff1ce" ');
  const map = new THREE.TextureLoader().load('data:image/svg+xml,' + encodeURIComponent(svg));
  map.colorSpace = THREE.SRGBColorSpace;
  const title = new THREE.Mesh(new THREE.PlaneGeometry(6.44, 2.05), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
  title.position.set(0, 7.86, -0.27);
  root.add(title);
  const clock = watch(true).root;
  clock.scale.setScalar(1.22);
  clock.position.set(0, 4.86, 1.12);
  const casework = solid(parts);
  root.add(casework, new THREE.Mesh(mergeGeometries(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true })), clock);
  // Contact on the floor under the threshold and the two pairs of urns.
  const dark = document.createElement('canvas');
  dark.width = dark.height = 96;
  const g2 = dark.getContext('2d')!, shade = g2.createRadialGradient(48, 48, 6, 48, 48, 48);
  shade.addColorStop(0, '#160b08bc'); shade.addColorStop(0.5, '#25141071'); shade.addColorStop(1, '#28180c00');
  g2.fillStyle = shade; g2.fillRect(0, 0, 96, 96);
  const patches = [[0, -3.72, 4.1, 2.8], ...[-1, 1].flatMap((s) => [[1.5 * s, -2.72, 1.42, 0.86], [3.86 * s, 0.67, 3.38, 2.2]])];
  root.add(new THREE.Mesh(mergeGeometries(patches.map(([x, z, w, h]) =>
    new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate(x, z < 0 ? 0.054 : 0.014, z))),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dark), transparent: true, depthWrite: false })));
  const doors: THREE.Mesh[] = [];
  root.add(quay(doors), ...doors);
  return Object.assign(root, { openGate(amount: number) {
    for (const door of doors) door.rotation.y = Math.sign(door.position.x) * (amount * 1.55 - 1);
  } });
}

/** The oak doors and the landing under the marquee. */
function quay(doors: THREE.Mesh[]) {
  const c = new Clay(157);
  const oak = { color: '#663525', pattern: WOOD_X }, gold = { color: '#bd8541', pattern: IRON };
  for (const s of [-1, 1]) {
    c.stones([s * 4.13, 1.41, -2.95], [1.71, 4.24, 5.64], { size: 1.64, color: '#635a49', soft: true });
    const leaf = new Clay(158);
    leaf.box([0, 1.62, 0.84], [0.18, 3.24, 1.69], oak);
    for (const y of [0.69, 2.05]) {
      leaf.box([-s * 0.09, y, 0.84], [0.11, y < 1 ? 0.77 : 1.63, 1.37], gold);
      leaf.box([-s * 0.11, y, 0.84], [0.14, y < 1 ? 0.65 : 1.52, 1.23], oak);
    }
    leaf.blob([-s * 0.19, 1.38, 1.56], [0.13, 0.13, 0.13], { ...gold, fine: 6 });
    const door = leaf.mesh();
    door.position.set(s * 2.67, 0, 0.39);
    doors.push(door);
    for (let i = 0; i < 7; i++) {
      const px = s * (4.38 + c.rand(-0.49, 0.4)), pz = 0.4 - i * 0.82;
      c.blob([px, 3.78, pz], [1.02, 0.48, 0.84], { color: '#48552d', fine: 6 });
    }
  }
  for (let i = 0; i < 6; i++) {
    c.box([0, 0.031 - 0.014 * i, 0.09 + i * 0.38], [5.36 + i * 0.11, 0.13, 0.36], { ...oak, rough: 0.012, color: '#88593a' });
  }
  // A short velvet runner follows the steps out to the last pair of lamps.
  c.box([0, 0.055, 2.12], [2.67, 0.052, 4.65], { color: '#af1f32', pattern: WORN, turn: [0.026, 0, 0], bevel: 0.018 });
  for (const side of [-1, 1]) {
    c.box([1.23 * side, 0.084, 2.12], [0.049, 0.009, 4.63], { color: '#ebb657', pattern: WORN, turn: [0.026, 0, 0] });
    const x = side * 1.65;
    for (const z of [1.32, 3.95]) {
      c.lathe([x, 0, z], [[0.22, 0], [0.22, 0.09], [0.068, 0.16], [0.048, 0.91], [0.12, 0.98], [0.10, 1.04]], 10, gold);
      c.blob([x, 1.15, z], [0.133, 0.156, 0.133], { color: '#ffbc52', pattern: GLOW, fine: 8 });
      c.lathe([x, 1.28, z], [[0.142, 0], [0.1, 0.061], [0, 0.099]], 9, gold);
    }
    c.rope([x, 0.94, 1.32], [x, 0.94, 3.95], 0.31, 0.048, '#981938');
  }
  return c.mesh();
}

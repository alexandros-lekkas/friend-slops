/** A grass bluff cut short at the quay. Round the spring, a compass of glazed tiles. */
import * as THREE from 'three';
import { CANVAS, FOLIAGE, GROUND, PLASTER, STONE, TRUNK, WOOD_X } from '../render/patterns';
import { surface } from '../render/kit';
import { PLAIN } from '../render/surface';
import { BENCHES, DECK, FLOOR, GATES, GROVE, LEVEL, QUAY, RADIUS, STEPS, TREAD, along, grass, land } from './layout';
import { BLUE, BRASS, Batch, INK, PAPER, RED, TAU, TEAL, WOOD, around, luck, sides, type Point } from './workshop';

export function island() {
  const geo = new THREE.PlaneGeometry(44, 44, 88, 88).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, tints = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    const edge = Math.min(RADIUS + 0.8 - r + 0.22 * Math.sin(z * 4 + x), QUAY - z, Math.max(Math.abs(x) - DECK, QUAY - STEPS * TREAD - z));
    p.setY(i, land(x, z) - 0.045 + 2.8 * Math.min(0, edge));
    c.set('#64aa45').lerp(new THREE.Color('#a5c953'), 0.46 + 0.23 * Math.sin(x * 1.5 + z * 0.7) + 0.18 * Math.sin(z * 2) + 0.1 * luck(i));
    if (edge < 0) c.set('#ad8059');
    tints.push(c.r, c.g, c.b, GROUND);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tints, 4));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, surface);
  mesh.receiveShadow = true;
  return mesh;
}

const paving = ['#e1ba89', '#e7c495', '#ffdda2', '#f6d8a4', '#ebcfa7'];
export function square() {
  const b = new Batch();
  b.drum([0, LEVEL - 0.12, 0], FLOOR, 0.22, '#af7751', PLASTER, FLOOR, 96);
  const ring = (r: number, outer: number, n: number, colors: string[], y = LEVEL, offset = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i + offset) * TAU / n, d = TAU / n;
      b.face([around(a, r, y), around(a, outer - 0.01, y), around(a + d - 0.002, outer - 0.01, y), around(a + d - 0.002, r, y)], colors[i % colors.length], PLASTER);
    }
  };
  ring(0, 3.02, 48, [PAPER, '#fbdb98']);
  for (let i = 0; i < 9; i++) ring(2.9 + 0.49 * i, 3.39 + 0.49 * i, 32 + 4 * i, paving, LEVEL, i * 0.45);
  ring(6.6, 6.72, 96, [PAPER], LEVEL + 0.012);
  ring(6.72, 7.12, 96, [TEAL, BLUE, TEAL, PAPER], LEVEL + 0.012);
  ring(7.12, FLOOR, 96, [PAPER], LEVEL + 0.012);
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16, y = LEVEL + 0.013, tip = around(a, i % 2 ? 5 : 6.5, y);
    for (const s of sides) b.face([around(a, 2.9, y), around(a + s * 0.15, 3.5, y), tip], s < 0 ? '#D37343' : '#ffb34e', PLASTER);
  }
  for (const g of [...GATES, { turn: Math.PI }]) {
    const entry = g.turn === Math.PI, width = entry ? 2.45 : 2.05;
    b.at([0, LEVEL, 0], -g.turn, () => {
      const end = entry ? QUAY - TREAD * STEPS : 20.6, rows = entry ? 9 : 22, deep = (end - 6.8) / rows;
      b.box([0, -0.13, -(end + 6.8) / 2], [width * 2, 0.22, end - 6.8], '#aa7954');
      for (let j = 0; j < rows; j++) {
        const d = 6.8 + (j + 0.5) * deep;
        const kerb = 0.2, w = (width - kerb) / 2;
        for (let i = 0; i < 4; i++) {
          const color = paving[Math.floor(luck(i + 7 * j) * 5)];
          b.box([(i - 1.5) * w, -0.072, -d], [w - 0.016, 0.135, deep - 0.016], color, PLASTER);
        }
        for (const s of sides) b.box([s * (width - 0.1), 0, -d], [kerb, 0.125, deep - 0.014], j % 3 ? PAPER : '#efbb79', PLASTER);
      }
    });
  }
  // Brass and red clay mark one uninterrupted route across the compass.
  const path = new THREE.CatmullRomCurve3([[0, 12.3], [0, 7], [-0.9, 3], [-3.6, -2.6], along(GATES[0].turn, 8), along(GATES[0].turn, 15.5)].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const at = (u: number, x: number): Point => {
    const p = path.getPoint(u), f = path.getTangent(u);
    return [p.x - f.z * x, LEVEL + 0.035, p.z + f.x * x];
  };
  for (let i = 0; i < 64; i++) {
    const u = i / 64, v = (i + 1) / 64;
    for (const s of sides) {
      b.face([at(u, s * 0.72), at(v, s * 0.72), at(v, s * 0.82), at(u, s * 0.82)], BRASS);
      b.face([at(u, s * 0.58), at(v, s * 0.58), at(v, s * 0.7), at(u, s * 0.7)], RED);
      if (i % 6 === 1) b.face([at(u, s * 0.45), at(v, 0), at(v + 0.008, 0), at(u + 0.008, s * 0.45)], RED);
    }
  }
  for (const a of BENCHES) {
    const [x, z] = along(a, 7.8);
    b.at([x, LEVEL, z], -a, () => {
      for (const s of sides) {
        b.box([s, 0.23, 0], [0.18, 0.44, 0.62], INK);
        b.box([s, 0.65, -0.31], [0.09, 0.88, 0.09], INK);
      }
      for (let i = -1; i <= 1; i++) {
        b.box([0, 0.48, i * 0.22], [2.78, 0.11, 0.2], WOOD, WOOD_X);
        b.box([0, 0.91 + i * 0.18, -0.24], [2.78, 0.15, 0.1], TEAL, WOOD_X);
      }
    });
  }
  return b.mesh('Paving and benches', false);
}

export function verge() {
  const b = new Batch();
  const green = ['#226449', '#378d46', '#5aaf48', '#97c844', '#d2de69'];
  for (let i = 0; i < (PLAIN ? 2600 : 5100); i++) {
    const x = luck(i) * 42 - 21, z = luck(i + 5123) * 36 - 21, y = land(x, z) - 0.07;
    if (grass(x, z) < 0.04 || Math.hypot(x, z) > 20.9 || z > 12.2 && Math.abs(x) < DECK + 0.3) continue;
    const h = 0.12 + luck(i + 10) * 0.29;
    for (let j = 0; j < 5; j++) {
      const a = j * 2 + i, dx = Math.sin(a), dz = Math.cos(a), end: Point = [x + dx * h * 0.7, y + h, z + dz * h * 0.7];
      b.face([[x + dz * 0.06, y, z - dx * 0.06], [x - dz * 0.06, y, z + dx * 0.06], end], green[(j + i) % 5], FOLIAGE + 0.21);
    }
    if (i % 16 === 0) {
      const c = [PAPER, '#ff997c', RED, '#fece29', '#fa76a1'][i % 5];
      for (let k = 0; k < 5; k++) {
        const a = k * TAU / 5;
        b.face([[x, y + h, z], [x + Math.sin(a) * 0.14, y + h + 0.08, z + Math.cos(a) * 0.14], [x + Math.sin(a + 1.2) * 0.14, y + h + 0.08, z + Math.cos(a + 1.2) * 0.14]], c, CANVAS);
      }
      b.rock([x, y + h + 0.06, z], [0.06, 0.06, 0.06], BRASS);
    }
  }
  return b.mesh('Wild flowers', false);
}

export function grove() {
  const b = new Batch();
  for (const [x, z] of GROVE) {
    const y = land(x, z), h = 3.5 + luck(x) * 2;
    b.at([x, y, z], x + z, () => {
      b.drum([0, h * 0.33, 0], 0.35, h * 0.8, WOOD, TRUNK, 0.14);
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4, r = i ? 1.25 : 0, c = h - (i ? 1.25 * luck(i + x) : -1);
        b.pole([0, 1, 0], around(a, r, c), 0.16, WOOD, TRUNK);
        b.rock(around(a, r, c), [1.7, 1.6, 1.5], i ? '#409653' : '#7fb539', FOLIAGE + 0.35, [0.25, a, 0.4]);
        for (let j = 0; j < (PLAIN ? 3 : 7); j++) {
          const p = around(a + j * 0.18, r + 0.8, c + luck(i + j) * 2 - 0.7);
          b.rock(p, [0.97, 0.82, 0.91], j % 2 ? '#7cbb41' : '#529f3b', FOLIAGE + 0.45, [a, j, a]);
        }
      }
    });
  }
  for (let i = 0; i < 125; i++) {
    const a = TAU * i / 125;
    if (Math.cos(a) > 0.67) continue;
    b.rock(around(a, 21.3, -1.5), [1.8, 2 + luck(i) * 1.9, 1.4], '#b88b61', STONE, [0.3, a, 0.16]);
  }
  return b.mesh('Orchard');
}

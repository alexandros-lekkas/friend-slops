/** The grassy opening between the strand and the oaks. Use the island's soil, stones and plants. */
import * as THREE from 'three';
import { Clay } from '../render/clay';
import { rand, shape } from '../render/kit';
import { shapeOf } from '../render/land';
import { FOLIAGE, GROUND, SMOOTH, STONE, LIVING, WOOD_X } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { draws, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { blossom, bracken, deadfall } from './meadow';
import { wetFeet } from './lagoon';
import { daylight, earth } from './day';
import { GATES, TREES, ROCKS, SEATS, TORCHES, gatePoint, LANE_Z, laneEnd, crowds, inland, land, terraceAt, traffic } from './layout';
import { paved, SLAB, slabs } from './square';
import type { Sway } from './toys';

const { sin, cos, abs, max, hypot } = Math;
const fade = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);

/** Warm limestone, a clay border round the square, and Slop's own star in the middle of it. */
export function square(): THREE.Object3D {
  const all = slabs(), root = new THREE.Group(), m = new THREE.Object3D();
  const looks = ['#b8a27a', '#a8906a', '#c4b088', '#9c4f36'];
  looks.forEach((color, k) => {
    const mine = all.filter((s) => (s.edge ? 3 : s.shade) === k);
    if (!mine.length) return;
    const c = new Clay(91 + k);
    c.box([0, 0, 0], [0.955, 0.16, 0.955], { color, pattern: SMOOTH, bevel: 0.035, rough: 0.004, vary: 0.05 });
    const g = c.geometry();
    slim(g);
    const mesh = new THREE.InstancedMesh(g, daylight, mine.length);
    mine.forEach((s, i) => {
      m.position.set(s.x, land(s.x, s.z) + SLAB - 0.08, s.z);
      m.rotation.set(0, s.turn, 0);
      m.scale.set(s.wide / 1.0, 1, s.long / 1.0);
      m.updateMatrix();
      mesh.setMatrixAt(i, m.matrix);
    });
    mesh.name = 'slabs';
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
  });
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5, r = i % 2 ? 0.86 : 1.62;
    return new THREE.Vector2(r * sin(a), r * cos(a));
  }));
  const inlay = shape(new THREE.ExtrudeGeometry(star, { depth: 0.02, bevelSize: 0.05, bevelThickness: 0.012, bevelSegments: 2 }).rotateX(-Math.PI / 2), '#d9a400', SMOOTH, { at: [0, land(0, 0) + SLAB - 0.022, 0] });
  const mesh = new THREE.Mesh(inlay, daylight);
  mesh.receiveShadow = true;
  root.add(mesh);
  return root;
}

/** The trees and the outcrops on the far shore share the same footing. */
export function* headlands() {
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, d = 22 + rand(i) * 4 + 8 * max(0, cos(a), -sin(a));
    const x = d * sin(a), z = d * cos(a);
    if (z < -16 && abs(x) < 7) continue;
    if (cos(a) > 0.35 && rand(i + 80) < 0.54) continue;
    if (laneEnd && x > 15 && Math.abs(z - LANE_Z) < 12) continue;
    const high = 0.15 + rand(i + 89) ** 2 * 7.3 + max(0, -cos(a)) * 3.2;
    yield { x, z, high, i };
  }
}

export function island(extension = 0) {
  const steps = PLAIN ? 50 : 68;
  const g = new THREE.PlaneGeometry(extension || 58, 58, extension ? Math.ceil(extension) : steps, steps).rotateX(-Math.PI / 2);
  if (extension) g.translate(29 + extension / 2, 0, 0);
  const p = g.getAttribute('position'), color = new Float32Array(p.count * 4), soil = new Float32Array(p.count * 4);
  const grass = new THREE.Color('#717e37'), deep = new THREE.Color('#39522c'), sand = new THREE.Color('#a5855b'), wet = new THREE.Color('#534438');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = land(x, z);
    const patch = 0.27 + 0.21 * sin(x * 0.58 - z) + 0.24 * sin(x + z * 0.43) + 0.08 * rand(i);
    const edge = fade((1.14 - inland(x, z) + patch * 1.01) / 1.27);
    const path = traffic(x, z) * (1 - edge) * (0.86 + 0.19 * patch);
    p.setY(i, h);
    c.copy(grass).lerp(deep, patch + 0.27 * fade((hypot(x, z) - 6) / 6)).lerp(sand, edge).lerp(wet, fade((0.49 - h) / 0.69));
    color.set([c.r, c.g, c.b, GROUND + 0.33 * path], i * 4);
    soil.set([path, edge, 0, 64], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  g.setAttribute('soil', new THREE.BufferAttribute(soil, 4));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, earth);
  mesh.receiveShadow = true;
  return mesh;
}

/** Bent blades with tapered tips. The upward normals keep a patch lit as one. */
function turf() {
  const pos: number[] = [], colors: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let i = 0; i < (PLAIN ? 6 : 8); i++) {
    const a = i * 2.4, r = 0.26 * Math.sqrt(rand(i)), h = 0.125 + 0.145 * rand(i + 34);
    const n = pos.length / 3;
    for (const [t, s] of [[0, -1], [0, 1], [0.61, -1], [0.61, 1], [1, 0]]) {
      const along = r + t * t * (0.09 + r * 0.5), w = s * (0.035 - t * 0.018);
      pos.push(along * sin(a) + w * cos(a), t * h - 0.074 * (1 - t), along * cos(a) - w * sin(a));
      const l = 0.53 + 0.49 * rand(i + 89);
      colors.push((0.024 + 0.083 * t) * l, (0.05 + 0.136 * t) * l, 0.019 + 0.006 * t, FOLIAGE + 0.28 * t);
      normals.push(sin(a) * 0.21, 0.978, cos(a) * 0.21);
    }
    indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3, n + 2, n + 4, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(indices);
  return g;
}

function outcrop(large: boolean) {
  const c = new Clay(37);
  if (large) {
    c.blob([0, 0, 0], [2.4, 2.29, 2.15], { color: '#887f70', pattern: STONE, lump: 0.085, fine: 12 });
    c.blob([1.54, -0.51, 0.58], [1.71, 1.72, 1.84], { color: '#776e61', pattern: STONE, lump: 0.084, fine: 10 });
  } else c.blob([0, 0.24, 0], [0.98, 0.82, 0.88], { color: '#91826b', pattern: STONE, lump: 0.071, fine: 10 });
  return c.geometry();
}

/** One draw per species. The leaves share the island's wind and detail levels. */
export async function grove(root: THREE.Group, flowers: Sway[]) {
  type Kind = 'rock' | 'boulder' | 'shroom' | 'fern' | 'grass' | 'blossom';
  const list = new Map<Kind, THREE.Matrix4[]>(), m = new THREE.Object3D();
  function add(kind: Kind, x: number, z: number, size: number, y = land(x, z), tall = 1) {
    // The slabs stay clear, and what leans over them stands back.
    if (y < 2 && paved(x, z, kind === 'grass' ? 0.1 : kind === 'rock' ? 0.7 * size : 0.45 * size)) return;
    if (!list.has(kind)) list.set(kind, []);
    m.position.set(x, y, z);
    m.rotation.y = 6.28 * rand(x * 3 + z);
    m.scale.set(size, size * tall, size);
    m.updateMatrix();
    list.get(kind)!.push(m.matrix.clone());
  }
  function bed(x: number, z: number, size: number) {
    add('rock', x, z, size * 0.56, land(x, z) - size * 0.28);
    for (let j = 0; j < (PLAIN ? 3 : 6); j++) {
      const a = 2.4 * j + x, u = x + sin(a) * size, v = z + cos(a) * size;
      add(j === 1 ? 'blossom' : 'fern', u, v, size * (0.38 + 0.46 * rand(a)));
    }
  }
  for (const side of [-1, 1]) for (let j = 0; j < 5; j++) {
    const x = side * (2.31 + 0.25 * sin(j * 2.4)), z = -15.75 + j * 0.79;
    add('fern', x, z, 0.91 - 0.073 * j);
    add('rock', x + side * 0.39, z, 0.46, land(x, z) - 0.12, 0.53);
  }
  const verge = new Clay(705);
  // Little families at either end of each log, and on the grassy banks of the fork.
  for (const { x, z } of [SEATS[0], SEATS[3], SEATS[4], SEATS[7], { x: 2.85, z: -0.65 }, { x: -3.2, z: -2.6 }]) {
    const side = Math.sign(x);
    add('shroom', x - side * 0.83, z, 0.27, undefined, 1.43);
    add('shroom', x - side * 0.62, z + 0.38, 0.18, undefined, 1.3);
    add('shroom', x - side * 1.13, z + 0.17, 0.12, undefined, 1.3);
    for (let i = 0; i < 2 && !paved(x - side * 0.9, z - 0.4, 0.2); i++) {
      const u = x - side * (0.86 + 0.16 * i), v = z - 0.39 - 0.1 * i;
      verge.at([u, land(u, v) + 0.086, v], [1.32, x + i * 1.7, 0.45], () => {
        verge.lathe([0, 0, 0], [[0, -0.15], [0.07, -0.1], [0.099, -0.02], [0.093, 0.04], [0, 0.06]], 8, { color: '#b46527', pattern: WOOD_X });
        verge.lathe([0, 0, 0], [[0.106, 0.02], [0.1, 0.089], [0.017, 0.119], [0.012, 0.16]], 8, { color: '#634224', wobble: 0.08 });
      });
    }
  }
  for (let i = 0; i < (PLAIN ? 90 : 160); i++) {
    const x = rand(i + 312) * 24 - 9, z = rand(i + 901) * 28 - 15, edge = inland(x, z);
    if (paved(x, z, 0.35) || traffic(x, z) > 0.74 || edge < 0 || (edge > 3 && traffic(x, z) < 0.15)) continue;
    const r = 0.075 + 0.25 * rand(i);
    verge.blob([x, land(x, z) - r * 0.23, z], [r * 1.14, r * 0.48, r], { pattern: STONE, color: '#887159', fine: 5 });
    verge.blob([x + r, land(x + r, z), z], [r * 0.41, r * 0.18, r * 0.33], { pattern: STONE, color: '#726454', fine: 4 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      if (side < 0 || i > 5 || i % 2) continue;
      const z = i * 0.73 + 5.4, x = side * (2.65 + 0.83 * cos(i * 0.64));
      add('fern', x, z, 0.39 + 0.28 * rand(i));
      if (i % 3 === 0) add('blossom', x, z, 0.38 + 0.21 * rand(i));
    }
  }
  for (const side of [-1, 1]) {
    // Tall leaves enclose the view from the sand but keep clear of the landing party.
    for (let i = 0; i < 4; i++) {
      const z = 10.1 + i * 0.96, x = side * (3.15 + 0.18 * cos(i * 2.4));
      if (i !== 2 && (side > 0 || i === 0)) add('fern', x, z, 0.68 + 0.06 * i, land(x, z) - 0.07);
      if (i === 0 || i === 3) for (let j = 0; j < 3; j++) {
        add('blossom', x - side * (0.32 + 0.47 * j), z - 0.35 * sin(j * 3.9), 0.61 + 0.36 * rand(z + j));
      }
      if (i > 1) add('shroom', x - side * 1.19, z + side * 0.23, 0.14 + 0.11 * rand(i), land(x - side * 1.19, z + side * 0.23), 1.53);
    }
  }
  for (const [x, z] of [[-3.15, 8.52], [3.14, 10.1], [2.76, 12.54], [-4.72, 11.4], [-4.48, 12.84]]) {
    add('rock', x, z, 0.98, land(x, z) - 0.25, 0.66);
  }
  for (const [x, z] of [[-2.76, 8.19], [-3.23, 10.1], [3.26, 10.4], [2.4, 9.7], [2.77, 12.22]]) {
    for (let j = 0; j < 2; j++) add('blossom', x + 0.38 * sin(j * 2.4), z + 0.54 * cos(j * 2.4), 0.63 + j * 0.035);
  }
  for (const [x, z] of [[-2.14, 12.07], [6.8, 1.3]]) {
    verge.at([x, land(x, z) + 0.09, z], z, () => {
      for (let i = 0; i < 3; i++) verge.at([i * 0.18, 0, i % 2 * 0.22], [0.9, i, 0.32], () => {
        verge.blob([0, 0, 0], [0.078, 0.116, 0.078], { color: '#b57232', pattern: WOOD_X, fine: 6 });
        verge.blob([0, 0.086, 0], [0.093, 0.067, 0.093], { color: '#683b22', pattern: LIVING, fine: 6 });
        verge.tube([[0, 0.1, 0], [0.02, 0.18, 0]], 0.015);
      });
    });
  }
  // A low fringe below the hollow end leaves its opening clear.
  for (const [x, z, size] of [[-4.1, 12.64, 1.22], [-3.24, 12.13, 0.78], [-2.46, 12.37, 0.62], [-3.84, 11.98, 0.59]]) {
    add('fern', x, z, size);
    add('blossom', x + 0.19, z + 0.08, 0.74);
  }
  deadfall(verge);
  await breathe();
  for (let i = 0; i < 10; i++) {
    const z = i * 0.92 - 0.74, x = 13.45 + 0.37 * sin(z);
    if (crowds(x, z, 3.5)) continue;
    add('rock', x, z, 1 + 0.42 * rand(i), land(x, z));
    add('fern', x - 0.56, z, 1.11, land(x, z) + 0.74);
  }
  for (const [x, z] of TREES) {
    bed(x, z, 1.36);
  }
  for (const [x, z] of TORCHES) bed(x + Math.sign(x) * 0.7, z, 0.93);
  for (const rock of ROCKS) add('fern', rock.x - 0.75 * rock.r, rock.z + 0.13, rock.r * 0.66, rock.top - 0.2);

  for (const gate of GATES.slice(1)) for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const [x, z] = gatePoint(gate, 18.2 - i, side * (6.6 - i * 0.43));
      add('rock', x, z, 1.48 - i * 0.33, land(x, z) - 0.14);
      add('fern', x - 0.27, z, 1.09, land(x, z) + 0.44);
    }
  }
  for (const gate of GATES) if (gate.clearing) {
    for (const side of [-1, 1]) {
      const [x, z] = gatePoint(gate, 15.4, side * 3.85);
      bed(x, z, 0.93 + 0.24 * rand(x + z));
      for (let i = 0; i < 4; i++) {
        const [u, v] = gatePoint(gate, 13.5 + rand(i + x), side * (3.1 + i * 0.7));
        add('blossom', u, v, 0.51 + 0.24 * rand(i + v));
      }
    }
  }
  for (let x = 30; x < laneEnd; x += 12) for (const side of [-1, 1]) {
    const z = LANE_Z + side * (3.4 + rand(x));
    bed(x, z, 1.55);
    bed(x + 1.7 * side, z + 1.4 * side, 1.04);
  }
  if (laneEnd) for (let i = -3; i <= 3; i++) {
    bed(laneEnd + 10 + 2 * cos(i), LANE_Z + i * 2.1, 1.65);
  }
  // Roots and scree have spread down from the ledges to the water.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = -11.85 + side * (2.79 + rand(i) * 1.75), z = -6.84 - 0.58 * i;
      const h = 0.17 + i * 0.62, r = 1.01 + rand(i + 1) * 0.54;
      verge.blob([x, h, z], [r, r * 0.86, r * 1.15], { color: '#88806e', pattern: STONE, lump: 0.07, fine: 9 });
      verge.blob([x, h + 0.61 * r, z], [0.72 * r, 0.28 * r, 0.73 * r], { color: '#6e7c37', fine: 8, lump: 0.064 });
      add('fern', x - side * 0.66, z, 0.69, h + r * 0.76);
      if (i % 3 === 0) add('blossom', x - side * 0.48, z + 0.17, 0.79, h + r * 0.82);
    }
  }
  // The cut end of the fallen oak sits in a bed of bracken and oxeyes.
  for (const [x, z, size] of [[-3.54, 12.02, 0.94], [-2.64, 12.21, 0.72], [-2.4, 11.26, 0.55], [2.83, 11.73, 0.77], [2.12, 10.02, 0.68]]) {
    add('fern', x, z, size);
    add('blossom', x + 0.17, z + 0.16, size * 0.86);
  }
  // Follow the actual strand. Each rush grows from the mud, clear of the jumps.
  for (const z of [-4.6, -4.25, -2.35, -1.9, 0.8, 1.22, 7.56, 8.04, 8.42, 9.84]) {
    const x = -8 - inland(-8, z) + 0.24;
    for (let j = 0; j < 11; j++) {
      const a = j * 2.4, u = x + 0.26 * cos(a), v = z + 0.29 * sin(a);
      const h = 0.31 + 0.52 * rand(z + j), lean = 0.13 + 0.21 * rand(j);
      verge.sheet((s, t) => {
        const w = (s - 0.5) * 0.078 * (1 - t * t);
        return [u + lean * t * t * cos(a) - w * sin(a), -0.07 + h * t, v + lean * t * t * sin(a) + w * cos(a)];
      }, 1, 3, { color: j % 3 ? '#6d8536' : '#9d9a3e', pattern: FOLIAGE, light: (_, t) => 0.36 + t });
      if (j % 6 === 0) {
        verge.tube([[u, -0.08, v], [u, h, v]], 0.012, { color: '#72813f', sides: 3, steps: 1 });
        verge.blob([u, h, v], [0.033, 0.109, 0.033], { color: '#683b22', fine: 5 });
      }
    }
  }
  for (const [x, z] of [[-2.85, 1.74], [2.77, -1.32], [-3.23, -2.43], [2.8, 2.86]]) {
    add('fern', x, z, 0.63);
    add('fern', x + 0.4, z - 0.26, 0.42);
  }
  const edges = wetFeet(verge.mesh());
  edges.castShadow = false;
  root.add(edges);
  await breathe();
  for (const r of ROCKS.slice(0, 5)) {
    add('rock', r.x - 0.32, r.z, r.r * 0.98, 0.05, r.top * 0.58);
  }

  for (const { x, z, high, i } of headlands()) {
    add('boulder', x, z, 1.05 + 0.94 * rand(i + 33), high * 0.33 - 0.47, 0.46 + high * 0.12);
    if (i % 3 === 0 || high > 3) add('fern', x * 0.92, z * 0.92, 2.53, high * 0.56);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (side === -1 ? 5 : 2); i++) {
      const x = side * (5.9 + i * 0.86), z = -19 + i;
      add('rock', x, z, 1.7, land(x, z), 1.2 + 0.6 * rand(i));
      bed(x, z + 1.6, 1.3);
    }
    for (let i = 0; i < 3; i++) bed(side * (4.11 + rand(i) * 1.4), 7.7 + i, 0.68);
  }
  for (let i = 0; i < (PLAIN ? 570 : 1340); i++) {
    const x = rand(i + 23) * 30 - 11, z = rand(i + 4716) * 31 - 17, r = hypot(x, z);
    if (terraceAt(x, z) || inland(x, z) < 3.4 || traffic(x, z) > rand(i - 88) * 0.59) continue;
    if (r > 9.5 && abs(x) > 4 && i % 6 === 1) add(i % 18 === 1 ? 'blossom' : 'fern', x, z, 0.37 + rand(i) * 0.45);
    else add('grass', x, z, 0.28 + rand(i) * (r < 6 ? 0.21 : 0.63));
  }
  // Islands of soft turf follow the fork. More shoots grow in the shade and along the verge.
  for (let i = 0; i < (PLAIN ? 320 : 1000); i++) {
    const x = rand(i + 773) * 20 - 7, z = rand(i + 1199) * 28 - 15;
    if (terraceAt(x, z) || inland(x, z) < 0.86 || traffic(x, z) > 0.44) continue;
    if (i % 27 === 0 && traffic(x, z) > 0.015) add('blossom', x, z, 0.53 + 0.44 * rand(i));
    const patch = 0.5 + 0.25 * sin(x * 1.5 + z * 1.93) + 0.25 * cos(z * 0.85 - x * 1.6);
    const scale = 0.36 + 0.67 * patch + 0.12 * rand(i + 4);
    for (let j = 0; j < 5; j++) {
      const a = i + j * 2.4, u = x + sin(a) * j * 0.14, v = z + cos(a) * j * 0.14;
      add('grass', u, v, scale * (1.13 - j * 0.08), land(u, v) - 0.016, 0.61 + 0.28 * patch);
    }
  }
  // Store the pressure from a sole in a 40 cm patch. A draw reads the same cell
  // for every blade in the patch, without searching through the tracks.
  const pressed = new Float32Array(128 * 128);
  const cell = (x: number, z: number) => Math.floor(x * 2.5 + 64) + Math.floor(z * 2.5 + 64) * 128;
  const visible: Array<(frustum: THREE.Frustum, party: number) => void> = [], eye = new THREE.Vector3();
  await breathe();
  for (const [kind, matrices] of list) {
    const g = kind === 'grass' ? turf() : kind === 'fern' ? bracken()
      : kind === 'blossom' ? blossom() : kind === 'shroom' ? shapeOf(kind, false) : outcrop(kind === 'boulder');
    slim(g);
    const mesh = new THREE.InstancedMesh(g, daylight, matrices.length);
    mesh.name = kind;
    // Visibility compacts this list each frame. Bend the stem in the source matrix.
    if (kind === 'blossom' || kind === 'shroom') for (const { elements: e } of matrices) {
      const height = e[5];
      flowers.push({ x: e[12], y: e[13], z: e[14], bend(dx, dy, dz) {
        e[4] = dx * height;
        e[5] = (1 + dy) * height;
        e[6] = dz * height;
      } });
    }
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.onBeforeRender = () => draws(g, kind === 'boulder' ? 68 : kind === 'rock' ? 33 : PLAIN ? 24 : 18);
    mesh.onAfterRender = () => whole(g);
    if (!g.boundingSphere) g.computeBoundingSphere();
    const bounds = matrices.map((v) => g.boundingSphere!.clone().applyMatrix4(v));
    const patches = kind === 'grass' ? matrices.map(m => cell(m.elements[12], m.elements[14])) : undefined;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    visible.push((frustum, party) => {
      let n = 0;
      for (let i = 0; i < matrices.length; i++) {
        if (!frustum.intersectsSphere(bounds[i])) continue;
        if ((kind === 'fern' || kind === 'blossom' || kind === 'shroom') && i % (party >= 4 ? 6 : 3) && bounds[i].center.distanceToSquared(eye) > (PLAIN ? 78 : 240) / Math.max(1, party)) continue;
        if (kind === 'grass') {
          const reach = (PLAIN ? 90 : 215) / Math.max(1, party * party * 0.48);
          if (bounds[i].center.distanceToSquared(eye) > reach && i % (party >= 4 ? 12 : 6)) continue;
        }
        mesh.setMatrixAt(n, matrices[i]);
        if (patches) mesh.instanceMatrix.array[n * 16 + 5] *= 1 - pressed[patches[i]] * 0.93;
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    });
    root.add(mesh);
    await breathe();
  }
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  function show(camera: THREE.Camera, party: number) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    frustum.setFromProjectionMatrix(vp);
    root.worldToLocal(eye.copy(camera.position));
    for (const draw of visible) draw(frustum, party);
    pressed.fill(0);
  }
  return { show, press(x: number, z: number, weight: number) {
    const i = cell(x, z);
    if (Math.abs(x) < 25.6 && Math.abs(z) < 25.6) pressed[i] = max(weight, pressed[i]);
  } };
}

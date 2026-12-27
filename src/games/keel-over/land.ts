import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { box, join, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { GLOW, IRON, LEAF, STONE, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { boulder, bush, cliff, rock } from '../../render/plants';
import { lifering } from './gate';
import { falls, shoreAt } from './water';

const { sin, cos, min, max, abs, floor, PI } = Math;
export const random = (n: number) => { const a = sin(n * 71.57 + 0.43) * 43758.5453; return a - floor(a); };
const step = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function noise(x: number, y: number) {
  const i = floor(x), j = floor(y), u = step(0, 1, x - i), v = step(0, 1, y - j), at = (a: number, b: number) => random(a * 57.3 + b * 113.7);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
const FALLS = -27;
/** Height of a wall `d` metres behind its shore: a shelf with trees, a face of rock, then alps. */
function height(d: number, z: number, side: number) {
  const far = z * 0.05 + side * 7, ridge = 1 - abs(2 * noise(z * 0.06 + side * 9, d * 0.05 + 3) - 1);
  const cleft = side > 0 ? 1 - 0.35 * Math.exp(-(((z - FALLS) / 2.6) ** 2)) : 1;
  const face = step(3 + 4 * noise(far * 2, 5), 17, d) * (7 + 12 * noise(far, 1)) * cleft;
  const alps = step(14, 46, d) * (15 + 22 * ridge);
  return -1.6 + 1.5 * step(-0.4, 1.4, d) + d * 0.11 + face + alps + (noise(d * 0.5, z * 0.4 + side * 40) - 0.5) * (0.9 + d * 0.09) + (noise(d * 0.17, z * 0.15) - 0.5) * d * 0.2;
}
const spot = (d: number, z: number, side: number): Vec3 => [side * (shoreAt(z, side) + d), height(d, z, side), z];

function wall(side: number) {
  const depth = [-1, 0, 0.6, 1.4, 2.4, 3.6, 5, 6.5, 8, 9.5, 11, 12.5, 14, 16, 18, 21, 24, 28, 32, 37, 42, 48, 56], along = 96;
  const at: number[] = [], paint: number[] = [], index: number[] = [], c = new Color(), other = new Color();
  for (let i = 0; i <= along; i++) for (const d of depth) {
    const z = 16 - i * 1.75 * (1 + i * 0.004), [x, y] = spot(d, z, side);
    at.push(x, y, z);
    const steep = (height(d + 0.8, z, side) - height(d - 0.8, z, side)) / 1.6, mottle = noise(x * 0.3, z * 0.3), wet = step(0.9, -0.3, y);
    c.set('#4c6637').lerp(other.set('#83964a'), mottle);
    c.lerp(other.set('#73777a').lerp(new Color('#a5a49b'), noise(y * 0.9, z * 0.13)), step(0.62, 1.1, steep + mottle * 0.25));
    c.lerp(other.set('#8d8f8e'), step(17, 24, y));
    c.lerp(other.set('#f1f0ea'), step(23, 28, y + mottle * 7 - steep * 2.2));
    c.lerp(other.set('#3a413b'), wet * 0.85);
    paint.push(c.r, c.g, c.b, STONE);
  }
  const n = depth.length;
  for (let i = 0; i < along; i++) for (let j = 0; j < n - 1; j++) {
    const a = i * n + j, b = a + n;
    index.push(...(side < 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(paint), 4));
  g.setIndex(index); g.computeVertexNormals();
  const mesh = new Mesh(g, surface); mesh.receiveShadow = true;
  return mesh;
}
/** A fir of ragged skirts, one metre tall. */
function fir(seed: number) {
  const parts = [shape(tube(0.012, 0.03, 0.4, 5), '#5a4536', WOOD_Z, { at: [0, 0.1, 0] })];
  for (let k = 0; k < 6; k++) {
    const f = k / 6, g = new CylinderGeometry(0.006, 0.2 * (1 - f) ** 0.85 + 0.028, 0.27 - f * 0.1, 9, 1, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) {
      const r = 0.74 + 0.5 * random(i % 10 % 9 + k * 13 + seed * 31);
      p.setXYZ(i, p.getX(i) * r, p.getY(i) - (r - 0.9) * 0.13, p.getZ(i) * r);
    }
    g.computeVertexNormals();
    parts.push(shape(g, ['#2f4a35', '#36543a', '#3e5d3f', '#47683f', '#52734a', '#5d7d4f'][k], LEAF, { at: [0.012 * sin(k * 2 + seed), 0.27 + f * 0.67, 0], turn: [0, k * 1.1, 0] }));
  }
  return join(parts);
}
function forest() {
  const group = new Group(), many = 300;
  for (let kind = 0; kind < 3; kind++) {
    const trees = new InstancedMesh(fir(kind), surface, many), m = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color();
    let n = 0;
    for (let i = kind; n < many && i < 9000; i += 3) {
      const side = i % 2 ? 1 : -1, z = 6 - 100 * random(i + 1) ** 1.25, d = 0.9 + 25 * random(i + 4000) ** 1.5, [x, y] = spot(d, z, side);
      const steep = height(d + 0.7, z, side) - height(d - 0.7, z, side);
      if (steep > 1.9 || y > 20 || noise(x * 0.16, z * 0.16) < 0.4 || (side > 0 && abs(z - FALLS) < 3) || (side < 0 && z > -17 && z < -8 && d < 4)) continue;
      const tall = 2 + 3.4 * random(i + 77);
      m.compose(new Vector3(x, y - 0.25, z), turn.setFromAxisAngle(up, i), new Vector3(tall * (0.9 + 0.35 * random(i)), tall, tall * (0.9 + 0.35 * random(i))));
      trees.setMatrixAt(n, m);
      trees.setColorAt(n++, c.setHSL(0.24 + 0.1 * random(i + 9), 0.26, 0.7 + 0.26 * random(i + 5)));
    }
    trees.count = n; trees.frustumCulled = false;
    group.add(trees);
  }
  return group;
}
function cascade() {
  const at: number[] = [], uv: number[] = [], index: number[] = [], rows = 26;
  for (let i = 0; i <= rows; i++) {
    const d = 0.2 + 17 * (i / rows), z = FALLS + 0.7 * sin(d * 0.8), half = 1.7 - 0.8 * i / rows;
    for (const s of [-1, 1]) { const [x, y] = spot(d, z, 1); at.push(x - 0.55, y + 0.35, z + s * half); uv.push((s + 1) / 2, i / rows * 3); }
    if (i) { const a = i * 2; index.push(a - 2, a - 1, a, a, a - 1, a + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  const material = falls(); material.side = 2;
  return new Mesh(g, material);
}
/** A red net shed on its pier, with a seine drying between the posts and a skiff tied up below. */
function landing() {
  const p: BufferGeometry[] = [];
  for (const x of [-2.4, 0, 2.4]) for (const z of [-1.65, 1.65]) p.push(shape(tube(0.14, 0.19, 3.2), '#5c4a3c', WOOD_Z, { at: [x, -1.06, z] }));
  for (let i = 0; i < 12; i++) p.push(shape(box(6.5 + 0.2 * random(i), 0.17, 0.33), ['#94775b', '#a08466', '#87694f'][i % 3], WOOD_X, { at: [0, 0.47, (i - 5.5) * 0.345] }));
  for (let i = 0; i < 17; i++) p.push(shape(box(0.246, 2.2, 2.5), ['#b0452f', '#a53f2c', '#b94e35'][i % 3], WOOD_Z, { at: [(i - 8) * 0.25, 1.65, -0.3] }));
  for (const x of [-2.16, 2.16]) p.push(shape(box(0.16, 2.3, 0.16), '#f0e6d0', WOOD_Z, { at: [x, 1.66, 0.96] }));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.push(shape(box(4.9, 0.075, 0.46), i % 2 ? '#55635c' : '#4b5953', WOOD_X,
    { at: [0, 3.52 - i * 0.172, -0.3 + s * (0.13 + i * 0.37)], turn: [s * 0.46, 0, 0] }));
  p.push(shape(box(0.83, 1.63, 0.08), '#2f5454', WOOD_Z, { at: [-0.53, 1.36, 0.99] }), shape(box(1, 0.1, 0.1), '#f0e6d0', WOOD_X, { at: [-0.53, 2.22, 1] }));
  p.push(shape(box(1.06, 0.86, 0.06), '#f0e6d0', WORN, { at: [0.69, 1.85, 0.97] }));
  for (const x of [0.39, 0.69, 0.99]) for (const y of [1.68, 2.02]) p.push(shape(box(0.26, 0.3, 0.04), '#ffd999', GLOW, { at: [x, y, 1.01] }));
  p.push(...lifering(0.3, [-1.48, 1.91, 1.04]));
  for (const x of [2.6, 6.1]) p.push(shape(tube(0.11, 0.18, 5.5), '#7b6350', WOOD_Z, { at: [x, 0.42, 1.4] }), shape(tube(0.15, 0.19, 2.8), '#6f5b49', WOOD_Z, { at: [x, -0.8, -0.1] }));
  for (let i = 0; i < 11; i++) p.push(shape(box(0.36, 0.15, 1.85), i % 2 ? '#9a7f63' : '#8a7056', WOOD_Z, { at: [2.5 + 0.38 * i, 0.4, 0.65] }));
  for (let i = 0; i <= 13; i++) {
    const f = i / 13, sag = sin(PI * f);
    p.push(shape(box(0.03, 1.26, 0.03), '#6d7f77', WORN, { at: [2.6 + f * 3.5, 2.08 - sag * 0.34, 1.42] }));
    if (i % 2 === 0) p.push(shape(tube(0.07, 0.09, 0.18, 7), '#d9803f', WORN, { at: [2.6 + f * 3.5, 2.71 - sag * 0.34, 1.42] }));
    if (i < 13) for (let j = 0; j < 6; j++) p.push(shape(box(0.28, 0.026, 0.026), '#74867d', WORN,
      { at: [2.73 + f * 3.5, 2.66 - j * 0.22 - sag * 0.34, 1.42], turn: [0, 0, -0.28 * cos(PI * f)] }));
  }
  // Fish boxes and a coil of rope by the door.
  for (const [x, y, t] of [[1.7, 0.72, 0.1], [1.75, 1.03, -0.12], [2.35, 0.72, 0.4]]) p.push(shape(box(0.62, 0.28, 0.42), '#c39a62', WOOD_X, { at: [x, y, 1.45], turn: [0, t, 0] }));
  const shed = solid(p, surface); shed.position.set(-15.2, -0.28, -13.2); shed.rotation.y = 0.6;
  return shed;
}
function skiff() {
  // Ribs from stern to bow, each from one gunwale round the keel to the other.
  const rows = 12, across = 8, at: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= across; j++) {
    const f = i / rows, a = (j / across - 0.5) * PI, wide = 0.68 * sin(PI * (0.24 + f * 0.76)) ** 0.65 + 0.01;
    at.push(wide * sin(a), 0.42 + 0.3 * f ** 3 - (0.5 - 0.2 * f ** 4) * cos(a) ** 0.7, (f - 0.45) * 3.6);
    if (i && j) { const k = i * (across + 1) + j; index.push(k, k - 1, k - across - 1, k - 1, k - across - 2, k - across - 1); }
  }
  const hull = new BufferGeometry();
  hull.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  hull.setIndex(index); hull.computeVertexNormals();
  const p = [shape(hull, '#e6d9bd', WOOD_Z), shape(box(0.98, 0.42, 0.07), '#2f6a6d', WOOD_X, { at: [0, 0.2, -1.6] })];
  for (let i = 0; i < rows; i++) for (const s of [0, across]) {
    const k = (i * (across + 1) + s) * 3, n = k + (across + 1) * 3, [x, y, z] = [0, 1, 2].map(o => (at[k + o] + at[n + o]) / 2);
    p.push(shape(box(0.09, 0.08, 0.36), '#2f6a6d', WOOD_Z, { at: [x, y, z], turn: [-(at[n + 1] - at[k + 1]) / 0.3, Math.atan2(at[n] - at[k], 0.3), 0] }));
  }
  for (const z of [-0.8, 0.4]) p.push(shape(box(1.2, 0.07, 0.28), '#a9794c', WOOD_X, { at: [0, 0.27, z] }));
  return solid(p, surface);
}
function buoy() {
  return solid([shape(tube(0.16, 0.36, 0.62, 12), '#d8492f', IRON, { at: [0, 0.2, 0] }), shape(tube(0.265, 0.3, 0.16, 12), '#f3ead6', IRON, { at: [0, 0.22, 0] }),
    shape(tube(0.03, 0.03, 0.5, 6), '#4d5553', IRON, { at: [0, 0.7, 0] }), shape(tube(0.09, 0.09, 0.13, 8), '#ffd27a', GLOW, { at: [0, 0.98, 0] })], surface);
}
/** The place round the raft. What it returns moves it. */
export function land(sea: number) {
  const root = new Group(), water = cascade(), boat = skiff(), buoys = [buoy(), buoy(), buoy()];
  const stones = [boulder(), rock()].flatMap((g, kind) => {
    const spots: [number, number, number][] = kind ? [[-17.5, -4, 0.8], [18.6, -9, 1], [16.7, -1.5, 0.75], [-19.5, -22, 1], [20, -26, 1.1], [15.5, -17, 0.5], [-16.4, -5.6, 0.45]] : [[-20.5, -2, 0.7], [20.5, -5.5, 0.8], [-21, -26, 0.8], [21, -21, 0.75], [19, -36, 0.8]];
    const m = new InstancedMesh(g, surface, spots.length), q = new Quaternion();
    spots.forEach(([x, z, s], i) => m.setMatrixAt(i, new Matrix4().compose(new Vector3(x, sea - 0.35 * s, z), q.setFromAxisAngle(new Vector3(0, 1, 0), i * 1.9), new Vector3(s, s, s))));
    m.receiveShadow = true;
    return [m];
  });
  // Bare rock comes through the meadow. Instances of three stones, turned and stretched.
  const crags = [1, 2, 3].map(seed => {
    const m = new InstancedMesh(cliff(7, 5, 4, seed), surface, 9), q = new Quaternion();
    for (let i = 0; i < 9; i++) {
      const k = i * 3 + seed, side = k % 2 ? 1 : -1, z = 2 - k * 2.9 - 3 * random(k), d = 3 + 12 * random(k + 60), [x, y] = spot(d, z, side), s = 0.55 + 0.6 * random(k + 9);
      m.setMatrixAt(i, new Matrix4().compose(new Vector3(x, y - 1.2 * s, z), q.setFromAxisAngle(new Vector3(0, 1, 0), -side * PI / 2 + random(k) - 0.5), new Vector3(s, s * (0.8 + 0.7 * random(k + 4)), s)));
    }
    m.receiveShadow = true; m.frustumCulled = false;
    return m;
  });
  const shrubs = new InstancedMesh(bush(true), surface, 130), q = new Quaternion();
  for (let n = 0, i = 0; n < 130 && i < 3000; i++) {
    const side = i % 2 ? 1 : -1, z = 4 - 48 * random(i + 700), d = 0.8 + 13 * random(i + 900) ** 1.6, [x, y] = spot(d, z, side), s = 0.35 + 0.5 * random(i + 33);
    if (noise(x * 0.3, z * 0.3) < 0.5 || (side > 0 && abs(z - FALLS) < 2.4) || (side < 0 && z > -17 && z < -8 && d < 4)) { shrubs.count = n; continue; }
    shrubs.setMatrixAt(n++, new Matrix4().compose(new Vector3(x, y - 0.08, z), q.setFromAxisAngle(new Vector3(0, 1, 0), i), new Vector3(s, s, s)));
    shrubs.count = n;
  }
  shrubs.frustumCulled = false;
  boat.position.set(-10.6, sea, -10.2);
  [[-9.5, -4.5], [12, -9], [7, -22]].forEach(([x, z], i) => buoys[i].position.set(x, sea, z));
  root.add(wall(-1), wall(1), forest(), water, landing(), boat, ...buoys, ...stones, ...crags, shrubs);
  return {
    root, foot: spot(0.2, FALLS, 1),
    move(time: number) {
      water.material.uniforms.time.value = time;
      boat.rotation.set(0.03 * sin(time * 0.9), 0.75 + 0.05 * sin(time * 0.3), 0.05 * sin(time * 1.1));
      boat.position.y = sea + 0.04 * sin(time * 0.9);
      buoys.forEach((b, i) => { b.rotation.set(0.13 * sin(time * 1.3 + i), 0, 0.14 * cos(time * 1.1 + i * 2)); b.position.y = sea + 0.06 * sin(time * 1.2 + i * 3); });
    },
  };
}

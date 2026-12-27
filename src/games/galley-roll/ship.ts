/** The galley itself: a round-bellied ship from inside, painted often and kept warm. */
import { ExtrudeGeometry, Group, Path, Shape, TorusGeometry, type BufferGeometry, type Mesh } from 'three';
import { ball, block, box, crate, rand, rope, shape, smooth, solid, surface, tube, type Vec3 } from '../../render/kit';
import { CANVAS, GLOW, METAL, PLASTER, SMOOTH, WOOD_X, WOOD_Z } from '../../render/patterns';
import { brass, cream, food, pan } from './food';
import { STATIONS } from './rules';

const { sin, cos, PI, abs, atan } = Math;
const TEAL = '#2c6d70', DARK = '#1f4c52', WALL = '#cfe0cf', RED = '#c9472f';
/** The deck above is bent like every deck. */
const top = (x: number) => 3.62 - x * x * 0.024;
const PORTS = [-3.55, 0.62, 4.35];
export const HATCH = { wide: 3.05, low: 1.1, high: 2.98 };

function arch(z: number, deep: number, wide: number): BufferGeometry {
  const s = new Shape(), n = 14;
  s.moveTo(-6, top(6));
  for (let i = 1; i <= n; i++) s.lineTo(-6 + 12 * i / n, top(-6 + 12 * i / n));
  for (let i = n; i >= 0; i--) { const x = -6 + 12 * i / n; s.lineTo(x, top(x) - deep - Math.max(0, abs(x) - 4.7) ** 2 * 0.35); }
  return shape(new ExtrudeGeometry(s, { depth: wide, bevelEnabled: false }), TEAL, PLASTER, { at: [0, 0, z - wide / 2] });
}

export function ship() {
  const root = new Group(), hull: BufferGeometry[] = [], shiny: BufferGeometry[] = [], wood: BufferGeometry[] = [];
  // Deck: planks along the ship, pitch between them.
  hull.push(shape(box(12.4, 0.2, 12.6), '#3b2a20', undefined, { at: [0, -0.14, 0] }));
  for (let i = 0; i < 26; i++) for (let j = 0; j < 4; j++) {
    const x = (i - 12.5) * 0.47, n = rand(i * 7 + j * 3), long = 4.1;
    wood.push(shape(box(0.445, 0.1, long - 0.03), ['#a98a63', '#977852', '#b59870', '#a0825b'][Math.floor(n * 4)], WOOD_Z, { at: [x, -0.05, (j - 1.5) * long + (i % 2 ? 0.9 : -0.6)] }));
  }
  // Skirting, or the planks end in the air.
  for (const s of [-1, 1]) hull.push(shape(box(12, 0.2, 0.14), DARK, PLASTER, { at: [0, 0.08, s * 5.55] }));
  // A grating in the middle, where the water goes.
  hull.push(shape(box(2.5, 0.02, 1.9), '#22312f', SMOOTH, { at: [0, 0.004, 0.3] }));
  for (let i = 0; i < 9; i++) wood.push(shape(box(0.1, 0.022, 1.9), '#d5a566', WOOD_Z, { at: [-1.2 + i * 0.3, 0.012, 0.3] }));
  for (let i = 0; i < 7; i++) wood.push(shape(box(2.5, 0.02, 0.1), '#cb9a5b', WOOD_X, { at: [0, 0.012, -0.6 + i * 0.3] }));
  for (const s of [-1, 1]) shiny.push(shape(box(2.62, 0.028, 0.07), brass, METAL, { at: [0, 0.012, 0.3 + s * 0.97] }), shape(box(0.07, 0.028, 2), brass, METAL, { at: [s * 1.28, 0.012, 0.3] }));
  // Overhead: painted boards between bent beams.
  for (let i = 0; i < 20; i++) {
    const x = (i - 9.5) * 0.63;
    hull.push(shape(box(0.7, 0.05, 12.3), '#7d8c80', PLASTER, { at: [x, top(x) + 0.12, 0], turn: [0, 0, -atan(x * 0.048)] }));
    hull.push(shape(box(0.615, 0.08, 12), i % 3 ? '#e6e6d2' : '#cfd8c6', PLASTER, { at: [x, top(x) + 0.05, 0], turn: [0, 0, -atan(x * 0.048)] }));
  }
  for (const z of [-5.35, -3.1, -0.9, 1.3, 3.5, 5.6]) {
    hull.push(arch(z, 0.24, 0.2));
    for (const x of [-4.6, -3.1, -1.5, 0, 1.5, 3.1, 4.6]) shiny.push(shape(ball(0.045, 8), brass, SMOOTH, { at: [x, top(x) - 0.12, z + 0.1] }));
  }
  for (const side of [-1, 1]) {
    const wall = new Shape();
    wall.moveTo(-6, 0); wall.lineTo(6, 0); wall.lineTo(6, 3); wall.lineTo(-6, 3); wall.closePath();
    for (const z of PORTS) { const hole = new Path(); hole.absarc(-z, 2.08, 0.72, 0, PI * 2, true); wall.holes.push(hole); }
    hull.push(shape(new ExtrudeGeometry(wall, { depth: 0.14, bevelEnabled: false, curveSegments: 26 }), WALL, PLASTER, { at: [side > 0 ? 5.95 : -6.09, 0, 0], turn: [0, PI / 2, 0] }));
    // Tiles behind the worktop.
    for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) shiny.push(shape(box(0.03, 0.15, 0.27), (i + j) % 2 ? '#f2ead2' : '#58a09c', SMOOTH, { at: [side * 5.94, 1.09 + j * 0.16, -3.4 + i * 0.28] }));
    for (const z of [-5.35, -3.1 + 0.55, -0.9, 1.9, 3.35, 5.6]) {
      // A rib: straight, then into the beam.
      hull.push(shape(box(0.26, 3.1, 0.22), TEAL, PLASTER, { at: [side * 5.9, 1.55, z] }));
      for (let i = 0; i < 6; i++) shiny.push(shape(ball(0.04, 8), brass, SMOOTH, { at: [side * 5.76, 1.35 + i * 0.27, z] }));
    }
    for (const z of PORTS) {
      shiny.push(shape(new TorusGeometry(0.75, 0.105, 10, 36), brass, METAL, { at: [side * 5.92, 2.08, z], turn: [0, PI / 2, 0] }), shape(new TorusGeometry(0.64, 0.035, 8, 32), '#8a6a32', METAL, { at: [side * 5.97, 2.08, z], turn: [0, PI / 2, 0] }));
      for (let i = 0; i < 10; i++) shiny.push(shape(ball(0.05, 8), '#f0cd7c', METAL, { at: [side * 5.82, 2.08 + sin(i * PI / 5) * 0.75, z + cos(i * PI / 5) * 0.75] }));
      // The storm cover, hooked up out of the way.
      shiny.push(shape(tube(0.09, 0.09, 0.3, 10), brass, METAL, { at: [side * 5.86, 2.93, z], turn: [PI / 2, 0, 0] }));
    }
    // Cupboards, with a rail that keeps the plates from leaving.
    hull.push(shape(box(1.62, 0.86, 7.3), DARK, PLASTER, { at: [side * 5.12, 0.5, 0.2] }), shape(box(1.5, 0.12, 7.2), '#16353a', PLASTER, { at: [side * 5.16, 0.06, 0.2] }));
    shiny.push(shape(box(1.78, 0.09, 7.4), '#a9b8b8', METAL, { at: [side * 5.08, 0.97, 0.2] }));
    for (let i = 0; i < 6; i++) {
      const z = -2.85 + i * 1.22;
      hull.push(block(0.06, 0.64, 1.08, i % 2 ? TEAL : '#35797a', PLASTER, 0.02, { at: [side * 4.3, 0.53, z] }));
      shiny.push(shape(tube(0.03, 0.03, 0.42, 8), brass, METAL, { at: [side * 4.21, 0.72, z], turn: [PI / 2, 0, 0] }));
    }
    shiny.push(shape(tube(0.028, 0.028, 7.3, 8), brass, METAL, { at: [side * 4.17, 0.98, 0.2], turn: [PI / 2, 0, 0] }));
    // Pipes, as on any ship: more of them than anybody can explain.
    for (const [i, x, r, c] of [[0, 5.35, 0.09, '#b8683a'], [1, 5.08, 0.055, brass], [2, 5.6, 0.05, RED]] as const) {
      shiny.push(shape(tube(r, r, 11.6, 10), c, METAL, { at: [side * x, 2.78 + i * 0.03, 0], turn: [PI / 2, 0, 0] }));
      for (const z of [-4.3, -2, 0.2, 2.4, 4.6]) shiny.push(shape(tube(r + 0.03, r + 0.03, 0.09, 10), '#8a6a32', METAL, { at: [side * x, 2.78 + i * 0.03, z + i * 0.3], turn: [PI / 2, 0, 0] }));
    }
    shiny.push(shape(new TorusGeometry(0.15, 0.032, 8, 18), RED, SMOOTH, { at: [side * 5.2, 2.55, 2.55], turn: [0, PI / 2, 0] }), shape(tube(0.02, 0.02, 0.25, 6), brass, METAL, { at: [side * 5.2, 2.67, 2.55] }));
  }
  // Forward: a hatch as wide as a shop window.
  for (const side of [-1, 1]) {
    hull.push(shape(box(2.95, 3.3, 0.25), WALL, PLASTER, { at: [side * 4.55, 1.6, -5.72] }));
    hull.push(shape(box(0.24, 3.1, 0.42), TEAL, PLASTER, { at: [side * (HATCH.wide + 0.07), 1.6, -5.62] }));
    for (let i = 0; i < 8; i++) shiny.push(shape(ball(0.045, 8), brass, SMOOTH, { at: [side * (HATCH.wide + 0.07), 1.3 + i * 0.22, -5.4] }));
    // Shelves of crockery behind a bar.
    for (let j = 0; j < 3; j++) {
      const y = 1.28 + j * 0.52;
      wood.push(shape(box(1.75, 0.06, 0.36), '#a8703f', WOOD_X, { at: [side * 4.25, y, -5.42] }));
      shiny.push(shape(tube(0.018, 0.018, 1.75, 6), brass, METAL, { at: [side * 4.25, y + 0.14, -5.26], turn: [0, 0, PI / 2] }));
      for (let i = 0; i < 5; i++) {
        const x = side * 4.25 + (i - 2) * 0.33, n = (i + j * 2 + (side > 0 ? 1 : 0)) % 4;
        if (n === 0) shiny.push(shape(tube(0.11, 0.09, 0.2, 12), ['#d8583c', '#f3ead0', '#4f9a98'][j], SMOOTH, { at: [x, y + 0.13, -5.43] }));
        else if (n === 1) for (let k = 0; k < 3; k++) shiny.push(shape(tube(0.15, 0.1, 0.045, 14), k % 2 ? '#8fc0ba' : cream, SMOOTH, { at: [x, y + 0.055 + k * 0.05, -5.43] }));
        else if (n === 2) shiny.push(shape(tube(0.09, 0.1, 0.24, 12), '#e8b84a', SMOOTH, { at: [x, y + 0.15, -5.43] }), shape(tube(0.095, 0.095, 0.05, 12), '#a8703f', SMOOTH, { at: [x, y + 0.29, -5.43] }));
        else shiny.push(shape(ball(0.12, 12), ['#7a9e4c', '#c9472f', '#d9b05a'][j], SMOOTH, { at: [x, y + 0.13, -5.43] }));
      }
    }
  }
  hull.push(shape(box(6.4, 0.7, 0.25), WALL, PLASTER, { at: [0, 3.3, -5.72] }), shape(box(6.5, 0.17, 0.46), TEAL, PLASTER, { at: [0, HATCH.high, -5.62] }), shape(box(6.2, 1, 0.5), DARK, PLASTER, { at: [0, 0.5, -5.3] }));
  for (let i = 0; i < 5; i++) hull.push(block(1.1, 0.68, 0.05, i % 2 ? TEAL : '#35797a', PLASTER, 0.02, { at: [(i - 2) * 1.2, 0.52, -5.04] }));
  wood.push(block(6.3, 0.12, 0.95, '#c9a06a', WOOD_X, 0.03, { at: [0, 1.05, -5.25] }));
  // Aft: a door against the sea, a lifebuoy and somebody's hammock.
  hull.push(shape(box(12, 3.7, 0.2), WALL, PLASTER, { at: [0, 1.8, 6.02] }), block(1.5, 2.5, 0.14, TEAL, PLASTER, 0.05, { at: [0, 1.35, 5.88] }));
  shiny.push(shape(new TorusGeometry(0.3, 0.05, 8, 24), brass, METAL, { at: [0, 1.25, 5.74] }), shape(new TorusGeometry(0.3, 0.05, 8, 24), brass, METAL, { at: [0, 2.12, 5.78] }), shape(tube(0.27, 0.27, 0.03, 20), '#6fa6ab', SMOOTH, { at: [0, 2.12, 5.8], turn: [PI / 2, 0, 0] }));
  for (let i = 0; i < 3; i++) shiny.push(shape(tube(0.025, 0.025, 0.6, 6), brass, METAL, { at: [0, 1.25, 5.74], turn: [0, 0, i * PI / 3] }));
  for (let i = 0; i < 8; i++) hull.push(shape(new TorusGeometry(0.42, 0.115, 10, 8, PI / 4), i % 2 ? RED : '#f7efd8', SMOOTH, { at: [-2.4, 1.9, 5.82], turn: [0, 0, i * PI / 4] }));
  for (let i = 0; i < 3; i++) hull.push(shape(ball(0.42, 14), ['#dcc79a', '#cdb482', '#e4d3aa'][i], CANVAS, { at: [2 + i * 0.75, 0.4 + (i === 1 ? 0.06 : 0), 5.45], size: [0.95, 1.05, 0.75], turn: [0, 0, i * 0.2 - 0.2] }));
  for (const [i, c] of ['#efbf30', '#efbf30', RED].entries()) hull.push(shape(tube(0.09, 0.3, 1, 12), c, CANVAS, { at: [2 + i * 0.65, 1.85, 5.76], size: [1, 1, 0.5] }));

  // The board: a slab as thick as a tree, and a knife nobody may borrow.
  const { chop, cook, tomato, fish } = STATIONS;
  wood.push(block(1.25, 0.2, 1.75, '#d8a464', WOOD_Z, 0.05, { at: [chop.x, 1.11, chop.z] }));
  // The stove, with a fire in it.
  shiny.push(block(1.5, 0.2, 2.15, '#31383c', METAL, 0.04, { at: [cook.x + 0.12, 1.08, cook.z] }), block(0.08, 0.66, 1.9, '#31383c', METAL, 0.03, { at: [4.24, 0.52, cook.z] }));
  for (let i = 0; i < 5; i++) shiny.push(shape(box(0.03, 0.3, 0.17), i % 2 ? '#ff9a35' : '#ffb84d', GLOW, { at: [4.2, 0.5, cook.z - 0.62 + i * 0.31] }));
  shiny.push(shape(tube(0.17, 0.17, 2.6, 14), '#b8683a', METAL, { at: [5.62, 2.3, cook.z] }), ...[1.5, 2.1, 2.7].map((y) => shape(tube(0.2, 0.2, 0.07, 14), brass, METAL, { at: [5.62, y, cook.z] })));
  for (const d of [-0.48, 0.48]) shiny.push(shape(new TorusGeometry(0.33, 0.03, 6, 24), '#ff8a2c', GLOW, { at: [cook.x, 1.2, cook.z + d], turn: [PI / 2, 0, 0] }));
  root.add(solid(hull, surface), solid(wood, surface), solid(shiny, smooth));

  // Heaps to grab from.
  const heap = (x: number, z: number, kind: 'tomato' | 'fish') => {
    const g = new Group(); g.position.set(x, 1, z); g.scale.setScalar(0.84); root.add(g);
    if (kind === 'tomato') {
      const c = solid([crate(1, '#d09a58').scale(1.2, 0.36, 1.4)], surface); g.add(c);
      for (let i = 0; i < 11; i++) { const f = food('tomato'); f.position.set((i % 3 - 1) * 0.33, 0.3 + (i > 8 ? 0.24 : 0) + rand(i) * 0.05, i > 8 ? (i - 9.5) * 0.4 : (Math.floor(i / 3) - 1) * 0.38); f.rotation.set(rand(i) * 0.6, i, rand(i + 4) * 0.6); f.scale.setScalar(1.05); g.add(f); }
    } else {
      g.add(solid([shape(tube(0.72, 0.58, 0.42, 20), '#4c8fa0', SMOOTH, { at: [0, 0.21, 0] }), shape(tube(0.75, 0.75, 0.06, 20), brass, METAL, { at: [0, 0.4, 0] }),
        ...Array.from({ length: 26 }, (_, i) => shape(box(0.15, 0.12, 0.15), i % 2 ? '#e4f4f3' : '#bfe0e4', SMOOTH, { at: [sin(i * 2.4) * (0.13 + i * 0.019), 0.42 + rand(i) * 0.06, cos(i * 2.4) * (0.13 + i * 0.019)], turn: [i, i * 2, i * 3] }))]));
      for (let i = 0; i < 6; i++) { const f = food('fish'); const a = i * 1.05; f.position.set(sin(a) * 0.33, 0.5 + rand(i) * 0.1, cos(a) * 0.33); f.rotation.set(0, a + 1.9, 0.75 + rand(i) * 0.4); f.scale.setScalar(1.05); g.add(f); }
    }
  };
  heap(tomato.x - 0.05, tomato.z, 'tomato'); heap(fish.x + 0.05, fish.z, 'fish');
  const knife = solid([block(0.03, 0.34, 0.62, '#dfe7e6', METAL, 0.01, { at: [0, 0.2, 0.1] }), shape(tube(0.05, 0.06, 0.36, 10), RED, SMOOTH, { at: [0, 0.33, 0.56], turn: [PI / 2 - 0.1, 0, 0] })]);
  knife.position.set(chop.x - 0.42, 1.17, chop.z - 0.45); knife.rotation.set(0.35, 0.5, 0); root.add(knife);
  // Pots on the fire. Their lids know when it is done.
  const pots = [-0.48, 0.48].map((d) => {
    const g = new Group(), lid = solid([shape(ball(0.36, 18), '#d98246', METAL, { size: [1, 0.26, 1] }), shape(ball(0.065, 10), brass, METAL, { at: [0, 0.13, 0] })]);
    g.position.set(cook.x, 1.2, cook.z + d);
    g.add(solid([shape(tube(0.37, 0.33, 0.36, 20), '#c26f38', METAL, { at: [0, 0.19, 0] }), shape(tube(0.395, 0.395, 0.05, 20), brass, METAL, { at: [0, 0.36, 0] }), ...[-1, 1].map((s) => shape(new TorusGeometry(0.09, 0.025, 6, 14), brass, METAL, { at: [s * 0.4, 0.27, 0], turn: [PI / 2, 0, 0] }))]));
    lid.position.y = 0.39; g.add(lid); root.add(g);
    return Object.assign(g, { lid });
  });

  // Everything that hangs, hangs from where it is hooked.
  const swings: { hook: Group; long: number; late: number }[] = [];
  const hang = (at: Vec3, long: number, ...things: Mesh[]) => {
    const hook = new Group(); hook.position.set(...at); hook.add(...things); root.add(hook);
    swings.push({ hook, long, late: swings.length * 0.37 % 1 });
    return hook;
  };
  const rails: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    rails.push(shape(tube(0.03, 0.03, 7.6, 8), brass, METAL, { at: [side * 4.15, 2.98, -0.6], turn: [PI / 2, 0, 0] }));
    for (const z of [-4.2, -0.6, 3]) rails.push(shape(tube(0.02, 0.02, 0.4, 6), brass, METAL, { at: [side * 4.15, 3.1, z] }));
    [-4.1, -3.3, -2.45, -0.3, 0.65, 1.7, 2.7].forEach((z, i) => {
      // Nothing wide where the camera goes.
      const n = i > 3 ? [1, 4, 1][i - 4] : (i * 2 + (side > 0 ? 3 : 0)) % 5, at: Vec3 = [side * 4.15, 2.96, z];
      const hook = shape(new TorusGeometry(0.05, 0.014, 6, 12, PI * 1.5), brass, METAL, { at: [0, -0.04, 0] });
      if (n === 0 || n === 3) {
        const p = pan(n ? 0.2 : 0.26); p.rotation.set(-PI / 2, 0, 0); p.position.y = n ? -0.84 : -0.9;
        hang(at, 1, p, solid([hook]));
      } else if (n === 1) hang(at, 0.8, solid([hook, shape(tube(0.02, 0.02, 0.5, 6), '#c9d3d2', METAL, { at: [0, -0.32, 0] }), shape(ball(0.13, 14), '#c9d3d2', METAL, { at: [0, -0.62, 0.06], size: [1, 0.75, 1] })]));
      else if (n === 2) hang(at, 0.7, solid([rope([0, 0, 0], [0.02, -0.75, 0], 0, 0.02), ...Array.from({ length: 7 }, (_, k) => shape(ball(0.105, 12), k % 3 ? '#d9a05a' : '#b8607a', SMOOTH, { at: [sin(k * 2.2) * 0.1, -0.2 - k * 0.09, cos(k * 2.2) * 0.1], size: [1, 1.12, 1] }))]));
      else hang(at, 0.6, solid([...Array.from({ length: 5 }, (_, k) => shape(ball(0.085, 12), k % 2 ? '#a8432f' : '#bd5238', SMOOTH, { at: [sin(k / 4 * PI) * 0.16 * (k > 2 ? 1 : 1), -0.12 - k * 0.15, 0], size: [0.9, 1.25, 0.9], turn: [0, 0, 0.5 - k * 0.25] })), hook]));
    });
  }
  root.add(solid(rails));
  const lamps = ([[-1.9, -2, 0.75], [1.9, -2, 0.75], [0, 2.4, 0.6]] as const).map(([x, z, long]) => {
    const bulb = shape(ball(0.125, 14), '#ffdc8a', GLOW, { at: [0, -long, 0] });
    const hook = hang([x, top(x) - 0.05, z], long, solid([bulb, shape(tube(0.014, 0.014, long - 0.1, 6), '#2f3b3f', SMOOTH, { at: [0, -(long - 0.1) / 2, 0] }), shape(tube(0.07, 0.3, 0.2, 18), RED, SMOOTH, { at: [0, -long + 0.17, 0] }), ...[0, 1, 2].map((i) => shape(new TorusGeometry(0.155, 0.011, 6, 20), brass, METAL, { at: [0, -long - 0.02, 0], turn: [0, i * PI / 3, 0] }))]));
    return { hook, long };
  });
  // Flags over the hatch, for no reason but the colour.
  const flags = new Group(), bits: BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.47, y = -0.12 - (1 - (x / 2.9) ** 2) * 0.2, c = [RED, '#f3c53d', '#f7efd8', '#3f8f91', '#2b5a86'][i % 5];
    bits.push(shape(tube(0.19, 0.001, 0.32, 3), c, CANVAS, { at: [x, y - 0.16, 0], size: [1, 1, 0.06] }));
  }
  bits.push(rope([-3, -0.1, 0], [3, -0.1, 0], 0.11, 0.013)); flags.add(solid(bits)); flags.position.set(0, HATCH.high + 0.1, -5.28); root.add(flags);
  return { root, swings, lamps, pots, flags, knife };
}

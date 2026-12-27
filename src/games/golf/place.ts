import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, Vector3 } from 'three';
import { ball, box, rope, shape, solid, surface, tube } from '../../render/kit';
import { fadeTo, hides } from '../../render/makeway';
import { goldenHour, type LitScene, type Mood } from '../../render/light';
import { CANVAS, GLOW, GROUND, PLANKS, PLASTER, SMOOTH, TRUNK, WATER, WOOD_X, WOOD_Z } from '../../render/patterns';
import { plantOf } from '../../render/plants';
import { reducedMotion } from '../../settings';
import type { Anchors } from '../game';
import { CUPS, DRAGON, holes, LENGTH, MILL, RADIUS, WHALE, WHEEL, WIDTH, type Course } from './rules';

export const sunset: Mood = {
  ...goldenHour, direction: [-42, 19, 13], sun: ['#ffb468', 4.6], sky: ['#d3d4ff', '#e0a184', 1.45], fog: ['#d9bfd2', 0.004],
  zenith: '#4f86cf', exposure: 1.17, saturation: 1.14, contrast: 1.04, skin: [0.92, 1.03, 1.06], lamps: undefined,
};
const cream = '#fff1d0', coral = '#f0604f', teal = '#1f9c9a', sun = '#ffc23d', sky = '#5cb8e6', pink = '#f58fae', leaf = '#59b566', wood = '#b9794a', dark = '#23454f';
/** One for each seat, and its pattern below, for whoever sees colours in another way. */
export const paint = ['#ffd23f', '#f2513f', '#2f9be8', '#57c14f', '#a765e0', '#ff8f2b', '#22c3b4', '#ff7fb8'];
const kerbs = [coral, sun, sky, pink, leaf];
/** From the middle of one hole to the next. They lie side by side along the beach. */
const APART = 13.4;
const ring = (r: number, thick: number, sides = 30) => new TorusGeometry(r, thick, 7, sides);
const HOT = new Color('#ff5a3c');
const TAU = Math.PI * 2;
const many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

type Ride = { root: Group; move(t: number, w: Course, dt: number): void };
const rides: (() => Ride)[] = [
  function wheel() {
    const { hub, reach, cars } = WHEEL, root = new Group(), rim = new Group(), parts = [];
    for (const z of [-0.36, 0.36]) {
      parts.push(shape(ring(reach, 0.07, 40), cream, SMOOTH, { at: [0, 0, z] }), shape(ring(reach * 0.62, 0.04), coral, SMOOTH, { at: [0, 0, z] }));
      for (let i = 0; i < cars; i++) parts.push(shape(box(0.07, reach, 0.07), i % 2 ? coral : cream, SMOOTH, { at: [Math.sin(i * TAU / cars) * reach / 2, Math.cos(i * TAU / cars) * reach / 2, z], turn: [0, 0, -i * TAU / cars] }));
    }
    for (let i = 0; i < cars * 3; i++) parts.push(shape(ball(0.075, 6), '#ffdf8a', GLOW, { at: [Math.sin(i * TAU / cars / 3) * (reach + 0.09), Math.cos(i * TAU / cars / 3) * (reach + 0.09), 0.38] }));
    parts.push(shape(tube(0.3, 0.3, 1.1, 16), sun, SMOOTH, { turn: [Math.PI / 2, 0, 0] }));
    rim.add(solid(parts));
    rim.position.y = hub;
    const boats = many(cars, (i) => {
      const color = paint[i % paint.length], g = solid([shape(tube(0.5, 0.36, 0.42, 14), color), shape(ring(0.5, 0.05, 16), cream, SMOOTH, { at: [0, 0.21, 0], turn: [Math.PI / 2, 0, 0] }),
        shape(tube(0.02, 0.62, 0.26, 10), i % 2 ? cream : color, CANVAS, { at: [0, 1, 0] }), ...[-1, 1].map((s) => shape(tube(0.025, 0.025, 0.75, 6), cream, SMOOTH, { at: [s * 0.42, 0.55, 0] }))]);
      root.add(g);
      return g;
    });
    const legs = [-1, 1].flatMap((x) => [-1, 1].map((z) => shape(box(0.17, 3.7, 0.17), teal, WOOD_X, { at: [x * 1.15, hub / 2, z * 0.62], turn: [0, 0, x * 0.66] })));
    root.add(rim, solid([...legs, ...[-1, 1].map((x) => shape(tube(0.3, 0.36, 0.2, 14), sun, SMOOTH, { at: [x * 2.3, 0.1, 0], size: [1, 1, 2.6] }))]));
    root.position.z = WHEEL.z;
    return { root, move(t) {
      const turn = WHEEL.turn(t);
      rim.rotation.z = turn;
      boats.forEach((g, i) => { const a = turn + i * TAU / cars; g.position.set(Math.sin(a) * reach, hub - Math.cos(a) * reach - 0.3, 0); g.rotation.z = Math.sin(t * 2.3 + i) * 0.1; });
    } };
  },
  function mill() {
    const { hub, reach } = MILL, root = new Group(), sails = new Group();
    const body = [...[-1, 1].map((x) => shape(tube(0.62, 0.74, 1.5, 14), cream, PLASTER, { at: [x * 1.22, 0.75, 0] })),
      shape(box(1.7, 0.3, 1.2), cream, PLASTER, { at: [0, 1.35, 0] }), shape(tube(0.95, 1.75, 1.3, 12), cream, PLASTER, { at: [0, 2.05, 0] }),
      shape(tube(0.05, 1.2, 0.95, 12), coral, PLANKS, { at: [0, 3.15, 0] }), shape(ring(0.6, 0.09, 24), sun, SMOOTH, { at: [0, 0.72, 0.62], size: [1, 1.05, 1] }),
      ...[-0.6, 0.6].map((x) => shape(ball(0.24, 12), '#ffe9a8', GLOW, { at: [x, 2.3, 1.12], size: [1, 1.1, 0.4] })), ...[-0.6, 0.6].map((x) => shape(ball(0.1, 8), dark, SMOOTH, { at: [x, 2.3, 1.25], size: [1, 1.1, 0.4] }))];
    for (const x of [-3.7, 3.7]) body.push(shape(tube(0.5, 0.4, 0.55, 14), coral, SMOOTH, { at: [x, 0.27, 1.7 - MILL.z] }), ...many(6, (i) => shape(ball(0.17, 8), i % 2 ? pink : sun, SMOOTH, { at: [x + Math.sin(i) * 0.3, 0.75 + (i % 3) * 0.12, 1.7 - MILL.z + Math.cos(i) * 0.3], size: [1, 1.25, 1] })));
    root.add(solid(body));
    const arms = [shape(ball(0.27, 14), sun, SMOOTH, { at: [0, 0, 0.08] })];
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4, s = Math.sin(a), c = Math.cos(a), at = (along: number, side: number): [number, number, number] => [s * along + c * side, c * along - s * side, 0];
      arms.push(shape(box(0.13, reach + 0.25, 0.12), wood, WOOD_X, { at: at(reach / 2, 0), turn: [0, 0, -a] }), shape(box(0.55, reach * 0.72, 0.05), i % 2 ? coral : cream, CANVAS, { at: at(reach * 0.62, 0.3), turn: [0, 0, -a] }));
    }
    sails.add(solid(arms));
    sails.position.set(0, hub, MILL.front - MILL.z);
    root.add(sails);
    root.position.z = MILL.z;
    return { root, move(t) { sails.rotation.z = MILL.turn(t); } };
  },
  function whale() {
    const root = new Group(), fish = new Group(), tail = new Group();
    const blue = '#3f86c8', body = [shape(ball(1, 22), blue, SMOOTH, { at: [0, 0.62, 0], size: [2, 1, 1.05] }), shape(ball(1, 18), cream, SMOOTH, { at: [0.35, 0.4, 0], size: [1.62, 0.66, 0.98] }),
      shape(tube(0.17, 0.24, 0.16, 12), dark, SMOOTH, { at: [0.35, 1.58, 0] })];
    for (const z of [-1, 1]) body.push(shape(ball(0.2, 12), '#ffffff', SMOOTH, { at: [1.28, 0.95, z * 0.68], size: [0.7, 1, 0.6] }), shape(ball(0.11, 10), dark, SMOOTH, { at: [1.38, 0.95, z * 0.76], size: [0.7, 1, 0.6] }),
      shape(ball(0.5, 12), blue, SMOOTH, { at: [0.1, 0.3, z * 1.08], size: [0.7, 0.2, 0.9], turn: [z * 0.5, 0, 0] }), shape(ball(0.13, 8), pink, SMOOTH, { at: [1.12, 0.62, z * 0.83], size: [1, 0.7, 0.4] }));
    tail.add(solid([shape(ball(0.4, 12), blue, SMOOTH, { at: [-0.25, 0.05, 0], size: [1.5, 0.8, 0.8] }), ...[-1, 1].map((z) => shape(ball(0.5, 12), blue, SMOOTH, { at: [-0.85, 0.3, z * 0.42], size: [0.75, 0.22, 1.1], turn: [z * 0.25, z * 0.5, 0.4] }))]));
    tail.position.set(-1.7, 0.8, 0);
    fish.add(solid(body), tail);
    root.add(fish);
    root.position.z = WHALE.z;
    let facing = 0;
    return { root, move(t, _w, dt) {
      const x = WHALE.x(t), way = WHALE.x(t + 0.35) > x ? 0 : Math.PI;
      facing += (way - facing) * (1 - Math.exp(-7 * dt));
      fish.position.set(x, Math.sin(t * 3) * 0.07, 0);
      fish.rotation.set(0, facing, Math.sin(t * 3 + 1) * 0.05);
      tail.rotation.z = Math.sin(t * 5) * 0.35;
    } };
  },
  function cups() {
    const root = new Group(), { reach, size } = CUPS;
    root.add(solid([shape(tube(0.62, 0.42, 0.95, 18), sky, SMOOTH, { at: [0, 0.6, 0] }), shape(ball(0.62, 18), sky, SMOOTH, { at: [0, 1.05, 0], size: [1, 0.55, 1] }), shape(ball(0.13, 10), sun, SMOOTH, { at: [0, 1.5, 0] }),
      shape(tube(0.09, 0.17, 0.75, 10), sky, SMOOTH, { at: [0.76, 1.05, 0], turn: [0, 0, -0.75] }), shape(ring(0.3, 0.07, 18), sun, SMOOTH, { at: [-0.68, 0.85, 0] }), shape(tube(0.66, 0.66, 0.12, 20), sun, SMOOTH, { at: [0, 0.06, 0] }),
      shape(ring(reach, 0.05, 48), sun, SMOOTH, { at: [0, 0.005, 0], turn: [Math.PI / 2, 0, 0], size: [1, 1, 0.3] })]));
    const all = many(3, (i) => {
      const color = [coral, sun, pink][i], g = new Group();
      g.add(solid([shape(tube(size, size * 0.6, 0.82, 22), color, SMOOTH, { at: [0, 0.55, 0] }), shape(tube(size * 0.86, size * 0.86, 0.03, 22), '#8a4a2c', WATER, { at: [0, 0.9, 0] }), shape(ring(size, 0.07), cream, SMOOTH, { at: [0, 0.96, 0], turn: [Math.PI / 2, 0, 0] }),
        shape(ring(0.3, 0.08, 18), color, SMOOTH, { at: [size + 0.1, 0.6, 0] }), shape(tube(size * 0.98, size * 0.8, 0.12, 22), cream, SMOOTH, { at: [0, 0.08, 0] }), ...many(6, (k) => shape(ball(0.13, 8), cream, SMOOTH, { at: [Math.sin(k * TAU / 6) * size * 0.84, 0.58, Math.cos(k * TAU / 6) * size * 0.84], size: [1, 1, 0.5], turn: [0, k * TAU / 6, 0] }))]));
      root.add(g);
      return g;
    });
    root.position.z = CUPS.z;
    return { root, move(t) {
      all.forEach((g, i) => { const a = CUPS.turn(t) + i * TAU / 3; g.position.set(Math.sin(a) * reach, 0, Math.cos(a) * reach); g.rotation.y = t * (i % 2 ? -2.2 : 2.2); });
    } };
  },
  function dragon() {
    const root = new Group(), green = '#3fae7c', parts = DRAGON.sizes.map((r, i) => {
      const last = i === DRAGON.sizes.length - 1, bits = [shape(ball(r, 18), i % 2 ? '#56c48d' : green, SMOOTH, { at: [0, r * 0.75, 0] }), shape(tube(0, r * 0.3, r * 0.7, 6), sun, SMOOTH, { at: [0, r * 1.95, 0], size: [0.5, 1, 1.3] })];
      if (last) bits.push(shape(tube(0, 0.28, 0.6, 4), coral, SMOOTH, { at: [0, 0.35, -0.5], turn: [-Math.PI / 2, 0, 0], size: [1.2, 1, 0.5] }));
      // The head looks along +z, the way it goes.
      if (!i) bits.push(shape(ball(0.5, 16), '#8fdcaa', SMOOTH, { at: [0, 0.42, 0.52], size: [1.05, 0.72, 0.85] }), ...[-1, 1].flatMap((s) => [shape(ball(0.2, 12), '#ffffff', SMOOTH, { at: [s * 0.32, 1.08, 0.42] }), shape(ball(0.1, 10), dark, SMOOTH, { at: [s * 0.34, 1.1, 0.57] }),
        shape(tube(0, 0.11, 0.45, 8), cream, SMOOTH, { at: [s * 0.36, 1.45, -0.05], turn: [-0.4, 0, s * -0.3] }), shape(ball(0.05, 6), dark, SMOOTH, { at: [s * 0.15, 0.62, 0.92] }), shape(tube(0, 0.5, 0.9, 3), coral, CANVAS, { at: [s * 0.8, 0.95, -0.25], turn: [0, 0, s * -1.05], size: [0.5, 1, 1] })]));
      const g = solid(bits);
      root.add(g);
      return g;
    });
    root.position.z = DRAGON.z;
    return { root, move(t) {
      parts.forEach((g, i) => { const a = DRAGON.turn(t) - i * DRAGON.gap; g.position.set(Math.sin(a) * DRAGON.reach, Math.abs(Math.sin(t * 3 - i * 0.7)) * 0.1, Math.cos(a) * DRAGON.reach); g.rotation.y = a + Math.PI / 2; });
    } };
  },
];

/** The green of one hole: a striped lawn between two kerbs, its tee, and what the ride stands on. */
function lane(i: number) {
  const parts = [shape(box(WIDTH * 2, 0.2, LENGTH * 2), '#83b94a', GROUND, { at: [0, -0.1, 0] })], kerb = kerbs[i], hole = holes[i];
  for (let k = 0; k < 6; k++) parts.push(shape(box(WIDTH * 2, 0.012, 1.25), '#99cb58', GROUND, { at: [0, 0, k * 2.5 - 6.25] }));
  const segment = (x: number, z: number, along: boolean, color: string) => parts.push(shape(box(along ? 0.36 : 1, 0.42, along ? 1 : 0.36), color, SMOOTH, { at: [x, 0.12, z] }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 16; k++) segment(side * (WIDTH + 0.18), (k - 7.5) * 0.96, true, k % 2 ? cream : kerb);
    for (let k = 0; k < 10; k++) segment((k - 4.5) * 1.01, side * (LENGTH + 0.18), false, k % 2 ? kerb : cream);
    for (const x of [-1, 1]) parts.push(shape(ball(0.34, 14), kerb, SMOOTH, { at: [x * (WIDTH + 0.18), 0.42, side * (LENGTH + 0.18)] }));
  }
  parts.push(shape(box(8.6, 0.02, 0.9), '#5f9c3f', GROUND, { at: [0, 0.004, 5] }));
  if (i === 2) {
    parts.push(shape(box(WIDTH * 2, 0.02, 2.7), '#46b2dd', WATER, { at: [0, 0.006, WHALE.z] }));
    for (const s of [-1, 1]) for (let k = 0; k < 12; k++) parts.push(shape(tube(0.3, 0.3, 0.03, 12), cream, SMOOTH, { at: [(k - 5.5) * 0.84, 0.006, WHALE.z + s * 1.38], size: [1.3, 1, 0.55] }));
  }
  if (i === 1) for (let k = 0; k < 3; k++) parts.push(shape(box(0.9, 0.015, 0.7), k % 2 ? cream : '#e9c79a', PLANKS, { at: [0, 0.008, MILL.z + (k - 1) * 0.7] }));
  if (i === 4) parts.push(shape(tube(2.95, 2.95, 0.014, 44), '#efc98d', GROUND, { at: [0, 0.006, DRAGON.z], size: [1, 1, 1] }), shape(tube(1.3, 1.3, 0.02, 36), '#7ac757', GROUND, { at: [0, 0.008, DRAGON.z] }));
  parts.push(shape(tube(0.46, 0.46, 0.03, 32), '#152f33', SMOOTH, { at: [hole.x, 0.012, hole.z] }), shape(ring(0.5, 0.055), '#ffffff', SMOOTH, { at: [hole.x, 0.03, hole.z], turn: [Math.PI / 2, 0, 0] }));
  return parts;
}
function between(x: number) {
  const parts = [shape(box(2.1, 0.06, 26), '#e8c896', PLANKS, { at: [x, -0.02, -1] })];
  for (const z of [-6, 2]) parts.push(shape(tube(0.08, 0.12, 3.6, 8), cream, SMOOTH, { at: [x, 1.8, z] }), shape(ball(0.25, 12), '#ffdf95', GLOW, { at: [x, 3.75, z] }), shape(tube(0.3, 0.36, 0.3, 12), teal, SMOOTH, { at: [x, 0.15, z] }));
  for (const [z, side] of [[-3.2, 1], [4.6, -1], [-1.4, -1], [6.9, 1]]) parts.push(shape(box(1, 0.4, 1.3), wood, PLANKS, { at: [x + side * 0.15, 0.2, z] }), plantOf('bush', true, true).scale(0.42, 0.42, 0.42).translate(x, 0.36, z), ...many(5, (i) => shape(ball(0.12, 7), [pink, sun, cream, coral][i % 4], SMOOTH, { at: [x + Math.sin(i * 2.3) * 0.42, 0.86 + (i % 2) * 0.12, z + Math.cos(i * 2.3) * 0.5] })));
  return parts;
}
/** A hut on the beach with a striped front. */
const hut = (x: number, z: number, color: string) => [
  ...many(6, (i) => shape(box(0.42, 2, 0.12), i % 2 ? cream : color, SMOOTH, { at: [x + (i - 2.5) * 0.42, 0.9, z] })), shape(box(2.5, 2, 2), color, PLANKS, { at: [x, 0.9, z - 1.07] }),
  shape(tube(0.01, 1.95, 1.05, 4), color, PLANKS, { at: [x, 2.42, z - 1], turn: [0, Math.PI / 4, 0] }), shape(box(0.75, 1.35, 0.06), dark, WOOD_Z, { at: [x, 0.65, z + 0.08] }), shape(ball(0.09, 8), sun, SMOOTH, { at: [x + 0.25, 0.65, z + 0.13] }),
];
const parasol = (x: number, z: number, color: string) => [
  shape(tube(0.05, 0.05, 2.4, 6), cream, SMOOTH, { at: [x, 0.6, z], turn: [0, 0, 0.12] }), ...many(8, (i) => shape(tube(0.02, 1.35, 0.55, 3), i % 2 ? cream : color, CANVAS, { at: [x - 0.14 + Math.sin(i * TAU / 8) * 0.55, 1.75, z + Math.cos(i * TAU / 8) * 0.55], turn: [0, i * TAU / 8, 0], size: [0.55, 1, 0.8] })),
  shape(box(0.8, 0.05, 1.8), color, CANVAS, { at: [x + 1.1, -0.42, z + 0.3], turn: [0, 0.2, 0] }),
];
/** Bulbs on a rope that sags from one post to the next. */
function bulbs(from: Vector3, to: Vector3, sag = 0.7) {
  const parts = [rope(from.toArray(), to.toArray(), sag, 0.018)], n = Math.round(from.distanceTo(to) / 0.75);
  for (let i = 0; i <= n; i++) { const t = i / n, p = from.clone().lerp(to, t); p.y -= 4 * t * (1 - t) * sag; parts.push(shape(ball(0.1, 6), ['#ffdf95', '#ff9d7d', '#9fe0e0'][i % 3], GLOW, { at: [p.x, p.y, p.z] })); }
  return parts;
}
export const shore = (x: number, z: number) => z > -11.5 ? -0.12 : Math.max(-4, -0.12 - (-11.5 - z) * 0.14 + Math.sin(x * 0.35) * 0.05);

/** A small picture with writing, painted again once the letters are there. */
function painted(width: number, height: number, paint: (pen: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const map = new CanvasTexture(c), pen = c.getContext('2d')!; map.colorSpace = SRGBColorSpace;
  const draw = () => { pen.clearRect(0, 0, width, height); pen.textAlign = 'center'; pen.textBaseline = 'middle'; paint(pen); map.needsUpdate = true; };
  draw();
  void document.fonts.load('900 100px Nunito', '+123456').then(draw, () => {});
  return map;
}
function flagOf(i: number) {
  const g = new Group(), cloth = new Group();
  g.add(solid([shape(tube(0.035, 0.035, 2.5, 8), '#ffffff', SMOOTH, { at: [0, 1.25, 0] }), shape(ball(0.08, 8), sun, SMOOTH, { at: [0, 2.52, 0] })]));
  const map = painted(192, 128, (pen) => { pen.fillStyle = kerbs[i]; pen.fillRect(0, 0, 192, 128); pen.fillStyle = '#ffffff'; pen.font = '900 104px Nunito, sans-serif'; pen.fillText(String(i + 1), 96, 70); });
  const face = new Mesh(new PlaneGeometry(1.05, 0.7).translate(0.55, 0, 0), new MeshBasicMaterial({ map, side: DoubleSide }));
  cloth.add(face); cloth.position.y = 2.1; g.add(cloth);
  g.position.set(holes[i].x, 0, holes[i].z);
  return { root: g, cloth };
}

function ballOf(i: number) {
  const g = new Group(), r = RADIUS, dots = '#ffffff', parts = [shape(ball(r, 20), paint[i], SMOOTH)], band = (turn: [number, number, number], color = dots) => shape(ring(r * 0.985, 0.028, 24), color, SMOOTH, { turn });
  if (i % 4 === 0) parts.push(band([Math.PI / 2, 0, 0]));
  if (i % 4 === 1) parts.push(...[[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]].map(([x, y, z]) => shape(ball(0.09, 10), dots, SMOOTH, { at: [x * r * 0.76, y * r * 0.76, z * r * 0.76] })));
  if (i % 4 === 2) parts.push(band([Math.PI / 2, 0, 0]), band([0, 0, 0]));
  if (i % 4 === 3) parts.push(...[-1, 1].map((s) => shape(ring(r * 0.72, 0.03, 22), dots, SMOOTH, { at: [0, 0, s * r * 0.68] })));
  g.add(solid(parts));
  return g;
}
function putter(color: string) {
  const g = new Group();
  // Along the forearm, so it reaches the lawn beside the foot.
  g.add(solid([shape(tube(0.028, 0.022, 0.95, 8), '#e9e4da', SMOOTH, { at: [0, -0.42, 0] }), shape(tube(0.045, 0.04, 0.3, 8), color, SMOOTH, { at: [0, 0.02, 0] }), shape(box(0.13, 0.12, 0.36), color, SMOOTH, { at: [0, -0.9, 0.1] })]));
  return g;
}
const points = (n: number) => painted(256, 256, (pen) => {
  pen.font = '900 170px Nunito, sans-serif'; pen.lineWidth = 30; pen.lineJoin = 'round'; pen.strokeStyle = '#1d4650'; pen.fillStyle = '#ffffff';
  pen.strokeText('+' + n, 128, 136); pen.fillText('+' + n, 128, 136);
});

export interface Park {
  /** `stage`: everybody stands in a row for a picture. */
  draw(w: Course, dt: number, me: number, ax: number, az: number, stage: boolean, people: Anchors[], eye: Vector3): void;
  /** A friend's ball was hit: it hops, for the picture only. */
  hop(id: number, v: number): void;
  sunk(id: number, points: number): void;
  at(id: number): Vector3 | undefined;
}
export function park(scene: LitScene): Park {
  const ground = new Group(), still = [], [first, last] = [-APART / 2, APART * 4.5];
  for (let i = 0; i < 5; i++) for (const part of lane(i)) still.push(part.translate(i * APART, 0, 0));
  for (let i = 0; i <= 5; i++) still.push(...between((i - 0.5) * APART));
  still.push(shape(box(90, 0.08, 2.6), '#d9a873', PLANKS, { at: [APART * 2, -0.02, -10] }));
  for (let i = 0; i < 5; i++) {
    still.push(...bulbs(new Vector3((i - 0.5) * APART, 3.7, -6), new Vector3((i + 0.5) * APART, 3.7, -6), 0.9));
    const x = i * APART;
    still.push(...hut(x - 4.6, -12.6, kerbs[i]), ...hut(x - 1.7, -12.9, kerbs[(i + 2) % 5]), ...parasol(x + 2.2, -14.6, kerbs[(i + 1) % 5]), ...parasol(x + 5.6, -15.6, kerbs[(i + 3) % 5]));
    still.push(shape(ball(0.35, 12), [coral, sun, sky][i % 3], SMOOTH, { at: [x + 4, -0.35, -13.4] }));
  }
  for (let i = 0; i < 8; i++) still.push(plantOf('palm', true, true).rotateY(i * 2.1).translate(first - 3 + i * (last - first + 6) / 7, -0.25, i % 2 ? -11.8 : -12.4));
  for (const x of [first - 5, last + 5]) for (let k = 0; k < 5; k++) still.push(plantOf('bush', true, true).scale(1.3, 1.3, 1.3).translate(x + Math.sin(k * 2) * 1.5, -0.1, -7 + k * 4), plantOf('palm', true, true).rotateY(k).translate(x + (x < 0 ? -3 : 3), -0.2, -9 + k * 5));
  const land = solid(still, surface);
  ground.add(land);
  scene.add(ground, solid([shape(box(170, 0.2, 44), '#8fb455', GROUND, { at: [0, -0.16, 10.9] })], surface));
  // Far out it never moves: a lighthouse on its rock and three sails.
  const far = solid([shape(ball(5, 12), '#9c7a68', GROUND, { at: [21, -2.6, -47], size: [1.7, 0.8, 1] }), ...many(4, (i) => shape(tube(1.15 - i * 0.14, 1.3 - i * 0.14, 2.3, 16), i % 2 ? cream : coral, PLASTER, { at: [21, 2.3 + i * 2.3, -47] })), shape(tube(0.7, 0.7, 1.1, 12), '#ffe7a0', GLOW, { at: [21, 11.2, -47] }), shape(tube(0.05, 1, 0.9, 12), dark, SMOOTH, { at: [21, 12.2, -47] })], surface);
  scene.add(far);
  const boats = many(3, (i) => {
    const color = [coral, sun, pink][i], g = solid([shape(ball(1, 14), cream, SMOOTH, { at: [0, 0, 0], size: [1.7, 0.5, 0.65] }), shape(tube(0.05, 0.05, 4, 6), wood, TRUNK, { at: [0, 2, 0] }), shape(tube(0.02, 1.5, 3.2, 3), color, CANVAS, { at: [0.6, 2.3, 0], size: [1, 1, 0.06] })]);
    g.position.set(-18 + i * 15, -0.6, -30 - i * 5);
    scene.add(g);
    return g;
  });
  const games = rides.map((make, i) => { const ride = make(); const root = new Group(); root.add(ride.root); scene.add(root); return { root, move: ride.move, flag: flagOf(i) }; });
  for (const { flag } of games) ground.add(flag.root);
  games.forEach(({ flag }, i) => { flag.root.position.x += i * APART; });

  const balls = paint.map((_, i) => {
    const root = new Group(), body = ballOf(i);
    root.add(body); scene.add(root);
    return { root, body, x: 0, z: 0, y: 0, up: 0, here: false, drop: 0 };
  });
  const clubs = paint.map(putter);
  const flat = (color: string, opacity = 1) => new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, fog: false, toneMapped: false });
  const halo = new Mesh(ring(0.44, 0.045), flat('#ffffff'));
  halo.rotation.x = Math.PI / 2;
  const over = new Mesh(tube(0.24, 0, 0.36, 4), flat('#ffffff'));
  const arrow = new Group(), shaft = new Mesh(box(0.16, 0.03, 1).translate(0, 0, -0.5), flat('#fff6d8')), tip = new Mesh(tube(0, 0.34, 0.5, 3).rotateX(-Math.PI / 2).scale(1, 0.1, 1), flat('#fff6d8'));
  arrow.add(shaft, tip);
  // The band one pulls back on the other side.
  const band = new Mesh(box(0.07, 0.03, 1).translate(0, 0, 0.5), flat('#fff6d8', 0.55));
  arrow.add(band);
  scene.add(halo, over, arrow);
  const prizes = many(6, (i) => points(i + 1)), signs = paint.map(() => { const s = new Sprite(new SpriteMaterial({ map: prizes[0], depthTest: false, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = 9; scene.add(s); return { s, age: 9 }; });
  let hole = -1, slide = 0, party = 9;
  const TURN = new Quaternion(), AXIS = new Vector3(), LOOK = new Vector3();

  return {
    at: (id) => balls[id]?.here ? balls[id].root.position : undefined,
    hop(id, v) { if (!reducedMotion()) balls[id].up = Math.min(4.2, 1.2 + v * 0.42); },
    sunk(id, n) {
      party = 0;
      balls[id].drop = 0.45;
      Object.assign(signs[id], { age: 0 });
      signs[id].s.material.map = prizes[n - 1];
      signs[id].s.position.set(holes[Math.max(0, hole)].x + [0, 0.8, -0.8][id % 3], 1.4, holes[Math.max(0, hole)].z);
    },
    draw(w, dt, me, ax, az, stage, people, eye) {
      const { state, clock } = w;
      if (state.hole !== hole) {
        // Off to the next lane: the park slides by, unless pictures should keep still.
        slide = hole < 0 || stage || reducedMotion() ? 0 : (state.hole - hole) * APART;
        hole = state.hole;
      }
      slide *= Math.exp(-6 * dt);
      const shift = slide - hole * APART, back = stage ? -4.6 : 0;
      ground.position.set(shift, 0, back);
      party += dt;
      games.forEach((g, i) => {
        g.root.position.set(shift + i * APART, 0, back);
        g.root.visible = Math.abs(i - hole) < 2;
        if (g.root.visible) g.move(clock, w, dt);
        const cheer = i === hole && party < 1.6 ? 1 - party / 1.6 : 0;
        g.flag.cloth.rotation.y = 0.25 + Math.sin(clock * 2.2 + i) * 0.22 + cheer * cheer * 16;
        g.flag.root.position.y = Math.abs(Math.sin(party * 9)) * cheer * 0.7;
      });
      boats.forEach((g, i) => { g.position.x = -24 + ((i * 17 + clock * 0.35) % 50); g.rotation.z = Math.sin(clock * 0.9 + i) * 0.05; });

      balls.forEach((it, i) => {
        const b = state.balls[i], p = w.players[i], on = !stage && !!b && !!p?.here;
        if (!on) { it.root.visible = it.here = false; return; }
        const fresh = !it.here || Math.hypot(b.x - it.x, b.z - it.z) > 2;
        const x = it.x, z = it.z;
        if (fresh) { it.x = b.x; it.z = b.z; it.y = 0; } else {
          // A guest hears of it 20 times a second. In between it rolls on.
          const k = 1 - Math.exp(-22 * dt);
          it.x += b.vx * dt; it.z += b.vz * dt;
          it.x += (b.x - it.x) * k; it.z += (b.z - it.z) * k;
        }
        it.here = true;
        if (it.up || it.y > 0) { it.y += it.up * dt; it.up -= 15 * dt; if (it.y <= 0) { it.y = 0; it.up = it.up < -1.6 ? -it.up * 0.45 : 0; } }
        it.drop = Math.max(0, it.drop - dt);
        it.root.visible = !b.sunk || it.drop > 0;
        const sink = b.sunk ? (0.45 - it.drop) * 1.4 : 0;
        it.root.position.set(it.x, RADIUS + it.y - sink, it.z);
        const dx = it.x - x, dz = it.z - z, d = Math.hypot(dx, dz);
        if (!fresh && d > 1e-4) it.body.quaternion.premultiply(TURN.setFromAxisAngle(AXIS.set(dz / d, 0, -dx / d), d / RADIUS));
        people[i]?.hand.add(clubs[i]);
      });
      const b = state.balls[me], own = balls[me], power = Math.hypot(ax, az), mine = !stage && !!b && !b.sunk && !!own?.here;
      halo.visible = over.visible = mine;
      arrow.visible = mine && power > 0.04;
      if (mine) {
        const beat = reducedMotion() ? 0 : Math.sin(clock * 4);
        halo.position.set(own.x, 0.03, own.z); halo.scale.setScalar(1 + beat * 0.08);
        over.position.set(own.x, 1.05 + beat * 0.08 + own.y, own.z); over.rotation.y = clock * 1.5;
        (over.material as MeshBasicMaterial).color.set(paint[me]);
        const long = 0.5 + power * 2.7;
        arrow.position.set(own.x, 0.06, own.z); arrow.rotation.y = Math.atan2(-ax, -az);
        shaft.scale.set(1 + power, 1, long); tip.position.z = -long - 0.15; tip.scale.setScalar(0.8 + power * 0.7);
        band.scale.z = power * 1.5;
        for (const part of [shaft, tip]) part.material.color.set('#fff6d8').lerp(HOT, Math.max(0, power - 0.25));
      }
      for (const [i, sign] of signs.entries()) {
        sign.age += dt;
        sign.s.visible = sign.age < 1.7 && !stage;
        if (!sign.s.visible) continue;
        const grow = Math.min(1, sign.age * 6), size = (1 + Math.sin(grow * Math.PI) * 0.35) * grow * (i === me ? 1.7 : 1.15) * Math.min(1, (1.7 - sign.age) * 5);
        sign.s.scale.set(size, size, 1);
        sign.s.position.y = 1.5 + sign.age * 0.9;
      }
      // Whatever stands between you and your ball turns to glass.
      const now = games[hole];
      if (!stage && now) {
        if (mine) LOOK.set(own.x, 0.3, own.z);
        else if (signs[me].age < 1.9) LOOK.set(holes[hole].x, 0.5, holes[hole].z);
        else if (w.players[me]) LOOK.set(w.players[me].x, 0.9, w.players[me].z);
        if (hides(now.root, eye, LOOK)) fadeTo(now.root, 0, dt * 6);
      }
    },
  };
}

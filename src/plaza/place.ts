/** What stands on the plaza: a round toy park in the sky that belongs to no game. Only the corner before a gate looks like the game behind it. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Playground, Sway } from './toys';
import type { DecorKind } from '../sim/island';
import { ball, box, rand, shape, solid, surface, tube } from '../render/kit';
import { shapeOf } from '../render/land';
import { SCENERY, makeTotem, type Totem } from '../render/models';
import { MOSSY, SMOOTH } from '../render/patterns';
import { PLAIN } from '../render/surface';
import { draws, shades, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { FLOOR, GATES, PAD, RADIUS, along, padOf, type Gate } from './layout';

const { sin, cos, PI, hypot, max, round } = Math;
type Spot = [x: number, z: number, scale: number, turn: number];
type Geo = THREE.BufferGeometry;

/** Painted wood and smooth plastic, as clean as from the box. */
const toy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
const made = (parts: Geo[], shadow = true): THREE.Mesh => {
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, toy);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
};
const part = (g: Geo, color: THREE.ColorRepresentation, at?: [number, number, number], turn?: [number, number, number], size?: [number, number, number] | number) => shape(g, color, SMOOTH, { at, turn, size });

const [CREAM, NAVY, GOLD, WHITE, RED] = ['#fff1d0', '#25356e', '#f6bd3a', '#ffffff', '#e8453c'];

/** A slice of a ring lying flat. */
const slice = (inner: number, outer: number, color: string, y: number, from = 0, wide = PI * 2) =>
  part(new THREE.RingGeometry(inner, outer, max(2, round(wide * 16)), 1, from, wide).rotateX(-PI / 2), color, [0, y, 0]);
/** Something flat with an outline of its own, as thick as `h`. x to the right, the other to where one walks. */
const slab = (points: [number, number][], h: number, color: string) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: h, bevelEnabled: false });
  return part(g.rotateX(-PI / 2), color);
};

/** The round floor, the lawns in two greens, and a coloured way with teeth to each gate. */
function* floor(): Generator<THREE.Mesh> {
  const rim = RADIUS + 1.5;
  const parts: Geo[] = [
    slice(0, FLOOR, CREAM, 0), slice(FLOOR - 0.35, FLOOR, GOLD, 0.012), slice(FLOOR, FLOOR + 1.1, NAVY, 0), slice(FLOOR + 1.1, FLOOR + 1.35, CREAM, 0.006),
    slice(RADIUS - 0.5, rim, CREAM, 0.004), slice(RADIUS - 0.75, RADIUS - 0.5, RED, 0.01),
  ];
  // Rays from the middle, as on a drum.
  for (let i = 0; i < 12; i++) parts.push(slice(0, FLOOR - 0.9, i % 2 ? '#ffd98a' : '#ffb45e', 0.01, (i / 12) * PI * 2, PI / 12));
  for (let i = 0; i < 40; i++) parts.push(part(tube(0.13, 0.13, 0.03, 10), GOLD, [sin((i / 40) * PI * 2) * (FLOOR + 0.55), 0.01, cos((i / 40) * PI * 2) * (FLOOR + 0.55)]));
  yield made(parts, false);
  const lawn: Geo[] = [], [inner, outer] = [FLOOR + 1.35, RADIUS - 0.75];
  for (let r = 0; r < 7; r++) for (let a = 0; a < 48; a++) {
    const [r0, r1] = [0, 1].map((n) => inner + ((r + n) / 7) * (outer - inner));
    lawn.push(slice(r0, r1, (r + a) % 2 ? '#58c03c' : '#6bd04b', 0, (a / 48) * PI * 2, PI / 24));
  }
  yield made(lawn, false);
  // Scallops round the edge, over a belly in stripes: from the side one sees that it floats.
  const edge: Geo[] = [];
  for (let i = 0; i < 48; i++) edge.push(part(new THREE.CylinderGeometry(1.36, 1.36, 0.7, 14), i % 2 ? '#3f8fe0' : RED, [sin((i / 48) * PI * 2) * rim, -0.4, cos((i / 48) * PI * 2) * rim]));
  edge.push(part(tube(rim + 0.35, rim + 0.2, 0.34, 72), CREAM, [0, -0.2, 0]));
  for (const [i, color] of [NAVY, CREAM, '#3f8fe0', CREAM, NAVY].entries()) edge.push(part(tube(rim * cos(i * 0.31), rim * cos((i + 1) * 0.31), 2.6, 48), color, [0, -1.9 - i * 2.6, 0]));
  yield made(edge, false);
  const ways: Geo[] = [];
  for (const g of GATES) {
    const [near, far] = [FLOOR - 0.35, RADIUS + 1.2], teeth = 18;
    const saw = (half: number, deep: number): [number, number][] => {
      const side = Array.from({ length: teeth * 2 + 1 }, (_, i): [number, number] => [half + (i % 2 ? deep : 0), near + ((far - near) * i) / (teeth * 2)]);
      return [...side, ...side.map(([x, y]): [number, number] => [-x, y]).reverse()];
    };
    for (const [half, deep, h, color] of [[1.62, 0, 0.02, CREAM], [1.18, 0.26, 0.032, g.color]] as const) ways.push(slab(saw(half, deep), h, color).rotateY(-g.turn));
    // A light line down the middle.
    ways.push(slab([[-0.14, near], [0.14, near], [0.14, far], [-0.14, far]], 0.038, '#ffffff').rotateY(-g.turn));
  }
  ways.push(slab([[-1.5, -(RADIUS + 1)], [1.5, -(RADIUS + 1)], [1.5, -FLOOR], [-1.5, -FLOOR]], 0.03, CREAM));
  yield made(ways, false);
}

/** Keep the moving pieces in the same draw as the rest. The toys only know how to bend each one. */
function swaying(parts: Geo[], spots: Sprig[], into: Sway[]) {
  const mesh = made(parts), pos = mesh.geometry.getAttribute('position');
  let first = 0, i = 0;
  for (const spot of spots) {
    while (i < spot.start) first += parts[i++].attributes.position.count;
    const start = first;
    while (i < spot.end) first += parts[i++].attributes.position.count;
    const end = first, rest = pos.array.slice(3 * start, 3 * end);
    let bent = false;
    into.push({ x: spot.x, z: spot.z, bend(dx, dy, dz) {
      if (!bent && !dx && !dy && !dz) return;
      bent = !!(dx || dy || dz);
      for (let j = start, k = 0; j < end; j++, k += 3) {
        const h = rest[k + 1] - spot.y;
        pos.setXYZ(j, rest[k] + h * dx, rest[k + 1] + h * dy, rest[k + 2] + h * dz);
      }
      pos.needsUpdate = true;
    } });
  }
  return mesh;
}
type Sprig = THREE.Vector3 & { start: number; end: number };

/** Round trees, hedges and flowers on the lawns, off every way. */
function garden(flowers: Sway[]): THREE.Mesh {
  const spots: Sprig[] = [];
  const parts: Geo[] = [];
  const clear = (x: number, z: number, room: number) => GATES.every((g) => { const a = Math.atan2(x, -z) - g.turn, r = hypot(x, z); return cos(a) < 0 || Math.abs(sin(a) * r) > room; }) && !(z > 0 && Math.abs(x) < room);
  for (const [turn, scale] of TREES) {
    const [x, z] = along(turn, RADIUS + 0.35), g = ['#36a848', '#46b83c', '#2c9d62'][round(rand(turn * 9) * 2)];
    parts.push(part(tube(0.16 * scale, 0.22 * scale, 1.5 * scale, 10), '#a8683c', [x, 0.75 * scale, z]), part(ball(1.02 * scale, 22), g, [x, 2.2 * scale, z]), part(ball(0.72 * scale, 18), g, [x, 3.15 * scale, z]));
    for (let i = 0; i < 6; i++) { const a = i * 2.4 + turn; parts.push(part(ball(0.12 * scale, 8), i % 2 ? RED : GOLD, [x + sin(a) * 0.98 * scale, (1.9 + (i % 3) * 0.32) * scale, z + cos(a) * 0.98 * scale])); }
  }
  for (let i = 0; i < 90; i++) {
    const a = rand(i + 5) * PI * 2, r = FLOOR + 2 + rand(i + 400) * (RADIUS - FLOOR - 3.4), [x, z] = [sin(a) * r, cos(a) * r];
    if (!clear(x, z, 2.1)) continue;
    const start = parts.length;
    const c = [WHITE, '#ff8fb8', GOLD, '#9ad4ff'][i % 4];
    parts.push(part(tube(0.015, 0.02, 0.2, 5), '#2f8a34', [x, 0.1, z]), part(ball(0.05, 6), GOLD === c ? RED : GOLD, [x, 0.23, z]), ...[0, 1, 2, 3, 4].map((n) => part(ball(0.055, 6), c, [x + sin(n * 1.257) * 0.075, 0.215, z + cos(n * 1.257) * 0.075], undefined, [1, 0.5, 1])));
    spots.push(Object.assign(new THREE.Vector3(x, 0, z), { start, end: parts.length }));
  }
  return swaying(parts, spots, flowers);
}
const TREES: [turn: number, scale: number][] = [[-0.45, 1.05], [0.45, 0.9], [1.1, 1.1], [1.32, 0.85], [2.2, 1.1], [2.5, 0.85], [2.75, 1], [-2.2, 1], [-2.46, 1.15], [-2.75, 0.85]];

/** Fat clouds round about and below, and a sky from deep to pale. */
export function clouds(): THREE.InstancedMesh {
  const puff = (seed: number) => Array.from({ length: 7 }, (_, i) => ball(1, 12).scale(1 + rand(seed + i) * 0.8, 0.8 + rand(seed + i + 9) * 0.5, 0.9).translate((i - 3) * 1.05, 0.35 * sin(i * 0.9), rand(seed + i + 20) * 1.1));
  const mesh = new THREE.InstancedMesh(mergeGeometries(puff(3))!, new THREE.MeshStandardMaterial({ color: WHITE, roughness: 1, emissive: '#bfe4ff', emissiveIntensity: 0.35, fog: false }), PLAIN ? 22 : 40);
  const m = new THREE.Object3D();
  for (let i = 0; i < mesh.count; i++) {
    const a = i * 2.4, low = i % 3 !== 0, r = low ? 30 + rand(i) * 55 : 58 + rand(i) * 40;
    m.position.set(sin(a) * r, low ? -6 - rand(i + 40) * 9 : 9 + rand(i + 40) * 24, cos(a) * r);
    m.rotation.y = rand(i + 70) * 6;
    m.scale.setScalar((low ? 2.4 : 1.7) * (0.8 + rand(i + 90)));
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}
export function heaven(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 way; void main() {
      float y = normalize(way).y;
      vec3 c = mix(vec3(0.42, 0.80, 0.95), vec3(0.035, 0.24, 0.80), smoothstep(-0.02, 0.62, y));
      c = mix(c, vec3(0.62, 0.89, 0.97), smoothstep(0.06, -0.35, y));
      gl_FragColor = vec4(c * 0.62, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** All of one kind from a game's own scenery, drawn in one go. */
function crowd(kind: DecorKind, list: Spot[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shapeOf(kind, false), SCENERY[kind].material ?? surface, list.length);
  const m = new THREE.Object3D();
  list.forEach(([x, z, scale, turn], i) => {
    m.position.set(x, -0.04, z);
    m.rotation.y = turn;
    m.scale.setScalar(scale);
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = mesh.castShadow = true;
  const g = mesh.geometry;
  slim(g);
  mesh.onBeforeRender = () => draws(g, 3);
  mesh.onAfterRender = mesh.onAfterShadow = () => whole(g);
  mesh.onBeforeShadow = () => shades(g);
  const { index, userData: { shade } } = g;
  if (shade) {
    mesh.onBeforeShadow = () => g.setDrawRange(shade[0], shade[1]);
    mesh.onAfterShadow = () => g.setDrawRange(0, index!.count - shade[1]);
  }
  return mesh;
}

const picture = (url: string) => new Promise<THREE.Texture | undefined>((done) => new THREE.TextureLoader().load(url, (t) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  done(t);
}, undefined, () => done(undefined)));

/** A ring on the ground before a gate. It fills while everybody stands on it. */
export interface Pad { gate: Gate; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; fill: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial> }
function pad(gate: Gate): { root: THREE.Group; pad: Pad } {
  const root = new THREE.Group(), [x, z] = padOf(gate);
  root.position.set(x, 0, z);
  const light = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PAD - 0.36, PAD - 0.12, 48).rotateX(-PI / 2), light('#ffffff', 0.9));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(PAD - 0.42, 40).rotateX(-PI / 2), light('#fff3a8', 0.7));
  ring.position.y = 0.125;
  fill.position.y = 0.122;
  ring.renderOrder = fill.renderOrder = 6;
  root.add(made([part(tube(PAD, PAD + 0.1, 0.12, 48), NAVY, [0, 0.05, 0]), part(tube(PAD - 0.42, PAD - 0.42, 0.02, 48), gate.color, [0, 0.108, 0])], false), ring, fill);
  return { root, pad: { gate, ring, fill } };
}

/** Hungry Totem: the stone itself, as large as a house, sunk so far that its mouth is a door, with a bit of its jungle. */
const STONE_SIZE = 7;
async function hungry(gate: Gate): Promise<{ root: THREE.Group; totem: Totem }> {
  const root = new THREE.Group(), [x, z] = along(gate.turn, RADIUS + 2.6);
  root.position.set(x, 0, z);
  // Its face to the middle.
  root.rotation.y = -gate.turn;
  const totem = makeTotem();
  totem.root.scale.setScalar(STONE_SIZE);
  totem.root.position.y = -1.7;
  // Broken steps up to the lip.
  const steps = solid([0, 1, 2].map((i) => shape(box(3.6 - i * 0.3, 0.26, 0.7), ['#8d857a', '#9a9186', '#877f74'][i], MOSSY, { at: [0, 0.1 + i * 0.22, 4.1 - i * 0.55], turn: [0, (rand(i) - 0.5) * 0.06, 0] })), surface);
  // An island of its own behind the edge, where the jungle stands.
  root.add(totem.root, steps, made([part(tube(8.2, 7.2, 1.2, 40), '#4c7a34', [0, -0.66, -1.2]), part(tube(7.2, 2.5, 4.5, 40), '#8a6242', [0, -3.5, -1.2])]));
  const logo = await picture('/art/logo.webp');
  if (logo) {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.64), new THREE.MeshBasicMaterial({ map: logo, alphaTest: 0.5, side: THREE.DoubleSide, fog: false }));
    board.position.set(0, 8.9, 1.6);
    board.castShadow = true;
    board.name = 'logo';
    root.add(board);
  }
  return { root, totem };
}

function playground(flowers: Sway[]): Playground {
  const point = (turn: number, far: number, side: number, y: number) => {
    const [x, z] = along(turn, far, side);
    return { x, y, z };
  };
  const pads = GATES.map(padOf);
  return {
    floor: { x: 0, z: 0, radius: FLOOR }, flowers, flags: [],
    height: (x, z) => pads.some(([px, pz]) => hypot(x - px, z - pz) < PAD) ? 0.13 : hypot(x, z) > FLOOR + 1.5 && Math.abs(x) > 1.8 ? 0 : 0.04,
    grass: (x, z) => hypot(x, z) > FLOOR + 1.5 && hypot(x, z) < RADIUS - 0.9 && !(z > 0 && Math.abs(x) < 1.8)
      && GATES.every(g => x * sin(g.turn) - z * cos(g.turn) < 0 || Math.abs(x * cos(g.turn) + z * sin(g.turn)) > PAD + 0.2),
    gates: GATES.map((g, i) => ({ room: i + 1, a: point(g.turn, RADIUS - 1.2, -3.1, 5.9), b: point(g.turn, RADIUS - 1.2, 3.1, 5.9) })),
  };
}
export interface Built { toys: Playground; root: THREE.Group; totem: Totem; pads: Pad[]; fires: { x: number; y: number; z: number; size: number }[] }
/** One thing at a time, with room for the page in between. */
export async function build(): Promise<Built> {
  const root = new THREE.Group();
  for (const mesh of floor()) {
    root.add(mesh);
    await breathe();
  }
  const blooms: Sway[] = [];
  for (const make of [() => garden(blooms), clouds]) {
    root.add(make());
    await breathe();
  }
  const pads: Pad[] = [], fires: Built['fires'] = [], torches: Spot[] = [];
  let totem!: Totem;
  for (const g of GATES) {
    const made = await hungry(g), spot = pad(g);
    totem = made.totem;
    root.add(made.root, spot.root);
    pads.push(spot.pad);
    for (const s of [-3.5, 3.5]) {
      const [x, z] = along(g.turn, RADIUS - 3, s);
      torches.push([x, z, 1.25, 0]);
      fires.push({ x, y: 1.72 * 1.25 - 0.05, z, size: 0.75 });
    }
    const near = (list: [far: number, aside: number, scale: number][]): Spot[] => list.map(([far, aside, scale], i) => [...along(g.turn, RADIUS + far, aside), scale, i * 1.7]);
    for (const [kind, list] of [
      ['torch', torches], ['palm', near([[4, -5.6, 1.05], [6.5, -3.4, 1.25], [4.6, 5.7, 1.1], [7, 3.2, 1.2]])],
      ['bush', near([[2.2, -4.7, 1.3], [2.4, 4.8, 1.35], [4.4, -4.6, 1.5], [4.2, 4.5, 1.4]])], ['fern', near([[1, -3.9, 1.3], [0.9, 4, 1.25], [1.6, -5.6, 1.2], [1.6, 5.8, 1.2]])],
    ] as [DecorKind, Spot[]][]) root.add(crowd(kind, list));
    await breathe();
  }
  return { root, totem, pads, fires, toys: playground(blooms) };
}

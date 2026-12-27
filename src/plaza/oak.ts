/** The woods. One shared mesh for the bark, one for the windblown sprays on the boughs. */
import * as THREE from 'three';
import { Clay, clayed } from '../render/clay';
import { bundle, mixed, roll, stem } from '../render/leaf';
import { GLOW, LIVING, SHINGLES, TRUNK, WOOD_X } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { slim, thrifty } from '../render/thrift';
import { breathe } from '../render/warm';
import { headlands } from './garden';
import { LADDER, TREES, trailTrees, LANE_Z, laneEnd, crowds, land } from './layout';

type Point = [number, number, number];
const { sin, cos, PI } = Math;

/** Paint little fans in the order they catch the sun. Gaps between fans show
 * sky at the rim and the shaded sprays deeper in the same bough. */
function spray() {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = canvas.height = 256;
  const colors = Array.from({ length: 64 }, (_, i) => '#' + mixed('#172e22', '#c8df54', (i / 63) ** 2.45).getHexString());
  for (let i = 0; i < 114; i++) {
    const a = i * 2.4, r = 104 * Math.sqrt(roll(i));
    const x = 128 + r * cos(a), y = 128 + r * sin(a);
    const light = 0.37 + 0.33 * roll(i + 86) - 0.0025 * (y - 128) - 0.0016 * (x - 128);
    for (let j = 0; j < 19; j++) {
      const t = j * 2.4 + a, d = Math.sqrt(roll(i * 83 + j)) * 20;
      const k = light + 0.24 * roll(i + j) - 0.19 * sin(t) - 0.12;
      c.fillStyle = colors[Math.max(0, Math.min(63, Math.floor(k * 64)))];
      c.beginPath();
      c.ellipse(x + d * cos(t), y + d * sin(t), 5 + 6 * roll(i * 79 + j), 4.1, t, 0, PI * 2);
      c.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.42, vertexColors: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = WIND;
    s.vertexShader = 'attribute float radius; uniform float wind;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      // Each tuft has its own centre in space. Keep its silhouette round even
      // when looking straight up into an oak or down from the bridge.
      vec2 offset = (uv * 2. - 1.) * radius;
      float tilt = sin(position.x*1.7 + position.z*.91);
      offset.y *= .84 + .14 * tilt;
      offset.y += offset.x * tilt * .26;
      offset += (.043 + uv.y*.096)*sin(wind*1.1 + position.zx*.91 + position.y);
      transformed += vec3(offset,0.) * mat3(modelViewMatrix);
    `);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      #ifdef USE_FOG
      float air = smoothstep(24.,60.,length(vFogWay));
      outgoingLight = mix(outgoingLight,vec3(.32,.51,.68),air*.49);
      #endif
      #include <opaque_fragment>
    `);
  };
  return mat;
}

export async function woods() {
  const root = new THREE.Group(), bark: THREE.BufferGeometry[] = [];
  const xyz: number[] = [], uv: number[] = [], rgb: number[] = [], index: number[] = [];
  const radii: number[] = [];
  function tuft(x: number, y: number, z: number, r: number, tint: THREE.Color) {
    const n = radii.length;
    for (const v of [0, 1]) for (const u of [0, 1]) {
      xyz.push(x, y, z);
      radii.push(r);
      rgb.push(tint.r, tint.g, tint.b);
      uv.push(u, v);
    }
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  function tree(x: number, y: number, z: number, size: number, kind: 'oak' | 'birch' | 'far' | 'great') {
    const birch = kind === 'birch', far = kind === 'far', great = kind === 'great';
    const gateOak = birch && size > 0.6 && z < -12 && Math.abs(x) > 6.4;
    const seed = x * 7 + z, first = x < 0 && z > 9 && kind === 'oak';
    // A tall silver spire, a spreading veteran, or a wind-pruned shore oak.
    const slender = birch && !gateOak;
    const veteran = !first && !great && (gateOak && x < 0 || kind === 'oak' && z > 0 && z < 10 || far && roll(seed) < 0.41);
    const spreader = great || first || veteran;
    const young = !spreader && !slender && roll(seed + 13) < 0.54;
    const height = slender ? 1.18 : veteran ? 0.78 : young ? 0.72 : 1;
    const drift = far || young ? 0.94 * sin(seed) : 0;
    const limb = (path: Point[], width: number, end: number, sides: number) => {
      const points = path.map(([u, h, v]): Point => [x + u * size, y + h * size * height, z + v * size]);
      // Unroll the grain along the limb so it follows the bends of a fork.
      const grain: number[] = [];
      const length = Math.hypot(...path[path.length - 1].map((v, i) => v - path[0][i])) * size;
      const branch = stem(points,
        (t, a) => size * (width + (end - width) * t) * (1 + 0.11 * cos(5 * a + 2 * t + x) + 0.05 * sin(8 * a + t)),
        (t, a, r) => {
          grain.push(0.63 * r * sin(a), t * length, 0.63 * r * cos(a));
          return slender
            ? mixed('#483732', '#e4dac3', sin(32 * t + 0.56 * cos(3 * a)) > 0.87 && sin(a + 14 * t) > -0.36 ? 0.04 : 0.78)
            : mixed('#35211d', '#a06c45', 0.48 + 0.15 * cos(5 * a + t * 3 + x) + 0.065 * sin(11 * a - t * 6));
        },
        { sides, rows: far ? 3 : birch && width > 0.14 ? 16 : great || width > 0.52 ? 10 : 5, kind: slender ? TRUNK : LIVING, more: () => birch ? 0 : 0.015 });
      branch.setAttribute('rest', new THREE.Float32BufferAttribute(grain, 3));
      bark.push(branch);
    };
    const angle = roll(seed) * 6.28, bend = birch ? 0.26 : 0.52, width = veteran ? (gateOak ? 0.75 : 0.98) : gateOak ? 0.54 : birch ? 0.22 : great ? 1.13 : 0.87;
    const dx = cos(angle) * bend, dz = sin(angle) * bend;
    const trunk: Point[] = [[0, -0.44, 0], [dx, 1.62, dz], [dx * 0.34, veteran ? 2.45 : 3.2, dz * 0.62], [-dx, 4.9, -dz], [dx, slender ? 8.44 : 6.94, -dz]];
    limb(trunk, width, width * 0.18, far ? 6 : great ? 16 : 10);
    // Start every fork inside the bent trunk, including the lowest swing-tree fork.
    function joint(at: number): Point {
      const t = Math.min(1, at) * (trunk.length - 1), i = Math.min(trunk.length - 2, Math.floor(t));
      const [x, y, z] = trunk[i], [u, v, w] = trunk[i + 1];
      return [x + (u - x) * (t - i), y + (v - y) * (t - i), z + (w - z) * (t - i)];
    }
    if (!far && !birch) for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + angle;
      limb([[dx, 1.94, dz], [0.71 * cos(a), 0.48, 0.71 * sin(a)], [1.73 * cos(a), 0.06, 1.73 * sin(a)], [2.41 * cos(a + 0.17), -0.18, 2.41 * sin(a + 0.17)]], 0.39, 0.08, 6);
    }
    if (first) {
      // Small, backlit fans follow the outside of the arch, with gaps for the sky.
      for (let i = 0; i < 28; i++) {
        const a = i * 2.4, u = roll(i + 45) * 4.52;
        tuft(x + u + 0.36 * cos(a), y + 4.51 + 0.37 * u + 0.4 * sin(a), z + 0.78 * cos(i * 3.1),
          0.41 + 0.49 * roll(i + 19), mixed('#8da858', '#ffe880', roll(i + 2)).multiplyScalar(2.12));
      }
      // This low limb reaches across the strand, below the crown.
      limb([joint(0.28), [0.46, 2.83, -0.17], [1.01, 3.98, -0.64], [2.41, 4.65, -1.27], [3.18, 4.88, -1.6], [4.64, 5.28, -2.2]], 0.51, 0.065, 12);
      limb([[2.39, 4.65, -1.26], [2.87, 5.04, -0.93], [3.73, 5.6, -0.41]], 0.23, 0.045, 8);
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, r = 0.42 + roll(i) * 0.55;
        tuft(x + 4.13 + cos(a) * r, y + 6.03 + 0.47 * sin(i), z - (i % 2 ? 2.24 : 0.53) + r * sin(a),
          0.37 + 0.41 * roll(i + 6), mixed('#a7ba61', '#fffbaa', roll(i)).multiplyScalar(2.35));
      }
    }
    const tone = mixed('#cdda92', '#fffacf', roll(seed + 12)).multiplyScalar(gateOak ? 1.43 : birch ? 1.73 : 1.52);
    const count = far ? 4 : slender ? 7 : young ? 5 : 8;
    for (let i = 0; i < count; i++) {
      const a = angle + i * 2.4, level = i / (count - 1);
      const span = slender ? 1.56 - 1.07 * level : veteran ? 5.13 - 1.62 * level : gateOak ? 2.53 : spreader ? 4.12 : young ? 2.45 : 3.34;
      const reach = span * (0.7 + 0.52 * roll(seed + i));
      // The clearing is pruned back over the arch, the shelter and both paths.
      const temple = z < -12 && Math.abs(x) < 15;
      const inward = temple && x * cos(a) < 0;
      const u = (inward ? 0 : drift) + cos(a) * (inward ? Math.min(reach, (Math.abs(x) - 5.85) / size) : reach);
      const v = sin(a) * reach * (great && sin(a) > 0 ? 0.29 : 1);
      const h = (veteran ? 2.28 : first ? 3.31 : 3.05) + level * (slender ? 3.22 : spreader ? 1.66 : 2.82) + 0.71 * roll(seed + i * 17) + (inward ? 0.77 : 0) + (slender ? 0.59 + 0.48 * sin(seed) : 0);
      const tip = h + (veteran ? 1.84 + level : slender ? 1.72 : spreader ? 1.67 + 0.47 * cos(a) : 2.34);
      limb([joint(0.36 + level * (slender ? 0.52 : veteran ? 0.26 : 0.43)), [u * 0.34, h + 0.8, v * 0.32], [u * 0.81 - 0.21, h + (veteran ? 0.79 : 1.07), v * 0.65], [u, tip, v]], width * 0.51, gateOak ? 0.042 : birch ? 0.018 : 0.043, far || birch ? 4 : 7);
      const n = far ? 6 : birch ? 8 : PLAIN ? 10 : 14;
      const scale = 0.76 + 0.51 * roll(seed + 13 * i);
      const radius = scale * (veteran ? 1.73 : first ? 0.91 : gateOak ? 1.14 : birch ? 0.88 : far ? 1.74 : inward ? 1.11 : 1.44);
      for (let j = 0; j < n; j++) {
        const b = j * 2.4 + a, lift = 2 * roll(seed + j * 43 + i) - 1;
        const spread = j ? radius * Math.sqrt(1 - lift * lift) * (0.74 + 0.83 * roll(j + seed)) : 0;
        const side = spread * cos(b) * (spreader ? 1.22 : slender ? 0.72 : 1);
        const rise = j ? radius * lift * (spreader ? 0.56 : slender ? 1.42 : 0.91) : 0;
        const light = 0.74 + 0.064 * i + (rise - side * 0.51) * 0.31 / radius;
        const r = radius * (j ? 0.27 + 0.51 * roll(seed + j * 11 + i) : 0.86);
        tuft(x + (u + side) * size, y + (tip + rise) * height * size,
          z + (v + spread * sin(b)) * size, r * size, tone.clone().multiplyScalar(light));
      }
    }
    tuft(x + dx * size, y + (veteran ? 6.72 : 7.12) * height * size, z - dz * size, (slender ? 0.96 : spreader ? 1.49 : 1.71) * size, tone);
  }
  for (const [x, z, r] of TREES) tree(x, land(x, z) - 0.15, z, r, r < 0.87 ? 'birch' : 'oak');
  // Young stems at the water's edge follow the light through the larger crowns.
  for (const [x, z] of [[-8.74, -12.56], [5.36, -17.78], [13.63, -6.31]]) if (!crowds(x, z, 6)) tree(x, land(x, z) - 0.09, z, 0.45, 'birch');
  tree(-12.2, 1.45, -17.9, 1.98, 'great');
  await breathe();
  // A second bank of low, broad crowns breaks up the bases of the blue hills.
  for (const [x, z] of [[-15, -22], [-7.3, -23], [8, -24], [13, -22], [18, -19]]) {
    tree(x, 0.21, z, 0.76 + 0.13 * roll(z), 'far');
  }
  for (const { x, z, high, i } of headlands()) {
    if (z < -10 && Math.abs(x) < 21 || crowds(x, z, 9)) continue;
    if (high > 1 || i % 2 === 0) tree(x, 0.58 * high, z, 0.72 + 0.81 * roll(i + 47), 'far');
  }
  await breathe();
  for (const [x, z] of trailTrees) tree(x, land(x, z) - 0.1, z, 0.75 + 0.18 * roll(x), 'birch');
  // Broad crowns behind the doors form a second layer, with a grove at the end of the walk.
  for (const [x, z] of trailTrees) {
    const side = Math.sign(z - LANE_Z);
    const u = x + 4 * roll(z + x), v = z + side * (4 + 3 * roll(x));
    tree(u, land(u, v), v, 0.78 + 0.32 * roll(x + z), 'far');
  }
  if (laneEnd) for (const [dx, dz, size] of [[10, -5, 0.92], [13, 0.4, 1.37], [11, 4.3, 0.82]]) {
    const x = laneEnd + dx, z = LANE_Z + dz;
    tree(x, land(x, z), z, size, 'far');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setAttribute('radius', new THREE.Float32BufferAttribute(radii, 1));
  g.setIndex(index);
  const wood = new THREE.Mesh(bundle(bark), clayed);
  wood.receiveShadow = true;
  slim(wood.geometry);
  thrifty(wood, 0.15);
  await breathe();
  root.add(wood, new THREE.Mesh(g, spray()), platform());
  return root;
}

/** A plank ladder up the last root, to the little shelter above the falls. */
function platform() {
  const c = new Clay(44), { x, z, start, rise, run, steps } = LADDER;
  const planks = { color: '#93633f', pattern: WOOD_X, rough: 0.015, bevel: 0.025 };
  const top = start + rise * steps, back = z - run * steps;
  for (let i = 0; i < steps; i++) c.box([x, start + rise * (i + 1) - 0.064, z - (i + 0.5) * run], [1.49, 0.13, run - 0.02], planks);
  for (const s of [-1, 1]) {
    c.beam([x + 0.66 * s, start - 0.12, z + 0.26], [x + 0.66 * s, top - 0.12, back], 0.15, 0.21, planks);
    c.tube([[-12.2, 7.5, -17.9], [x + s * 1.52, 4.7, -13.6], [x + s * 2.18, 4.26, -10.8], [x + s * 2.78, 3.81, -8.97], [x + s * 3.71, 0.77, -7.3]], (t) => 1.1 - 0.98 * t, { color: '#644733', sides: 9, pattern: LIVING });
    c.beam([x + s * 1.69, top - 0.24, back], [x + s * 1.69, top - 0.24, back - 2.54], 0.2, 0.21, planks);
    c.beam([x + s * 1.69, top - 0.29, back], [x + s * 1.49, 4.5, -14.25], 0.21, 0.21, planks);
    c.box([x + s * 0.96, top + 2.18, back - 2.31], [2.54, 0.24, 2.07], { ...planks, pattern: SHINGLES, color: '#70452d', turn: [0, 0, -0.51 * s] });
    c.box([x + s * 1.68, top + 0.46, back - 0.17], [0.14, 1.06, 0.14], planks);
    c.rope([x + s * 1.68, top + 0.87, back - 0.17], [x + s * 0.79, top + 0.87, back - 0.17], 0.1);
    c.box([x + s * 0.79, top + 0.44, back - 0.17], [0.14, 1.02, 0.14], planks);
  }
  for (let i = 0; i < 9; i++) c.box([x, top - 0.07, back - 0.15 - i * 0.3], [3.68, 0.14, 0.284], planks);
  for (let i = -4; i <= 4; i++) {
    const h = 2.58 - Math.abs(i) * 0.22;
    c.box([x + i * 0.38, top + h / 2, back - 2.47], [0.38, h, 1.56], { ...planks, color: '#915231' });
  }
  c.box([x, top + 1.37, back - 1.65], [1.29, 1.28, 0.14], { ...planks, color: '#4d3021' });
  c.box([x, top + 1.37, back - 1.57], [1.03, 1.02, 0.12], { color: '#ffcb75', pattern: GLOW });
  for (const turn of [0, PI / 2]) c.box([x, top + 1.37, back - 1.49], [1.17, 0.076, 0.09], { ...planks, turn: [0, 0, turn] });
  const deck = c.mesh();
  deck.castShadow = false;
  return deck;
}

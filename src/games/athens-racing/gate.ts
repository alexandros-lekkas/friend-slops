/** The start of the race: the gantry with its lamps, the coast road under it, and the sea where it goes. */
import * as THREE from 'three';
import { ball, blade, box, rand, shape, solid, surface, tube } from '../../render/kit';
import { FOLIAGE, METAL, SMOOTH, STONE, TRUNK, WORN } from '../../render/patterns';

const steel = '#2b313b', night = '#0d1118', red = '#e5261c', white = '#f3efe4', sand = '#c8a774';
/** The game's own letters, as on its loading screen. */
const NAME = 'M37.3 0H55L91.6 100H71.9L63.7 77.9H28.6L20.4 100H0.7ZM59.4 61.9 46.1 23.9H45.9L33 61.9ZM127.3 16.4H97.4V0H176.6V16.4H146.7V100H127.3ZM191 0H210.4V41.9H252.7V0H272.1V100H252.7V58.4H210.4V100H191ZM293.7 0H366V16.4H313.1V41.7H361.9V57.9H313.1V83.6H366V100H293.7ZM383.3 0H400.7L445.3 67.9H445.6V0H464.3V100H446.9L402.3 32.3H402V100H383.3ZM483.7 84.6V70.3H502.9V78.7L507.6 83.4H537.1L542 78.6V62L537.3 57.3H499.4L484 41.9V15.4L499.4 0H544.6L560 15.4V29.9H540.9V21.3L536.1 16.6H507.9L503.1 21.3V36L507.9 40.7H545.7L561.1 56.1V84.3L545.4 100H499.1ZM700.3 66.9V100H680.9V71.3L672.3 61.7H641.1V100H621.7V0H684.4L699.7 15.4V45.7L690 55.6ZM641.1 45.7H675.6L680.6 40.7V21.3L675.6 16.3H641.1ZM749.1 0H766.9L803.4 100H783.7L775.6 77.9H740.4L732.3 100H712.6ZM771.3 61.9 758 23.9H757.7L744.9 61.9ZM815 83.6V16.4L831.4 0H880.3L896.4 16.1V31.4H877V23.3L870.3 16.6H841.7L834.4 23.9V76.1L841.7 83.4H870.3L877 76.7V68.6H896.4V83.9L880.3 100H831.4ZM913.7 0H933.1V100H913.7ZM955.4 0H972.9L1017.4 67.9H1017.7V0H1036.4V100H1019L974.4 32.3H974.1V100H955.4ZM1056.6 83.6V16.4L1073 0H1122.7L1138.9 16.1V31.4H1119.4V23.3L1112.7 16.6H1083.3L1076 23.9V76.1L1083.3 83.4H1113L1120 76.4V60.9H1098.6V44.3H1138.9V83.6L1122.4 100H1073Z';
const picture = (svg: string) => {
  const map = new THREE.TextureLoader().load('data:image/svg+xml,' + encodeURIComponent(svg));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};

/** The bay in the evening, as one comes over the hill. */
const BAY = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="384" viewBox="0 0 768 384"><defs>
<linearGradient id="a" x2="0" y2="1"><stop stop-color="#6fa6cf"/><stop offset=".55" stop-color="#f3cf9f"/><stop offset="1" stop-color="#ffe6b4"/></linearGradient>
<linearGradient id="b" x2="0" y2="1"><stop stop-color="#5fb6c4"/><stop offset=".4" stop-color="#1d8fa8"/><stop offset="1" stop-color="#0f6f8c"/></linearGradient>
<radialGradient id="c"><stop stop-color="#fffbe6"/><stop offset=".2" stop-color="#fff0be"/><stop offset="1" stop-color="#ffd58a" stop-opacity="0"/></radialGradient></defs>
<path fill="url(#a)" d="M0 0h768v210H0z"/><circle cx="470" cy="168" r="120" fill="url(#c)"/>
<path fill="#8b93a6" d="M0 176c60-26 120-30 176-12s92 24 150 34v14H0zM768 170c-50-18-96-12-138 8s-60 18-92 24v10h230z"/>
<path fill="url(#b)" d="M0 206h768v178H0z"/><path fill="#fff3cf" opacity=".75" d="M440 210h60v3h-60zm-16 9h96v3h-96zm20 10h70v3h-70zm-34 12h120v4H410zm24 14h84v4h-84zm-30 17h150v5H404z"/>
<path fill="#6d7a52" d="M0 192c44-22 88-20 128 4s70 34 118 40c-60 14-150 18-246 14z"/><path fill="#e9dcc0" d="M36 196h22v14H36zm30 6h16v12H66zm28 8h20v12H94z"/>
<path fill="#fffdf4" d="m262 222 9-26 2 26zm-4 2h20l-3 5h-14z"/></svg>`;

/** A roadster with its top down, nose to the front. */
function car(add: (geo: THREE.BufferGeometry, color: string, at: [number, number, number], pattern?: number, turn?: [number, number, number]) => void) {
  const side = new THREE.Shape([[1.93, 0.27], [1.98, 0.46], [1.86, 0.62], [1.2, 0.76], [0.42, 0.85], [-1.1, 0.86], [-1.72, 0.84], [-1.9, 0.7], [-1.93, 0.32], [-1.7, 0.22], [1.7, 0.2]].map(([z, y]) => new THREE.Vector2(z, y)));
  const body = (wide: number) => new THREE.ExtrudeGeometry(side, { depth: wide, bevelSize: 0.07, bevelThickness: 0.13, bevelSegments: 3 }).translate(0, 0, -wide / 2).rotateY(-Math.PI / 2);
  add(body(1.5), '#cf2a20', [0, 0.06, 0]);
  add(box(1.34, 0.12, 1.36), night, [0, 0.9, -0.5]);
  for (const s of [-1, 1]) {
    for (const z of [1.2, -1.22]) {
      add(tube(0.345, 0.345, 0.25, 18).rotateZ(Math.PI / 2), '#16181c', [s * 0.79, 0.35, z]);
      add(tube(0.23, 0.23, 0.02, 12).rotateZ(Math.PI / 2), '#b9c0c7', [s * 0.925, 0.35, z], METAL);
    }
    add(box(0.44, 0.52, 0.2), '#7b4a30', [s * 0.36, 1.06, -0.86], WORN, [-0.16, 0, 0]);
    add(box(0.05, 0.42, 0.05), night, [s * 0.68, 1.09, 0.24], SMOOTH, [-0.62, 0, 0]);
    add(box(0.2, 0.11, 0.12), '#cf2a20', [s * 0.88, 0.97, 0.3]);
    add(ball(0.13, 8).scale(1.35, 0.55, 0.5), '#fff7d6', [s * 0.58, 0.64, 1.94]);
    add(ball(0.14, 8).scale(1.1, 0.9, 0.3), night, [s * 0.16, 0.54, 2.05]);
  }
  add(box(1.4, 0.05, 0.05), night, [0, 1.25, 0.12]);
  add(box(1.1, 0.13, 0.06), night, [0, 0.33, 2.05]);
  add(box(0.5, 0.12, 0.03), white, [0, 0.38, 2.09]);
}

export default function start() {
  const root = new THREE.Group(), parts: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, color: string, at: [number, number, number], pattern = SMOOTH, turn: [number, number, number] = [0, 0, 0]) => void parts.push(shape(geo, color, pattern, { at, turn }));
  const bar = (a: [number, number, number], b: [number, number, number], r = 0.045) => {
    const from = new THREE.Vector3(...a), along = new THREE.Vector3(...b).sub(from), long = along.length();
    parts.push(shape(tube(r, r, long, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize())), steel, METAL, { at: from.addScaledVector(along, long / 2).toArray() }));
  };

  // The road comes from the sea and runs out on to the plaza.
  add(box(5.2, 0.12, 8.6), '#4a4b50', [0, 0.02, -1.4], STONE);
  for (const s of [-1, 1]) {
    add(box(0.1, 0.02, 8.6), white, [s * 2.36, 0.085, -1.4]);
    add(box(0.3, 0.2, 8.4), '#d9ceb6', [s * 2.72, 0.06, -1.5], STONE);
  }
  for (let z = 2.2; z > -5; z -= 1.7) if (Math.abs(z - 0.5) > 0.6) add(box(0.12, 0.02, 0.9), white, [0, 0.085, z]);
  for (let i = 0; i < 24; i++) add(box(0.39, 0.02, 0.3), (i + Math.floor(i / 12)) % 2 ? night : white, [(i % 12 - 5.5) * 0.39, 0.09, 0.35 + Math.floor(i / 12) * 0.3]);

  // Two towers of lattice and the beam between them.
  for (const s of [-1, 1]) {
    const corners = [[-0.27, -0.27], [0.27, -0.27], [0.27, 0.27], [-0.27, 0.27]].map(([x, z]) => [s * 3.25 + x, z] as const);
    corners.forEach(([x, z], i) => {
      const [u, w] = corners[(i + 1) % 4];
      bar([x, 0, z], [x, 5.9, z], 0.06);
      for (let k = 0; k < 7; k++) { const y = 0.3 + k * 0.8; bar([x, y, z], [u, y, w], 0.03); bar([x, y, z], [u, y + 0.8, w], 0.028); }
    });
    add(box(1.15, 0.3, 1.15), '#8f8d86', [s * 3.25, 0.15, 0], STONE);
    // Tyres before the feet, as at any start.
    for (const [x, z, n] of [[3.02, 1.02, 3], [3.66, 0.95, 2], [3.4, 1.55, 1]]) for (let k = 0; k < n; k++) {
      add(new THREE.TorusGeometry(0.21, 0.115, 7, 14).rotateX(Math.PI / 2), (k + n) % 2 ? red : white, [s * x, 0.13 + k * 0.215, z], WORN);
    }
  }
  for (const [y, z] of [[4.35, 0.27], [5.75, 0.27], [4.35, -0.27], [5.75, -0.27]]) bar([-3.4, y, z], [3.4, y, z], 0.06);
  // The name on black, with the red corner of the game.
  add(box(6.9, 1.36, 0.1), night, [0, 5.05, 0.38]);
  add(box(6.9, 0.07, 0.13), red, [0, 5.75, 0.39]);
  for (let i = 0; i < 46; i++) add(box(0.15, 0.13, 0.02), (i + Math.floor(i / 23)) % 2 ? white : night, [(i % 23 - 11) * 0.15 * 2, 4.42 + Math.floor(i / 23) * 0.13, 0.44]);
  for (const x of [-3.02, -2.78]) add(new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [0.16, 0], [0.42, 0.74], [0.26, 0.74]].map(([u, v]) => new THREE.Vector2(u, v)))), red, [x - 0.24, 4.85, 0.445]);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5 / 11.45), new THREE.MeshBasicMaterial({ map: picture(`<svg xmlns="http://www.w3.org/2000/svg" width="1145" height="100" fill="#fff"><path d="${NAME}"/></svg>`), transparent: true, fog: false }));
  name.position.set(0.3, 5.2, 0.45);
  // Five lamps. They are red until somebody comes.
  const lamp = new THREE.MeshBasicMaterial({ color: '#ff2b1c' }), lamps: THREE.BufferGeometry[] = [];
  for (let i = -2; i <= 2; i++) {
    add(box(0.46, 0.8, 0.26), night, [i * 0.72, 3.86, 0.2]);
    bar([i * 0.72, 4.2, 0.2], [i * 0.72, 4.4, 0.2], 0.03);
    for (const y of [4.04, 3.69]) lamps.push(new THREE.CircleGeometry(0.135, 14).translate(i * 0.72, y, 0.34));
  }
  const glow = solid(lamps, lamp);
  glow.castShadow = false;

  // Behind it: boards along the road, rock, bougainvillea, and the bay.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) add(box(0.07, 0.72, 1.02), [red, white, '#1b2636', red][i], [s * 2.98, 0.5, -1.15 - i * 1.08]);
    for (let i = 0; i < 13; i++) {
      const z = -0.75 - (i % 5) * 1.12, out = 3.75 + rand(i + 9) * 0.75, r = 0.55 + rand(i + 31 * (s + 2)) * 0.6;
      add(ball(r, 7).scale(1, 0.85 + rand(i) * 0.55, 1), i % 3 ? sand : '#b18f60', [s * out, 0.35 + Math.floor(i / 5) * 0.72, z], STONE, [i, i * 2, 0]);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.95 * Math.sqrt(rand(i + 77));
      add(ball(0.16 + rand(i) * 0.12, 5), i % 5 ? ['#d6246f', '#e8468c', '#b81a62'][i % 3] : '#4f6b2e', [s * (3.72 + r * Math.cos(a) * 0.7), 2.05 + r * 0.55 * Math.sin(a), -2.7 + r * 1.5 * Math.sin(a * 1.7)], FOLIAGE);
    }
    // A palm on either side, as along the whole road.
    const lean = s * 0.42, top: [number, number, number] = [s * 4.25 + lean, 6.35, -1.7];
    for (let k = 0; k < 9; k++) add(tube(0.15 - k * 0.004, 0.2 - k * 0.006, 0.76, 9), k % 2 ? '#8b6d4a' : '#7c5f3f', [s * 4.25 + lean * (k / 9) ** 1.6, 0.35 + k * 0.7, -1.7], TRUNK, [0, k, -s * 0.05 * (k / 9)]);
    for (let j = 0; j < 17; j++) {
      const a = j * 2.4 + s, down = 0.35 + (j / 17) * 1.35, long = 1.95 + 0.3 * Math.sin(j * 5);
      const leaf = blade(Array.from({ length: 11 }, (_, i): [number, number, number] => { const t = i / 10; return [long * t * (1 - 0.18 * t * down), 0.62 * t * (1.25 - down) - 1.25 * down * t * t * 0.72, 0]; }),
        (t) => 0.36 * Math.sin(Math.PI * t ** 0.75) ** 0.8 + 0.02, ['#4d7334', '#3d6430', '#5c8038'][j % 3], { cuts: 11, fold: 0.6, tip: '#93a04d' });
      parts.push(leaf.rotateY(a).translate(...top));
    }
    add(ball(0.24, 7), '#7c5f3f', [top[0], top[1] - 0.08, top[2]], TRUNK);
    // Cones where the crowd should keep off.
    add(tube(0.03, 0.17, 0.5, 10), '#f26a1b', [s * 2.2, 0.33, 2.35]);
    add(tube(0.085, 0.115, 0.13, 10), white, [s * 2.2, 0.37, 2.35]);
    add(box(0.42, 0.05, 0.42), '#f26a1b', [s * 2.2, 0.1, 2.35]);
  }
  const at = parts.length;
  car(add);
  for (const part of parts.slice(at)) part.rotateY(-0.32).translate(0.72, 0.03, -2.9);

  const bay = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5, 12, 1), new THREE.MeshBasicMaterial({ map: picture(BAY), side: THREE.DoubleSide, fog: false }));
  const p = bay.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.09 * p.getX(i) ** 2);
  bay.position.set(0, 2.2, -6);
  root.add(solid(parts, surface), bay, name, glow);
  const stop = new THREE.Color('#ff2b1c'), go = new THREE.Color('#35e06b');
  return Object.assign(root, { openGate(amount: number) { lamp.color.lerpColors(stop, go, THREE.MathUtils.smoothstep(amount, 0.35, 0.75)); } });
}

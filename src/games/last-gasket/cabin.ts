import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry,
  TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3, type Material, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { LitScene, Mood } from '../../render/light';
import { BOW, PIPE_COLORS, STERN, WIDTH, stations, voyage, waterline, type World } from './rules';

export const mood: Mood = {
  zenith: false, sun: ['#c4f4ff', 0.43], direction: [-2, 5, -7], sky: ['#848e9b', '#4f5251', 1.12],
  fog: ['#123740', 0.024], exposure: 1.25, lamps: [14, 1.32, 5], skin: [0.87, 0.94, 0.95],
};
type XYZ = [number, number, number];
const paint = (color: number, roughness = 0.88, metalness = 0.14) => new MeshStandardMaterial({ color, roughness, metalness });
const warm = new MeshBasicMaterial({ color: 0xffcf81 });
const ink = new MeshBasicMaterial({ color: 0xf0cf8c });
const iron = paint(0x354647), seam = paint(0x1f3033), brass = paint(0xa16d42, 0.62, 0.35);
const grip = paint(0x422f28), copper = paint(0x88513d, 0.71, 0.28), pale = paint(0xa4aa91);
const shells = [0x445b59, 0x465452, 0x496460, 0x3d565d, 0x52655d].map((color) => paint(color));
const boards = [0x564b3d, 0x504941, 0x5f5141, 0x5c5550, 0x4b4b42].map((color) => paint(color, 0.97, 0));
const rust = [paint(0x7d5945), paint(0x664c41), paint(0x514342)];
const bolts = new CylinderGeometry(0.045, 0.05, 0.027, 6);

function part(parent: Object3D, geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (g: Object3D, mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) =>
  part(g, new BoxGeometry(w, h, d), mat, x, y, z);
const ring = (g: Object3D, mat: Material, r: number, thick: number, x = 0, y = 0, z = 0, segments = 40) =>
  part(g, new TorusGeometry(r, thick, 8, segments), mat, x, y, z);
const sphere = (g: Object3D, mat: Material, x: number, y: number, z: number, w: number, h: number, d: number) => {
  const m = part(g, new SphereGeometry(1, 20, 12), mat, x, y, z);
  m.scale.set(w, h, d);
  return m;
};
const cylinder = (g: Object3D, mat: Material, r: number, h: number, x: number, y: number, z: number, sides = 16) =>
  part(g, new CylinderGeometry(r, r, h, sides), mat, x, y, z);
function tube(g: Object3D, mat: Material, r: number, points: XYZ[], n = 24) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  return part(g, new TubeGeometry(curve, n, r, 7, false), mat);
}
function group(g: Object3D, x = 0, y = 0, z = 0) {
  const child = new Group();
  child.position.set(x, y, z);
  g.add(child);
  return child;
}

// Batch the rivets and plates together, leaving just the moving pieces loose.
function plates(source: Group, scene: Group) {
  source.updateMatrixWorld();
  const batches = new Map<Material, BufferGeometry[]>();
  source.traverse((obj) => {
    if (!(obj instanceof Mesh) || Array.isArray(obj.material)) return;
    let batch = batches.get(obj.material);
    if (!batch) batches.set(obj.material, batch = []);
    batch.push(obj.geometry.clone().applyMatrix4(obj.matrixWorld));
  });
  for (const [material, batch] of batches) {
    const merged = mergeGeometries(batch);
    if (merged) part(scene, merged, material);
    for (const geometry of batch) geometry.dispose();
  }
  source.traverse((obj) => { if (obj instanceof Mesh && obj.geometry !== bolts) obj.geometry.dispose(); });
}

function dial(g: Object3D, x: number, y: number, z: number, r: number) {
  ring(g, brass, r, 0.031, x, y, z);
  part(g, new CircleGeometry(r, 28), pale, x, y, z - 0.009);
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.33;
    const tick = box(g, grip, x + Math.sin(a) * r * 0.78, y + Math.cos(a) * r * 0.78, z + 0.005, 0.014, 0.042, 0.008);
    tick.rotation.z = -a;
  }
  const pointer = group(g, x, y, z + 0.02);
  box(pointer, copper, 0, r * 0.27, 0, 0.025, r * 0.6, 0.012);
  return pointer;
}

function valve(g: Object3D, x: number, y: number, z: number, r: number, mat: Material) {
  const spin = group(g, x, y, z);
  ring(spin, mat, r, 0.038);
  for (let i = 0; i < 5; i++) {
    const spoke = group(spin);
    spoke.rotation.z = i * Math.PI * 0.4;
    box(spoke, mat, 0, r * 0.46, 0, 0.042, r, 0.038);
  }
  sphere(spin, brass, 0, 0, 0, 0.087, 0.087, 0.08);
  return spin;
}

function label(g: Object3D, word: string, x: number, y: number, z: number, angle = 0) {
  // Stencilled capitals built from a small fixed grid, in the same batch as the metalwork.
  const letters: Record<string, number[]> = {
    A: [14, 17, 31, 17, 17], B: [30, 17, 30, 17, 30], C: [15, 16, 16, 16, 15],
    D: [30, 17, 17, 17, 30], E: [31, 16, 30, 16, 31], G: [15, 16, 19, 17, 15],
    H: [17, 17, 31, 17, 17], I: [31, 4, 4, 4, 31], K: [17, 18, 28, 18, 17],
    L: [16, 16, 16, 16, 31], M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17],
    O: [14, 17, 17, 17, 14], P: [30, 17, 30, 16, 16], R: [30, 17, 30, 18, 17],
    S: [15, 16, 14, 1, 30], T: [31, 4, 4, 4, 4], U: [17, 17, 17, 17, 14],
    W: [17, 17, 21, 27, 17], Y: [17, 17, 14, 4, 4],
  };
  const sign = group(g, x, y, z), unit = 0.026;
  sign.rotation.y = angle;
  box(sign, grip, 0, 0, -0.017, word.length * 0.156 + 0.12, 0.22, 0.028);
  Array.from(word).forEach((c, i) => letters[c]?.forEach((bits, row) => {
    for (let col = 0; col < 5; col++) {
      if (bits & (16 >> col)) box(sign, ink, (i * 6 + col - (word.length * 6 - 2) / 2) * unit, (2 - row) * unit, 0, unit * 0.96, unit * 0.96, 0.006);
    }
  }));
}

function hull(g: Group) {
  const seamLines = [-7.4, -4.65, -1.9, 0.85, 3.6, 6.35];
  for (let row = 0; row < 17; row++) {
    for (let col = 0; col < 8; col++) {
      const x = (col - 3.5) * 1.24, z = BOW + 0.58 + row * 0.97;
      box(g, boards[(row * 11 + col * 13) % boards.length], x, -0.082, z, 1.225, 0.16, 0.945);
      if (row % 2 === col % 2) {
        for (const dx of [-0.52, 0.52]) part(g, bolts, seam, x + dx, 0.001, z + 0.37);
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * WIDTH;
    box(g, seam, x, 1.6, 0, 0.22, 3.25, 17);
    for (let i = 0; i < seamLines.length; i++) {
      const z = seamLines[i] + 1.04;
      box(g, shells[i % shells.length], x - side * 0.14, 1.62, z, 0.16, 3.04, 2.65);
      box(g, rust[i % rust.length], x - side * 0.245, 0.34, z + 0.08, 0.08, 0.54, 2.39);
      for (const dz of [-1.21, 1.21]) for (let j = 0; j < 6; j++) {
        part(g, bolts, brass, x - side * 0.24, 0.4 + j * 0.48, z + dz).rotation.z = Math.PI / 2;
      }
    }
    tube(g, copper, 0.125, [[x - side * 0.34, 1.2, -8], [x - side * 0.34, 1.2, -5], [x - side * 0.34, 1.2, 8]], 3);
    tube(g, seam, 0.17, [[x - side * 0.32, 2.69, -8], [x - side * 0.32, 2.69, 0], [x - side * 0.32, 2.69, 8]], 3);
  }
  for (const z of seamLines) {
    const arch: XYZ[] = [[-4.82, 0.16, z], [-4.82, 2.72, z], [-3.85, 3.87, z], [-2.08, 4.2, z],
      [0, 4.28, z], [2.08, 4.2, z], [3.85, 3.87, z], [4.82, 2.72, z], [4.82, 0.16, z]];
    tube(g, iron, 0.15, arch, 26);
    box(g, seam, 0, 0.017, z, 9.22, 0.045, 0.15);
  }
  box(g, shells[0], 0, 4.35, 0, 8.45, 0.16, 17);
  box(g, iron, 0, 1.85, STERN, 9.7, 4.1, 0.18);
  ring(g, seam, 1.13, 0.13, 0, 1.45, STERN - 0.18);
  const hatch = cylinder(g, shells[2], 1.07, 0.15, 0, 1.45, STERN - 0.14, 32);
  hatch.rotation.x = Math.PI / 2;
  valve(g, 0, 1.45, STERN - 0.29, 0.42, brass);

  const front = new Shape();
  front.moveTo(-WIDTH, -0.04);
  front.lineTo(WIDTH, -0.04);
  front.lineTo(WIDTH, 4.33);
  front.lineTo(-WIDTH, 4.33);
  front.closePath();
  const hole = new Shape();
  hole.absellipse(0, 2.03, 1.67, 1.67, 0, 2 * Math.PI, true, 0);
  front.holes.push(hole);
  part(g, new ShapeGeometry(front, 52), shells[2], 0, 0, BOW);
  ring(g, seam, 1.72, 0.17, 0, 2.03, BOW + 0.04, 64);
  ring(g, brass, 1.73, 0.1, 0, 2.03, BOW + 0.21, 64);
  ring(g, copper, 1.6, 0.038, 0, 2.03, BOW + 0.24, 64);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const m = part(g, bolts, pale, Math.sin(a) * 1.73, 2.03 + Math.cos(a) * 1.73, BOW + 0.315);
    m.rotation.x = Math.PI / 2;
    m.scale.setScalar(1.7);
  }
  for (const side of [-1, 1]) {
    const x = side * 3.68;
    box(g, seam, x, 1.99, BOW + 0.04, 1.38, 2.82, 0.1);
    box(g, shells[1], x, 1.99, BOW + 0.1, 1.2, 2.64, 0.1);
    label(g, side < 0 ? 'HELM' : 'SCOPE', side * 2.62, 2.4, BOW + 0.29);
  }
}

function outside(g: Group) {
  const deep = new MeshBasicMaterial({ color: 0x327678 });
  box(g, deep, 0, 1, -46, 48, 18, 0.1);
  const rocks = [0x247071, 0x225758, 0x1c444a, 0x17373e].map((color) => new MeshBasicMaterial({ color }));
  for (let i = 0; i < 20; i++) {
    const sign = i % 2 ? -1 : 1, layer = i % 4;
    const rock = sphere(g, rocks[layer], sign * (2.9 + layer * 1.1 + (i % 3) * 0.85), -2.7 + (i % 5) * 0.62, -15 - (i * 7) % 22, 2.5, 2.35 + (i % 3), 2);
    rock.rotation.z = sign * (0.2 + (i % 4) * 0.32);
  }
  const tide = new MeshBasicMaterial({ color: 0x74bcbc, opacity: 0.35, transparent: true, depthWrite: false });
  const glass = part(g, new CircleGeometry(1.59, 56), new MeshBasicMaterial({ color: 0x4c9e9c, transparent: true, opacity: 0.13, depthWrite: false }), 0, 2.03, BOW - 0.03);
  glass.renderOrder = 2;
  const shoal = group(g, -8, 2.4, -16.8);
  for (let i = 0; i < 15; i++) {
    const x = (i % 7) * 0.42, y = Math.sin(i * 2.2) * 0.65, z = (i % 3) * 0.34;
    sphere(shoal, tide, x, y, z, 0.18, 0.065, 0.047);
    const tail = box(shoal, tide, x - 0.18, y, z, 0.094, 0.094, 0.034);
    tail.rotation.z = Math.PI / 4;
  }
  const dock = group(g, 0, -3.8, -26);
  box(dock, seam, 0, 1.95, 0, 7.4, 0.36, 3.6);
  for (const x of [-3.15, 3.15]) {
    box(dock, grip, x, 1.7, 0, 0.35, 4, 0.35);
    sphere(dock, warm, x, 3.7, 0, 0.16, 0.2, 0.16);
  }
  box(dock, grip, 0, 3.8, 0, 6.3, 0.22, 0.24);
  label(dock, 'HARBOUR', 0, 3.82, 0.16);
  return { dock, shoal };
}

function squid(g: Group) {
  const animal = group(g, 0.12, 2.17, BOW - 0.65);
  const flesh = paint(0xa85c57, 0.54), edges = paint(0x682d45), sucker = paint(0xc47a72), eye = paint(0xffce91);
  sphere(animal, flesh, 0.05, 0.45, -0.1, 0.61, 0.9, 0.47).rotation.z = -0.33;
  sphere(animal, edges, -0.42, 0.85, -0.21, 0.36, 0.5, 0.11).rotation.z = 0.52;
  sphere(animal, edges, 0.54, 1.03, -0.24, 0.31, 0.5, 0.11).rotation.z = -0.65;
  for (const x of [-0.25, 0.36]) {
    sphere(animal, eye, x, 0.19, 0.279, 0.2, 0.22, 0.085);
    sphere(animal, seam, x + 0.03, 0.172, 0.348, 0.104, 0.15, 0.052);
    sphere(animal, warm, x, 0.23, 0.393, 0.032, 0.034, 0.016);
  }
  const arms = [];
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI * 0.25;
    const arm = group(animal, Math.sin(a) * 0.25, Math.cos(a) * 0.16, 0.09);
    arm.rotation.z = a + 0.32;
    tube(arm, flesh, 0.121, [[0, 0, 0], [0.24, -0.34, 0.19], [0.11, -0.71, 0.28], [-0.17, -0.93, 0.35], [-0.19, -1.17, 0.39]], 15);
    for (let j = 0; j < 5; j++) {
      const x = j < 2 ? 0.15 + j * 0.065 : 0.24 - (j - 1) * 0.118;
      ring(arm, sucker, 0.049 - j * 0.005, 0.014, x, -0.28 - j * 0.135, 0.33 + j * 0.038, 12);
    }
    arms.push(arm);
  }
  return { animal, arms };
}

function fixtures(g: Group, moving: Group) {
  const helm = group(g, -2.53, 0, -7.06);
  box(helm, iron, 0, 0.52, 0, 1.42, 1.03, 0.73);
  box(helm, copper, 0, 1.06, 0.06, 1.56, 0.17, 0.83).rotation.x = -0.13;
  const wheel = valve(moving, -2.53, 1.24, -6.6, 0.45, brass);
  ring(wheel, grip, 0.45, 0.05);
  const compass = dial(moving, -2.5, 1.82, BOW + 0.45, 0.31);

  const scope = group(g, 2.61, 0, -6.97);
  box(scope, shells[1], 0, 0.25, 0, 1.16, 0.52, 0.68);
  cylinder(scope, brass, 0.23, 1.41, 0, 0.95, -0.1);
  tube(scope, copper, 0.17, [[0, 1.22, -0.1], [0, 1.77, -0.1], [0, 1.97, 0.03], [0, 1.97, 0.4]], 12);
  ring(scope, brass, 0.166, 0.041, 0, 1.97, 0.43);
  sphere(scope, seam, 0, 1.97, 0.43, 0.15, 0.15, 0.047);

  const pump = group(g, -3.64, 0, 4.4);
  box(pump, seam, 0, 0.1, 0, 1.67, 0.21, 1.3);
  cylinder(pump, copper, 0.41, 1, 0, 0.65, 0);
  cylinder(pump, brass, 0.46, 0.12, 0, 1.12, 0);
  for (const z of [-0.37, 0.37]) {
    tube(pump, iron, 0.14, [[-0.99, 0.67, z], [-0.49, 0.67, z], [-0.22, 0.41, z], [0, 0.35, z]], 10);
  }
  label(pump, 'PUMP', 0.14, 1.76, 0, Math.PI / 2);
  const piston = group(moving, -3.64, 1.12, 4.4);
  cylinder(piston, pale, 0.081, 0.59, 0, 0.31, 0);
  box(piston, grip, 0.11, 0.6, 0, 0.72, 0.11, 0.11);

  const panel = group(g, 3.91, 0, 4.4);
  box(panel, seam, 0, 0.62, 0, 1.37, 1.25, 1.41);
  box(panel, brass, -0.74, 1.1, 0, 0.11, 0.89, 1.36);
  box(panel, iron, -0.82, 1.1, 0, 0.13, 0.76, 1.2);
  label(panel, 'BREAKER', -0.9, 1.86, 0, -Math.PI / 2);
  const breaker = group(moving, 3.05, 1.16, 4.4);
  box(breaker, grip, -0.14, 0, 0, 0.32, 0.117, 0.16);
  const pilot = sphere(moving, warm, 3.02, 1.36, 4.03, 0.06, 0.1, 0.1);

  const handles: Group[] = [];
  const gauges: Group[] = [];
  stations.slice(4).forEach(({ name, x, z }, i) => {
    const sign = Math.sign(x), mat = paint(PIPE_COLORS[i], 0.79, 0.26), p = group(g, sign * 4.18, 0, z);
    tube(p, mat, 0.18, [[0.32 * sign, 2.55, 0.22], [0, 2.45, 0.19], [-sign * 0.13, 1.97, 0.06], [-sign * 0.13, 0.48, 0], [sign * 0.38, 0.32, 0]], 16);
    for (const y of [0.62, 1.25, 1.69]) cylinder(p, brass, 0.23, 0.08, -sign * 0.13, y, 0, 12);
    const handle = valve(moving, sign * 3.81, 1.25, z, 0.23, mat);
    handle.rotation.y = -sign * Math.PI / 2;
    handles.push(handle);
    const q = group(moving, sign * 3.84, 1.83, z);
    q.rotation.y = -sign * Math.PI / 2;
    gauges.push(dial(q, 0, 0, 0, 0.17));
    label(p, name.split(' ')[0].toUpperCase(), -sign * 0.34, 2.16, 0, -sign * Math.PI / 2);
  });
  for (let i = 0; i < 8; i++) {
    const sign = i % 2 ? -1 : 1;
    const x = sign * (4.22 + (i % 3) * 0.08), z = i > 3 ? 6.05 + (i % 3) * 0.51 : -4.72 + (i % 2) * 0.31;
    const crate = group(g, x, 0, z);
    crate.rotation.y = sign * i * 0.14;
    const h = 0.41 + i % 3 * 0.1;
    box(crate, boards[(i + 2) % boards.length], 0, h * 0.5, 0, 0.78, h, 0.66);
    for (const a of [-0.27, 0.27]) box(crate, iron, a, h * 0.5 + 0.015, 0, 0.055, h + 0.06, 0.68);
  }
  return { wheel, compass, breaker, pilot, piston, handles, gauges };
}

function surface(g: Group) {
  const mat = new ShaderMaterial({
    uniforms: { time: { value: 0 }, lit: { value: 1 } },
    transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: `
      varying vec2 at;
      varying vec2 edge;
      void main() {
        at = position.xy;
        edge = min(uv, 1.0 - uv);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 at;
      varying vec2 edge;
      uniform float time;
      uniform float lit;
      void main() {
        float a = sin(at.x * 4.1 + at.y * 2.4 + time * 1.7);
        float b = sin(at.y * 4.3 - at.x * 2.3 - time * 1.3 + a);
        float c = sin(at.x * 6.1 - at.y * 3.9 + time * 0.8);
        float shimmer = smoothstep(1.0, 2.7, a + b + c);
        float rim = 1.0 - smoothstep(0.0, 0.012, min(edge.x, edge.y));
        vec3 water = mix(vec3(0.014, 0.10, 0.105), vec3(0.06, 0.43, 0.39), shimmer * 0.85 + rim * 0.15);
        gl_FragColor = vec4(water * mix(0.5, 1.0, lit), 0.32 + 0.3 * shimmer + 0.23 * rim);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = part(g, new PlaneGeometry(WIDTH * 2 - 0.44, STERN - BOW - 0.14), mat, 0, 0, (BOW + STERN) * 0.5);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 4;
  return { mesh, mat };
}

export function cabin(scene: LitScene, signal: AbortSignal) {
  signal.addEventListener('abort', () => { delete document.body.dataset.gasket; }, { once: true });
  const world = new Group(), fixed = new Group(), moving = group(world);
  scene.add(world);
  hull(fixed);
  const { dock, shoal } = outside(moving);
  const { animal, arms } = squid(moving);
  const props = fixtures(fixed, moving);
  const water = surface(moving);

  const lit = new MeshBasicMaterial({ color: 0xffc174 });
  const red = new MeshBasicMaterial({ color: 0xf56342 });
  const amber = new Color(lit.color), ember = new Color(0x68322a);
  const ceiling = [-5.4, 0.12, 5.2];
  for (let i = 0; i < ceiling.length; i++) {
    const z = ceiling[i], x = i === 1 ? 1.28 : -1.22;
    const light = scene.lights[i];
    light.position.set(x, 3.18, z);
    light.color.set(0xffbb74);
    box(fixed, seam, x, 4.13, z, 1.39, 0.29, 0.4);
    box(moving, lit, x, 3.98, z, 1.18, 0.12, 0.24);
    for (const dx of [-0.58, -0.36, 0.36, 0.58]) {
      const cage = ring(fixed, iron, 0.195, 0.026, x + dx, 4.02, z, 12);
      cage.rotation.y = Math.PI / 2;
    }
  }
  const windowLight = scene.lights[3], alarm = scene.lights[4];
  windowLight.color.set(0x8ee8e3);
  windowLight.position.set(0, 2.08, BOW + 0.74);
  alarm.color.set(0xff6540);
  alarm.position.set(2.5, 2.75, 4.1);
  const beacon = sphere(moving, red, 2.5, 3.2, 4.1, 0.17, 0.11, 0.17);
  const spray = new MeshBasicMaterial({ color: 0xa4efdd });
  const drops = stations.slice(4).map(({ x, z }) => {
    const row = group(moving, Math.sign(x) * 3.93, 1.6, z);
    return { row, inward: -Math.sign(x), drops: Array.from({ length: 13 }, () =>
      part(row, new SphereGeometry(1, 7, 5), spray)) };
  });
  plates(fixed, world);
  scene.background = new Color(0x123740);

  return (w: World, dt: number, seconds: number) => {
    const { state: s, clock } = w;
    const light = s.lamp ? 1 : 0.06;
    const emergency = s.lamp ? 0 : 0.6 + Math.sin(seconds * 6) * 0.24;
    scene.moon.intensity = s.lamp ? 0.46 : 0.12;
    scene.ambient.intensity = s.lamp ? 1.15 : 0.47;
    scene.lights.slice(0, 3).forEach((lamp) => { lamp.intensity = light * 16; });
    windowLight.intensity = s.squid ? 5 : 13;
    alarm.intensity = emergency * 20;
    lit.color.copy(ember).lerp(amber, light);
    beacon.visible = !s.lamp;
    props.pilot.visible = s.lamp;
    props.breaker.rotation.z = s.lamp ? -0.4 : 0.68;
    props.wheel.rotation.z += (s.wheel * -0.96 - props.wheel.rotation.z) * Math.min(1, dt * 10);
    props.compass.rotation.z = s.wheel * -0.95;
    props.piston.position.y = 1.12 + (s.pumpUntil > clock && s.lamp ? Math.sin(seconds * 12) * 0.18 : 0);
    props.handles.forEach((handle, i) => {
      if (s.fixing[i]) handle.rotation.z -= dt * 5;
      props.gauges[i].rotation.z = s.leaks & (1 << i) ? -0.9 + 0.2 * Math.sin(seconds * 28 + i) : 0.5;
    });
    water.mesh.position.y = waterline(s.water);
    water.mat.uniforms.time.value = seconds;
    water.mat.uniforms.lit.value = light;
    drops.forEach(({ row, inward, drops }, i) => {
      row.visible = !!(s.leaks & (1 << i));
      if (!row.visible) return;
      drops.forEach((drop, j) => {
        const age = (seconds * 1.8 + j / drops.length) % 1;
        const y = 0.44 * age - 2.15 * age ** 2 + Math.sin(j * 2.2) * 0.096;
        drop.visible = row.position.y + y > water.mesh.position.y;
        drop.position.set(inward * age * (1.8 + (j % 4) * 0.17), y, Math.sin(j * 4.1) * age * 0.49);
        drop.scale.set(0.14 - 0.06 * age, 0.035 - 0.011 * age, 0.032);
      });
    });
    animal.visible = s.squid > 0;
    animal.rotation.z = Math.sin(seconds * 2.2) * 0.055;
    arms.forEach((arm, i) => { arm.rotation.z = i * Math.PI / 4 + 0.32 + Math.sin(seconds * 3 + i * 0.8) * 0.29; });
    shoal.position.x = (seconds * 0.62) % 16 - 8;
    const trip = voyage(w) / 100;
    dock.visible = trip > 0.6;
    dock.position.z = -26 + trip * 15;
  };
}

/** A small piece of jungle. Use the same plants, earth, rock and light response as the match,
 * without touching the map being built behind the plaza. */
import * as THREE from 'three';
import { rand } from '../render/kit';
import { shapeOf } from '../render/land';
import { GROUND } from '../render/patterns';
import { bundle, crown } from '../render/leaf';
import { tuft } from '../render/plants';
import { PLAIN } from '../render/surface';
import { breathe } from '../render/warm';
import { daylight, earth } from './day';
import { BLOCKS, CLIMB, GATES, TREE, TRUNKS, along, fade, pool, soil } from './layout';

const { sin, cos, abs, hypot, min, max } = Math;
const patch = (x: number, z: number) => 0.48 + 0.22 * sin(0.82 * x + 0.62 * z) + 0.21 * cos(z * 0.73 - x * 0.54) + 0.09 * sin(x * 3 + z);
function path(x: number, z: number) {
  const arrive = abs(x + 2.55 * sin((z - 10) * 0.37));
  const lane = abs(x + 0.63 * z - 1.23 * sin(z * 0.44) - 1.15);
  const casino = abs(x - 0.95 * z + 0.75 * cos(z * 0.6));
  const earthy = fade((2 - arrive) / 1.45) * fade((z - 1) / 5);
  return max(earthy, fade((2.35 - lane) / 1.96) * fade((2 - z) / 6), fade((2.13 - casino) / 1.9) * fade((-z - 1) / 5));
}
function hill(x: number, z: number) {
  const d = hypot(x, z);
  return soil(x, z) + fade((d - 24) / 19) * (1 + patch(x * 0.23, z * 0.23) * 3) + fade((d - 38) / 20) * (3 + patch(x * 0.16, z * 0.16) * 8);
}

/** More vertices in the hollow than on the hills across the valley. */
export async function lawn() {
  const pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    mix: number[] = [];
  const extent = PLAIN ? 41 : 62,
    width = extent * 2 + 1;
  const at = (i: number) => (i * 18) / (extent - 11) + Math.sign(i) * max(0, abs(i) - extent + 11) ** 2 * 0.48;
  const c = new THREE.Color(),
    light = new THREE.Color('#a9a44f'),
    dark = new THREE.Color('#435326'),
    stone = new THREE.Color('#4f583f');
  for (let j = -extent; j <= extent; j++) {
    if (j % 16 === 0) await breathe();
    const z = at(j);
    for (let i = -extent; i <= extent; i++) {
      const x = at(i),
        r = hypot(x, z),
        p = patch(x, z),
        y = hill(x, z),
        road = path(x, z) * fade((21 - r) / 4),
        rock = fade((r - 16) / 8);
      pos.push(x, y, z);
      c.copy(dark)
        .lerp(light, p * 0.79 * (1 - rock))
        .lerp(stone, rock * 0.58);
      let ao = 1;
      for (const b of BLOCKS) ao = min(ao, 0.43 + 0.57 * fade((hypot(x - b.x, z - b.z) - b.r) / 2.6));
      c.multiplyScalar(ao * (0.96 + 0.28 * rand(i + j * width)));
      colors.push(c.r, c.g, c.b, GROUND + 0.38 * road);
      mix.push(road, 0, max(rock, fade((3.83 - pool(x, z)) / 0.78)), 9);
      const n = (j + extent) * width + i + extent;
      if (j > -extent && i > -extent) indices.push(n - width - 1, n - 1, n, n - width - 1, n, n - width);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setAttribute('soil', new THREE.Float32BufferAttribute(mix, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, earth);
  mesh.receiveShadow = true;
  mesh.renderOrder = 5;
  return mesh;
}

type Plant = 'palm' | 'tree' | 'giant' | 'jungle' | 'fern' | 'flower' | 'blades' | 'rock' | 'grass' | 'ridge' | 'leaves' | 'flowers';
type Stand = [x: number, z: number, size: number, turn: number, y: number];
/** A thicket is one draw. Keep the distant hillside shapes out of the shadow pass. */
export async function forest(root: THREE.Group) {
  const groups = new Map<Plant, Stand[]>();
  const add = (kind: Plant, x: number, z: number, size: number, turn: number, y = hill(x, z) - 0.055) => {
    if (!groups.has(kind)) groups.set(kind, []);
    groups.get(kind)!.push([x, z, size, turn, y]);
  };
  for (let i = 0; i < (PLAIN ? 52 : 92); i++) {
    const a = 2.399 * i,
      r = 24 + rand(i + 99) * 25;
    const x = r * sin(a),
      z = r * cos(a);
    if (GATES.some((g) => cos(g.turn + a + Math.PI) > 0.93) && r < 30) continue;
    add('ridge', x, z, 1.77 + rand(i + 55) * 1.75, i, hill(x, z) + 0.4);
  }
  add('giant', TREE.x - 3.85, TREE.z - 2.1, 1.64, -1.7, 2.4);
  TRUNKS.forEach(([x, z], i) => add(i % 3 ? 'palm' : 'jungle', x, z, 1.2 + rand(i) * 0.39, i));
  for (let i = 0; i < (PLAIN ? 27 : 51); i++) {
    const a = 2.399 * i,
      r = 18.45 + rand(i + 8) * 14;
    if (r < 21 && GATES.some((g) => cos(g.turn - a) > 0.88)) continue;
    add(i % 3 === 0 ? 'tree' : 'palm', r * sin(a), -r * cos(a), 0.79 + rand(i + 95) * 0.68, i);
  }
  for (const g of GATES)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const [x, z] = along(g.turn, 13.2 + i * 1.12, s * (4.56 + rand(i) * 1.22));
        add(i % 2 ? 'blades' : 'flower', x, z, 1.1 + 0.42 * rand(i + 13), i);
      }
      const [x, z] = along(g.turn, 18, s * 5.2);
      if (x > 8 || x < -11) add('palm', x, z, 1.27, s * 2);
    }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 8.5 + i * 0.98,
        x = s * (2.45 + rand(i + s) * 1.57);
      add(i === 2 ? 'flowers' : i % 2 ? 'fern' : 'leaves', x, z, 0.72 + rand(i) * 0.31, i);
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.28,
      x = 0.65 + cos(a) * 4.3,
      z = -10.1 + sin(a) * 3.25;
    if (z < -8.9) add('fern', x, z, 0.83 + rand(i) * 0.45, i);
    if (z < -11) add('rock', x, z - 1.6, 0.9 + rand(i) * 0.4, i, 1.44);
  }
  for (let i = 0; i < (PLAIN ? 104 : 186); i++) {
    const a = i * 2.39,
      r = 7.6 + rand(i + 87) * 12.8,
      x = r * sin(a),
      z = r * cos(a);
    if (
      GATES.some((g) => abs(x * cos(g.turn) + z * sin(g.turn)) < 3.8 && x * sin(g.turn) - z * cos(g.turn) > 10) ||
      path(x, z) > 0.07 ||
      pool(x, z) < 3 ||
      CLIMB.some((p) => hypot(x - p.x, z - p.z) < p.r + 0.45) ||
      (abs(x) < 3.8 && z > 6)
    )
      continue;
    const k = 0.56 + 0.84 * rand(i + 423);
    if (i % 17 === 0) add('rock', x, z, k * 0.83, i);
    else add(i % 7 === 0 ? 'flower' : i % 2 ? 'blades' : 'fern', x, z, k, i);
  }
  for (let i = 0; i < (PLAIN ? 1170 : 2650); i++) {
    const a = i * 2.399,
      r = Math.sqrt(rand(i + 531)) * 14.5,
      x = r * sin(a),
      z = r * cos(a);
    if (path(x, z) > 0.43 || pool(x, z) < 3.1) continue;
    add('grass', x, z, 0.33 + 0.4 * rand(i + 3), i, soil(x, z));
  }
  const cull: ((f: THREE.Frustum) => void)[] = [];
  for (const [kind, list] of groups) {
    await breathe();
    const geo =
      kind === 'grass'
        ? tuft(5, 2)
        : kind === 'ridge'
          ? bundle(
              crown(
                [
                  [
                    [0, 0, 0],
                    [1.28, 1.04, 1.28],
                  ],
                ],
                { seed: 21, leaves: PLAIN ? 11 : 21, long: 0.87, wide: 0.28, dark: '#112119', light: '#4b6334', core: [7, 4] }
              )
            )
          : kind === 'flowers'
            ? shapeOf('flower', PLAIN)
            : kind === 'leaves'
              ? shapeOf('blades', PLAIN)
              : shapeOf(kind, kind !== 'rock' && (kind !== 'giant' || PLAIN));
    const mesh = new THREE.InstancedMesh(geo, daylight, list.length);
    const spot = new THREE.Object3D();
    list.forEach(([x, z, k, a, y], i) => {
      spot.position.set(x, y, z);
      spot.rotation.y = a;
      spot.scale.setScalar(k);
      spot.updateMatrix();
      mesh.setMatrixAt(i, spot.matrix);
    });
    mesh.name = kind;
    mesh.receiveShadow = true;
    mesh.castShadow = kind === 'giant' || kind === 'jungle';
    if (!mesh.castShadow) {
      // Only copy visible instances. Testing the whole thicket's one bounding sphere
      // would send every leaf on the far hillside to the card for every picture.
      geo.computeBoundingSphere();
      const bounds: THREE.Sphere[] = [];
      const original = mesh.instanceMatrix.array.slice();
      for (let i = 0; i < list.length; i++) {
        mesh.getMatrixAt(i, spot.matrix);
        bounds.push(geo.boundingSphere!.clone().applyMatrix4(spot.matrix));
      }
      mesh.frustumCulled = false;
      cull.push((f) => {
        let used = 0;
        for (let i = 0; i < bounds.length; i++)
          if (f.intersectsSphere(bounds[i])) {
            mesh.instanceMatrix.array.set(original.subarray(i * 16, i * 16 + 16), used++ * 16);
          }
        mesh.count = used;
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
    root.add(mesh);
  }
  const f = new THREE.Frustum(),
    vp = new THREE.Matrix4();
  return (camera: THREE.Camera) => {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    f.setFromProjectionMatrix(vp);
    for (const pick of cull) pick(f);
  };
}

/** The stool everybody sits on. All of them are two pools: a few round ones close by, and thin ones further off. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRAIN, GRAIN_SIZE, type Kit } from '../party/kit';
import { ground } from '../sim/room';
import { fine } from './fittings';

const LEATHER = 0x611827, BRASS = 0xd9a24a, PIPING = 0x8a4a2c, MOST = 96;
type Spot = { x: number; z: number; yaw: number };

/** Colours one part and says whether it is brass. Leather gets its grain from the side and from above. */
function part(g: THREE.BufferGeometry, color: number, brass = 0): THREE.BufferGeometry {
  const p = g.attributes.position, n = p.count, c = new THREE.Color(color), colors = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    c.toArray(colors, i * 3);
    uv[i * 2] = p.getX(i) / GRAIN_SIZE.leather; uv[i * 2 + 1] = (p.getZ(i) + p.getY(i)) / GRAIN_SIZE.leather;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('brass', new THREE.BufferAttribute(new Float32Array(n).fill(brass), 1));
  return g;
}

/** One stool. */
function shape(sides: number, close: boolean): THREE.BufferGeometry {
  const lathe = (points: [number, number][], n = sides) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n);
  const thin = Math.max(8, Math.round(sides * 0.75));
  const seat = part(lathe(close
    ? [[0.285, 0.428], [0.307, 0.442], [0.315, 0.482], [0.311, 0.53], [0.291, 0.563], [0.235, 0.587], [0.13, 0.6], [0, 0.602]]
    : [[0.285, 0.428], [0.315, 0.465], [0.311, 0.53], [0.25, 0.583], [0, 0.602]]), LEATHER);
  const parts = [
    seat,
    part(lathe(close ? [[0.311, 0.522], [0.32, 0.531], [0.308, 0.54]] : [[0.317, 0.52], [0.311, 0.542]]), PIPING),
    part(lathe(close ? [[0.062, 0.398], [0.288, 0.402], [0.302, 0.415], [0.292, 0.432]] : [[0.062, 0.398], [0.298, 0.404], [0.292, 0.432]]), BRASS, 1),
    part(lathe(close ? [[0.226, 0], [0.226, 0.02], [0.204, 0.034], [0.125, 0.062], [0.08, 0.1], [0.064, 0.15], [0.064, 0.4]] : [[0.226, 0], [0.21, 0.032], [0.09, 0.085], [0.064, 0.15], [0.064, 0.4]], thin), BRASS, 1),
    part(new THREE.TorusGeometry(0.185, 0.0155, close ? 5 : 3, thin).rotateX(Math.PI / 2).translate(0, 0.205, 0), BRASS, 1),
  ];
  for (let i = 0; i < 3; i++) {
    const spoke = close ? new THREE.BoxGeometry(0.13, 0.016, 0.022) : new THREE.PlaneGeometry(0.13, 0.024).rotateX(-Math.PI / 2);
    parts.push(part(spoke.translate(0.12, 0.205, 0).rotateY((i * 2 + 0.5) * Math.PI / 3), BRASS, 1));
  }
  return mergeGeometries(parts);
}

function material(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: GRAIN.leather, bumpScale: 0.22, roughness: 0.6 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float brass;\nvarying float vBrass;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBrass = brass;');
    s.fragmentShader = 'varying float vBrass;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n float wear = texture2D(bumpMap, vBumpMapUv).x; roughnessFactor = mix(.56 + .23 * wear, .29 + .31 * wear, vBrass); diffuseColor.rgb *= .82 + .42 * wear;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = 0.9 * vBrass;');
  };
  return m;
}

const spots = new Map<string, Spot>();
/** Puts a stool down. It is drawn by `Stools`, whichever kit the room around it is made with. */
export function stool(_: Kit | undefined, { x, z, yaw }: Spot): void { spots.set(`${x} ${z}`, { x, z, yaw }); }

/** Draws every stool that was put down. The closest ones in view are the round ones. */
export class Stools {
  readonly root = new THREE.Group();
  private near: THREE.InstancedMesh;
  private far: THREE.InstancedMesh;
  private last = '';
  constructor() {
    const skin = material();
    const pool = (sides: number, close: boolean, most: number) => {
      const g = shape(sides, close), mesh = new THREE.InstancedMesh(g, skin, most);
      mesh.count = 0;
      mesh.setColorAt(0, new THREE.Color());
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      return mesh;
    };
    this.near = pool(fine(26, 20), true, fine(5, 3));
    this.far = pool(fine(12, 10), false, MOST);
  }
  private m = new THREE.Matrix4();
  private eye = new THREE.Vector3();
  private frustum = new THREE.Frustum();
  private seat = new THREE.Sphere(new THREE.Vector3(), 0.49);

  /** In the game the pools hold only stools in view. The bake sees the entire room. */
  sort(camera?: THREE.Camera) {
    const { eye, frustum, seat, m } = this, round = this.near.instanceMatrix.count;
    if (camera) {
      eye.copy(camera.position);
      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    } else eye.set(0, 1.6, 9);
    const all: { s: Spot; d: number; id: number }[] = [];
    let id = 0;
    for (const s of spots.values()) {
      id++;
      seat.center.set(s.x, ground(s.x, s.z) + 0.3, s.z);
      if (!camera || frustum.intersectsSphere(seat)) all.push({ s, d: eye.distanceToSquared(seat.center), id });
    }
    all.sort((a, b) => a.d - b.d);
    const key = all.map(({ id }) => id).join(',');
    if (key === this.last) return;
    this.last = key;
    all.forEach(({ s, id }, i) => {
      const pool = i < round ? this.near : this.far, index = i < round ? i : i - round;
      pool.setMatrixAt(index, m.makeRotationY(s.yaw).setPosition(s.x, ground(s.x, s.z), s.z));
      pool.setColorAt(index, new THREE.Color(1, 0.84 + (id * 17 % 7) * 0.04, 0.84 + (id * 11 % 9) * 0.04));
    });
    this.near.count = Math.min(round, all.length);
    this.far.count = Math.max(0, all.length - round);
    for (const pool of [this.near, this.far]) {
      pool.instanceMatrix.needsUpdate = true;
      if (pool.instanceColor) pool.instanceColor.needsUpdate = true;
    }
  }
}

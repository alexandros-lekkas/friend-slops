/** The grassy opening between the strand and the jungle. Use the island's soil, stones and plants. */
import * as THREE from 'three';
import { rand, surface } from '../render/kit';
import { shapeOf } from '../render/land';
import { GROUND } from '../render/patterns';
import { hasFar, tuft, type Plant } from '../render/plants';
import { PLAIN, rimmed } from '../render/surface';
import { draws, shades, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { GATES, PALMS, ROCKS, TORCHES, inland, land } from './layout';

const { sin, cos, abs, max, min, hypot } = Math;
const fade = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);

/** Foot traffic peters out across the field. Two well worn ways lead out of it. */
function traffic(x: number, z: number) {
  const turn = GATES[1].turn;
  const casino = abs(x * cos(turn) + z * sin(turn) + 0.6 * sin(x * 0.4)) + max(0, 3 - x);
  const trail = abs(x - sin(z * 0.56) * 0.39) + max(0, 6 - abs(z)) * 0.4;
  return fade((2.3 - min(casino, trail) + 0.25 * sin(x * 3 + z)) / 1.7);
}

export function island() {
  const steps = PLAIN ? 68 : 104;
  const g = new THREE.PlaneGeometry(58, 58, steps, steps).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), color = new Float32Array(p.count * 4), soil = new Float32Array(p.count * 4);
  const grass = new THREE.Color('#a1a34b'), deep = new THREE.Color('#51612b'), sand = new THREE.Color('#bf985e'), wet = new THREE.Color('#796442');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = land(x, z);
    const patch = 0.37 + 0.21 * sin(x * 0.58 - z) + 0.24 * sin(x + z * 0.43) + 0.18 * rand(i);
    const edge = fade((4.7 - inland(x, z) + patch * 1.45) / 2.25);
    const path = traffic(x, z) * (1 - edge) * (0.67 + 0.32 * patch);
    p.setY(i, h);
    c.copy(grass).lerp(deep, patch).lerp(sand, edge).lerp(wet, fade((0.31 - h) / 0.5));
    color.set([c.r, c.g, c.b, GROUND], i * 4);
    soil.set([path, edge, 0, 9], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  g.setAttribute('soil', new THREE.BufferAttribute(soil, 4));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0.03, { land: true }));
  mesh.receiveShadow = true;
  return mesh;
}

/** One draw per species. The leaves share the island's wind and detail levels. */
export async function grove(root: THREE.Group) {
  const list = new Map<Plant, THREE.Matrix4[]>(), m = new THREE.Object3D();
  function add(kind: Plant, x: number, z: number, size: number, y = land(x, z), tall = 1) {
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
      add(j === 1 ? 'flower' : 'fern', u, v, size * (0.38 + 0.46 * rand(a)));
    }
  }
  for (const [x, z] of PALMS) {
    add('palm', x, z, 0.78 + rand(x) * 0.39, land(x, z) - 0.14);
    bed(x, z, 1.36);
  }
  for (const [x, z] of TORCHES) bed(x + Math.sign(x) * 0.7, z, 0.93);
  for (const rock of ROCKS) add('fern', rock.x - 0.75 * rock.r, rock.z + 0.13, rock.r * 0.66, rock.top - 0.2);

  // The headlands continue round the far side of the water.
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, d = 22 + rand(i) * 4 + 8 * max(0, cos(a), -sin(a));
    const x = d * sin(a), z = d * cos(a);
    if (z < -16 && abs(x) < 7) continue;
    const high = 1 + rand(i + 89) * 3 + max(0, -cos(a)) * 3.2;
    add('boulder', x, z, 1.48 + 0.6 * rand(i + 33), high * 0.32, 0.7 + high * 0.1);
    if (!PLAIN || i % 2 === 0) add('palm', x, z, 0.75 + 0.65 * rand(i + 11), high * 0.64);
    if (i % 2 === 0) add('jungle', x, z, 0.81, high * 0.71);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < (side === -1 ? 5 : 2); i++) {
      const x = side * (5.9 + i * 0.86), z = -19 + i;
      add('rock', x, z, 1.7, land(x, z), 1.2 + 0.6 * rand(i));
      bed(x, z + 1.6, 1.3);
    }
    for (let i = 0; i < 5; i++) bed(side * (3.85 + rand(i) * 1.4), 7.7 + i, 0.68);
  }
  for (let i = 0; i < (PLAIN ? 740 : 1740); i++) {
    const x = rand(i + 23) * 30 - 11, z = rand(i + 4716) * 31 - 17, r = hypot(x, z);
    if (inland(x, z) < 3.4 || traffic(x, z) > rand(i - 88) * 0.78) continue;
    if (r > 9.5 && abs(x) > 4 && i % 6 === 1) add(i % 18 === 1 ? 'flower' : 'fern', x, z, 0.42 + rand(i) * 0.52);
    else add('blades', x, z, 0.39 + rand(i) * (r < 6 ? 0.21 : 0.67));
  }
  const visible: Array<(frustum: THREE.Frustum) => void> = [];
  for (const [kind, matrices] of list) {
    const g = kind === 'blades' ? tuft(5, 2) : shapeOf(kind, hasFar(kind));
    slim(g);
    const mesh = new THREE.InstancedMesh(g, surface, matrices.length);
    mesh.name = kind;
    matrices.forEach((v, i) => mesh.setMatrixAt(i, v));
    mesh.castShadow = kind === 'palm' || kind === 'rock';
    mesh.receiveShadow = true;
    mesh.onBeforeRender = () => draws(g, kind === 'boulder' || kind === 'jungle' ? 68 : PLAIN ? 24 : 15);
    mesh.onBeforeShadow = () => shades(g);
    mesh.onAfterShadow = mesh.onAfterRender = () => whole(g);
    if (!mesh.castShadow) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      const bounds = matrices.map((v) => g.boundingSphere!.clone().applyMatrix4(v));
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      visible.push((frustum) => {
        let n = 0;
        for (let i = 0; i < matrices.length; i++) if (frustum.intersectsSphere(bounds[i])) mesh.setMatrixAt(n++, matrices[i]);
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
    root.add(mesh);
    await breathe();
  }
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  return (camera: THREE.Camera) => {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    frustum.setFromProjectionMatrix(vp);
    for (const show of visible) show(frustum);
  };
}

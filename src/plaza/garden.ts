/** The grassy opening between the strand and the jungle. Use the island's soil, stones and plants. */
import * as THREE from 'three';
import { Clay } from '../render/clay';
import { rand, surface } from '../render/kit';
import { shapeOf } from '../render/land';
import { GROUND, STONE, WOOD_X } from '../render/patterns';
import { hasFar, tuft, type Plant } from '../render/plants';
import { PLAIN, rimmed } from '../render/surface';
import { draws, shades, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { GATES, PALMS, ROCKS, SEATS, TORCHES, inland, land, terraceAt, traffic } from './layout';
import type { Sway } from './toys';

const { sin, cos, abs, max, hypot } = Math;
const fade = (v: number) => THREE.MathUtils.smoothstep(v, 0, 1);

export function island() {
  const steps = PLAIN ? 68 : 104;
  const g = new THREE.PlaneGeometry(58, 58, steps, steps).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), color = new Float32Array(p.count * 4), soil = new Float32Array(p.count * 4);
  const grass = new THREE.Color('#999851'), deep = new THREE.Color('#495c32'), sand = new THREE.Color('#a5855b'), wet = new THREE.Color('#534438');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = land(x, z);
    const patch = 0.27 + 0.21 * sin(x * 0.58 - z) + 0.24 * sin(x + z * 0.43) + 0.18 * rand(i);
    const edge = fade((2.02 - inland(x, z) + patch * 1.01) / 1.27);
    const path = traffic(x, z) * (1 - edge) * (0.75 + 0.21 * patch);
    p.setY(i, h);
    c.copy(grass).lerp(deep, patch + 0.27 * fade((hypot(x, z) - 6) / 6)).lerp(sand, edge).lerp(wet, fade((0.49 - h) / 0.69));
    color.set([c.r, c.g, c.b, GROUND + 0.33 * path], i * 4);
    soil.set([path, edge, 0, 64], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 4));
  g.setAttribute('soil', new THREE.BufferAttribute(soil, 4));
  g.computeVertexNormals();
  const material = rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0.03, { land: true });
  const islandShader = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    islandShader.call(material, shader, renderer);
    // Warm up the sun-baked paths and speckle the soil below the individual blades.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      float speck = noise3(vRest * 17.) + 0.5 * noise3(vRest * 36.);
      diffuseColor.rgb *= (0.72 + speck * 0.38) * mix(vec3(1.), vec3(1.7,1.31,1.08),vSoil.x);
      #include <normal_fragment_begin>
    `);
  };
  material.customProgramCacheKey = () => 'strand';
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** One draw per species. The leaves share the island's wind and detail levels. */
export async function grove(root: THREE.Group, flowers: Sway[]) {
  const list = new Map<Plant, THREE.Matrix4[]>(), m = new THREE.Object3D();
  function add(kind: Plant, x: number, z: number, size: number, y = land(x, z), tall = 1) {
    if (!list.has(kind)) list.set(kind, []);
    m.position.set(x, y, z);
    const lean = kind === 'palm' ? 0.13 : 0;
    m.rotation.set(lean * cos(z), 6.28 * rand(x * 3 + z), lean * sin(x));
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
  const verge = new Clay(705);
  // Little families at either end of each log, and on the grassy banks of the fork.
  for (const { x, z } of [SEATS[0], SEATS[3], SEATS[4], SEATS[7], { x: 2.85, z: -0.65 }, { x: -3.2, z: -2.6 }]) {
    const side = Math.sign(x);
    add('shroom', x - side * 0.83, z, 0.27, undefined, 1.43);
    add('shroom', x - side * 0.62, z + 0.38, 0.18, undefined, 1.3);
    add('shroom', x - side * 1.13, z + 0.17, 0.12, undefined, 1.3);
    for (let i = 0; i < 2; i++) {
      const u = x - side * (0.86 + 0.16 * i), v = z - 0.39 - 0.1 * i;
      verge.at([u, land(u, v) + 0.086, v], [1.32, x + i * 1.7, 0.45], () => {
        verge.lathe([0, 0, 0], [[0, -0.15], [0.07, -0.1], [0.099, -0.02], [0.093, 0.04], [0, 0.06]], 8, { color: '#b46527', pattern: WOOD_X });
        verge.lathe([0, 0, 0], [[0.106, 0.02], [0.1, 0.089], [0.017, 0.119], [0.012, 0.16]], 8, { color: '#634224', wobble: 0.08 });
      });
    }
  }
  for (let i = 0; i < (PLAIN ? 120 : 228); i++) {
    const x = rand(i + 312) * 24 - 9, z = rand(i + 901) * 28 - 15, edge = inland(x, z);
    if (traffic(x, z) > 0.74 || edge < 0 || (edge > 3 && traffic(x, z) < 0.15)) continue;
    const r = 0.11 + 0.4 * rand(i);
    verge.blob([x, land(x, z) - r * 0.23, z], [r * 1.14, r * 0.48, r], { pattern: STONE, color: '#887159', fine: 5 });
    verge.blob([x + r, land(x + r, z), z], [r * 0.41, r * 0.18, r * 0.33], { pattern: STONE, color: '#726454', fine: 4 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      if (side < 0 && i < 4) continue;
      const z = i * 0.73 + 5.4, x = side * (2.65 + 0.83 * cos(i * 0.64));
      add('fern', x, z, 0.39 + 0.28 * rand(i));
      if (i % 3 === 0) add('flower', x, z, 0.38 + 0.21 * rand(i));
    }
  }
  root.add(verge.mesh());
  await breathe();
  for (let i = 0; i < 10; i++) {
    const z = i * 0.92 - 0.74, x = 13.45 + 0.37 * sin(z);
    add('rock', x, z, 1 + 0.42 * rand(i), land(x, z));
    add('fern', x - 0.56, z, 1.11, land(x, z) + 0.74);
  }
  for (const [x, z] of PALMS) {
    add('palm', x, z, 0.88 + rand(x) * 0.46, land(x, z) - 0.14);
    bed(x, z, 1.36);
  }
  for (const [x, z] of TORCHES) bed(x + Math.sign(x) * 0.7, z, 0.93);
  for (const rock of ROCKS) add('fern', rock.x - 0.75 * rock.r, rock.z + 0.13, rock.r * 0.66, rock.top - 0.2);

  for (const side of [-1, 1]) {
    const a = GATES[1].turn;
    for (let i = 0; i < 3; i++) {
      const x = (18.2 - i) * sin(a) + side * (6.6 - i * 0.43) * cos(a);
      const z = -(18.2 - i) * cos(a) + side * (6.6 - i * 0.43) * sin(a);
      add('rock', x, z, 1.48 - i * 0.33, land(x, z) - 0.14);
      add('fern', x - 0.27, z, 1.09, land(x, z) + 0.44);
    }
  }
  // Roots and scree have spread down from the ledges to the water.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = -11.85 + side * (2.79 + rand(i) * 1.75), z = -6.84 - 0.58 * i;
      const h = 0.48 + i * 0.63;
      add('rock', x, z, 1.23 + rand(i + 1) * 0.45, h, 1.42);
      add('fern', x - side * 0.66, z, 0.97, h + 1.02);
      if (i % 3 === 0) add('flower', x - side * 0.48, z + 0.17, 0.79, h + 1.22);
    }
  }
  for (const r of ROCKS.slice(0, 5)) {
    add('rock', r.x - 0.32, r.z, r.r * 0.98, 0.05, r.top * 0.58);
  }

  // The headlands continue round the far side of the water.
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, d = 22 + rand(i) * 4 + 8 * max(0, cos(a), -sin(a));
    const x = d * sin(a), z = d * cos(a);
    if (z < -16 && abs(x) < 7) continue;
    if (cos(a) > 0.35 && rand(i + 80) < 0.54) continue;
    const high = 0.15 + rand(i + 89) ** 2 * 7.3 + max(0, -cos(a)) * 3.2;
    add('boulder', x, z, 1.05 + 0.94 * rand(i + 33), high * 0.33 - 0.47, 0.46 + high * 0.12);
    if (!PLAIN || i % 2 === 0) add('palm', x, z, 0.77 + 0.64 * rand(i + 11), high * 0.58, 0.75 + rand(i + 14) * 0.56);
    if (i % 2 === 0 || high > 3) add(i % 3 ? 'jungle' : 'tree', x, z, 0.57 + rand(i - 6) * 0.46, high * 0.38);
    if (i % 3 === 0 || high > 3) add('fern', x * 0.92, z * 0.92, 2.53, high * 0.56);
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
    if (terraceAt(x, z) || inland(x, z) < 3.4 || traffic(x, z) > rand(i - 88) * 0.78) continue;
    if (r > 9.5 && abs(x) > 4 && i % 6 === 1) add(i % 18 === 1 ? 'flower' : 'fern', x, z, 0.37 + rand(i) * 0.45);
    else add('blades', x, z, 0.28 + rand(i) * (r < 6 ? 0.21 : 0.63));
  }
  // Islands of soft turf follow the fork. More shoots grow in the shade and along the verge.
  for (let i = 0; i < (PLAIN ? 390 : 1120); i++) {
    const x = rand(i + 773) * 20 - 7, z = rand(i + 1199) * 28 - 15;
    if (terraceAt(x, z) || inland(x, z) < 1.35 || traffic(x, z) > 0.59) continue;
    const patch = 0.5 + 0.25 * sin(x * 1.5 + z * 1.93) + 0.25 * cos(z * 0.85 - x * 1.6);
    const scale = 0.36 + 0.67 * patch + 0.12 * rand(i + 4);
    for (let j = 0; j < 5; j++) {
      const a = i + j * 2.4, u = x + sin(a) * j * 0.14, v = z + cos(a) * j * 0.14;
      add('blades', u, v, scale * (1.13 - j * 0.08), land(u, v) - 0.016, 0.61 + 0.28 * patch);
    }
  }
  // Store the pressure from a sole in a 40 cm patch. A draw reads the same cell
  // for every blade in the patch, without searching through the tracks.
  const pressed = new Float32Array(128 * 128);
  const cell = (x: number, z: number) => Math.floor(x * 2.5 + 64) + Math.floor(z * 2.5 + 64) * 128;
  const visible: Array<(frustum: THREE.Frustum, party: number) => void> = [], eye = new THREE.Vector3();
  for (const [kind, matrices] of list) {
    const g = kind === 'blades' ? tuft(5, 2) : shapeOf(kind, hasFar(kind));
    if (kind === 'blades') {
      const tint = g.getAttribute('color');
      for (let i = 0; i < tint.count; i++) tint.setXYZ(i, tint.getX(i) * 2.1, tint.getY(i) * 1.57, tint.getZ(i) * 0.69);
    }
    slim(g);
    const mesh = new THREE.InstancedMesh(g, surface, matrices.length);
    mesh.name = kind;
    matrices.forEach((v, i) => mesh.setMatrixAt(i, v));
    // Visibility compacts this list each frame. Bend the stem in the source matrix.
    if (kind === 'flower' || kind === 'shroom') for (const { elements: e } of matrices) {
      const height = e[5];
      flowers.push({ x: e[12], y: e[13], z: e[14], bend(dx, dy, dz) {
        e[4] = dx * height;
        e[5] = (1 + dy) * height;
        e[6] = dz * height;
      } });
    }
    mesh.castShadow = kind === 'palm' || kind === 'rock';
    mesh.receiveShadow = true;
    mesh.onBeforeRender = () => draws(g, kind === 'boulder' || kind === 'jungle' ? 68 : kind === 'rock' ? 33 : PLAIN ? 24 : 15);
    mesh.onBeforeShadow = () => shades(g);
    mesh.onAfterShadow = mesh.onAfterRender = () => whole(g);
    if (!mesh.castShadow) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      const bounds = matrices.map((v) => g.boundingSphere!.clone().applyMatrix4(v));
      const patches = kind === 'blades' ? matrices.map(m => cell(m.elements[12], m.elements[14])) : undefined;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      visible.push((frustum, party) => {
        let n = 0;
        for (let i = 0; i < matrices.length; i++) {
          if (!frustum.intersectsSphere(bounds[i])) continue;
          if (kind === 'blades') {
            const reach = (PLAIN ? 132 : 310) / Math.max(1, party * 0.58);
            if (bounds[i].center.distanceToSquared(eye) > reach && i % 4) continue;
          }
          mesh.setMatrixAt(n, matrices[i]);
          if (patches) mesh.instanceMatrix.array[n * 16 + 5] *= 1 - pressed[patches[i]] * 0.93;
          n++;
        }
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
    root.add(mesh);
    await breathe();
  }
  const frustum = new THREE.Frustum(), vp = new THREE.Matrix4();
  function show(camera: THREE.Camera, party: number) {
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(root.matrixWorld);
    frustum.setFromProjectionMatrix(vp);
    root.worldToLocal(eye.copy(camera.position));
    for (const draw of visible) draw(frustum, party);
    pressed.fill(0);
  }
  return { show, press(x: number, z: number, weight: number) {
    const i = cell(x, z);
    pressed[i] = max(weight, pressed[i]);
  } };
}

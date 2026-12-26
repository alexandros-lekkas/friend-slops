/** The building and everything in it that never moves. */
import * as THREE from 'three';
import { Kit, detail } from '../party/kit';
import { PLACES, PLANTS, HALF_X, HALF_Z, SHOP, SOFAS } from '../sim/room';
import type { Scene } from './tables';
import { stool } from './chairs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRASS, curtain, DEEP, doors, framed, palm, panel, plant, velvet, sconce, sofa, WALNUT } from './fittings';
import * as art from './art';

const TALL = 5.6;

export function buildCasino(weak: boolean, scenes: Scene[]): THREE.Group {
  const root = new THREE.Group();
  const k = new Kit();
  // Nothing that stands still throws a shadow in the game: its shadows are in the baked light.
  const calm = k;
  const flat = (map: THREE.Texture, w: number, d: number, x: number, y: number, z: number, round = false) => {
    const mesh = new THREE.Mesh(round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const sign = (text: string, color: number, tall: number, x: number, y: number, z: number, ry = 0) => {
    const mesh = art.neon(text, color, tall);
    // Clear of the moulding under the ledge.
    mesh.position.set(x, y < 4.4 ? y - 0.3 : y, z);
    mesh.rotation.y = ry;
    root.add(mesh);
  };

  // The glow round the wall lamps: painted, finer than the baked light knows it.
  const washes: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const wash = (x: number, y: number, z: number, w: number, h: number, color: number, power: number, ry?: number) => {
    const m = ry === undefined ? new THREE.Matrix4().makeRotationX(-Math.PI / 2) : new THREE.Matrix4().makeRotationY(ry);
    washes.push({ m: m.scale(new THREE.Vector3(w, h, 1)).setPosition(x, y, z), c: new THREE.Color(color).multiplyScalar(power) });
  };
  wash(SHOP.x, 2.2, HALF_Z - 0.04, 7, 2.2, 0xffa040, 0.3, Math.PI);

  // The posts, mouldings and tiny fittings on the machines are seen mostly from the aisle.
  const low = detail.low;
  detail.low = true;
  // Floor and walls.
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2), art.carpet(new THREE.Vector2(HALF_X, HALF_Z)));
  carpet.rotation.x = -Math.PI / 2;
  carpet.receiveShadow = true;
  // The colour it throws back into the room.
  carpet.userData.bounce = [0.05, 0.022, 0.034];
  root.add(carpet);
  for (const scene of scenes) scene.rug?.(flat);
  for (const [w, x, z, ry] of [[HALF_X * 2, 0, -HALF_Z, 0], [HALF_X * 2, 0, HALF_Z, Math.PI], [HALF_Z * 2, -HALF_X, 0, Math.PI / 2], [HALF_Z * 2, HALF_X, 0, -Math.PI / 2]]) {
    const map = art.wallpaper();
    map.repeat.set(w / 1.15, TALL / 1.15);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, TALL), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
    wall.position.set(x, TALL / 2, z);
    wall.rotation.y = ry;
    wall.receiveShadow = true;
    root.add(wall);
    calm.from(x, 0, z, ry);
    const front = z === HALF_Z, back = z === -HALF_Z;
    calm.box('wood', DEEP, w, 1.15, 0.1, { y: 0.575, z: 0.05 }, 0);
    calm.box('wood', DEEP, w, 0.17, 0.17, { y: 0.085, z: 0.085 }, 0);
    calm.box('metal', BRASS, w, 0.018, 0.12, { y: 0.18, z: 0.065 }, 0);
    calm.box('wood', WALNUT, w, 0.09, 0.15, { y: 1.13, z: 0.075 }, 0);
    calm.box('metal', BRASS, w, 0.045, 0.18, { y: 1.195, z: 0.09 }, 0);
    // Light hidden behind a stepped ledge, all the way round.
    calm.box('wood', WALNUT, w, 0.2, 0.5, { y: 4.76, z: 0.25 }, 0);
    calm.box('metal', BRASS, w, 0.045, 0.54, { y: 4.64, z: 0.27 }, 0);
    calm.box('wood', DEEP, w, 0.12, 0.34, { y: 4.56, z: 0.17 }, 0);
    calm.box('metal', BRASS, w, 0.025, 0.36, { y: 4.49, z: 0.18 }, 0);
    calm.box('glow', 0xff9a3c, w, 0.05, 0.12, { y: 4.89, z: 0.3, bright: 2 }, 0);
    const posts: number[] = [];
    for (let at = -w / 2 + 2; at < w / 2 - 1; at += 4) if (!front || Math.abs(at) > 2.4) posts.push(at);
    // Panels fill what is left between the posts and the corners.
    const stops = [-w / 2 - 0.2, ...posts, w / 2 + 0.2];
    for (let i = 0; i < stops.length - 1; i++) {
      for (const [from, to] of front && stops[i] < 0 && stops[i + 1] > 0 ? [[stops[i], -2.35], [2.35, stops[i + 1]]] : [[stops[i], stops[i + 1]]]) {
        const long = to - from - 0.44, n = Math.max(1, Math.round(long / 1.75));
        for (let j = 0; j < n; j++) panel(calm, from + 0.22 + (long * (j + 0.5)) / n, 0.635, 0.1, long / n - 0.12, 0.76);
      }
    }
    for (const at of posts) {
      // Keep wall lamps and their posts out of the glass tank and bottle shelves.
      if ((back && (Math.abs(at) < 3.4 || at > 11)) || (front && Math.abs(-at - SHOP.x) < 2.5)) continue;
      calm.box('wood', WALNUT, 0.42, 4.5, 0.2, { x: at, y: 2.25, z: 0.1 }, 0);
      calm.box('wood', DEEP, 0.54, 0.3, 0.27, { x: at, y: 0.15, z: 0.135 }, 0);
      calm.box('metal', BRASS, 0.5, 0.03, 0.25, { x: at, y: 0.315, z: 0.125 }, 0);
      for (let i = -1; i <= 1; i++) calm.box('metal', BRASS, 0.035, i ? 1.5 : 1.75, 0.02, { x: at + i * 0.075, y: 3.42 - (i ? 0 : 0.06), z: 0.205 }, 0);
      for (const [y, wide] of [[4.24, 0.48], [4.33, 0.54]]) calm.box('metal', BRASS, wide, 0.05, 0.26, { x: at, y, z: 0.13 }, 0);
      sconce(calm, at, 2.08, 0.2);
      for (let f = -3; f <= 3; f++) {
        const h = 0.51 - Math.abs(f) * 0.08;
        calm.box('metal', BRASS, 0.095, h, 0.08, { x: at + f * 0.128, y: 4.86 + h / 2, z: 0.39, rz: -f * 0.12 }, 0);
      }
      const c = Math.cos(ry), n = Math.sin(ry);
      wash(x + at * c + 0.23 * n, 2.75, z - at * n + 0.23 * c, 4.4, 4.2, 0xffcf9a, 0.13, ry);
    }
  }
  k.from();
  calm.from();
  const sky = art.coffer();
  sky.repeat.set(HALF_X / 3, HALF_Z / 3.25);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2), new THREE.MeshBasicMaterial({ map: sky, color: 0xd4d4d4 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = TALL;
  ceiling.userData.bounce = [0.02, 0.07, 0.055];
  root.add(ceiling);
  for (let x = -HALF_X + 6; x < HALF_X; x += 6) { calm.box('wood', WALNUT, 0.3, 0.25, HALF_Z * 2, { x, y: TALL - 0.125 }, 0); calm.box('metal', BRASS, 0.12, 0.02, HALF_Z * 2, { x, y: TALL - 0.255 }, 0); }
  for (let z = -HALF_Z + 6.5; z < HALF_Z; z += 6.5) { calm.box('wood', WALNUT, HALF_X * 2, 0.23, 0.3, { z, y: TALL - 0.115 }, 0); calm.box('metal', BRASS, HALF_X * 2, 0.02, 0.12, { z, y: TALL - 0.24 }, 0); }
  for (let x = -15; x <= 15; x += 6) for (let z = -9.75; z <= 10; z += 6.5) {
    calm.tube('glow', 0xffd9a0, 0.1, 0.1, 0.02, { x, z, y: TALL - 0.03, bright: 2.2 }, 14);
    calm.tube('metal', BRASS, 0.15, 0.15, 0.02, { x, z, y: TALL - 0.012 }, 14);
  }

  // Recessed strips between ceiling coffers.
  for (const x of [-5.8, -0.2, 0.2, 5.8]) {
    calm.box('glow', 0xffaa52, 0.048, 0.028, 25.9, { x, y: 5.4, bright: 1.5 }, 0);
  }
  // Chandeliers: three rings on spokes, globes above and glass drops below.
  for (const x of [-4, 4]) {
    calm.from(x, 0, 5.2);
    calm.turned('metal', BRASS, [[0, 3.72], [0.05, 3.76], [0.03, 3.82], [0.035, 4.72], [0.07, 4.78], [0.035, 4.84], [0.035, 5.14], [0.2, 5.2], [0.2, 5.27]], {}, 14);
    const tiers = [[1.2, 4.35, 18], [0.84, 4.1, 12], [0.48, 3.85, 8]];
    tiers.forEach(([r, y, n], t) => {
      calm.turned('metal', BRASS, [[r - 0.03, y - 0.035], [r + 0.03, y - 0.035], [r + 0.036, y], [r + 0.03, y + 0.035], [r - 0.03, y + 0.035], [r - 0.03, y - 0.035]], {}, 36);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4, [r2, y2] = t ? [r, y] : [0.02, 4.8], [r1, y1] = t ? tiers[t - 1] : [r, y];
        const long = Math.hypot(r1 - r2, y1 - y2), mid = (r1 + r2) / 2;
        calm.tube('metal', BRASS, 0.012, 0.012, long, { x: Math.cos(a) * mid, y: (y1 + y2) / 2, z: -Math.sin(a) * mid, ry: a, rz: Math.atan2(r2 - r1, y1 - y2) }, 6);
      }
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x1 = Math.cos(a) * r, z1 = Math.sin(a) * r;
        calm.ball('glow', 0xffcf8a, 0.062, { x: x1, y: y + 0.09, z: z1, bright: 1.9 }, 8);
        if (!weak) calm.tube('glow', 0xffe6bc, 0.017, 0.021, 0.15, { x: x1, y: y - 0.115, z: z1, bright: 0.95 }, 6);
      }
    });
  }

  const stools = (p: number) => { for (const s of PLACES[p].seats) stool(k, s); };

  for (const scene of scenes) {
    k.from();
    scene.still?.({ k, root, stools, sign, flat, calm });
  }
  detail.low = low;

  // A pair of scrolls holds the watch by its winding loop.
  k.from(0, 3.53, 2.55);
  k.turned('metal', BRASS, [[0, 1.33], [0.09, 1.36], [0.066, 1.45], [0.13, 1.53], [0.12, 1.76], [0.2, 1.8]], {}, 15);
  for (const side of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([[0, 1.53], [0.26, 1.44], [1, 1.38], [1.32, 1.18], [1.24, 0.94], [1.11, 1.04]].map(([x, y]) => new THREE.Vector3(x * side, y, 0)));
    k.add('metal', BRASS, new THREE.TubeGeometry(path, 18, 0.048, 6, false));
    k.turned('metal', BRASS, [[0, 0.91], [0.064, 1], [0.055, 1.23], [0.081, 1.29], [0.041, 1.36]], { x: side * 1.36 }, 10);
    k.ball('metal', BRASS, 0.106, { x: side * 1.36, y: 1.44 }, 10);
  }

  // Sofas, plants, the way in.
  for (const { x, z } of SOFAS) sofa(k.from(x, 0, z, Math.PI));
  PLANTS.forEach(([x, z], i) => {
    plant(k.from(x, 0, z), i * 1.3);
    palm(k, i * 1.3, i < 4 ? 2.35 : 1.76);
  });
  velvet(k.from(-8.6, 0, -12.43), 7.5, 4.46, 1.38);
  velvet(k.from(7.2, 0, -12.43), 5.3, 4.46, 1.33);
  velvet(k.from(0, 0, HALF_Z - 0.44, Math.PI), 7.6, 4.33, 1.72);
  doors(calm.from(0, 0, HALF_Z, Math.PI));
  // On the long walls: pictures between the lamps, and a drape in the corner by Mines.
  const hung: THREE.BufferGeometry[] = [];
  for (const [which, x, z, ry, at] of [[2, 0, HALF_Z, Math.PI, 14], [0, 0, HALF_Z, Math.PI, -14], [0, HALF_X, 0, -Math.PI / 2, -9], [1, HALF_X, 0, -Math.PI / 2, 7]] as const) {
    hung.push(framed(calm.from(x, 0, z, ry), which, at, 2.75).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)));
  }
  for (const [which, x, y, h, angle] of [[2, -14.1, 2.83, 1.88, -0.13], [0, -15.38, 3.49, 0.67, 0.11], [1, -12.92, 2.32, 0.74, 0.09], [2, 4.28, 2.95, 1.16, 0.12]]) {
    hung.push(framed(k.from(0, 0, -HALF_Z), which, x, y, h, angle).translate(0, 0, -HALF_Z));
  }
  root.add(new THREE.Mesh(mergeGeometries(hung), new THREE.MeshStandardMaterial({ map: art.posters(), roughness: 0.8 })));
  curtain(calm.from(-HALF_X, 0, 9, Math.PI / 2), 2.9, 3.7);
  sign('BROKE BY MIDNIGHT', 0xff3d5a, 0.95, 0, 3.85, HALF_Z - 0.35, Math.PI);

  const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map: art.pool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), washes.length);
  washes.forEach(({ m, c }, i) => { lit.setMatrixAt(i, m); lit.setColorAt(i, c); });
  lit.renderOrder = -1;
  root.add(lit);
  root.name = 'casino';
  root.add(k.build(false));
  return root;
}

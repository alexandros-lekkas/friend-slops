/** The building and everything in it that never moves. */
import { PLAIN } from '../../../render/quality';
import * as THREE from 'three';
import { detail, FINISHES, GRAIN, type Kit } from '../party/kit';
import { BAR, CRAPS, ground, JACK, LIARS, POKER, SALON, PLACES, PLANTS, HALF_X, HALF_Z, ROULETTE, SHOP, SOFAS, TRACK } from '../sim/room';
import type { Tables } from './tables';
import { stool } from './chairs';
import { PENDANT, RUNNERS } from './lamps';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BRASS, curtain, DEEP, doors, framed, palm, panel, plant, velvet, sconce, sofa, WALNUT } from './fittings';
import { alley } from './afterhours';
import { floorPlan, nightWindows, rooms } from './rooms';
import { part } from './part';
import * as art from './art';

const TALL = 5.6;
export const WATCH_AT = new THREE.Vector3(0, 3.95, SALON.front + 1.12);
export const WATCH_SIZE = 1.5;

/** A green enamel dome. The lower lip and the opal glass are visible from every stool. */
function pokerLamp(k: Kit, { x, z }: { x: number; z: number }, y = PENDANT.y): void {
  k.from(x, y, z);
  k.turned('metal', BRASS, [[0.08, 0.33], [0.1, 0.39], [0.055, 0.43], [0.078, 0.46], [0.034, 0.51], [0.02, 0.54],
    [0.02, TALL - y - 0.14], [0.15, TALL - y - 0.04], [0.16, TALL - y]], {}, 16);
  k.turned('satin', 0x10573e, [[0.56, 0.04], [0.54, 0.13], [0.49, 0.21], [0.4, 0.28], [0.27, 0.34], [0.13, 0.37], [0, 0.37]], {}, 36);
  k.turned('metal', BRASS, [[0.48, 0.04], [0.505, -0.01], [0.56, -0.01], [0.575, 0.02], [0.56, 0.058], [0.53, 0.065]], {}, 36);
  k.ring('metal', BRASS, 0.21, 0.014, { y: 0.357, rx: Math.PI / 2 });
  k.turned('glow', 0xffcb76, [[0, -0.055], [0.23, -0.047], [0.49, 0.005], [0.526, 0.067]], { bright: 1.9 }, 36);
  k.turned('glow', 0xffbf5d, [[0.566, -0.004], [0.58, 0.01]], { bright: 1.4 }, 36);
}

export function buildCasino(weak: boolean, tables: Tables): THREE.Group {
  const steps = raiseCasino(weak, tables);
  for (;;) {
    const { done, value } = steps.next();
    if (done) return value;
  }
}

/** The same in turns of a few hundredths of a second. */
export function* raiseCasino(weak: boolean, tables: Tables): Generator<void, THREE.Group> {
  const root = new THREE.Group();
  // The fittings of the tables and the walls share a draw per material.
  const k = tables.side.from(), scenes = tables.list;
  // Nothing that stands still throws a shadow in the game: its shadows are in the baked light.
  const calm = k;
  const flat = (map: THREE.Texture, w: number, d: number, x: number, y: number, z: number, round = false) => {
    const mesh = new THREE.Mesh(round ? new THREE.CircleGeometry(w / 2, 48) : new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.92 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y + ground(x, z), z);
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const signs: art.Sign[] = [];
  const sign = (text: string, color: number, tall: number, x: number, y: number, z: number, ry = 0) => {
    // Clear of the moulding under the ledge.
    signs.push({ text, color, tall: text === 'ROCKET' ? 1.03 : tall, x, y: y < 4.4 ? y - 0.3 : y, z, ry });
  };

  // The glow round the wall lamps: painted, finer than the baked light knows it.
  const washes: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const wash = (x: number, y: number, z: number, w: number, h: number, color: number, power: number, ry?: number) => {
    const m = ry === undefined ? new THREE.Matrix4().makeRotationX(-Math.PI / 2) : new THREE.Matrix4().makeRotationY(ry);
    washes.push({ m: m.scale(new THREE.Vector3(w, h, 1)).setPosition(x, y, z), c: new THREE.Color(color).multiplyScalar(power) });
  };
  wash(SHOP.x, 2.2, SHOP.z - 1.14, 5, 1.6, 0xffa040, 0.3, 0);

  // The posts, mouldings and tiny fittings on the machines are seen mostly from the aisle.
  const low = detail.low;
  detail.low = true;
  // Floor and walls.
  const carpet = new THREE.Mesh(floorPlan(), art.carpet(new THREE.Vector2(HALF_X, HALF_Z)));
  carpet.rotation.x = -Math.PI / 2;
  carpet.receiveShadow = true;
  // The colour it throws back into the room.
  carpet.userData.isCarpet = true;
  carpet.userData.bounce = [0.05, 0.022, 0.034];
  root.add(carpet);
  yield;
  for (const scene of scenes) scene.rug?.(flat);
  const walls: THREE.BufferGeometry[] = [];
  for (const [w, x, z, ry] of [[HALF_X * 2, 0, -HALF_Z, 0], [HALF_X * 2, 0, HALF_Z, Math.PI], [HALF_Z * 2, -HALF_X, 0, Math.PI / 2], [HALF_Z * 2, HALF_X, 0, -Math.PI / 2]]) {
    const wall = new THREE.PlaneGeometry(w, TALL), uv = wall.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.15, uv.getY(i) * TALL / 1.15);
    walls.push(wall.rotateY(ry).translate(x, TALL / 2, z));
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
      if ((back && (Math.abs(at) < 5 || at > 11)) || (front && Math.abs(-at - SHOP.x) < 2.5)) continue;
      calm.box('wood', WALNUT, 0.42, 4.5, 0.2, { x: at, y: 2.25, z: 0.1 }, 0);
      calm.box('wood', DEEP, 0.54, 0.3, 0.27, { x: at, y: 0.15, z: 0.135 }, 0);
      calm.box('metal', BRASS, 0.5, 0.03, 0.25, { x: at, y: 0.315, z: 0.125 }, 0);
      for (let i = -1; i <= 1; i++) calm.box('metal', BRASS, 0.035, i ? 1.5 : 1.75, 0.02, { x: at + i * 0.075, y: 3.42 - (i ? 0 : 0.06), z: 0.205 }, 0);
      for (const [y, wide] of [[4.24, 0.48], [4.33, 0.54]]) calm.box('metal', BRASS, wide, 0.05, 0.26, { x: at, y, z: 0.13 }, 0);
      const c = Math.cos(ry), n = Math.sin(ry);
      part(root, x + at * c + 0.2 * n, 0, z - at * n + 0.2 * c, (lamp) => sconce(lamp, 0, 2.08, 0), ry);
      for (let f = -3; f <= 3; f++) {
        const h = 0.51 - Math.abs(f) * 0.08;
        calm.box('metal', BRASS, 0.095, h, 0.08, { x: at + f * 0.128, y: 4.86 + h / 2, z: 0.39, rz: -f * 0.12 }, 0);
      }
      wash(x + at * c + 0.23 * n, 2.75, z - at * n + 0.23 * c, 3.6, 3.1, 0xffb255, 0.12, ry);
    }
    yield;
  }
  // The kitchen block stands inside the room: paper and panelling on the sides that guests see.
  const dress = (x: number, z: number, ry: number, w: number) => {
    const wall = new THREE.PlaneGeometry(w, TALL), uv = wall.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.15, uv.getY(i) * TALL / 1.15);
    walls.push(wall.rotateY(ry).translate(x, TALL / 2, z));
    calm.from(x, 0, z, ry);
    calm.box('wood', DEEP, w, 1.15, 0.05, { y: 0.575, z: 0.02 }, 0);
    calm.box('wood', DEEP, w, 0.17, 0.1, { y: 0.085, z: 0.05 }, 0);
    calm.box('wood', WALNUT, w, 0.09, 0.09, { y: 1.13, z: 0.045 }, 0);
    calm.box('metal', BRASS, w, 0.045, 0.11, { y: 1.195, z: 0.055 }, 0);
    calm.box('wood', WALNUT, w, 0.2, 0.22, { y: 4.76, z: 0.11 }, 0);
    calm.box('metal', BRASS, w, 0.045, 0.25, { y: 4.64, z: 0.12 }, 0);
    const n = Math.max(1, Math.round(w / 1.3));
    for (let i = 0; i < n; i++) panel(calm, (i + 0.5 - n / 2) * w / n, 0.635, 0.045, w / n - 0.12, 0.76);
  };
  dress(12.52, -12.5, -Math.PI / 2, 5);
  dress(12.52, -6.93, -Math.PI / 2, 1.92);
  dress(15.3, -6.24, 0, 5.4);
  for (const x of [-6.2, 6.2]) {
    sconce(calm.from(x, 0.35, -HALF_Z + 0.06), 0, 2.08, 0);
    calm.from();
    wash(x, 3, -HALF_Z + 0.07, 2.4, 3, 0xffb255, 0.12, 0);
  }
  for (const z of [-10.75, -7.1]) {
    sconce(calm.from(12.5, 0, z, -Math.PI / 2), 0, 2.08, 0);
    calm.from();
    wash(12.49, 2.75, z, 2.6, 2.9, 0xffb255, 0.12, -Math.PI / 2);
  }
  const paper = new THREE.Mesh(mergeGeometries(walls), new THREE.MeshStandardMaterial({ map: art.wallpaper(), color: 0xc4c4c4, roughness: 0.7 }));
  paper.receiveShadow = true;
  root.add(paper);
  yield;
  k.from();
  const sky = art.coffer();
  sky.repeat.set(HALF_X / 3, HALF_Z / 3.25);
  // Leave the last coffer open to the night above the service alley.
  const roof = new THREE.PlaneGeometry(HALF_X * 2, HALF_Z * 2, 6, 6);
  roof.setIndex(Array.from(roof.index!.array.slice(0, -6)));
  for (const i of [40, 47]) roof.attributes.position.setX(i, 12.65);
  const ceiling = new THREE.Mesh(roof, new THREE.MeshBasicMaterial({ map: sky, color: 0xbfbfbf }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = TALL;
  ceiling.userData.bounce = [0.02, 0.07, 0.055];
  root.add(ceiling);
  yield;
  for (let x = -HALF_X + 6; x < HALF_X; x += 6) { calm.box('wood', WALNUT, 0.3, 0.25, HALF_Z * 2, { x, y: TALL - 0.125 }, 0); calm.box('metal', BRASS, 0.12, 0.02, HALF_Z * 2, { x, y: TALL - 0.255 }, 0); }
  for (let z = -HALF_Z + 6.5; z < HALF_Z; z += 6.5) { calm.box('wood', WALNUT, HALF_X * 2, 0.23, 0.3, { z, y: TALL - 0.115 }, 0); calm.box('metal', BRASS, HALF_X * 2, 0.02, 0.12, { z, y: TALL - 0.24 }, 0); }
  for (let x = -15; x <= 15; x += 6) for (let z = -9.75; z <= 10; z += 6.5) {
    calm.tube('glow', 0xffd9a0, 0.1, 0.1, 0.02, { x, z, y: TALL - 0.03, bright: 2.2 }, 14);
    calm.tube('metal', BRASS, 0.15, 0.15, 0.02, { x, z, y: TALL - 0.012 }, 14);
  }

  // Recessed strips between ceiling coffers.
  for (const x of [-5.8, -0.2, 0.2, 5.8]) {
    calm.box('glow', 0xffaa52, 0.048, 0.028, 25.9, { x, y: 5.4, bright: 0.86 }, 0);
  }
  // Gilded rounds over the two tables in the salon, lit from behind their rims.
  for (const x of [POKER.x, LIARS.x]) {
    calm.from(x, TALL, POKER.z);
    for (const [r, wide, y] of [[1.72, 0.07, -0.05], [1.2, 0.05, -0.035], [0.34, 0.06, -0.04]]) calm.ring('metal', BRASS, r, wide, { y, rx: Math.PI / 2, sz: 0.6 });
    calm.ring('glow', 0xffa848, 1.6, 0.03, { y: -0.03, rx: Math.PI / 2, bright: 1.1 });
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      calm.box('metal', BRASS, 0.05, 0.03, i % 2 ? 0.5 : 0.76, { x: Math.sin(a) * 0.76, y: -0.02, z: Math.cos(a) * 0.76, ry: a }, 0);
    }
    calm.from();
    const m = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    washes.push({ m: m.scale(new THREE.Vector3(5.6, 5.6, 1)).setPosition(x, TALL - 0.015, POKER.z), c: new THREE.Color(0xffa040).multiplyScalar(0.3) });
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
        calm.add('glow', 0xffc071, new THREE.IcosahedronGeometry(0.074), { x: x1, y: y + 0.09, z: z1, bright: 1.35 });
        if (!weak) calm.add('glow', 0xffdaa4, new THREE.OctahedronGeometry(0.03), { x: x1, y: y - 0.115, z: z1, sy: 3, bright: 0.7 });
      }
    });
  }

  yield;
  const stools = (p: number) => { for (const s of PLACES[p].seats) stool(k, s); };

  for (const [kind, scene] of tables.byKind) {
    const { x, z } = PLACES.find(p => p.kind === kind)!;
    k.on(new THREE.Matrix4().makeTranslation(0, ground(x, z), 0));
    const more = scene.still?.({ k, root, stools, sign, flat, calm });
    if (more) yield* more;
    yield;
  }
  k.on();
  rooms(k);
  yield;
  root.add(nightWindows(k));
  yield;
  alley(k, root, wash);
  yield;
  // Lamplight on the green runner leads from the pit up to the round tables.
  wash(0, 0.02, -6.35, 5.2, 3.4, 0xff9a3c, PLAIN ? 0.04 : 0.13);
  wash(0, SALON.y + 0.02, -10, 3.2, 4.4, 0xff9a3c, PLAIN ? 0.04 : 0.12);
  // What the lamps throw past the tables of the pit onto their rugs, and before the stools at the track.
  for (const [{ x, z }, w, d] of [[ROULETTE, 7.4, 6.4], [CRAPS, 6.6, 6.6], [JACK, 7.6, 6.2]] as const) wash(x, 0.025, z, w, d, 0xffa54a, PLAIN ? 0.04 : 0.1);
  for (const { x, z } of RUNNERS) wash(x + 3.5, 0.02, z, 5.4, 6.6, 0xffa54a, PLAIN ? 0.03 : 0.08);
  part(root, PENDANT.x, 0, PENDANT.z, (lamp) => pokerLamp(lamp, { x: 0, z: 0 }));
  part(root, LIARS.x, 0, LIARS.z, (lamp) => pokerLamp(lamp, { x: 0, z: 0 }));
  part(root, CRAPS.x, 0, CRAPS.z - 0.4, (lamp) => pokerLamp(lamp, { x: 0, z: 0 }, 3.35));

  // A pair of scrolls holds the watch by its winding loop.
  k.from(WATCH_AT.x, WATCH_AT.y, WATCH_AT.z);
  k.turned('metal', BRASS, [[0, 1.33], [0.09, 1.36], [0.066, 1.45], [0.13, 1.53], [0.12, 1.76], [0.2, 1.8]], {}, 15);
  for (const side of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([[0, 1.53], [0.26, 1.44], [1, 1.38], [1.32, 1.18], [1.24, 0.94], [1.11, 1.04]].map(([x, y]) => new THREE.Vector3(x * side, y, 0)));
    k.add('metal', BRASS, new THREE.TubeGeometry(path, 18, 0.048, 6, false));
    k.turned('metal', BRASS, [[0, 0.91], [0.064, 1], [0.055, 1.23], [0.081, 1.29], [0.041, 1.36]], { x: side * 1.36 }, 10);
    k.ball('metal', BRASS, 0.106, { x: side * 1.36, y: 1.44 }, 10);
  }

  yield;
  // Sofas, plants, the way in.
  for (const { x, z } of SOFAS) sofa(k.from(x, 0, z, Math.PI));
  PLANTS.forEach(([x, z], i) => {
    part(root, x, 0, z, (pot) => {
      plant(pot, i * 1.3);
      palm(pot, i * 1.3, i < 4 ? 2.35 : x < 0 ? 2.02 : 1.56);
    });
  });
  part(root, 0, SALON.y, -HALF_Z + 0.4, (fan) => {
    for (let i = -4; i <= 4; i++) {
      const h = 2.25 - Math.abs(i) * 0.21, tilt = i * Math.PI / 16;
      fan.box('metal', BRASS, 0.079, h, 0.12, { x: Math.sin(tilt) * h / 2, y: 1.26 + Math.cos(tilt) * h / 2, rz: -tilt }, 0);
    }
  });
  yield;
  velvet(k.from(0, 0, SALON.front + 0.55), 14.15, 5.31, 2.48);
  velvet(k.from(-12.98, 0, -14.52), 5.1, 4.4, 1.04);
  velvet(k.from(0, 0, HALF_Z - 0.44, Math.PI), 7.6, 4.33, 1.72);
  // The far seats at poker look across the track. Frame the sign behind them in velvet.
  velvet(k.from(-HALF_X + 0.32, 0, TRACK.z, Math.PI / 2), 5.04, 4.35, 1.08);
  doors(calm.from(0, 0, HALF_Z, Math.PI));
  yield;
  // On the long walls: pictures between the lamps, and a drape in the corner by Mines.
  const hung: THREE.BufferGeometry[] = [];
  for (const [which, x, z, ry, at] of [[2, 0, HALF_Z, Math.PI, 14], [0, 0, HALF_Z, Math.PI, -14], [1, HALF_X, 0, -Math.PI / 2, 7]] as const) {
    hung.push(framed(calm.from(x, 0, z, ry), which, at, 2.75).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)));
  }
  for (const [which, x, y, h, angle] of [[2, -14.1, 2.83, 1.88, -0.13], [0, -15.38, 3.49, 0.67, 0.11], [1, -12.92, 2.32, 0.74, 0.09]]) {
    hung.push(framed(k.from(0, 0, -HALF_Z), which, x, y, h, angle).translate(0, 0, -HALF_Z));
  }
  hung.push(framed(k.from(12.5, 0, -12.5, -Math.PI / 2), 2, 0.35, 2.85, 1.5).applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(12.5, 0, -12.5)));
  root.add(new THREE.Mesh(mergeGeometries(hung), new THREE.MeshStandardMaterial({ map: art.posters(), roughness: 0.8 })));
  yield;
  curtain(calm.from(-HALF_X, 0, 9, Math.PI / 2), 2.9, 3.7);
  sign('BROKE BY MIDNIGHT', 0xff3d5a, PLAIN ? 0.78 : 0.95, 0, 3.85, HALF_Z - 0.35, Math.PI);

  for (const at of RUNNERS) pokerLamp(k, at, at.y);
  // The brass horseshoe and the row of bulbs over the photo finish.
  k.from(TRACK.x, 0, TRACK.z - 5);
  for (const [metal, radius, width, z] of [[true, 0.445, 0.088, 0.07], [false, 0.445, 0.032, 0.145]] as const) {
    const shoe = new THREE.TorusGeometry(radius, width, 6, 32, Math.PI * 1.37).rotateZ(Math.PI * 0.815);
    k.add(metal ? 'metal' : 'glow', metal ? BRASS : 0xffc15a, shoe, { y: 3.43, z, bright: metal ? 1 : 2 });
  }
  for (const side of [-1, 1]) {
    k.box('metal', BRASS, 0.19, 0.15, 0.19, { x: 0.37 * side, y: 3.69, z: 0.075, rz: side * 0.32 }, 0.014);
    for (let j = 0; j < 3; j++) {
      k.box('metal', BRASS, 0.68 - j * 0.13, 0.064, 0.1, { x: side * (0.82 - 0.04 * j), y: 3.4 - 0.11 * j, z: 0.045, rz: side * (0.22 + 0.045 * j) }, 0);
    }
    for (let j = 0; j < 7; j++) {
      k.add('glow', 0xffb64c, new THREE.IcosahedronGeometry(0.046), { x: side * 1.63, y: 1.04 + 0.216 * j, z: 0.214, bright: 1.95 });
    }
  }
  k.from();

  // Lamps behind the shelf and on either side of the bookie.
  wash(BAR.x + 1.89, 1.17, BAR.z, 7.3, 0.54, 0xffa232, 0.54, -Math.PI / 2);
  wash(-HALF_X + 0.16, 2.1, TRACK.z, 5.7, 3, 0xffb451, 0.37, Math.PI / 2);
  const lit = new THREE.InstancedMesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial({ map: art.pool(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), washes.length);
  washes.forEach(({ m, c }, i) => { lit.setMatrixAt(i, m); lit.setColorAt(i, c); });
  lit.renderOrder = -1;
  yield;
  root.add(lit, art.neon(signs));
  detail.low = low;
  root.name = 'casino';
  yield;
  const fittings = k.build(false);
  yield;
  // One continuous brushed grain on the brass, brighter along the tops of the rails.
  for (const mesh of fittings.children) if (mesh instanceof THREE.Mesh && mesh.material === FINISHES.metal) {
    const { position: p, normal, color } = mesh.geometry.attributes;
    const uv = new THREE.BufferAttribute(new Float32Array(p.count * 2), 2);
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, (p.getX(i) + p.getZ(i) * 0.56) * 1.7, p.getY(i) * 3.2 + p.getZ(i) * 1.8);
      const wear = 0.92 + 0.19 * normal.getY(i) + 0.09 * Math.cos(p.getY(i) * 16 + p.getX(i) * 3);
      color.setXYZ(i, color.getX(i) * wear, color.getY(i) * wear, color.getZ(i) * wear);
    }
    mesh.geometry.setAttribute('uv', uv);
    mesh.material = FINISHES.metal.clone();
    mesh.material.roughnessMap = GRAIN.felt;
    mesh.material.roughness = 0.42;
    mesh.material.bumpMap = GRAIN.leather;
    mesh.material.bumpScale = 0.055;
  }
  root.add(fittings);
  return root;
}

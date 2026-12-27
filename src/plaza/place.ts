/** Everybody lands at the same beach. */
import * as THREE from 'three';
import { Clay, clayed } from '../render/clay';
import { shapeOf } from '../render/land';
import { LIVING, WOOD_X } from '../render/patterns';
import { slim, thrifty } from '../render/thrift';
import { breathe } from '../render/warm';
import { daylight } from './day';
import { woods } from './oak';
import { grove, island, square } from './garden';
import { gateLife } from './life';
import { lintel, temple } from './gates';
import { horizon } from './horizon';
import { camp, crossings, falls, lagoon, spray } from './lagoon';
import { FLOOR, GATES, HULL, LEVEL, TREES, RADIUS, TORCHES, gatePoint, laneEnd, ground, land, soil } from './layout';
import type { Playground } from './toys';
import { lookout } from './lookout';

/** Hang a plank from the oak just beside the path in. Both ropes turn at the bough. */
function swing(root: THREE.Group): Playground['swing'] {
  const [tx, tz] = TREES[0], yaw = 1.13, length = 3.08;
  const x = tx + 2.45 * Math.cos(yaw), z = tz - 2.45 * Math.sin(yaw), y = ground(x, z) + 0.49;
  const oak = new Clay(37), seat = new Clay(53);
  oak.tube([[2.64, -1.57, 0], [2.12, -0.66, 0.04], [1.73, -0.37, 0], [0.83, 0, 0], [-0.73, 0, 0], [-1.44, 0.39, 0.1]],
    t => 0.42 - t * 0.34, { sides: 10, pattern: LIVING, color: '#674831' });
  oak.tube([[1.74, -0.38, 0], [1.25, 0.52, -0.24], [0.89, 0.79, -0.3]], t => 0.15 - t * 0.1, { pattern: LIVING, color: '#65472d' });
  oak.moss([1.98, -0.34, 0.06], [1.34, 0.14, 0.02], 0.091);
  oak.moss([-0.76, 0.17, 0.05], [-1.34, 0.42, 0.09], 0.084);
  const plank = { color: '#a57040', pattern: WOOD_X, bevel: 0.037, rough: 0.013 };
  for (const side of [-1, 1]) {
    const u = side * 0.58;
    for (let i = -1; i < 2; i++) {
      const v = u + i * 0.055;
      oak.tube([[v, -0.16, -0.02], [v, 0, -0.21], [v, 0.24, 0], [v, 0, 0.21], [v, -0.16, 0.02]], 0.038, { color: '#cb9d61' });
    }
    seat.rope([u, 0.09, 0], [u, -length - 0.21, 0], 0, 0.035, '#c49760');
    seat.blob([u, -0.19, 0], [0.065, 0.085, 0.068], { color: '#99734b', fine: 6 });
    seat.blob([u, -length - 0.15, 0], [0.086, 0.068, 0.082], { color: '#926738', fine: 6 });
    seat.box([0, -length - 0.05, side * 0.136], [1.46, 0.11, 0.27], plank);
    // Shoes wear the lip smooth. Short dark splits run along the grain from each end.
    seat.tube([[-0.65, -length - 0.026, side * 0.264], [0, -length - 0.021, side * 0.266], [0.65, -length - 0.03, side * 0.264]],
      0.012, { color: '#cf9754', sides: 4, steps: 4 });
    seat.tube([[side * 0.71, -length - 0.059, 0.27], [side * 0.55, -length - 0.066, 0.272], [side * 0.29, -length - 0.055, 0.27]],
      t => 0.012 - 0.01 * t, { color: '#563421', sides: 4, steps: 4 });
  }
  const bough = oak.mesh(), board = seat.mesh();
  bough.castShadow = board.castShadow = false;
  bough.position.set(x, y + length, z);
  bough.rotation.y = yaw;
  bough.scale.x = -1;
  bough.add(board);
  root.add(bough);
  return { x, y, z, length, yaw, tilt(angle) { board.rotation.x = -angle; } };
}

export type Built = Awaited<ReturnType<typeof build>>;

/** Let the page draw and answer taps between jobs, including on the way to a match. */
export async function build(prepare: (group: THREE.Group) => void) {
  const root = new THREE.Group();
  const totem = temple(), top = lookout();
  const torches = new THREE.InstancedMesh(shapeOf('torch', false), daylight, TORCHES.length);
  torches.receiveShadow = true;
  root.add(island(), lagoon(), falls(), spray(), torches, totem.root, top.root);
  if (laneEnd) root.add(island(laneEnd + 25 - 29));
  root.add(square());
  await breathe();
  root.add(lintel());
  prepare(root);
  const skyline = await horizon();
  root.add(skyline);
  await breathe();
  for (const make of [woods, crossings, camp]) {
    root.add(await make());
    await breathe();
  }
  const trail: { x: number; z: number; plant(): Promise<THREE.Object3D>; door: ReturnType<typeof gateLife>; model?: THREE.Object3D; retry: number }[] = [];
  const doors: ReturnType<typeof gateLife>[] = [];
  for (const gate of GATES) {
    const [x, z] = gatePoint(gate, RADIUS - 1.94);
    const door = gateLife(gate);
    door.root.position.set(x, ground(x, z), z);
    door.root.rotation.y = -gate.turn;
    doors.push(door);
    root.add(door.root);
    const load = gate.model;
    if (!load) continue;
    async function plant() {
      const model = (await load!()).default();
      door.swing = model.openGate?.bind(model);
      door.root.add(model);
      return model;
    }
    if (gate.clearing) {
      door.root.visible = false;
      trail.push({ x, z, plant, door, retry: 0 });
    } else {
      // One file that did not come must not keep everybody off the plaza: it is asked for again, like the ones down the lane.
      await plant().catch(() => trail.push({ x, z, plant, door, retry: performance.now() + 1500 }));
      await breathe();
    }
  }
  const flowers: Playground['flowers'] = [];
  const { show, press } = await grove(root, flowers);
  const toys: Playground = {
    floor: { x: 0, z: 0, radius: FLOOR }, flowers, press, height: ground, soil, swing: swing(root),
    gates: GATES.map((gate, i) => {
      // The stone lintel and the brass hooks under the casino marquee.
      const shrine = gate.game === 'hungry-totem';
      function knot(side: number) {
        const [x, z] = gatePoint(gate, shrine ? 16.02 : RADIUS - 2.82, side * (shrine ? 3.63 : 2.81));
        return { x, y: LEVEL + (shrine ? 4.18 : 3.23), z };
      }
      return { room: i + 1, a: knot(-1), b: knot(1) };
    }),
  };
  const fires = TORCHES.map(([x, z], i) => {
    const size = 1.17, y = land(x, z);
    torches.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z));
    return { x, z, y: y + size * 1.72, size: 0.89 };
  });
  const boat = new THREE.Mesh(shapeOf('rowboat', false), clayed);
  slim(boat.geometry);
  thrifty(boat);
  boat.receiveShadow = true;
  boat.position.set(HULL[0], 0, HULL[1]);
  boat.rotation.y = 1.21;
  root.add(boat);
  // In a crowd keep contact shading and the nearby walkers' shadows. Avoid
  // drawing the entire static set again into the sun map behind them.
  const scenery: THREE.Object3D[] = [];
  root.traverse(o => { if (o.castShadow) scenery.push(o); });
  const eye = new THREE.Vector3();
  return { root, doors, totem, fires, toys, move(time: number, camera: THREE.Camera, party: number, jump: number, title: boolean) {
    for (const o of scenery) o.castShadow = party < 4;
    root.worldToLocal(eye.copy(camera.position));
    if (laneEnd) {
      // Keep the painted islands behind the entire trail, including its farthest clearing.
      skyline.position.x = title ? 0 : Math.max(0, eye.x);
      skyline.material.depthWrite = title;
      skyline.renderOrder = title ? 0 : -1;
    }
    for (const gate of trail) {
      const near = !title && (gate.x - eye.x) ** 2 + (gate.z - eye.z) ** 2 < 34 ** 2;
      gate.door.root.visible = near && !!gate.model;
      if (!gate.model && near && performance.now() >= gate.retry) {
        gate.retry = Infinity;
        void gate.plant().then(model => {
          gate.model = model;
          model.traverse(o => { if (o.castShadow) scenery.push(o); });
        }).catch(() => { gate.retry = performance.now() + 5000; });
      }
    }
    show(camera, party);
    top.move(time, jump);
    boat.position.y = Math.sin(time * 1.5) * 0.048;
    boat.rotation.z = Math.sin(time * 0.94) * 0.038;
  } };
}

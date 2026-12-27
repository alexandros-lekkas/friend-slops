/** Everybody lands at the same beach. */
import * as THREE from 'three';
import { clayed } from '../render/clay';
import { shapeOf } from '../render/land';
import { slim, thrifty } from '../render/thrift';
import { breathe } from '../render/warm';
import { woods } from './oak';
import { grove, island } from './garden';
import { lintel, midnight, temple } from './gates';
import { horizon } from './horizon';
import { camp, crossings, falls, lagoon, spray } from './lagoon';
import { lookout } from './lookout';
import { GATES, HULL, TORCHES, land } from './layout';

export type Built = Awaited<ReturnType<typeof build>>;

/** Let the page draw and answer taps between jobs, including on the way to a match. */
export async function build() {
  const root = new THREE.Group();
  for (const make of [island, lagoon, falls, spray, horizon, ...(GATES[1] ? [midnight] : []), woods, lintel, crossings, camp]) {
    root.add(await make());
    await breathe();
  }
  const show = await grove(root);
  const torches = new THREE.InstancedMesh(shapeOf('torch', false), clayed, TORCHES.length);
  torches.receiveShadow = torches.castShadow = true;
  root.add(torches);
  const fires = TORCHES.map(([x, z], i) => {
    const size = 1.17, y = land(x, z);
    torches.setMatrixAt(i, new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z));
    return { x, z, y: y + size * 1.72, size: 0.89 };
  });
  const boat = new THREE.Mesh(shapeOf('rowboat', false), clayed), totem = temple(), top = lookout();
  slim(boat.geometry);
  thrifty(boat);
  boat.receiveShadow = true;
  boat.position.set(HULL[0], 0, HULL[1]);
  boat.rotation.y = 1.21;
  root.add(boat, totem.root, top.root);
  return { root, totem, fires, move(time: number, camera: THREE.Camera, party: number, jump: number) {
    show(camera, party);
    top.move(time, jump);
    boat.position.y = Math.sin(time * 1.5) * 0.048;
    boat.rotation.z = Math.sin(time * 0.94) * 0.038;
  } };
}

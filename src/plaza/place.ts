/** Everybody lands at the same beach. */
import * as THREE from 'three';
import { clayed } from '../render/clay';
import { shapeOf } from '../render/land';
import { slim, thrifty } from '../render/thrift';
import { breathe } from '../render/warm';
import { grove, island } from './garden';
import { lintel, midnight, temple } from './gates';
import { horizon } from './horizon';
import { camp, crossings, falls, lagoon, spray } from './lagoon';
import { FLOOR, GATES, HULL, LEVEL, RADIUS, TORCHES, along, ground, land, soil } from './layout';
import type { Playground } from './toys';
import { lookout } from './lookout';

export function heaven() {
  return new THREE.Mesh(new THREE.SphereGeometry(123, 16, 8), new THREE.MeshBasicMaterial({ color: '#719abc', side: THREE.BackSide, fog: false }));
}

function prop(kind: 'rowboat' | 'torch') {
  const mesh = new THREE.Mesh(shapeOf(kind, false), clayed);
  slim(mesh.geometry);
  thrifty(mesh);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export type Built = Awaited<ReturnType<typeof build>>;

/** Let the page draw and answer taps between jobs, including on the way to a match. */
export async function build() {
  const root = new THREE.Group();
  for (const make of [island, lagoon, falls, spray, horizon, midnight, lintel, crossings, camp]) {
    root.add(make());
    await breathe();
  }
  const toys: Playground = {
    floor: { x: 0, z: 0, radius: FLOOR }, flowers: [], height: ground, soil,
    gates: GATES.map(({ turn, game }, i) => {
      // The stone lintel and the villa's outer posts, just below the cards.
      const shrine = game === 'hungry-totem';
      function knot(side: number) {
        const [x, z] = along(turn, shrine ? 16.02 : RADIUS - 2.36, side * (shrine ? 3.63 : 5.84));
        return { x, y: LEVEL + (shrine ? 4.18 : 3.09), z };
      }
      return { room: i + 1, a: knot(-1), b: knot(1) };
    }),
  };
  const show = await grove(root, toys.flowers);
  const fires = TORCHES.map(([x, z]) => {
    const torch = prop('torch'), size = 1.17;
    torch.scale.setScalar(size);
    torch.position.set(x, land(x, z), z);
    root.add(torch);
    return { x, z, y: torch.position.y + size * 1.72, size: 0.67 };
  });
  const boat = prop('rowboat'), totem = temple(), top = lookout();
  boat.position.set(HULL[0], 0, HULL[1]);
  boat.rotation.y = 1.21;
  root.add(boat, totem.root, top.root);
  return { root, totem, fires, toys, move(time: number, camera: THREE.Camera, party: number, jump: number) {
    show(camera, party);
    top.move(time, jump);
    boat.position.y = Math.sin(time * 1.5) * 0.048;
    boat.rotation.z = Math.sin(time * 0.94) * 0.038;
  } };
}

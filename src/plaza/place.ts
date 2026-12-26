/** Scenery is made in batches between frames. The garden never mutates a match's island. */
import * as THREE from 'three';
import type { DecorKind } from '../sim/island';
import { surface } from '../render/kit';
import { shapeOf } from '../render/land';
import { SCENERY, makeTotem, type Totem } from '../render/models';

import { draws, shades, slim, whole } from '../render/thrift';
import { breathe } from '../render/warm';
import { GATES, GATE_Y, PAD, RADIUS, along, padOf, type Gate } from './layout';
import { lawn, forest } from './lawns';
import { timber } from './oak';
import { frogs, spring, stream } from './brook';
import { jungle, midnight } from './gates';
type Spot = [x: number, z: number, scale: number, turn: number];

export function heaven(): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader:
        'varying vec3 way; void main() { way = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 way; void main() {
      float y = normalize(way).y;
      vec3 c = mix(vec3(0.42, 0.80, 0.95), vec3(0.028, 0.31, 0.92), smoothstep(-0.02, 0.62, y));
      c = mix(c, vec3(0.62, 0.89, 0.97), smoothstep(0.06, -0.35, y));
      gl_FragColor = vec4(c * 0.78, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    })
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** All of one kind from a game's own scenery, drawn in one go. */
function crowd(kind: DecorKind, list: Spot[]): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shapeOf(kind, false), SCENERY[kind].material ?? surface, list.length);
  const m = new THREE.Object3D();
  list.forEach(([x, z, scale, turn], i) => {
    m.position.set(x, GATE_Y - 0.04, z);
    m.rotation.y = turn;
    m.scale.setScalar(scale);
    m.updateMatrix();
    mesh.setMatrixAt(i, m.matrix);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = mesh.castShadow = true;
  const g = mesh.geometry;
  slim(g);
  mesh.onBeforeRender = () => draws(g, 3);
  mesh.onAfterRender = mesh.onAfterShadow = () => whole(g);
  mesh.onBeforeShadow = () => shades(g);
  const {
    index,
    userData: { shade },
  } = g;
  if (shade) {
    mesh.onBeforeShadow = () => g.setDrawRange(shade[0], shade[1]);
    mesh.onAfterShadow = () => g.setDrawRange(0, index!.count - shade[1]);
  }
  return mesh;
}

/** A ring on the ground before a gate. It fills while everybody stands on it. */
export interface Pad {
  gate: Gate;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  fill: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
}
function pad(gate: Gate): { root: THREE.Group; pad: Pad } {
  const root = new THREE.Group(),
    [x, z] = padOf(gate);
  root.position.set(x, GATE_Y, z);
  const light = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PAD - 0.36, PAD - 0.12, 48).rotateX(-Math.PI / 2), light('#ffffff', 0.9));
  const fill = new THREE.Mesh(new THREE.CircleGeometry(PAD - 0.42, 40).rotateX(-Math.PI / 2), light('#fff3a8', 0.7));
  ring.position.y = 0.125;
  fill.position.y = 0.122;
  ring.renderOrder = fill.renderOrder = 6;
  root.add(ring, fill);
  return { root, pad: { gate, ring, fill } };
}

export interface Built {
  root: THREE.Group;
  totem: Totem;
  pads: Pad[];
  fires: { x: number; y: number; z: number; size: number }[];
  update(time: number, camera: THREE.Camera): void;
}

export async function build(): Promise<Built> {
  const root = new THREE.Group(),
    pair = frogs();
  root.add(await lawn(), pair.mesh);
  const cull = await forest(root);
  for (const make of [timber, stream, spring]) {
    await breathe();
    root.add(make());
  }
  const [hungry, casino] = GATES,
    spot = pad(hungry),
    totem = makeTotem();
  const temple = new THREE.Group(),
    [x, z] = along(hungry.turn, RADIUS + 2.6);
  temple.position.set(x, GATE_Y, z);
  temple.rotation.y = -hungry.turn;
  totem.root.scale.setScalar(8.15);
  totem.root.position.y = -2.02;
  temple.add(jungle(), totem.root);
  root.add(temple, spot.root);
  const fires = [-3.5, 3.5].map((s) => {
    const [x, z] = along(hungry.turn, RADIUS - 4.7, s);
    return { x, z, y: GATE_Y + 2.1, size: 0.91 };
  });
  root.add(
    crowd(
      'torch',
      fires.map(({ x, z }) => [x, z, 1.25, 0])
    )
  );
  await breathe();
  const [u, v] = along(casino.turn, RADIUS + 1.8);
  const door = midnight(),
    other = pad(casino);
  door.root.position.set(u, GATE_Y, v);
  door.root.rotation.y = -casino.turn;
  root.add(door.root, other.root);
  return {
    root,
    totem,
    pads: [spot.pad, other.pad],
    fires,
    update(time, camera) {
      cull(camera);
      pair.update(time);
      door.update(time);
    },
  };
}

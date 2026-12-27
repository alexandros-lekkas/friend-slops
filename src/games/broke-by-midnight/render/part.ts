/** Plants, lamps and ornaments that make way when they sit in front of the walking camera. */
import * as THREE from 'three';
import { Kit } from '../party/kit';

export const HIDEABLE = 'hideable';

export function part(root: THREE.Object3D, x: number, y: number, z: number, build: (k: Kit) => void, ry = 0): THREE.Group {
  const kit = new Kit();
  kit.from(0, 0, 0);
  build(kit);
  const group = kit.build(false);
  group.position.set(x, y, z);
  group.rotation.y = ry;
  group.name = HIDEABLE;
  group.userData.fade = 1;
  root.add(group);
  return group;
}

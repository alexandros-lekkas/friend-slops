import { InstancedMesh, Object3D, type BufferGeometry, type Scene } from 'three';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { fern, flower, palm, tree } from '../../render/plants';
import { bar, brass, brick, house, iron } from './gate';
import { EDGE, SIDE, SIZE } from './rules';

export function garden(scene: Scene) {
  const parts: BufferGeometry[] = [], rails: BufferGeometry[] = [];
  bar(parts, [0, -6.3, 0], [175, 0.5, 175], '#928158');
  for (let i = 0; i <= SIDE; i++) {
    const x = i * SIZE - EDGE;
    bar(rails, [x, -0.14, 0], [0.085, 0.22, EDGE * 2]);
    bar(rails, [0, -0.14, x], [EDGE * 2, 0.22, 0.085]);
    if (i % 2 === 0 || i === SIDE) for (const side of [-1, 1]) {
      for (const [xx, zz] of [[x, side * EDGE], [side * EDGE, x]]) {
        bar(parts, [xx, -2.8, zz], [0.17, 5.5, 0.17]);
        bar(parts, [xx, -0.08, zz], [0.29, 0.22, 0.29], brass);
      }
    }
  }
  for (const side of [-1, 1]) {
    bar(parts, [side * EDGE, -4.95, 0], [0.55, 2, EDGE * 2], brick);
    bar(parts, [0, -4.95, side * EDGE], [EDGE * 2, 2, 0.55], brick);
    for (const y of [-4, -2, -0.28]) {
      bar(parts, [side * EDGE, y, 0], [0.26, 0.18, EDGE * 2]);
      bar(parts, [0, y, side * EDGE], [EDGE * 2, 0.18, 0.26]);
    }
  }
  const rand = (i: number) => ((Math.sin(i * 79.3 + 8) * 4653) % 1 + 1) % 1;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 4.6;
    bar(parts, [x, -5.8, 0], [3.7, 0.7, 26], brick);
    bar(parts, [x, -5.42, 0], [3.4, 0.1, 25.7], '#523c29');
  }
  for (let i = 0; i < 6; i++) {
    const wing = house(14, true);
    const a = i * Math.PI / 3 + 0.18;
    wing.position.set(Math.sin(a) * 40, -6.1, -Math.cos(a) * 40);
    wing.rotation.y = a + Math.PI / 2;
    wing.scale.setScalar(1.4 + rand(i) * 0.67);
    scene.add(wing);
  }
  function grow(geo: BufferGeometry, n: number, place: (o: Object3D, i: number) => void) {
    const batch = new InstancedMesh(geo, surface, n), dummy = new Object3D();
    for (let i = 0; i < n; i++) {
      place(dummy, i);
      dummy.rotation.y = rand(i + 140) * Math.PI * 2;
      dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix);
    }
    batch.receiveShadow = true;
    scene.add(batch);
  }
  for (const [k, geo] of [fern(true), flower(true), palm(true)].entries()) {
    grow(geo, [140, 90, 62][k], (o, i) => {
      const x = ((i % 6) - 2.5) * 4.6 + rand(i + k) * 2 - 1, z = rand(i + k * 40) * 25 - 12.5;
      o.position.set(x, -5.4, z);
      o.scale.setScalar(k === 2 ? 0.32 + 0.12 * rand(i) : 0.58 + rand(i) * 0.57);
      if (k === 2 && i > 18) {
        const a = i * 2.39, r = 23 + rand(i) * 38;
        o.position.set(Math.sin(a) * r, -6.1, Math.cos(a) * r);
        o.scale.setScalar(0.9 + rand(i) * 0.8);
      }
    });
  }
  grow(tree(0.85, false, true), 24, (o, i) => {
    const a = i * 2.39, r = 33 + rand(i + 20) * 36;
    o.position.set(Math.sin(a) * r, -6.1, Math.cos(a) * r);
    o.scale.setScalar(1.15 + rand(i) * 0.85);
  });
  // Terracotta urns mark the ends of the gravel walks.
  for (const x of [-17, 17]) for (const z of [-17, 17]) {
    parts.push(shape(tube(1.1, 0.73, 1.4, 10), brick, undefined, { at: [x, -5.4, z] }));
    parts.push(shape(tube(1.19, 1.15, 0.23, 10), '#c78358', undefined, { at: [x, -4.7, z] }));
    parts.push(fern(true).clone().translate(x, -4.58, z));
  }
  for (const side of [-1, 1]) {
    bar(parts, [side * 17, -6.06, 0], [2.1, 0.07, 73], '#c8ad80');
    bar(parts, [0, -6.06, side * 17], [73, 0.07, 2.1], '#c8ad80');
    bar(parts, [side * EDGE, -0.28, 0], [0.3, 0.13, EDGE * 2], brass);
    bar(parts, [0, -0.28, side * EDGE], [EDGE * 2, 0.13, 0.3], brass);
  }
  // Brick chimneys above the boiler houses, banded together with copper.
  for (const [x, z] of [[-28, -45], [49, 22], [-38, 29]]) {
    parts.push(shape(tube(1.05, 1.6, 18, 12), brick, undefined, { at: [x, 2.8, z] }));
    for (const y of [5, 10.9, 11.7]) parts.push(shape(tube(1.28, 1.3, 0.32, 12), y === 5 ? iron : brass, undefined, { at: [x, y, z] }));
    parts.push(shape(box(6, 6, 10), brick, undefined, { at: [x, -3, z] }));
  }
  const grid = solid(rails);
  scene.add(solid(parts), grid);
  return grid;
}

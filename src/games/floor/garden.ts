import { InstancedMesh, Object3D, type BufferGeometry, type Scene } from 'three';
import { ball, barrel, bench, crate, lamp, shape, solid, surface, tiles, tube, water } from '../../render/kit';
import { BRICKS, FOLIAGE, GROUND, SMOOTH } from '../../render/patterns';
import { boulder, bush, fern, flower, palm, plantOf, tuft } from '../../render/plants';
import { PLAIN } from '../../render/quality';
import { bar, brass, brick, house, iron } from './gate';
import { BED, EDGE, SIDE, SIZE } from './rules';

const LAND = -6;
const rand = (i: number) => ((Math.sin(i * 79.3 + 8) * 4653) % 1 + 1) % 1;

/** A ball that grew. */
function clipped(g: BufferGeometry, deep: number, size: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)], r = Math.hypot(x, y, z) || 1, [a, b, c] = [x / r * size, y / r * size, z / r * size];
    const k = 1 + deep * (Math.sin(a * 2.3 + b * 1.7) + Math.sin(b * 3.1 - c * 2.1) + Math.sin(c * 2.9 + a * 1.3));
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** The house you stand on, its beds, and an old botanic garden closed in by jungle on every side. */
export function garden(scene: Scene) {
  const parts: BufferGeometry[] = [], frame: BufferGeometry[] = [];
  const slab = (x: number, z: number, w: number, d: number, y: number, color: string, pattern = GROUND) => {
    const g = shape(tube(0.5, 0.5, 1, 4).rotateY(Math.PI / 4).scale(Math.SQRT2, 1, Math.SQRT2), color, pattern, { at: [x, y - 0.25, z], size: [w, 0.5, d] });
    parts.push(g);
  };
  function grow(geo: BufferGeometry, n: number, place: (o: Object3D, i: number) => void, cast = false) {
    const batch = new InstancedMesh(geo, surface, n), dummy = new Object3D();
    for (let i = 0; i < n; i++) {
      dummy.rotation.set(0, rand(i + 140) * Math.PI * 2, 0);
      place(dummy, i);
      dummy.updateMatrix();
      batch.setMatrixAt(i, dummy.matrix);
    }
    batch.receiveShadow = true;
    batch.castShadow = cast;
    scene.add(batch);
  }

  // The ironwork: painted ribs with a brass boss where they cross.
  for (let i = 0; i <= SIDE; i++) {
    const x = i * SIZE - EDGE, main = i % 2 === 0 || i === SIDE;
    bar(frame, [x, -0.11, 0], [main ? 0.13 : 0.09, 0.2, EDGE * 2]);
    bar(frame, [0, -0.12, x], [EDGE * 2, 0.2, main ? 0.13 : 0.09]);
    for (let k = 0; k <= SIDE; k++) frame.push(shape(tube(0.075, 0.1, 0.045, 8), brass, SMOOTH, { at: [x, 0.005, k * SIZE - EDGE] }));
    if (!main) continue;
    for (const side of [-1, 1]) for (const [px, pz] of [[x, side * EDGE], [side * EDGE, x]]) {
      bar(frame, [px, -2.9, pz], [0.2, 5.6, 0.2]);
      bar(frame, [px, -0.5, pz], [0.36, 0.14, 0.36], brass);
    }
  }
  // Slim columns carry the middle, each with four brackets.
  for (const x of [-3.75, 3.75]) for (const z of [-8.75, -1.25, 6.25]) {
    frame.push(shape(tube(0.09, 0.13, 5.6, 8), iron, SMOOTH, { at: [x, -2.95, z] }));
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2;
      frame.push(shape(tube(0.035, 0.035, 1.5, 5), brass, SMOOTH, { at: [x + Math.cos(a) * 0.5, -0.75, z + Math.sin(a) * 0.5], turn: [Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75] }));
    }
  }
  for (const side of [-1, 1]) {
    bar(parts, [side * EDGE, -5.15, 0], [0.5, 1.7, EDGE * 2 + 0.5], brick, 0, BRICKS);
    bar(parts, [0, -5.15, side * EDGE], [EDGE * 2, 1.7, 0.5], brick, 0, BRICKS);
    for (const [y, color, wide] of [[-4.25, '#cdbd98', 0.62], [-2.2, iron, 0.16], [-0.2, iron, 0.34]] as const) {
      bar(frame, [side * EDGE, y, 0], [wide, 0.15, EDGE * 2 + wide], color);
      bar(frame, [0, y, side * EDGE], [EDGE * 2 + wide, 0.15, wide], color);
    }
  }

  // Under the glass: tiled walks, soil, ferns, and the tomatoes everybody throws.
  parts.push(tiles(EDGE * 2, EDGE * 2, '#a98a66').translate(0, BED - 0.02, 0));
  const beds = [-10.4, -5.2, 0, 5.2, 10.4];
  for (const x of beds) for (const z of [-7.2, 4.6]) {
    slab(x, z, 2.7, 9.6, BED + 0.1, '#7c4b36', BRICKS);
    slab(x, z, 2.35, 9.25, BED + 0.14, '#35281c');
  }
  const bed = (o: Object3D, i: number, y = 0.1) => o.position.set(beds[i % 5] + (rand(i + 3) - 0.5) * 1.9, BED + y, [-7.2, 4.6][i % 2] + (rand(i + 77) - 0.5) * 8.6);
  if (!PLAIN) grow(fern(), 30, (o, i) => { bed(o, i); o.scale.setScalar(0.55 + rand(i) * 0.5); });
  grow(fern(true), 70, (o, i) => { bed(o, i + 30); o.scale.setScalar(0.6 + rand(i) * 0.5); });
  grow(flower(true), 40, (o, i) => { bed(o, i + 200); o.scale.setScalar(0.6 + rand(i) * 0.5); });
  grow(palm(true), 14, (o, i) => { bed(o, i * 3 + 1); o.scale.setScalar(0.34 + rand(i) * 0.16); });
  const vine: BufferGeometry[] = [shape(tube(0.02, 0.025, 1.7, 5), '#9b7a4d', SMOOTH, { at: [0, 0.85, 0] })];
  for (let i = 0; i < 9; i++) vine.push(shape(clipped(ball(0.2, 7), 0.1, 6), i % 2 ? '#4f7a35' : '#3d642d', FOLIAGE, { at: [Math.cos(i * 2.4) * 0.17, 0.35 + i * 0.15, Math.sin(i * 2.4) * 0.17] }));
  for (let i = 0; i < 8; i++) vine.push(shape(ball(0.075, 7), i % 3 ? '#d8402b' : '#e98b35', SMOOTH, { at: [Math.cos(i * 1.9) * 0.33, 0.4 + i * 0.13, Math.sin(i * 1.9) * 0.33] }));
  grow(solid(vine).geometry, 26, (o, i) => bed(o, i * 7 + 2));
  for (const [x, z] of [[-2.6, -1.3], [2.6, -1.3], [7.8, -11.7], [-7.8, 8.8]]) {
    parts.push(crate(0.8).translate(x, BED, z));
    for (let k = 0; k < 9; k++) parts.push(shape(ball(0.15, 8), '#d8402b', SMOOTH, { at: [x + (k % 3 - 1) * 0.23, BED + 0.84, z + (Math.floor(k / 3) - 1) * 0.23] }));
  }
  parts.push(barrel('#6d5136').translate(-7.8, BED, -1.3), bench(1.7).translate(7.8, BED, -1.3));
  for (const x of [-7.8, 7.8]) for (const z of [-6, 3]) {
    parts.push(lamp().scale(1.3, 1.3, 1.3).translate(x, -1.6, z), shape(tube(0.015, 0.015, 0.8, 4), brass, SMOOTH, { at: [x, -0.5, z] }));
  }

  // The lawn, a long canal on the axis, hedges and gravel.
  slab(0, 0, 220, 220, LAND, '#4d5f2f');
  const walk = '#b39a70';
  for (const side of [-1, 1]) {
    slab(side * 17.4, -20, 2.6, 90, LAND + 0.04, walk);
    slab(0, side * 17.4, 37.4, 2.6, LAND + 0.05, walk);
    slab(side * 4.4, -31, 1.8, 26, LAND + 0.04, walk);
    for (const z of [-24, -31, -38]) {
      slab(side * 9.6, z, 5.6, 0.9, LAND + 1, '#36502a', FOLIAGE);
      slab(side * 9.6, z, 5.6, 0.9, LAND + 0.55, '#36502a', FOLIAGE);
    }
    for (const z of [-21, -28, -35, -42]) {
      parts.push(shape(tube(0.45, 0.32, 0.7, 10), '#b56b46', SMOOTH, { at: [side * 6.1, LAND + 0.35, z] }));
      parts.push(shape(clipped(ball(0.85, 14), 0.1, 3), '#3f6030', FOLIAGE, { at: [side * 6.1, LAND + 1.4, z] }), shape(clipped(ball(0.5, 12), 0.08, 3), '#4a6d35', FOLIAGE, { at: [side * 6.1, LAND + 2.4, z] }));
    }
  }
  slab(0, -31, 6.6, 24.6, LAND + 0.14, '#cbbd9c', BRICKS);
  parts.push(water(5.6, 23.6, '#2c6a72').translate(0, LAND + 0.17, -31));
  // The great palm house at the end of the canal, wings lower on both sides.
  for (const [x, z, length, width, height, turn] of [[0, -53, 14, 2.6, 2.5, 0], [-19, -54, 20, 1.45, 1.5, Math.PI / 2], [19, -54, 20, 1.45, 1.5, Math.PI / 2]]) {
    const wing = house(length, true);
    wing.position.set(x, LAND, z);
    wing.rotation.y = turn;
    wing.scale.set(width, height, width);
    scene.add(wing);
  }
  // Wooded hills, paler one behind the other.
  for (let i = 0; i < 15; i++) {
    const far = i % 2, a = (i - 7) * 0.23 + 0.05;
    const r = far ? 128 : 96;
    parts.push(shape(clipped(clipped(ball(1, 56), 0.13, 1.6 + rand(i) * 0.5), 0.016, 21), far ? '#4d7a62' : '#3a6136', FOLIAGE, { at: [Math.sin(a) * r, LAND - 4, -Math.cos(a) * r], size: [24 + rand(i) * 12, 14 + far * 12 + rand(i + 9) * 9, 17] }));
  }
  scene.add(solid(parts, surface), solid(frame));

  // Jungle all round, dense and dark at the feet, open along the axis.
  const wood = (o: Object3D, i: number, from: number, deep: number) => {
    const side = i % 2 ? 1 : -1, t = rand(i * 3 + 1);
    const back = i % 5 === 0;
    o.position.set(side * (back ? 13 + t * 26 : from + rand(i + 50) * deep), LAND, back ? 27 + rand(i + 5) * 14 : -58 + t * 88);
  };
  grow(plantOf('jungle', true, PLAIN), PLAIN ? 26 : 44, (o, i) => { wood(o, i, 25, 24); o.scale.setScalar(0.85 + rand(i + 1) * 0.5); });
  grow(palm(true), PLAIN ? 26 : 46, (o, i) => { wood(o, i + 300, 21.5, 18); o.scale.setScalar(1.05 + rand(i + 4) * 0.6); });
  grow(bush(true), 90, (o, i) => { wood(o, i + 600, 20, 12); o.scale.setScalar(1.5 + rand(i) * 1.8); });
  // The near ones lean over the roof, so there is something close by at eye height.
  const near = [[-16.4, -11, 1.02], [-15.9, 2.5, 1.12], [16.3, -13.5, 1.08], [15.8, -3, 1], [16.6, 7.5, 1.2], [-17, 12, 1.15], [-9.5, -17, 0.98], [10.4, -17.6, 1.05]];
  grow(palm(PLAIN), near.length, (o, i) => { const [x, z, s] = near[i]; o.position.set(x, LAND, z); o.scale.setScalar(s); }, true);
  // Creepers have come up over the gutter.
  grow(fern(true), 64, (o, i) => {
    const t = (rand(i + 11) - 0.5) * EDGE * 2, side = i % 2 ? 1 : -1;
    if (i % 3) o.position.set(side * (EDGE + 0.25), -0.55, t); else o.position.set(t, -0.6, -EDGE - 0.25);
    o.scale.setScalar(0.5 + rand(i) * 0.45);
  });
  grow(tuft(5, 3), PLAIN ? 200 : 520, (o, i) => {
    const x = (rand(i) - 0.5) * 60, z = -14.5 - rand(i + 900) * 34;
    o.position.set(Math.abs(x) < 4.5 ? x + Math.sign(x) * 9 : x, LAND, z);
    o.scale.setScalar(1 + rand(i + 3));
  });
  grow(flower(true), 60, (o, i) => { o.position.set((i % 2 ? 1 : -1) * (7 + rand(i) * 6), LAND, -20 - rand(i + 31) * 24); o.scale.setScalar(0.9 + rand(i) * 0.7); });
  grow(boulder(), 6, (o, i) => { o.position.set((i % 2 ? 1 : -1) * (21 + rand(i) * 3), LAND, -40 + i * 11); o.scale.setScalar(0.6 + rand(i) * 0.5); });
}

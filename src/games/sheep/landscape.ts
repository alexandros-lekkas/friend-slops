import { Color, Group, InstancedMesh, Mesh, Object3D, PlaneGeometry, type BufferGeometry } from 'three';
import { ball, block, box, join, lamp, roof, rope, shape, solid, surface, tube, wall, water, windowFrame } from '../../render/kit';
import { CANVAS, GROUND, MOSSY, PLASTER, STONE, TRUNK, WOOD_X, WOOD_Z } from '../../render/patterns';
import { bush, pebbles, rock, tree, tuft } from '../../render/plants';
import { PLAIN } from '../../render/surface';
import { blossom, bracken } from '../../plaza/meadow';
import { bay, land } from './terrain';

const noise = (i: number) => { const n = Math.sin(i * 127.13 + 31.1) * 43758.5453; return n - Math.floor(n); };
const soft = (from: number, to: number, v: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
/** Slow patches, about -1 to 1. */
const patch = (x: number, z: number) => .5 * Math.sin(x * .47 + 1.7 * Math.sin(z * .31)) + .5 * Math.sin(z * .59 - 1.3 * Math.sin(x * .23) + 2);
const fine = (x: number, z: number) => .5 * Math.sin(x * 2.3 + 1.9 * Math.sin(z * 1.7)) + .5 * Math.sin(z * 2.9 + 1.4 * Math.sin(x * 2.1));

/** The way round the field that generations of sheep have trodden, past every gate, and the bare middle. */
export function worn(x: number, z: number) {
  const r = Math.hypot(x, z), wobble = .45 * Math.sin(Math.atan2(z, x) * 5) + .22 * fine(x, z);
  return Math.max(soft(1.25, .35, Math.abs(r - 6.9 - wobble * .7)), .8 * soft(3.1, 1.2, r + wobble));
}

function ground() {
  const n = PLAIN ? 90 : 132, plane = new PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), at = plane.attributes.position;
  // Fine where people walk, coarse over the hills.
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i), v = at.getZ(i);
    const x = u * 21 + u ** 5 * 74, z = v > 0 ? v * 27 : v * 21 + v ** 5 * 86;
    at.setXYZ(i, x, land(x, z), z);
  }
  plane.computeVertexNormals();
  const turf = shape(plane, '#ffffff', GROUND), paint = turf.attributes.color, p = turf.attributes.position;
  const [deep, fresh, dry, earth, pale, hay, sand] = ['#4b782a', '#86a53a', '#a59a48', '#8d6a41', '#b28f5c', '#bd9d4c', '#c4a878'].map(c => new Color(c));
  const c = new Color();
  for (let i = 0; i < paint.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    c.copy(deep).lerp(fresh, soft(-.8, .8, patch(x, z) + .35 * fine(x, z))).lerp(dry, .4 * soft(.3, 1, patch(z + 20, x)));
    if (r < 15) c.lerp(fine(x * .7, z * .7) > 0 ? earth : pale, .86 * worn(x, z));
    else {
      // Fields behind the wall, each at another stage of the summer.
      const row = Math.floor((-z + 6 * Math.sin(x * .05)) / 15), col = Math.floor((x + row * 7) / 19), k = noise(row * 7 + col * 13);
      c.lerp(k > .7 ? hay : k > .4 ? fresh : deep, .62 * soft(17, 24, r) * (z < 6 ? 1 : 0));
      if (k > .7) c.multiplyScalar(.94 + .08 * Math.sign(Math.sin(x * 3)));
      c.lerp(sand, soft(.25, .6, bay(x, z)));
    }
    paint.setXYZ(i, c.r, c.g, c.b);
  }
  const mesh = solid([turf], surface);
  mesh.castShadow = false;
  return mesh;
}

/** Dry stone, fitted without mortar. Lower towards the camera. */
function boundary() {
  const parts: BufferGeometry[] = [], greys = ['#8f8a78', '#a39c86', '#7d7a6d', '#b1a78c', '#938671'];
  let k = 0;
  for (let row = 0; row < 3; row++) for (let a = noise(row) * .05; a < Math.PI * 2;) {
    const w = .42 + noise(k) * .42, r = 14 + (noise(k + 40) - .5) * .12, turn = w / r, mid = a + turn / 2;
    const x = Math.sin(mid) * r, z = Math.cos(mid) * r;
    a += turn; k++;
    if (row === 2 && (z > 9 || noise(k + 80) < .09)) continue;
    const top = row === 2;
    parts.push(block(w * (top ? .62 : 1.02), top ? .36 : .33, top ? .42 : .56 - row * .06, greys[k % 5], top || noise(k + 9) > .7 ? MOSSY : STONE, .07,
      { at: [x, land(x, z) + .13 + row * .31, z], turn: [(noise(k + 3) - .5) * .12, mid, (noise(k + 5) - .5) * (top ? .5 : .1)] }));
  }
  // A stile, for those who come over the hill.
  for (const s of [-1, 1]) parts.push(shape(tube(.07, .09, 1.7, 7), '#866443', WOOD_Z, { at: [-2 + s * .62, .8, -13.55] }));
  for (let i = 0; i < 3; i++) parts.push(block(1.4, .1, .34, '#b28d5b', WOOD_X, .03, { at: [-2, .25 + i * .3, -13.2 - i * .28] }));
  return solid(parts, surface);
}

function farm() {
  const root = new Group();
  const house = solid([
    wall(5.2, 2.6, 'plaster', 3.6, '#e4d8bb'), roof(6, 4.6, 1.9, '#a4553a').translate(0, 2.6, 0),
    windowFrame(.9, 1, true).translate(-1.5, 1.1, 1.85), windowFrame(.9, 1, true).translate(1.6, 1.1, 1.85),
    block(1, 1.9, .14, '#49707a', WOOD_Z, .03, { at: [0, .95, 1.86] }), block(1.4, .16, .8, '#9c927c', STONE, .05, { at: [0, .08, 2.2] }),
    block(.7, 1.7, .7, '#92826f', STONE, .05, { at: [1.7, 4.2, -.4] }), lamp().scale(.6, .6, .6).translate(.9, 0, 2.4),
  ], surface);
  house.position.set(-11, land(-11, -24) - .1, -24); house.rotation.y = .3;
  const mill = new Group();
  mill.add(solid([
    shape(tube(1.05, 1.75, 6.2, 14), '#e0d2b1', PLASTER, { at: [0, 3.1, 0] }), shape(tube(1.2, 1.2, .2, 14), '#7a5a3b', WOOD_X, { at: [0, 6.2, 0] }),
    shape(tube(.05, 1.3, 1.5, 14), '#a4553a', WOOD_Z, { at: [0, 7, 0] }), block(.9, 1.7, .3, '#49707a', WOOD_Z, .04, { at: [0, .85, 1.62] }),
    windowFrame(.6, .7, true).translate(0, 3.4, 1.3),
  ], surface));
  const sails = new Group(); sails.position.set(0, 5.9, 1.45);
  for (let i = 0; i < 4; i++) {
    const cloth: BufferGeometry[] = [shape(box(.13, 4.2, .12), '#7a5a3b', WOOD_Z, { at: [0, 2.1, 0] })];
    for (let j = 0; j < 7; j++) cloth.push(shape(box(1, .06, .05), '#8c6b48', WOOD_X, { at: [.42, .9 + j * .5, 0] }));
    cloth.push(shape(box(.86, 3.1, .03), i % 2 ? '#efe3c5' : '#d9694a', CANVAS, { at: [.48, 2.4, -.03] }));
    const arm = new Group(); arm.rotation.z = i * Math.PI / 2; arm.add(solid(cloth, surface)); sails.add(arm);
  }
  mill.add(sails); mill.position.set(5.5, land(5.5, -27) - .15, -27); mill.rotation.y = -.15;
  const wash: BufferGeometry[] = [];
  for (const x of [-5.6, -1.4]) wash.push(shape(tube(.05, .07, 2, 7), '#7a5a3b', WOOD_Z, { at: [x, land(x, -20) + 1, -20] }));
  const line = land(-3.5, -20) + 1.8;
  wash.push(rope([-5.6, line, -20], [-1.4, line, -20], .16, .02));
  ['#e9dfc8', '#d9694a', '#4b8ba0', '#e9dfc8', '#dfae42'].forEach((c, i) => wash.push(shape(box(.55, .7 + (i % 2) * .25, .03), c, CANVAS, { at: [-5 + i * .75, line - .52, -20], turn: [.12 * Math.sin(i * 2), 0, 0] })));
  // Round bales, still where they fell off the cart.
  for (const [x, z, a] of [[-17.5, -14, .5], [-19, -12.2, 1.2], [13.5, -15.5, -.4], [2, -21, 1.3]]) wash.push(
    shape(tube(.85, .85, 1.25, 18), '#c9a250', WOOD_X, { at: [x, land(x, z) + .8, z], turn: [Math.PI / 2, 0, a] }),
    shape(tube(.5, .5, 1.27, 14), '#a9843c', WOOD_X, { at: [x, land(x, z) + .8, z], turn: [Math.PI / 2, 0, a] }));
  // The scarecrow has given up on sheep.
  const y = land(9.5, -15.6);
  wash.push(shape(tube(.05, .06, 2.1, 7), '#7a5a3b', WOOD_Z, { at: [9.5, y + 1, -15.6] }), shape(box(1.7, .08, .08), '#7a5a3b', WOOD_X, { at: [9.5, y + 1.45, -15.6], turn: [0, 0, .12] }),
    block(.62, .8, .3, '#4b7f8f', CANVAS, .1, { at: [9.5, y + 1.25, -15.6] }), block(1.5, .24, .22, '#4b7f8f', CANVAS, .09, { at: [9.5, y + 1.47, -15.6], turn: [0, 0, .12] }),
    shape(ball(.24, 12), '#dbbd83', CANVAS, { at: [9.53, y + 1.95, -15.58] }), shape(tube(.42, .44, .05, 16), '#c79a4b', WOOD_X, { at: [9.55, y + 2.1, -15.6], turn: [.1, 0, -.15] }), shape(tube(.2, .25, .26, 12), '#c79a4b', WOOD_X, { at: [9.58, y + 2.22, -15.6], turn: [.1, 0, -.15] }));
  // A white tower on the last rock before the open sea.
  const light = solid([
    ...[0, 1, 2, 3].map(i => shape(tube(1.02 - i * .13, 1.15 - i * .13, 1.7, 14), i % 2 ? '#c95b43' : '#eee3c9', PLASTER, { at: [0, .85 + i * 1.7, 0] })),
    shape(tube(.95, .95, .14, 14), '#5b5348', WOOD_X, { at: [0, 6.86, 0] }), shape(tube(.5, .5, .9, 10), '#ffe2a0', PLASTER, { at: [0, 7.35, 0] }), shape(tube(.04, .75, .7, 14), '#8c4635', WOOD_Z, { at: [0, 8.1, 0] }),
    rock().scale(4, 2.2, 3.4).translate(0, -1.6, 0), rock().scale(2.4, 1.6, 2.6).rotateY(2).translate(3.4, -2, 1.4),
  ], surface);
  light.position.set(38, -2.1, -44);
  root.add(house, mill, solid(wash, surface), light);
  return { root, sails };
}

/** A round, wind-leaned field tree. Its boughs are the hedge's own leaves. */
function oak() {
  const crowns = [[0, 4.6, 0, 1.9], [1.5, 3.9, .3, 1.5], [-1.5, 4, -.2, 1.55], [.3, 3.7, 1.4, 1.4], [-.2, 3.8, -1.4, 1.4], [.6, 5.5, -.3, 1.35], [-.8, 5.2, .5, 1.3]];
  return join([
    shape(tube(.24, .5, 3.4, 9), '#6e5336', TRUNK, { at: [0, 1.6, 0], turn: [0, 0, .05] }),
    ...[-1, 1].map(s => shape(tube(.1, .19, 2, 7), '#6e5336', TRUNK, { at: [s * .65, 3.3, .1], turn: [0, 0, -s * .75] })),
    ...crowns.map(([x, y, z, s], i) => bush(true).clone().rotateY(i * 2.2).scale(s, s, s).translate(x, y - .55 * s, z)),
  ]);
}

export default function landscape() {
  const root = new Group(), dummy = new Object3D(), tint = new Color();
  function grow(geo: BufferGeometry, n: number, place: (i: number) => [x: number, z: number, size: number, shade?: string] | undefined, shadow = false, bright = 1.9) {
    const batch = new InstancedMesh(geo, surface, n); let k = 0;
    for (let i = 0; i < n; i++) {
      const spot = place(i); if (!spot) continue;
      const [x, z, size, shade] = spot;
      dummy.position.set(x, land(x, z), z); dummy.rotation.set(0, noise(i + 140) * 6.28, 0); dummy.scale.setScalar(size); dummy.updateMatrix();
      batch.setMatrixAt(k, dummy.matrix); batch.setColorAt(k++, tint.set(shade ?? '#ffffff').multiplyScalar(shade ? bright : 1));
    }
    batch.count = k; batch.castShadow = shadow; batch.receiveShadow = true; batch.computeBoundingSphere(); root.add(batch); return batch;
  }
  const { root: buildings, sails } = farm();
  root.add(ground(), boundary(), buildings);
  const greens = ['#c6d86a', '#a9cf62', '#dcd97a', '#93bf57'];
  // Cropped short by the flock, but not at the edges, nor on the path where nothing grows.
  const field = (i: number, far: number): [number, number] => { const a = noise(i + 33) * 6.283, r = Math.sqrt(noise(i + 4000)) * far; return [Math.sin(a) * r, Math.cos(a) * r]; };
  const grass = tuft(5, 2);
  const lawn = grow(grass, PLAIN ? 1100 : 3400, i => {
    const [x, z] = field(i, 13.6), r = Math.hypot(x, z);
    if (worn(x, z) > .25 + noise(i + 7) * .4 || patch(x, z) + noise(i + 9) * 1.5 < -.1) return;
    return [x, z, (r > 12.4 ? 1.1 : .42) + noise(i + 5) * .38, greens[i % 4]];
  }, false, 3.3);
  grow(grass, PLAIN ? 300 : 900, i => {
    const a = (noise(i + 11) - .5) * 4.6, r = 14.5 + noise(i + 12) ** 2 * 13;
    return bay(Math.sin(a) * r, -Math.cos(a) * r) > .2 ? undefined : [Math.sin(a) * r, -Math.cos(a) * r, 1.1 + noise(i + 13) * .9, greens[i % 4]];
  }, false, 3);
  const verge = (i: number, spread: number, clumps: number): [number, number] => { const a = Math.floor(noise(i + 50) * clumps) / clumps * 6.283 + (noise(i + 51) - .5) * .22, r = 13.35 - noise(i + 52) * spread; return [Math.sin(a) * r, Math.cos(a) * r]; };
  const flowers = grow(blossom(), PLAIN ? 40 : 110, i => { const [x, z] = i < 12 ? [(i % 2 ? 1 : -1) * (2 + noise(i) * 2.4), 1.4 + noise(i + 3) * 2.2] : i % 3 ? verge(i, .8, 17) : field(i + 900, 12); return worn(x, z) > .2 ? undefined : [x, z, .6 + noise(i) * .4]; });
  grow(bracken(), PLAIN ? 24 : 56, i => { const [x, z] = verge(i + 300, .3, 13); return z > 11 ? undefined : [x, z, .5 + noise(i) * .35]; });
  grow(pebbles(), 34, i => { const a = noise(i + 60) * 6.283, r = 6.9 + (noise(i + 61) - .5) * 3; return [Math.sin(a) * r, Math.cos(a) * r, .7 + noise(i)]; });
  grow(rock(), 11, i => { const a = i * 2.4 + .5, r = 13.5 + noise(i) * 3.5, x = Math.sin(a) * r, z = -Math.abs(Math.cos(a) * r) - .5; return Math.hypot(x, z) < 12.9 ? undefined : [x, z, .35 + noise(i + 2) * .45]; }, true);
  // A wood behind the farm, two trees leaning over the wall, and hedges between the fields.
  const oaks = [[-16.2, -8.6], [-18.6, -1.5], [15.6, -10.2], [-5.5, -19.5]];
  grow(oak(), oaks.length, i => [oaks[i][0], oaks[i][1], .95 + noise(i) * .3, '#c3cf84'], true, 2.7);
  grow(tree(PLAIN ? 1 : .75), PLAIN ? 26 : 52, i => {
    const x = (noise(i + 70) - .5) * 116, z = -31 - noise(i + 71) * 52;
    return bay(x, z) > .1 || Math.hypot(x + 11, z + 24) < 7 || Math.hypot(x - 5.5, z + 27) < 8 ? undefined : [x, z, 1 + noise(i + 72) * .8, i % 3 ? '#a3b878' : '#c4c37c'];
  }, true);
  grow(bush(true), PLAIN ? 50 : 95, i => {
    const row = i % 3, x = -52 + noise(i + 90) * 82, z = -[19.5, 33, 48][row] - 2.5 * Math.sin(x * .09 + row);
    return bay(x, z) > .15 || (row === 0 && x > -13 && x < 9) ? undefined : [x, z, 1.1 + noise(i + 91) * .9, '#a7bb74'];
  });
  const sea = solid([water(260, 240, '#3f97a4')], surface); sea.position.set(60, -3.1, -90); sea.castShadow = false;
  root.add(sea);
  // White and blue wings over the clover.
  const butterflies = Array.from({ length: PLAIN ? 4 : 9 }, (_, i) => {
    const one = new Group();
    for (const side of [-1, 1]) one.add(solid([shape(ball(.1, 7), ['#fff6dd', '#8fc3dc', '#f0b94c'][i % 3], CANVAS, { at: [side * .09, 0, 0], size: [.9, .06, 1.2] })], surface));
    root.add(one); one.children.forEach(o => { (o as Mesh).castShadow = false; });
    return one;
  });
  // Nothing grows through the straw.
  const beds = [lawn, flowers].map(batch => ({ batch, was: batch.instanceMatrix.array.slice() }));
  return { root, clear(pens: { x: number; z: number }[]) {
    for (const { batch, was } of beds) {
      const m = batch.instanceMatrix.array; m.set(was);
      for (let k = 0; k < batch.count; k++) if (pens.some(p => Math.hypot(p.x - was[k * 16 + 12], p.z - was[k * 16 + 14]) < 2.75)) for (let j = 0; j < 12; j++) m[k * 16 + j] = 0;
      batch.instanceMatrix.needsUpdate = true;
    }
  }, update(seconds: number) {
    sails.rotation.z = -seconds * .35;
    butterflies.forEach((b, i) => {
      const t = seconds * .23 + i * 2.1, x = Math.sin(t) * (5 + i) + Math.sin(t * 3.1) * .8, z = Math.cos(t * .8 + i) * 9;
      b.position.set(x, land(x, z) + .8 + .3 * Math.sin(seconds * 2.3 + i), z); b.rotation.y = t * 2;
      b.children.forEach((w, side) => { w.rotation.z = (side ? 1 : -1) * Math.abs(Math.sin(seconds * 11 + i)) * 1.1; });
    });
  } };
}

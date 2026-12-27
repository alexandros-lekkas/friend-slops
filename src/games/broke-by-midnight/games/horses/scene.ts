import { tableHands } from '../reach';
import { televisions } from '../../render/afterhours';
import { backed } from './panel';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as art from '../../render/art';
import { Kit, Screen, paint } from '../../party/kit';
import { HALF_X, TRACK } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { BRASS, WOOD } from '../../render/furniture';
import { fine, sheet } from '../../render/fittings';
import { type Weigh, board, boned, flip, frame, fuse, loft, outline, pane, pipe, LACQUER } from '../../render/deco';
import { egg, limb, melt, mirror, orb, polygonize, type Shape, type V } from '../../../../render/sculpt';
import { HORSES, RACE, horseAt } from './rules';

const WIDE = 3.3, LONG = 11.8, LANE = 0.66, TOP = 0.42;

/** Dirt with hoof marks. The picture has as many dots across as along, so nothing is stretched. Painted in turns: it is a lot. */
function* lanes(): Generator<void, THREE.Texture> {
  const w = 736, h = 2632;
  let g!: CanvasRenderingContext2D;
  // Nothing goes to the card before the last turn is over.
  const map = paint(w, h, (canvas) => { g = canvas; });
  const wide = w / HORSES.length, dot = w / WIDE;
  HORSES.forEach((_, i) => { g.fillStyle = i % 2 ? '#6b5549' : '#766053'; g.fillRect(i * wide, 0, wide + 1, h); });
  // The middle of every lane is trodden dark and damp, with loose dirt thrown to its sides.
  for (let lane = 0; lane < HORSES.length; lane++) for (let i = 0; i < 150; i++) {
    const off = (Math.random() + Math.random() + Math.random()) / 1.5 - 1, y = Math.random() * h, r = 22 + Math.random() * 34;
    const ink = Math.abs(off) < 0.42 ? '#4a2f20' : '#c4aa94';
    g.save(); g.translate((lane + 0.5 + off * 0.42) * wide, y); g.scale(1, 2.6);
    const run = g.createRadialGradient(0, 0, 0, 0, 0, r);
    run.addColorStop(0, `${ink}1e`); run.addColorStop(1, `${ink}00`);
    g.fillStyle = run; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  }
  yield;
  // Soft patches, then clods and pebbles.
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = 24 + Math.random() * 70;
    const soft = g.createRadialGradient(x, y, 0, x, y, r), ink = i % 2 ? '#4a3020' : '#b8967a';
    soft.addColorStop(0, `${ink}18`); soft.addColorStop(1, `${ink}00`);
    g.fillStyle = soft; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 26000; i++) {
    if (i % 5200 === 0) yield;
    const r = 0.6 + Math.random() ** 4 * 3.6, x = Math.random() * w, y = Math.random() * h, turn = Math.random() * 3;
    g.fillStyle = i % 3 ? '#3f26183a' : '#d8b89a34';
    g.beginPath(); g.ellipse(x, y, r, r * 0.7, turn, 0, 7); g.fill();
  }
  yield;
  // Hoof marks go up every lane, a little out of step.
  for (let lane = 0; lane < HORSES.length; lane++) for (let y = 230; y < h - 210; y += 46 + Math.random() * 44) {
    const x = (lane + 0.5) * wide + (Math.random() - 0.5) * wide * 0.62, r = 0.032 * dot;
    g.save(); g.translate(x, y); g.rotate((Math.random() - 0.5) * 0.9);
    g.lineCap = 'round'; g.lineWidth = r * 0.6;
    for (const [down, ink] of [[1.5, '#d0ac8a48'], [0, '#3a20125c']] as const) { g.strokeStyle = ink; g.beginPath(); g.arc(0, down, r, Math.PI * 0.72, Math.PI * 2.28); g.stroke(); }
    g.restore();
  }
  g.fillStyle = '#efdfbd'; for (let i = 1; i < HORSES.length; i++) g.fillRect(i * wide - 3, 0, 6, h);
  const square = w / 20, top = 122;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 20; x++) { g.fillStyle = (x + y) % 2 ? '#f3e8cf' : '#1a1214'; g.fillRect(x * square, top + y * square, square + 0.5, square + 0.5); }
  g.fillStyle = '#efdfbd'; g.fillRect(0, h - 190, w, 13);
  return map;
}

const mesh = (shape: Shape, lo: V, hi: V, cell: number, low = 1.85) => {
  const { position, normal, index } = polygonize(shape, lo, hi, cell * fine(1.2, low));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setAttribute('normal', new THREE.BufferAttribute(normal, 3)).setIndex(new THREE.BufferAttribute(index, 1));
};

/** A cloth or a strap laid on a body: from points along `c` + `w`, walks out all round until the surface is `off` below. */
function band(body: Shape, c: V, u: V, w: V, [from, to]: [number, number], wide: number, off: number, A: number, Z: number): THREE.BufferGeometry {
  return sheet(A, Z, (i, j) => {
    const a = (i * 2 - 1) * wide, s = to + (from - to) * j, open = wide < 3 && (i === 0 || i === 1);
    const o = [c[0] + w[0] * s, c[1] + w[1] * s, c[2] + w[2] * s], d = [Math.sin(a), u[1] * Math.cos(a), u[2] * Math.cos(a)];
    const at = (r: number): [number, number, number] => [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];
    let r = 0.1;
    for (let n = 0; n < 14; n++) r -= body(...at(r)) - (open || ((j === 0 || j === 1) && Z > 1) ? off * 0.72 : off);
    return at(r);
  });
}
/** An ear like a spoon. Its edges come forward; `inner` is the hollow. */
const ear = (inner: boolean) => sheet(fine(4, 2), 3, (u, v) => {
  const wide = 0.05 * (1 - v) ** 0.55 * (0.72 + v * 0.95), a = (u * 2 - 1) * (inner ? -0.72 : 1);
  return [a * wide, v * (inner ? 0.1 : 0.135) + (inner ? 0.014 : 0), -a * a * wide * 0.95 - (inner ? 0.004 : 0)];
});
/** Straps between points, for reins. */
function strap(points: V[], r = 0.0075): THREE.BufferGeometry {
  return mergeGeometries(points.slice(1).map((to, i) => {
    const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...to), long = a.distanceTo(b);
    return new THREE.CylinderGeometry(r, r, long, 4, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  }));
}
/** Colour that changes over a body: `light` times what it had. */
function tint(geo: THREE.BufferGeometry, light: (y: number, z: number) => number): THREE.BufferGeometry {
  const p = geo.attributes.position, c = geo.attributes.color;
  for (let i = 0; i < p.count; i++) { const l = light(p.getY(i), p.getZ(i)); c.setXYZ(i, c.getX(i) * l, c.getY(i) * l, c.getZ(i) * l); }
  return geo;
}

/** Hips and knees at rest. The horse looks along -z and stands on y = 0. */
const UP: V = [0, 1, 0], ALONG: V = [0, 0, 1];
/** The silks as jewels: a little deeper than on the panel. */
const JEWELS = [0xd4102c, 0x1c68da, 0xf2b20c, 0x14a254, 0xb236cc];
const HIP = 0.44, KNEE = 0.215, SIDE = 0.105, STEP = 0.215;

/** The parts every horse shares, sculpted once. */
function clay() {
  const trunk = melt(0.1,
    egg([0, 0.51, 0.0], [0.18, 0.18, 0.33]), orb([0, 0.51, -0.19], 0.178), orb([0, 0.53, 0.19], 0.184),
    limb([0, 0.6, -0.225], [0, 0.86, -0.4], 0.148, 0.104), limb([0, 0.885, -0.41], [0, 0.835, -0.52], 0.126, 0.096));
  const fore = melt(0.03, limb([SIDE, 0.47, -STEP], [SIDE, 0.3, -STEP], 0.09, 0.058), orb([SIDE, KNEE, -STEP - 0.008], 0.058), limb([SIDE, 0.2, -STEP], [SIDE, 0.06, -STEP], 0.045, 0.047));
  const hind = melt(0.03, limb([SIDE - 0.008, 0.5, STEP - 0.02], [SIDE, 0.3, STEP + 0.03], 0.118, 0.06), orb([SIDE, KNEE + 0.012, STEP + 0.036], 0.056), limb([SIDE, KNEE, STEP + 0.036], [SIDE, 0.06, STEP], 0.046, 0.047));
  // Chest, neck, head and legs are one skin. The legs are cut finer.
  const body = melt(0.075, trunk, mirror(fore), mirror(hind));
  return {
    body: mesh(body, [-0.32, 0.27, -0.78], [0.32, 1.12, 0.5], 0.05),
    legs: mesh(body, [-0.22, 0.05, -0.34], [0.22, 0.36, 0.36], 0.036, 1.45),
    cloth: band(body, [0, 0.5, 0], UP, ALONG, [-0.06, 0.16], 1.55, 0.034, fine(14, 10), 4),
    hem: band(body, [0, 0.5, 0], UP, ALONG, [-0.078, 0.178], 1.67, 0.014, fine(14, 10), 4),
    // A collar round the foot of the neck.
    collar: band(trunk, [0, 0.62, -0.215], [0, -0.56, -0.83], [0, 0.83, -0.56], [-0.026, 0.026], Math.PI, 0.013, fine(18, 12), 1),
    snout: mesh(limb([0, 0.812, -0.555], [0, 0.765, -0.645], 0.108, 0.1), [-0.14, 0.62, -0.8], [0.14, 0.95, -0.42], 0.042),
    tail: mesh(melt(0.05, limb([0, 0.62, 0.34], [0, 0.65, 0.42], 0.05, 0.06), limb([0, 0.65, 0.42], [0, 0.5, 0.475], 0.06, 0.078), limb([0, 0.5, 0.475], [0, 0.385, 0.45], 0.078, 0.036)), [-0.12, 0.3, 0.24], [0.12, 0.76, 0.6], 0.042),
    shirt: mesh(melt(0.05, limb([0, 0.77, 0.09], [0, 0.9, -0.02], 0.108, 0.092), mirror(limb([0.095, 0.9, -0.03], [0.142, 0.8, -0.1], 0.05, 0.043)), mirror(limb([0.142, 0.8, -0.1], [0.075, 0.755, -0.2], 0.043, 0.037))), [-0.24, 0.62, -0.3], [0.24, 1.06, 0.26], 0.042),
    pants: mesh(melt(0.05, egg([0, 0.725, 0.1], [0.125, 0.085, 0.115]), mirror(limb([0.08, 0.725, 0.08], [0.2, 0.645, -0.03], 0.078, 0.054))), [-0.28, 0.54, -0.14], [0.28, 0.86, 0.28], 0.044),
    boot: mesh(melt(0.03, limb([0.222, 0.625, -0.035], [0.25, 0.46, 0.03], 0.05, 0.042), limb([0.25, 0.45, 0.03], [0.254, 0.432, -0.045], 0.042, 0.037)), [0.13, 0.36, -0.13], [0.33, 0.71, 0.12], 0.042),
  };
}

export function scene(tables: Tables, ids: number[]): Scene {
  const horses: THREE.Bone[] = [], heads: THREE.Bone[] = [], riders: THREE.Bone[] = [], hips: THREE.Bone[][] = [], knees: THREE.Bone[][] = [];
  const bones: THREE.Bone[] = [], parts: Parameters<typeof boned>[0] = [];
  const bone = (parent: THREE.Object3D | undefined, x: number, y: number, z: number) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    parent?.add(b);
    bones.push(b);
    return b;
  };
  const sculpted = clay(), rein = strap([[0.126, 0.822, -0.52], [0.158, 0.775, -0.375], [0.075, 0.755, -0.23]]);
  const shared = { ...sculpted, left: flip(sculpted.boot), rein, other: flip(rein), ear: ear(false), hollow: ear(true) };
  const lock = new THREE.SphereGeometry(0.058, fine(8, 5), fine(5, 4)), GOLD = 0xe8b04a, PINK = new THREE.Color(0xb06a5c);
  const skins = [0xe8b08a, 0x9a5f3e, 0xc98a62, 0xf0c3a0, 0x7a4830];
  // The clay is bound standing at the origin.
  HORSES.forEach(({ color }, i) => {
    const silk = JEWELS[i], pale = i === 0;
    const mane = new THREE.Color(color).multiplyScalar(pale ? 0.72 : 0.5).getHex(), muzzle = new THREE.Color(color).multiplyScalar(pale ? 0.62 : 0.55).getHex();
    const hollow = new THREE.Color(color).multiplyScalar(0.62).lerp(PINK, 0.3).getHex();
    const first = bones.length;
    const root = bone(undefined, 0, 0, 0), head = bone(root, 0, 0.62, -0.2), rider = bone(root, 0, 0.68, 0.08);
    horses.push(root); heads.push(head); riders.push(rider);

    const mineHips: THREE.Bone[] = [], mineKnees: THREE.Bone[] = [], legs = bones.length;
    for (const side of [-1, 1]) for (const front of [-1, 1]) {
      const hip = bone(root, side * SIDE, HIP, front * STEP), knee = bone(hip, 0, KNEE - HIP, 0);
      mineHips.push(hip); mineKnees.push(knee);
    }
    hips.push(mineHips); knees.push(mineKnees);
    const { smoothstep } = THREE.MathUtils;
    // One skin over neck, trunk and legs: it bends where they meet.
    const skin: Weigh = (x, y, z) => {
      const nod = smoothstep(-z * 0.75 + y * 0.66, 0.56, 0.86);
      const near = Math.max(1 - smoothstep(Math.hypot(Math.abs(x) - SIDE, Math.abs(z) - STEP), 0.07, 0.125), 1 - smoothstep(y, 0.27, 0.33));
      const leg = (1 - smoothstep(y, 0.33, 0.48)) * near * (1 - nod), shin = 1 - smoothstep(y, KNEE - 0.035, KNEE + 0.045);
      const at = legs + (x > 0 ? 4 : 0) + (z > 0 ? 2 : 0);
      return [[first, 1 - nod - leg], [first + 1, nod], [at, leg * (1 - shin)], [at + 1, leg * shin]];
    };
    // Darker towards the hooves, like socks.
    const coat = (y: number) => 1 - 0.36 * (1 - smoothstep(y, 0.1, 0.2));
    for (const part of [shared.body, shared.legs]) parts.push({ geo: tint(fuse(new Kit().add('satin', color, part)), coat), bone: first, follow: skin });
    const locks = new Kit();
    // The mane falls in thick locks, one over the other.
    for (let j = 0; j < 8; j++) locks.add('satin', mane, lock, { x: (j % 2 - 0.5) * 0.036, y: 1.022 - j * 0.05, z: -0.375 + j * 0.0345, rx: 0.75, rz: (j % 2 - 0.5) * 0.5, sx: 0.95, sy: 0.72, sz: 1.2 });
    locks.add('satin', mane, lock, { y: 1.012, z: -0.445, rx: 0.5, sx: 0.7, sy: 0.6, sz: 1.05 }).add('satin', silk, shared.collar);
    parts.push({ geo: fuse(locks), bone: first, follow: skin, small: true });
    parts.push({ geo: fuse(new Kit().add('satin', mane, shared.tail)), bone: first }, { geo: fuse(new Kit()
      // A saddle cloth in the rider's colour with a gold hem, and the saddle.
      .add('satin', silk, shared.cloth).add('metal', GOLD, shared.hem)
      .ball('satin', 0x5a2a1c, 0.13, { y: 0.69, z: 0.075, sx: 0.95, sy: 0.32, sz: 1.1 }, 10)
      .turned('metal', GOLD, [[0.036, 0], [0.03, 0.012], [0.014, 0.012], [0, 0.02]], { y: 0.523, z: -0.387, rx: -Math.PI / 2 - 0.35 }, 9)), bone: first, small: true });

    parts.push({ geo: fuse(new Kit().add('satin', muzzle, shared.snout)), bone: first + 1 });
    const face = new Kit()
      .turned('satin', silk, [[0.104, -0.021], [0.127, -0.015], [0.131, 0], [0.127, 0.015], [0.104, 0.021]], { y: 0.826, z: -0.528, rx: -0.44 - Math.PI / 2 }, 16)
      // A gold stud and a plume, as on a carousel.
      .turned('metal', GOLD, [[0.022, 0], [0.016, 0.01], [0, 0.013]], { y: 0.977, z: -0.487, rx: -0.45 }, 7)
      .add('satin', silk, lock, { y: 1.09, z: -0.405, rx: 0.2, sx: 0.5, sy: 1.25, sz: 0.55 });
    for (const side of [-1, 1]) {
      const put = { x: side * 0.066, y: 0.975, z: -0.372, rz: -side * 0.2, rx: -0.1, ry: -side * 0.35 }, eye = { x: side * 0.1, y: 0.925, z: -0.455, rz: -side * Math.PI / 2, ry: side * 0.3 };
      face.add('satin', color, shared.ear, put).add('matte', hollow, shared.hollow, put)
        // The eye sits in a lid.
        .turned('satin', color, [[0.066, -0.014], [0.062, 0.01], [0.05, 0.015]], eye, 12)
        .turned('gloss', 0xfaf1dc, [[0.051, 0.01], [0.034, 0.02], [0, 0.026]], eye, 12)
        .turned('gloss', 0x120c14, [[0.034, 0.0195], [0.024, 0.028], [0, 0.032]], eye, 10)
        .ball('gloss', 0xffffff, 0.0085, { x: side * 0.131, y: 0.939, z: -0.47 }, 4)
        .ball('matte', 0x140c12, 0.014, { x: side * 0.042, y: 0.795, z: -0.733, sz: 0.6 }, 5)
        .turned('metal', GOLD, [[0.026, 0], [0.02, 0.01], [0, 0.012]], { x: side * 0.126, y: 0.826, z: -0.528, rz: -side * Math.PI / 2 }, 8)
        .add('satin', 0x2a1510, side > 0 ? shared.rein : shared.other);
    }
    parts.push({ geo: fuse(face), bone: first + 1, small: true });

    const jockey = new Kit().add('satin', silk, shared.shirt).add('matte', 0xf4e8cd, shared.pants)
      .add('satin', silk, new THREE.SphereGeometry(0.142, fine(14, 10), fine(6, 5), 0, Math.PI * 2, 0, Math.PI * 0.53), { y: 1.062, z: -0.065, rx: 0.06 });
    const trim = new Kit().ball('satin', skins[i], 0.122, { y: 1.02, z: -0.075, sy: 0.95 }, 12)
      .turned('satin', 0xf4e8cd, [[0.137, -0.016], [0.153, -0.01], [0.156, 0], [0.153, 0.01], [0.137, 0.016]], { y: 1.052, z: -0.065, rx: 0.06 }, 14)
      .ball('satin', 0x1a1216, 0.135, { y: 1.04, z: -0.1, sy: 0.16, sz: 1.02 }, 11);
    for (const side of [-1, 1]) trim
      .add('matte', 0x150e12, side > 0 ? shared.boot : shared.left, { x: side * 0.022 })
      .ball('satin', 0x1c1418, 0.042, { x: side * 0.07, y: 0.75, z: -0.222 }, 7)
      .ball('matte', 0xffffff, 0.021, { x: side * 0.042, y: 1.0, z: -0.187, sy: 1.5, sz: 0.4, ry: -side * 0.3 }, 7);
    parts.push({ geo: fuse(jockey), bone: first + 2 }, { geo: fuse(trim), bone: first + 2, small: true });
    [-1, 1].forEach((side, a) => [-1, 1].forEach((front, b) => parts.push({ bone: legs + a * 4 + b * 2 + 1, geo: fuse(new Kit()
      .turned('satin', 0x1b1216, [[0.071, 0], [0.071, 0.014], [0.052, 0.078], [0.036, 0.086]], { x: side * SIDE, z: front * STEP - 0.008 }, 9)) })));
  });
  tables.root.add(...horses);
  for (const h of horses) h.updateMatrixWorld(true);
  tables.root.add(boned(parts, bones));

  const tv = televisions(), runners = HORSES.map(() => 0);
  tables.root.add(tv.mesh);
  const tote = new Screen(2.86, 0.36, 1024, 128);
  tables.add(tote.mesh, TRACK.x, 2.36, TRACK.z - 4.885);
  const ticket = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.19, 5), new THREE.MeshBasicMaterial({ color: 0xffde6b }));
  ticket.rotation.z = Math.PI;
  tables.add(ticket);
  return {
    held: tableHands,
    *still({ k, stools, sign, flat }) {
      k.from(TRACK.x, 0, TRACK.z);
      // A walnut bed with a brass foot, and panels where people sit.
      k.add('metal', BRASS, loft([[0, 3.64, -6.02, 6.02], [0.05, 3.64, -6.02, 6.02], [0.07, 3.6, -6, 6]], 0.12));
      k.add('wood', WOOD, loft([[0.06, 3.54, -5.97, 5.97], [0.42, 3.54, -5.97, 5.97]], 0.12));
      const panel = board(pane(1.26, 0.23, 0.03), 0.022, 0.01), line = board(frame(1.34, 0.31, 0.02, 0.05), 0.014, 0.005);
      for (let i = 0; i < 8; i++) {
        const z = (i - 3.5) * 1.45;
        k.add('metal', BRASS, line, { x: -1.768, y: 0.24, z, ry: -Math.PI / 2 }).add('satin', LACQUER, panel, { x: -1.766, y: 0.24, z, ry: -Math.PI / 2 });
      }
      // A padded kerb that the rail stands on.
      const kerb = loft([[0.36, 0.15, -5.96, 5.96], [0.5, 0.15, -5.96, 5.96]], 0.06, 0.04);
      const rail = mergeGeometries([pipe([[0, 0.48, 5.79], [0, 0.66, 5.78], [0, 0.755, 5.71], [0, 0.78, 5.58], [0, 0.78, 5.4]], 0.028, 10, 7), pipe([[0, 0.78, 5.4], [0, 0.78, 0], [0, 0.78, -4.84]], 0.028, 1, 7)]);
      for (const x of [-1.72, 1.72]) {
        k.add('leather', LACQUER, kerb, { x }).add('metal', BRASS, rail, { x });
        for (let z = 4.6; z > -4.5; z -= 1.16) k.tube('metal', BRASS, 0.018, 0.018, 0.3, { x, y: 0.62, z }, 6).turned('metal', BRASS, [[0.045, 0.495], [0.018, 0.525]], { x, z }, 8);
      }
      for (const z of [-5.93, 5.93]) k.add('leather', LACQUER, loft([[0.36, 3.5, -0.075, 0.075], [0.5, 3.5, -0.075, 0.075]], 0.06, 0.04), { z });

      // The finish: two posts, a stepped lintel that holds the board, and a sunburst key.
      const post = loft([[0.48, 0.3, -0.17, 0.17], [2.1, 0.3, -0.17, 0.17]], 0.045), slip = board(pane(0.17, 1.14, 0.03), 0.02, 0.01);
      for (const x of [-1.7, 1.7]) {
        k.add('wood', WOOD, post, { x, z: -5 });
        k.add('metal', BRASS, loft([[0.44, 0.4, -0.22, 0.22], [0.54, 0.4, -0.22, 0.22], [0.57, 0.34, -0.19, 0.19]], 0.05), { x, z: -5 });
        k.add('metal', BRASS, loft([[2.0, 0.34, -0.19, 0.19], [2.04, 0.4, -0.22, 0.22], [2.13, 0.4, -0.22, 0.22]], 0.05), { x, z: -5 });
        k.add('satin', LACQUER, slip, { x, y: 1.28, z: -4.835 }).add('satin', LACQUER, slip, { x: x * 0.912, y: 1.28, z: -5, ry: -Math.sign(x) * Math.PI / 2 });
      }
      k.box('satin', LACQUER, 3.74, 0.52, 0.2, { y: 2.36, z: -5 }, 0.04);
      k.add('metal', BRASS, board(frame(3.0, 0.48, 0.05, 0.05), 0.04, 0.014), { y: 2.36, z: -4.905 });
      k.box('metal', BRASS, 3.9, 0.08, 0.3, { y: 2.64, z: -5 }, 0.03);
      k.box('metal', BRASS, 2.6, 0.1, 0.26, { y: 2.72, z: -5 }, 0.03);
      k.box('metal', BRASS, 1.7, 0.1, 0.22, { y: 2.81, z: -5 }, 0.03);
      const blade = board(outline([[-0.05, 0], [0.05, 0], [0.085, 0.42], [0.06, 0.46], [-0.06, 0.46], [-0.085, 0.42]]), 0.12, 0.016);
      for (let i = -2; i <= 2; i++) k.add('metal', i % 2 ? 0xa8742c : BRASS, blade, { x: i * 0.06, y: 2.76, z: -4.96 - Math.abs(i) * 0.012, rz: -i * 0.24, sy: 1 - Math.abs(i) * 0.12 });
      for (let i = -7; i <= 7; i++) if (i) k.ball('glow', 0xffdb98, 0.028, { x: i * 0.245, y: 2.085, z: -4.93, bright: 1.6 }, 6);
      k.box('metal', BRASS, 3.1, 0.03, 0.1, { y: 2.1, z: -4.96 }, 0.01);
      flat(yield* lanes(), WIDE, LONG, TRACK.x, 0.43, TRACK.z);
      sign('HORSES', 0x7dff6a, 1.1, -HALF_X + 0.35, 4.25, TRACK.z, Math.PI / 2);
      stools(ids[0]);
    },
    camera({ x, eye, target, portrait, box }) {
      const raceZ = horses.reduce((sum, horse) => sum + horse.position.z, 0) / horses.length;
      // The whole straight runs past the rail. On a narrow phone follow the pack to the line.
      const centre = portrait ? THREE.MathUtils.clamp(raceZ, TRACK.z - 3.8, TRACK.z + 3.8) : TRACK.z;
      eye.set(x + (portrait ? 4.1 : 5.3), portrait ? 2.8 : 3.08, centre);
      target.set(x, 1, centre);
      box(x, 1, centre, 2.46, 1.32, portrait ? 3.65 : 10.85);
      if (!portrait || centre < TRACK.z - 2.5) box(x, 2.36, TRACK.z - 5, 2.8, 0.25, 0);
    },
    frame(w) {
      const now = w.clock;
      const h = w.tables[ids[0]];
      horses.forEach((g, i) => {
        const running = h.phase === 'run' || h.phase === 'done';
        const t = h.phase === 'run' ? now - h.since : RACE;
        const at = running ? horseAt(i, h.result[0], h.result[1 + i], t) : 0;
        runners[i] = running ? at : 0.44;
        const gallop = h.phase === 'run' && t < RACE;
        const wins = h.phase === 'done' && i === h.result[0];
        const beat = now * 11 + i * 1.3, sway = now * 1.4 + i * 1.9;
        // The winner rears up. Everybody else stands and breathes.
        const rear = wins ? Math.max(0, Math.sin(Math.min(1, (now - h.since) / 2.6) * Math.PI)) : 0;
        g.position.set(TRACK.x + (i - 2) * LANE, TOP + 0.012 + (gallop ? Math.max(0, Math.sin(beat)) * 0.13 : rear * 0.14), TRACK.z + 4.9 - at * 9.6);
        g.rotation.x = gallop ? Math.sin(beat + 0.9) * 0.13 : rear * 0.5;
        heads[i].rotation.x = gallop ? -0.22 + Math.sin(beat - 0.6) * 0.2 : wins ? Math.sin(now * 5) * 0.08 * rear : Math.sin(sway) * 0.05 + Math.max(0, Math.sin(sway * 0.37)) ** 8 * -0.25;
        riders[i].rotation.x = gallop ? -0.16 + Math.sin(beat + 2.2) * 0.1 : -rear * 0.35;
        riders[i].position.y = 0.68 + (gallop ? 0.03 + Math.max(0, Math.sin(beat + 2.4)) * 0.04 : Math.sin(sway) * 0.004);
        hips[i].forEach((hip, j) => {
          const front = j % 2 === 0, side = j < 2 ? 0 : 0.55;
          const stride = beat + side + (front ? 0 : 2.5);
          // Hind knees fold backwards, front ones too: the shin always trails.
          hip.rotation.x = gallop ? Math.sin(stride) * 0.78 : front ? rear * 0.75 + (j < 2 ? 0 : rear * 0.3) : -rear * 0.5;
          knees[i][j].rotation.x = gallop ? -Math.max(0, Math.cos(stride)) * 1.15 : front ? -rear * 1.2 : 0;
        });
        if (h.bets.length) h.bets.filter((b) => b.pick === i).forEach((b, nth) => tables.stack(TRACK.x + (i - 2) * LANE + (nth - 1) * 0.12, 0.44, TRACK.z + 5.65, b.amt));
      });
      ticket.visible = backed >= 0 && h.phase !== 'done';
      if (ticket.visible) {
        ticket.position.copy(horses[backed].position);
        ticket.position.y += 1.37 + Math.sin(now * 5) * 0.025;
      }
      tv.draw(runners, h.phase === 'run' ? now : 0);
      const says = h.phase === 'done' ? HORSES[h.result[0]].name : h.phase === 'run' ? (now - h.since > RACE * 0.72 ? 'HOME STRETCH' : 'AND THEY ARE OFF') : h.phase === 'count' ? `OFF IN ${Math.max(0, Math.ceil(h.until - now))}` : 'PLACE YOUR BETS';
      tote.show(says, (g, cw, ch) => { g.fillStyle = '#12080a'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#ffcf6a'; g.font = `76px ${art.DISPLAY}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(says.toUpperCase(), cw / 2, ch / 2 + 4); });
    },
  };
}

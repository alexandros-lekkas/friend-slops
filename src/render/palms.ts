/** The hand seen close up. One connected skin from the wrist to a mitten, its pointing finger and thumb.
 * +Y goes along the fingers, +Z out of the back of a right hand. The wrist is the origin.
 * Every grip has the same loops, so a finger can actually close round something. */
import * as THREE from 'three';
import type { Body } from './bodies';
import { filesOf, wristOf } from './cast';
import { proportion } from './dress';
import { ARM, FORE } from './mould';
import { coat } from './stuff';
import { HALF, finished } from './weights';

type Point = [number, number, number];
type Net = { points: THREE.Vector4[]; faces: number[][] };
const { sin, cos } = Math;

// Curl of the last three fingers and of the index, spread, then the joint and tip of the thumb.
// Distances here in millimetres. The fourth coordinate of a point keeps the shade between digits.
const SHAPES = {
  open:  [0.105, 0.045, 1, [-95, 55, -14], [-116, 88, -25]],
  palm:  [0.28, 0.22, 0.55, [-89, 60, -35], [-92, 96, -61]],
  grip:  [0.81, 0.78, 0, [-84, 55, -50], [-52, 94, -83]],
  fist:  [1, 1, 0, [-83, 55, -39], [-38, 101, -68]],
  pinch: [0.97, 0.66, 0.14, [-88, 65, -62], [-62, 120, -114]],
  fan:   [0.18, 0.04, 0.13, [-67, 65, -96], [-71, 116, -104]],
  crook: [0.83, 0.7, 0.65, [-87, 50, -26], [-76, 80, -64]],
  point: [1, 0.02, 0.1, [-85, 49, -30], [-64, 87, -53]],
  thumb: [1, 1, 0, [-96, 59, -10], [-151, 59, -16]],
} satisfies Record<string, [number, number, number, Point, Point]>;
export type HandPose = keyof typeof SHAPES;
export const POSES = Object.keys(SHAPES) as HandPose[];

function palm(pose: HandPose): Net {
  const [curl, index, spread, joint, tip] = SHAPES[pose];
  const points: THREE.Vector4[] = [], faces: number[][] = [];
  const add = (x: number, y: number, z: number, light = 1) => points.push(new THREE.Vector4(x, y, z, light)) - 1;
  const join = (a: number[], b: number[], skip = -1) => {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      if (i !== skip) faces.push([a[i], a[j], b[j], b[i]]);
    }
  };
  // Clockwise round the wrist when seen from the elbow. The left edge opens for the thumb.
  const row = (y: number, width: number, depth: number, arch: number, light = 1) =>
    [1, -1].flatMap(s => [-1, -0.48, 0, 0.48, 1].map(u => add(u * width * s, y - arch * u * u, s * depth * (1 - 0.42 * u * u), s < 0 && y > 0 ? light * (0.88 - 0.25 * curl) : light)));
  const elbow = row(-295, 56, 55, 0, 0.68), fore = row(-156, 59, 57, 0, 0.95);
  const heel = row(-43, 45, 45, 0, 0.88), wrist = row(0, 48, 46, 0, 0.86);
  const low = row(26, 60, 48, 1), high = row(73, 79, 42, 6), web = row(99, 78, 37, 10, 0.9);
  faces.push([...elbow].reverse());
  join(elbow, fore); join(fore, heel);
  join(heel, wrist); join(wrist, low); join(low, high, 9); join(high, web);

  // The thumb comes out of the side, then turns to oppose the fingertips.
  const root = [low[9], low[0], high[0], high[9]];
  const base = new THREE.Vector3(-56, 50, 0), mid = new THREE.Vector3(...joint), end = new THREE.Vector3(...tip);
  const ring = (p: THREE.Vector3, tangent: THREE.Vector3, r: number) => {
    const across = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(across, tangent).normalize();
    return [[1,-1],[-1,-1],[-1,1],[1,1]].map(([x, y]) => {
      const q = p.clone().addScaledVector(across, x * r).addScaledVector(up, y * r);
      return add(q.x, q.y, q.z);
    });
  };
  const last = end.clone().sub(mid).normalize();
  const knuckle = ring(mid, end.clone().sub(base), pose === 'thumb' ? 46 : 35);
  const pad = ring(end.clone().addScaledVector(last, -12), last, pose === 'thumb' ? 37 : 33);
  const nail = ring(end.clone().addScaledVector(last, 9), last, 28);
  const cap = ring(end.clone().addScaledVector(last, 25), last, 11);
  join(root, knuckle); join(knuckle, pad); join(pad, nail); join(nail, cap); faces.push(cap);

  // The cast wears mittens. Only the index separates, enough to point or pinch.
  // Run each ring along the tangent of the bend, including the cap, so a curled
  // fingertip never turns back through its own surface.
  for (const finger of [true, false]) {
    let edge = finger ? [web[0], web[1], web[8], web[9]] : web.slice(1, 9);
    const bend = finger ? index : curl;
    const ring = finger ? [-1, 1] : [-1, -0.36, 0.36, 1];
    let x = finger ? -51 : 23, y = finger ? 92 : 98, z = 0;
    for (const [length, angle, radius] of [[25, 0.22, 1], [22, 0.94, 1.03], [22, 1.77, 1], [18, 2.49, 0.98], [14, 3.04, 0.75], [9, 3.43, 0.27]]) {
      // A closed fist cups inward. The little-finger side tucks into the heel.
      const close = THREE.MathUtils.smoothstep(bend, 0.68, 1);
      const tuck = !finger && pose === 'thumb' ? 1 : 0;
      const along = length * (finger ? (pose === 'point' ? 1.14 : 0.98) : 1) * (1 - 0.11 * close);
      const turn = angle * bend;
      x += along * (finger ? -0.16 * spread : 0.045 * spread - 0.13 * close - 0.15 * tuck);
      y += along * cos(turn);
      z -= along * sin(turn);
      const next = [1, -1].flatMap(b => ring.map(u => {
        const a = u * b, side = a * a;
        const w = finger ? 31 * radius : (59 - 4 * close - 5 * tuck) * (0.06 + 0.94 * radius);
        const d = b * radius * (finger ? 30 : 36 - 10 * side);
        const arc = finger ? 0 : (side * (21 + 5 * close) + a * 5) * (1 - 0.22 * bend) * radius;
        const shade = b < 0 ? 0.94 - 0.23 * bend : 1 - 0.15 * bend * Math.max(0, angle - 2);
        return add(x + a * w, y + d * sin(turn) - arc * cos(turn), z + d * cos(turn) + arc * sin(turn),
          shade - (a * (finger ? 1 : -1) > 0.8 ? 0.095 : 0));
      }));
      join(edge, next);
      edge = next;
    }
    faces.push(edge);
  }
  return { points, faces };
}

/** Split each face into quads, then smooth the corners. Only run once for each pose, shared by every outfit. */
function round({ points, faces }: Net): Net {
  const next = points.map(p => p.clone()), quads: number[][] = [];
  const edges = new Map<number, number>();
  for (const face of faces) {
    const middle = new THREE.Vector4(0, 0, 0, 0);
    for (const i of face) middle.add(points[i]);
    const centre = next.push(middle.divideScalar(face.length)) - 1;
    const edge = face.map((a, i) => {
      const b = face[(i + 1) % face.length];
      const key = Math.min(a, b) * points.length + Math.max(a, b);
      let found = edges.get(key);
      if (found === undefined) {
        found = next.push(points[a].clone().lerp(points[b], 0.5)) - 1;
        edges.set(key, found);
      }
      return found;
    });
    face.forEach((v, i) => quads.push([v, edge[i], centre, edge[(i + face.length - 1) % face.length]]));
  }
  const sums = next.map(() => new THREE.Vector4(0, 0, 0, 0)), counts = new Uint8Array(next.length);
  for (const face of quads) for (let i = 0; i < 4; i++) {
    sums[face[i]].add(next[face[(i + 1) % 4]]);
    counts[face[i]]++;
  }
  next.forEach((p, i) => p.lerp(sums[i].divideScalar(counts[i]), 0.51));
  return { points: next, faces: quads };
}

function sculpt() {
  const forms = POSES.map(name => round(round(palm(name))));
  const outline = forms[0];
  const triangles = outline.faces.flatMap(([a,b,c,d]) => [a,b,c,a,c,d]);
  const shapes = forms.map(form => {
    const g = new THREE.BufferGeometry().setIndex(triangles);
    g.setAttribute('position', new THREE.Float32BufferAttribute(form.points.flatMap(p => [p.x / 1000, p.y / 1000, p.z / 1000]), 3));
    g.computeVertexNormals();
    return g;
  });
  return { shapes, shades: forms.map(form => form.points.map(p => p.w)) };
}
let mould: ReturnType<typeof sculpt> | undefined;
export function fingers(skin: THREE.Color): THREE.BufferGeometry {
  const { shapes, shades } = mould ??= sculpt();
  const g = new THREE.BufferGeometry().setIndex(shapes[0].index);
  for (const key of ['position', 'normal'] as const) {
    g.setAttribute(key, shapes[0].attributes[key]);
    g.morphAttributes[key] = shapes.slice(1).map(s => s.attributes[key]);
  }
  // Contact shade changes as fingers hide the palm. Keep the same skin material as the face.
  const colours = shades.map(values => new THREE.Float32BufferAttribute(values.flatMap(open => coat('skin', skin, open)), 4));
  g.setAttribute('color', colours[0]);
  g.morphAttributes.color = colours.slice(1);
  const joints = [], weights = [], uv = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const p = g.attributes.position.getY(i);
    const wrist = THREE.MathUtils.smoothstep(p, -0.058, 0.062);
    uv.push(0.004, 0.996); // The unpainted swatch on the body atlas.
    joints.push(0, 1, 0, 0);
    weights.push(1 - wrist, wrist, 0, 0);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return g;
}

/** Keep the actual sleeve, cuff, bracelet, UVs and baked shade. Express the finished arm in wrist space.
 * The arm runs down from the wrist. Its other end stays below the picture. */
export function sleeve(body: Body, side: number): THREE.BufferGeometry {
  const { geometry: g, outfit } = body;
  const { elbow } = finished(outfit);
  // Let the entire fur cuff through, then push it up the forearm to free the thumb.
  const fur = filesOf(body.key)?.clothes === 'casinowrap';
  const [x, y, z] = wristOf(body.key);
  const wrist = new THREE.Vector3(...proportion(outfit, [x, y, z], false));
  const axis = wrist.clone().sub(new THREE.Vector3(...elbow)).normalize();
  const s = side ? -1 : 1;
  axis.x *= s; wrist.x *= s;
  const rotate = new THREE.Quaternion().setFromUnitVectors(axis, new THREE.Vector3(0, 1, 0));
  const { position, normal, color, uv, skinIndex, skinWeight } = g.attributes;
  const xyz: number[] = [], normals: number[] = [], colors: number[] = [], map: number[] = [], index: number[] = [];
  const remap = new Int32Array(position.count).fill(-1), p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    if (position.getX(i) * s < 0 || Math.floor(color.getW(i) * 0.5 + 0.02) === 1) continue;
    p.fromBufferAttribute(position, i).sub(wrist).applyQuaternion(rotate);
    if (p.y < -0.29 || p.y > (fur ? 0.115 : 0.03) || Math.hypot(p.x, p.z) > (fur ? 0.225 : 0.19)) continue;
    let weight = 0;
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j);
      if (bone >= ARM && bone < FORE + 2 || bone === HALF + 2 + side) weight += skinWeight.getComponent(i, j);
    }
    if (weight < 0.2) continue;
    remap[i] = xyz.length / 3;
    // The away camera sees a sleeve from the outside. In first person it is
    // possible to look down the hollow seam. Taper just the cloth around the wrist.
    if (Math.floor(color.getW(i) * 0.5 + 0.02) === 2) {
      const fit = 1 - 0.14 * THREE.MathUtils.smoothstep(p.y, -0.12, -0.01);
      p.x *= fit;
      p.z *= fit;
    }
    xyz.push(p.x, p.y - (fur ? 0.067 : 0), p.z);
    p.fromBufferAttribute(normal, i).applyQuaternion(rotate);
    normals.push(p.x, p.y, p.z);
    colors.push(color.getX(i), color.getY(i), color.getZ(i), color.getW(i));
    map.push(uv.getX(i), uv.getY(i));
  }
  const list = g.index!, end = Math.min(list.count, g.drawRange.start + g.drawRange.count);
  for (let i = g.drawRange.start; i < end; i += 3) {
    const a = remap[list.getX(i)], b = remap[list.getX(i + 1)], c = remap[list.getX(i + 2)];
    if (a >= 0 && b >= 0 && c >= 0) index.push(a,b,c);
  }
  return new THREE.BufferGeometry().setIndex(index)
    .setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(colors, 4))
    .setAttribute('uv', new THREE.Float32BufferAttribute(map, 2));
}

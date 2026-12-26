/** The hand seen close up. One connected skin from the heel of the palm to all five tips.
 * +Y goes along the fingers, +Z out of the back of a right hand. The wrist is the origin.
 * Every grip has the same loops, so a finger can actually close round something. */
import * as THREE from 'three';
import type { Body } from './bodies';
import { CAST_WRIST } from './cast';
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
  pinch: [0.97, 0.66, 0.14, [-85, 68, -58], [-64, 124, -106]],
  point: [1, 0.02, 0.1, [-85, 49, -30], [-64, 87, -53]],
  thumb: [1, 1, 0, [-102, 52, -11], [-155, 61, -22]],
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
    [1, -1].flatMap(s => [-1, -0.56, 0, 0.56, 1].map(u => add(u * width * s, y - arch * u * u, s * depth * (1 - 0.42 * u * u), s < 0 && y > 0 ? light * (0.86 - 0.42 * curl) : light)));
  const elbow = row(-295, 56, 55, 0, 0.68), fore = row(-156, 59, 57, 0, 0.95);
  const heel = row(-43, 43, 43, 0, 0.86), wrist = row(0, 43, 43, 0, 0.81);
  const low = row(23, 63, 47, 1), high = row(82, 79, 38, 7), web = row(105, 77, 29, 13, 0.63);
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
  const knuckle = ring(mid, end.clone().sub(base), 31);
  const pad = ring(end.clone().addScaledVector(last, -12), last, 29);
  const nail = ring(end.clone().addScaledVector(last, 11), last, 25);
  const cap = ring(end.clone().addScaledVector(last, 22), last, 11);
  join(root, knuckle); join(knuckle, pad); join(pad, nail); join(nail, cap); faces.push(cap);

  for (let i = 0; i < 4; i++) {
    let edge = [web[i], web[i + 1], web[8 - i], web[9 - i]];
    const bent = i === 0 ? index : curl + (i - 1) * 0.048 * (1 - curl);
    const length = [0.96, 1.03, 0.95, 0.73][i];
    let x = (i - 1.5) * 38, y = 103 - (i - 1.5) ** 2 * 4, z = 0;
    for (const [dy, dz, angle, radius] of [[30, 7, 0.35, 25], [14, 22, 1.16, 24], [-6, 26, 2.05, 23], [-23, 11, 2.9, 22], [-12, -6, 3.6, 19], [-11, -11, 3.94, 6]]) {
      const along = Math.hypot(dy, dz);
      x += spread * (i - 1.32) * along * 0.28;
      y += (along + (dy - along) * bent) * length;
      z -= (dz * bent + along * (1 - bent) * (0.04 + 0.025 * i)) * length;
      const r = radius * (i === 3 ? 0.91 : 1);
      const next = [[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b]) => {
        const inner = a > 0 ? i < 3 : i > 0;
        const shade = inner ? 0.26 * Math.max(0, 1 - angle * spread * 0.45) : 0;
        const light = b < 0 ? 0.89 - 0.43 * bent : 1 - 0.22 * bent * Math.max(0, angle - 2);
        return add(x + a * r, y + b * r * sin(angle * bent), z + b * r * cos(angle * bent), light - shade);
      });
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
  const joints = [], weights = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const p = g.attributes.position.getY(i);
    const wrist = THREE.MathUtils.smoothstep(p, -0.035, 0.043);
    joints.push(0, 1, 0, 0);
    weights.push(1 - wrist, wrist, 0, 0);
  }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  return g;
}

/** Keep the actual sleeve, cuff, bracelet, UVs and baked shade. Express the finished arm in wrist space.
 * The arm runs down from the wrist. Its other end stays below the picture. */
export function sleeve(body: Body, side: number): THREE.BufferGeometry {
  const { geometry: g, outfit } = body;
  const { elbow } = finished(outfit);
  const wrist = new THREE.Vector3(...proportion(outfit, [CAST_WRIST[0], CAST_WRIST[1], CAST_WRIST[2]], false));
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
    if (p.y < -0.29 || p.y > 0.03 || Math.hypot(p.x, p.z) > 0.19) continue;
    let weight = 0;
    for (let j = 0; j < 4; j++) {
      const bone = skinIndex.getComponent(i, j);
      if (bone >= ARM && bone < FORE + 2 || bone === HALF + 2 + side) weight += skinWeight.getComponent(i, j);
    }
    if (weight < 0.2) continue;
    remap[i] = xyz.length / 3;
    xyz.push(p.x, p.y, p.z);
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

/** A single indexed mesh per garden bed. Reuse the cutting shapes, keep the island's surface patterns. */
import * as THREE from 'three';
import { daylight } from './day';
import { FOLIAGE, SMOOTH, WOOD_X } from '../render/patterns';
import { PLAIN } from '../render/surface';

export type Point = [number, number, number];
export const TAU = Math.PI * 2;
export const WOOD = '#95512e',
  DARK = '#572c20',
  MILK = '#fff0bd',
  GOLD = '#ffc24a';
const cube = new THREE.BoxGeometry(),
  round = new THREE.SphereGeometry(1, PLAIN ? 7 : 10, PLAIN ? 4 : 7);
const nut = new THREE.IcosahedronGeometry(1),
  stone = new THREE.DodecahedronGeometry(1);
const pipes = new Map<number, THREE.BufferGeometry>();
const tints = new Map<string, THREE.Color>();
const tint = (color: string) => {
  if (!tints.has(color)) tints.set(color, new THREE.Color(color));
  return tints.get(color)!;
};

const up = new THREE.Vector3(0, 1, 0),
  offset = new THREE.Vector3(),
  point = new THREE.Vector3(),
  normal = new THREE.Vector3();
const turn = new THREE.Quaternion(),
  euler = new THREE.Euler(0, 0, 0, 'YXZ');
export class Bed {
  private p: number[] = [];
  private n: number[] = [];
  private c: number[] = [];
  private index: number[] = [];

  private stamp(
    g: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    pat: number,
    bottom = 1,
    shade = 0
  ) {
    const { position: pos, normal: norm } = g.attributes,
      start = this.p.length / 3,
      rgb = tint(color);
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i);
      const k = 1 + (0.5 - point.y) * (bottom - 1),
        light = 1 + shade * point.y;
      point.set(point.x * w * k, point.y * h, point.z * d * k).applyQuaternion(turn);
      normal.fromBufferAttribute(norm, i);
      if (bottom !== 1 && normal.y === 0) normal.y = bottom - 1;
      normal
        .set(normal.x / w, normal.y / h, normal.z / d)
        .normalize()
        .applyQuaternion(turn);
      this.p.push(x + point.x, y + point.y, z + point.z);
      this.n.push(normal.x, normal.y, normal.z);
      this.c.push(rgb.r * light, rgb.g * light, rgb.b * light, pat);
    }
    if (g.index) for (const i of g.index.array) this.index.push(i + start);
    else for (let i = 0; i < pos.count; i++) this.index.push(start + i);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, pat = WOOD_X, yaw = 0, roll = 0, pitch = 0) {
    turn.setFromEuler(euler.set(pitch, yaw, roll));
    this.stamp(cube, x, y, z, w, h, d, color, pat, 1, 0.22);
  }

  oval(x: number, y: number, z: number, w: number, h: number, d: number, color: string, pat = SMOOTH, sides = 0, yaw = 0) {
    turn.setFromAxisAngle(up, yaw);
    this.stamp(sides === 1 ? nut : sides === 2 ? stone : round, x, y, z, w, h, d, color, pat, 1, 0.38);
  }

  beam(a: Point, b: Point, r: number, color: string, pat = WOOD_X, top = r, sides = 6) {
    if (!pipes.has(sides)) pipes.set(sides, new THREE.CylinderGeometry(1, 1, 1, sides));
    offset.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = offset.length();
    turn.setFromUnitVectors(up, offset.normalize());
    this.stamp(pipes.get(sides)!, (b[0] + a[0]) / 2, (b[1] + a[1]) / 2, (b[2] + a[2]) / 2, top, length, top, color, pat, r / top, 0.28);
  }

  face(a: Point, b: Point, c: Point, color: string, pat: number, d?: Point, tip = color) {
    const start = this.p.length / 3;
    normal
      .set(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      .cross(offset.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]))
      .normalize();
    if (pat >= FOLIAGE && pat < 15) normal.set(normal.x, 0.8, normal.z).normalize();
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      const col = tint(p === a || p === b ? color : tip);
      this.p.push(...p);
      this.n.push(normal.x, normal.y, normal.z);
      this.c.push(col.r, col.g, col.b, pat);
    }
    this.index.push(start, start + 1, start + 2);
    if (d) this.index.push(start, start + 2, start + 3);
  }

  mesh(cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    g.setIndex(this.index);
    const mesh = new THREE.Mesh(g, daylight);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** The fair is built from the island's materials. Copy the little repeated shapes straight into
 * one indexed mesh per part of the harbour, so a nail costs six sides and no extra draw. */
import * as THREE from 'three';
import { surface } from '../render/kit';
import { SMOOTH } from '../render/patterns';
import { PLAIN } from '../render/surface';

export type Point = [number, number, number];
export const TAU = 2 * Math.PI;
export const [PAPER, BRASS, RED, BLUE, INK, WOOD, TEAL] = ['#fff0cc', '#f4aa39', '#df4934', '#207eaa', '#233549', '#995439', '#158582'];
export const sides = [-1, 1];
export const around = (angle: number, radius: number, y: number): Point => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
export const luck = (i: number) => {
  const x = Math.sin(i * 217.1 + 9.5) * 6328.52;
  return x - Math.floor(x);
};

const origin: Point = [0, 0, 0], unit: Point = [1, 1, 1];
const block = new THREE.BoxGeometry(), up = new THREE.Vector3(0, 1, 0);
const stone = new THREE.DodecahedronGeometry(1);
const library = new Map<string, THREE.BufferGeometry>();
function once(key: string, make: () => THREE.BufferGeometry) {
  if (!library.has(key)) library.set(key, make());
  return library.get(key)!;
}

export class Batch {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private indices: number[] = [];
  private frame = new THREE.Matrix4();
  private paint = new THREE.Color();
  private v = new THREE.Vector3();
  private normal = new THREE.Matrix3();

  at(p: Point, yaw: number, draw: () => void, scale = 1): void {
    const saved = this.frame;
    this.frame = saved.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(...p).scale(this.v.setScalar(scale)));
    draw();
    this.frame = saved;
  }

  private copy(g: THREE.BufferGeometry, color: string, pattern: number, transform: THREE.Matrix4) {
    const matrix = transform.premultiply(this.frame);
    const start = this.positions.length / 3, n = this.normal.getNormalMatrix(matrix);
    const { r, g: green, b } = this.paint.set(color);
    const { position, normal } = g.attributes;
    for (let i = 0; i < position.count; i++) {
      const v = this.v.fromBufferAttribute(position, i).applyMatrix4(matrix);
      this.positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(n);
      this.normals.push(v.x, v.y, v.z);
      this.colors.push(r, green, b, pattern);
    }
    const idx = g.index;
    if (idx) for (let i = 0; i < idx.count; i++) this.indices.push(start + idx.getX(i));
    else for (let i = 0; i < position.count; i++) this.indices.push(start + i);
  }

  shape(g: THREE.BufferGeometry, p: Point, c: string, pattern = SMOOTH, size = unit, turn = origin) {
    this.copy(g, c, pattern, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn, 'YXZ')).setPosition(...p).scale(this.v.set(...size)));
  }

  box(p: Point, size: Point, c: string, pattern = SMOOTH, turn = origin) {
    this.shape(block, p, c, pattern, size, turn);
  }

  oval(p: Point, size: Point, c: string, pattern = SMOOTH, turn = origin, cuts = 8) {
    const n = PLAIN ? Math.max(5, Math.floor(cuts * 0.7)) : cuts;
    this.shape(once('ball' + n, () => new THREE.SphereGeometry(1, n, Math.ceil(n * 0.55))), p, c, pattern, size, turn);
  }

  rock(p: Point, size: Point, c: string, pattern = SMOOTH, turn = origin) {
    this.shape(stone, p, c, pattern, size, turn);
  }

  drum(p: Point, radius: number, h: number, c: string, pattern = SMOOTH, top = radius, n = 12, turn = origin) {
    const ratio = top / radius;
    const g = once('drum' + n + '/' + ratio, () => new THREE.CylinderGeometry(ratio, 1, 1, n));
    this.shape(g, p, c, pattern, [radius, h, radius], turn);
  }

  rim(p: Point, radius: number, width: number, c: string, turn = origin, n = 24, pattern = SMOOTH) {
    const ratio = width / radius;
    this.shape(once('loop' + n + '/' + ratio, () => new THREE.TorusGeometry(1, ratio, PLAIN ? 4 : 6, n)), p, c, pattern, [radius, radius, radius], turn);
  }

  pole(a: Point, b: Point, r: number, c: string, pattern = SMOOTH, square = false) {
    const dir = new THREE.Vector3(...b).sub(this.v.set(...a));
    const h = dir.length(), q = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
    const m = new THREE.Matrix4().compose(this.v.lerp(new THREE.Vector3(...b), 0.5), q, new THREE.Vector3(r, h, r));
    this.copy(square ? block : once('pole', () => new THREE.CylinderGeometry(1, 1, 1, 6, 1, true)), c, pattern, m);
  }

  face(points: Point[], c: string, pattern = SMOOTH) {
    const start = this.positions.length / 3;
    const normal = new THREE.Triangle(...points.slice(0, 3).map((p) => new THREE.Vector3(...p))).getNormal(this.v).transformDirection(this.frame).clone();
    this.paint.set(c);
    for (const p of points) {
      this.v.set(...p).applyMatrix4(this.frame);
      this.positions.push(this.v.x, this.v.y, this.v.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(this.paint.r, this.paint.g, this.paint.b, pattern);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i);
  }

  mesh(name: string, cast = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 4));
    g.setIndex(this.indices);
    const mesh = new THREE.Mesh(g, surface);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.name = name;
    return mesh;
  }
}

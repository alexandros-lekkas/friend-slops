/** Building things out of simple shapes. Everything that stands still ends up in a handful of draw calls. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FINISHES, GRAIN_SIZE, paint, type Finish } from '../../../render/finishes';
export { FINISHES, GRAIN, GRAIN_SIZE, paint, type Finish } from '../../../render/finishes';

/** Lays a grain over a part in metres, before the part is turned: along its longest side, across the next. */
function wrap(g: THREE.BufferGeometry, size: number, p: Put, along: boolean): void {
  g.computeBoundingBox();
  const scale = [p.sx ?? 1, p.sy ?? 1, p.sz ?? 1];
  const box = g.boundingBox!, side = box.max.toArray().map((n, i) => (n - box.min.getComponent(i)) * Math.abs(scale[i]));
  const long = along ? side.indexOf(Math.max(...side)) : 0;
  const pos = g.attributes.position, nor = g.attributes.normal, uv = new Float32Array(pos.count * 2);
  // Neighbouring boards must not repeat each other.
  const shift = along ? ((p.x ?? 0) * 0.37 + (p.y ?? 0) * 0.71 + (p.z ?? 0) * 0.53) : 0;
  for (let i = 0; i < pos.count; i += 3) {
    const n = [0, 1, 2].map((a) => Math.abs(nor.getComponent(i, a) + nor.getComponent(i + 1, a) + nor.getComponent(i + 2, a)));
    const out = n.indexOf(Math.max(...n));
    const a = out === long ? (long + 1) % 3 : long, b = 3 - out - a;
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = (pos.getComponent(j, a) * scale[a]) / size + shift;
      uv[j * 2 + 1] = (pos.getComponent(j, b) * scale[b]) / size + shift;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export interface Put { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number; /** For glow: above 1 it blooms. */ bright?: number }

const e = new THREE.Euler(), q = new THREE.Quaternion(), m = new THREE.Matrix4();
const v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();

/** For weak phones: set before anything is built, and round things get fewer sides. */
export const detail = { low: false };
const sides = (n: number, least = 6) => detail.low ? Math.max(least, Math.round(n * 0.6)) : n;

export class Kit {
  private parts = new Map<Finish, THREE.BufferGeometry[]>();
  private base = new THREE.Matrix4();

  private mount?: THREE.Matrix4();

  /** Place a whole fixture, including its local origins, in the room. */
  on(mount?: THREE.Matrix4): this {
    this.mount = mount;
    return this.from();
  }

  /** Everything after this is placed from here. */
  from(x = 0, y = 0, z = 0, ry = 0): this {
    this.base.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(1, 1, 1));
    if (this.mount) this.base.premultiply(this.mount);
    return this;
  }
  add(finish: Finish, color: number, geo: THREE.BufferGeometry, p: Put = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (finish === 'wood' || finish === 'leather' || finish === 'felt') wrap(g, GRAIN_SIZE[finish], p, finish === 'wood');
    m.compose(v.set(p.x ?? 0, p.y ?? 0, p.z ?? 0), q.setFromEuler(e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), s.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
    g.applyMatrix4(m).applyMatrix4(this.base);
    c.setHex(color).multiplyScalar(p.bright ?? 1);
    const n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (!this.parts.has(finish)) this.parts.set(finish, []);
    this.parts.get(finish)!.push(g);
    return this;
  }
  box(finish: Finish, color: number, w: number, h: number, d: number, p: Put = {}, round = 0.03): this {
    const r = Math.min(round, w / 2.01, h / 2.01, d / 2.01);
    return this.add(finish, color, round && !(detail.low && Math.max(w, h, d) < 0.3) ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d), p);
  }
  tube(finish: Finish, color: number, top: number, bottom: number, h: number, p: Put = {}, around = 18): this {
    return this.add(finish, color, new THREE.CylinderGeometry(top, bottom, h, sides(around)), p);
  }
  ball(finish: Finish, color: number, r: number, p: Put = {}, fine = 14): this {
    return this.add(finish, color, new THREE.SphereGeometry(r, sides(fine), Math.ceil(sides(fine) * 0.7)), p);
  }
  pill(finish: Finish, color: number, r: number, length: number, p: Put = {}): this {
    return this.add(finish, color, new THREE.CapsuleGeometry(r, length, 3, 10), p);
  }
  ring(finish: Finish, color: number, r: number, thick: number, p: Put = {}, arc = Math.PI * 2): this {
    return this.add(finish, color, new THREE.TorusGeometry(r, thick, sides(6, 4), sides(r < 0.2 ? 20 : 40), arc), p);
  }
  /** A shape turned round its axis, from [radius, height] points. */
  turned(finish: Finish, color: number, points: [number, number][], p: Put = {}, around = 32): this {
    return this.add(finish, color, new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides(around)), p);
  }
  build(shadows = true): THREE.Group {
    const group = new THREE.Group();
    for (const [finish, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), FINISHES[finish]);
      mesh.castShadow = shadows && finish !== 'glow' && finish !== 'glass';
      mesh.receiveShadow = finish !== 'glow';
      group.add(mesh);
      for (const g of list) g.dispose();
    }
    this.parts.clear();
    return group;
  }
}

/** A screen that is only drawn again when what it says has changed. */
export class Screen {
  readonly mesh: THREE.Mesh;
  private texture: THREE.CanvasTexture;
  private said = '';
  constructor(w: number, h: number, private px: number, private py: number, bright = 1.3) {
    this.texture = paint(px, py, () => undefined);
    const mat = new THREE.MeshBasicMaterial({ map: this.texture });
    mat.color.setScalar(bright);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }
  show(key: string, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void {
    if (key === this.said) return;
    this.said = key;
    const g = (this.texture.image as HTMLCanvasElement).getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    draw(g, this.px, this.py);
    this.texture.needsUpdate = true;
  }
}

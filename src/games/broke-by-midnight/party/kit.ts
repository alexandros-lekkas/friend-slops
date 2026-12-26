/** Building things out of simple shapes. Everything that stands still ends up in a handful of draw calls. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Finish = 'matte' | 'satin' | 'wood' | 'leather' | 'felt' | 'gloss' | 'metal' | 'glass' | 'glow';

/** Smooth noise that repeats after `fx` by `fy` steps, so a picture made of it tiles. */
function noise(fx: number, fy: number, seed: number): (u: number, v: number) => number {
  const dots = Float32Array.from({ length: fx * fy }, (_, i) => { const n = Math.sin(i * 127.1 + seed * 74.7) * 43758.5453; return n - Math.floor(n); });
  const at = (x: number, y: number) => dots[(y % fy) * fx + (x % fx)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}
/** A grey picture that repeats, from a brightness (0 to 1) at every point. */
function grain(size: number, shade: (u: number, v: number) => number, color = false): THREE.CanvasTexture {
  const t = paint(size, size, (g) => {
    const d = g.createImageData(size, size);
    for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
      d.data[i] = d.data[i + 1] = d.data[i + 2] = shade(x / size, y / size) * 255;
      d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!color) t.colorSpace = THREE.NoColorSpace;
  return t;
}
const bend = noise(3, 4, 1), rings = noise(2, 14, 2), pores = noise(10, 150, 3), hide = noise(46, 46, 4), crease = noise(17, 17, 5), nap = noise(120, 120, 6), wear = noise(5, 5, 7);
/** Shared pictures, for tops and prints with a material of their own. One repeat is `GRAIN_SIZE` metres. */
export const GRAIN = {
  wood: grain(512, (u, v) => {
    const line = 0.5 + 0.5 * Math.sin((v * 9 + bend(u, v) * 1.5 + rings(u, v) * 0.8) * Math.PI * 2);
    return 0.8 + 0.11 * line + 0.09 * pores(u, v);
  }, true),
  leather: grain(256, (u, v) => 0.55 * Math.abs(hide(u, v) * 2 - 1) + 0.45 * Math.abs(crease(u, v) * 2 - 1)),
  felt: grain(256, (u, v) => 0.8 + 0.13 * nap(u, v) + 0.07 * wear(u, v), true),
};
export const GRAIN_SIZE = { wood: 1.1, leather: 0.3, felt: 0.6 };

/** Only brass, glass and enamel mirror the room. Everything else is soft, so lamps leave no white patches. */
export const FINISHES: Record<Finish, THREE.Material> = {
  /** Cloth, plaster, paper, leaves. */
  matte: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.7 }),
  /** Painted and lacquered things. */
  satin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, envMapIntensity: 0.6 }),
  /** The grain runs along the longest side of each part. */
  wood: new THREE.MeshStandardMaterial({ vertexColors: true, map: GRAIN.wood, color: new THREE.Color(1.9, 1.55, 1.5), roughness: 0.6, envMapIntensity: 0.55 }),
  leather: new THREE.MeshStandardMaterial({ vertexColors: true, bumpMap: GRAIN.leather, bumpScale: 0.22, roughness: 0.6, envMapIntensity: 0.6 }),
  felt: new THREE.MeshStandardMaterial({ vertexColors: true, map: GRAIN.felt, color: new THREE.Color().setScalar(1.2), roughness: 1, envMapIntensity: 0.3 }),
  /** Porcelain, enamel, dice, polished stone. */
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, envMapIntensity: 0.8 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.9, envMapIntensity: 1.5 }),
  /** Tinted and see-through. Drawn last, casts no shadow. */
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.1, envMapIntensity: 1.3, transparent: true, opacity: 0.66, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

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

  /** Everything after this is placed from here. */
  from(x = 0, y = 0, z = 0, ry = 0): this {
    this.base.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(1, 1, 1));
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

/** A picture drawn in code. */
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  // Kept in plain memory: when a graphics card drops out for a moment, its own canvases come back empty.
  draw(canvas.getContext('2d', { willReadFrequently: true })!, w, h);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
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

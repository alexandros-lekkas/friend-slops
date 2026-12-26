/** Shapes for the machines: bodies that flare, boards with soft edges, bent pipes, and moving parts in one draw call. */
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { FINISHES, type Finish, type Kit, type Put } from '../party/kit';
import { fine } from './fittings';

export const LACQUER = 0x6e1220, ENAMEL = 0x0e5a42, IVORY = 0xf3e2bd, NIGHT = 0x150c10;

/** One bright colour per player's look, for balls and markers. */
export const HUES = [0xff5a4a, 0x4ab8ff, 0x5ae08a, 0xffc83a, 0xc87aff, 0xffffff];

/** One slice through a body: height, width, and how far it reaches to the back and to the front. */
export type Slice = [y: number, w: number, back: number, front: number];

/** A body with rounded corners that changes size as it rises. `soft` rounds the top edge off. */
export function loft(slices: Slice[], r = 0.08, soft = 0, steps = fine(3, 2)): THREE.BufferGeometry {
  const all = [...slices];
  if (soft) {
    const [y, w, b, f] = all.pop()!;
    for (const a of fine(3, 2) === 3 ? [0, 0.4, 0.75, 1] : [0, 0.6, 1]) {
      const cut = soft * (1 - Math.cos((a * Math.PI) / 2));
      all.push([y - soft + soft * Math.sin((a * Math.PI) / 2), w - cut * 2, b + cut, f - cut]);
    }
  }
  const round = 4 * (steps + 1);
  const pos: number[] = [], index: number[] = [];
  for (const [y, w, b, f] of all) {
    const q = Math.min(r, w / 2.01, (f - b) / 2.01);
    [[w / 2 - q, f - q], [-w / 2 + q, f - q], [-w / 2 + q, b + q], [w / 2 - q, b + q]].forEach(([x, z], c) => {
      for (let i = 0; i <= steps; i++) {
        const a = (c + i / steps) * Math.PI / 2;
        pos.push(x + Math.cos(a) * q, y, z + Math.sin(a) * q);
      }
    });
  }
  for (let s = 0; s < all.length - 1; s++) for (let i = 0; i < round; i++) {
    const a = s * round + i, b = s * round + (i + 1) % round;
    index.push(a, a + round, b, b, a + round, b + round);
  }
  for (const [s, up] of [[0, false], [all.length - 1, true]] as const) {
    const mid = pos.length / 3;
    pos.push(0, all[s][0], (all[s][2] + all[s][3]) / 2);
    for (let i = 0; i < round; i++) {
      const a = s * round + i, b = s * round + (i + 1) % round;
      index.push(...(up ? [mid, b, a] : [mid, a, b]));
    }
  }
  return crease(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index));
}

/** Smooth where the surface bends gently, sharp at edges. */
export function crease(geo: THREE.BufferGeometry, angle = 0.62): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  g.computeVertexNormals();
  return toCreasedNormals(g, angle);
}

/** The same thing for the other side. Its faces still look outwards, which a scale of -1 does not do. */
export function flip(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone()).scale(-1, 1, 1);
  for (const { array, itemSize: n } of Object.values(g.attributes) as THREE.BufferAttribute[]) for (let i = 0; i < array.length; i += n * 3) for (let j = 0; j < n; j++) {
    const keep = array[i + n + j]; array[i + n + j] = array[i + n * 2 + j]; array[i + n * 2 + j] = keep;
  }
  return g;
}
export function outline(points: [number, number][]): THREE.Shape {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}
/** A rectangle with round corners, centred. */
export function pane<T extends THREE.Path = THREE.Shape>(w: number, h: number, r: number, to = new THREE.Shape() as unknown as T): T {
  const x = w / 2, y = h / 2;
  to.moveTo(-x + r, -y); to.lineTo(x - r, -y); to.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  to.lineTo(x, y - r); to.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  to.lineTo(-x + r, y); to.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  to.lineTo(-x, -y + r); to.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return to;
}
/** A frame: a rounded rectangle with one cut out of it. */
export function frame(w: number, h: number, wide: number, r: number): THREE.Shape {
  const s = pane(w, h, r);
  s.holes.push(pane(w - wide * 2, h - wide * 2, Math.max(0.005, r - wide), new THREE.Path()));
  return s;
}
/** A board cut along an outline. Its back is at z = 0 and open, its front at z = `deep`, and the front edges are rounded. */
export function board(shape: THREE.Shape, deep: number, bevel = 0.012, curve = fine(3, 1)): THREE.BufferGeometry {
  const b = Math.min(bevel, deep * 0.9), pos: number[] = [];
  const cut = shape.extractPoints(curve);
  const tidy = (line: THREE.Vector2[], left: boolean) => {
    const l = line.filter((p, i) => p.distanceTo(line[(i + 1) % line.length]) > 1e-5);
    return THREE.ShapeUtils.isClockWise(l) === left ? l.reverse() : l;
  };
  // The outline runs left round, holes run right round, so the board is always on the left hand.
  const lines = [tidy(cut.shape, true), ...cut.holes.map((h) => tidy(h, false))];
  const steps = b > 0.015 && fine(1, 0) ? [[0, 0], [0, deep - b], [b * 0.3, deep - b * 0.3], [b, deep]] : b ? [[0, 0], [0, deep - b], [b, deep]] : [[0, 0], [0, deep]];
  const tops: THREE.Vector2[][] = [];
  for (const line of lines) {
    const n = line.length;
    const inward = line.map((p, i) => {
      const a = p.clone().sub(line[(i + n - 1) % n]).normalize(), c = line[(i + 1) % n].clone().sub(p).normalize();
      const na = new THREE.Vector2(-a.y, a.x), nc = new THREE.Vector2(-c.y, c.x);
      return na.add(nc).divideScalar(Math.max(0.3, 1 + a.dot(c)));
    });
    const rings = steps.map(([by, z]) => line.map((p, i) => [p.x + inward[i].x * by, p.y + inward[i].y * by, z]));
    for (let s = 0; s < rings.length - 1; s++) for (let i = 0; i < n; i++) {
      const o = (i + 1) % n;
      pos.push(...rings[s][i], ...rings[s][o], ...rings[s + 1][o], ...rings[s][i], ...rings[s + 1][o], ...rings[s + 1][i]);
    }
    tops.push(rings[rings.length - 1].map(([x, y]) => new THREE.Vector2(x, y)));
  }
  const all = tops.flat();
  for (const f of THREE.ShapeUtils.triangulateShape(tops[0], tops.slice(1))) for (const i of f) pos.push(all[i].x, all[i].y, deep);
  return crease(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)));
}
/** A pipe bent through points, with round ends. */
export function pipe(points: [number, number, number][], r: number, along = 16, sides = 8): THREE.BufferGeometry {
  along = fine(along, Math.max(1, Math.round(along * 0.6)));
  sides = fine(sides, Math.max(5, sides - 3));
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.4);
  const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(line, along, r, sides)];
  for (const p of [points[0], points[points.length - 1]]) parts.push(new THREE.SphereGeometry(r, sides, fine(5, 3)).translate(...p));
  return mergeGeometries(parts);
}
/** Puts things on a surface that leans: x across, y up along it, z out of it. */
export const lean = (y: number, z: number, rx: number) => (x: number, up: number, out: number, more: Put = {}): Put => ({
  x, y: y + up * Math.cos(rx) - out * Math.sin(rx), z: z + up * Math.sin(rx) + out * Math.cos(rx), rx, ...more,
});

let mixed: THREE.MeshStandardMaterial | undefined;
const ORDER: Finish[] = ['matte', 'satin', 'gloss', 'metal'];
/** One material for every finish. A tiny picture says how rough and how metallic each one is. */
export function mix(): THREE.MeshStandardMaterial {
  if (mixed) return mixed;
  const data = new Uint8Array(ORDER.length * 4);
  ORDER.forEach((name, i) => {
    const m = FINISHES[name] as THREE.MeshStandardMaterial;
    data.set([0, Math.round(m.roughness * 255), Math.round(m.metalness * 255), 255], i * 4);
  });
  const map = new THREE.DataTexture(data, ORDER.length, 1);
  map.needsUpdate = true;
  return (mixed = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, roughnessMap: map, metalnessMap: map, envMapIntensity: 1.35 }));
}
/** Everything built in a kit as one geometry for `mix()`, so a moving thing is one draw call. */
export function fuse(kit: Kit): THREE.BufferGeometry {
  const parts = kit.build().children.map((o) => {
    const { geometry, material } = o as THREE.Mesh;
    const at = Math.max(0, ORDER.findIndex((f) => FINISHES[f] === material));
    const uv = new Float32Array(geometry.attributes.position.count * 2);
    for (let i = 0; i < uv.length; i += 2) { uv[i] = (at + 0.5) / ORDER.length; uv[i + 1] = 0.5; }
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'color'].includes(name)) geometry.deleteAttribute(name);
    return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  });
  return mergeGeometries(parts);
}
export function moving(kit: Kit): THREE.Mesh {
  const mesh = new THREE.Mesh(fuse(kit), mix());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Clear glass: nothing in the middle, a pale edge where it turns away, and crisp lines where it catches a lamp. */
export const clear = (color: number, edge = 0.5) => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(color) }, edge: { value: edge } },
  vertexShader: 'varying vec3 n; varying vec3 v; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform vec3 color; uniform float edge; varying vec3 n; varying vec3 v;
    void main() {
      float turn = 1.0 - abs(dot(normalize(n), normalize(v)));
      float shine = gl_FrontFacing ? smoothstep(0.045, 0.02, abs(n.x + 0.6)) * 0.55 + smoothstep(0.014, 0.004, abs(n.x + 0.48)) * 0.4 + smoothstep(0.02, 0.008, abs(n.x - 0.72)) * 0.4 : 0.0;
      gl_FragColor = vec4(mix(color, vec3(1.0), shine), 0.015 + edge * pow(turn, 5.0) + shine * 0.6);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
/** Flat pictures from one sheet, in one draw call. Cell `i` of `n` side by side is shown w by h at a place. */
export function labels(map: THREE.Texture, n: number, places: { at: THREE.Matrix4; w: number; h: number }[], transparent = false): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const parts = places.map(({ at, w, h }, i) => {
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / n);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
    return g.applyMatrix4(at);
  });
  return new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent, depthWrite: !transparent }));
}

/** Which bones a point goes with, and how much with each. At most four. */
export type Weigh = (x: number, y: number, z: number) => [bone: number, much: number][];
/** Parts that move on bones, all in one draw call. `follow` says for a point at rest what it goes with. `small` parts throw no shadow. */
export function boned(parts: { geo: THREE.BufferGeometry; bone: number; follow?: Weigh; small?: boolean }[], bones: THREE.Bone[]): THREE.SkinnedMesh {
  const big = parts.filter((p) => !p.small);
  const ready = [...big, ...parts.filter((p) => p.small)].map(({ geo, bone, follow }) => {
    const p = geo.attributes.position, index = new Uint16Array(p.count * 4), weight = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) (follow?.(p.getX(i), p.getY(i), p.getZ(i)) ?? [[bone, 1]]).forEach(([b, much], j) => { index[i * 4 + j] = b; weight[i * 4 + j] = much; });
    return geo.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4)).setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(ready), mix()), geo = mesh.geometry;
  const shade = big.reduce((sum, p) => sum + p.geo.attributes.position.count, 0);
  mesh.onBeforeShadow = () => geo.setDrawRange(0, shade);
  mesh.onAfterShadow = () => geo.setDrawRange(0, Infinity);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  return mesh;
}

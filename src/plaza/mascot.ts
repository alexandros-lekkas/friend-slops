/** Slop for a scene, a loading screen or a portrait. Faces +Z, one unit from centre to top point. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cloth } from './cloth';

const { sin, cos, hypot, min, max, PI } = Math;
/** The star of the icon (favicon.svg): straight sides, all corners as round as `round`. */
const CORNERS = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.531 : 0.782, a = (i * PI) / 5; return [sin(a) * r, cos(a) * r]; });
/** How far the outline is from the middle at this turn, 0 at the top. */
export function outline(turn: number, round = 0.218): number {
  const [dx, dy] = [sin(turn), cos(turn)];
  // From outside inwards until the rounded side is there.
  let r = 1.4;
  for (let n = 0; n < 40; n++) {
    let near = 9;
    for (let i = 0; i < 10; i++) {
      const [ax, ay] = CORNERS[i], [bx, by] = CORNERS[(i + 1) % 10], [ex, ey, px, py] = [bx - ax, by - ay, dx * r - ax, dy * r - ay];
      const k = max(0, min(1, (px * ex + py * ey) / (ex * ex + ey * ey)));
      near = min(near, hypot(px - ex * k, py - ey * k));
    }
    if (near - round < 1e-4) break;
    r -= near - round;
  }
  return r;
}

const { smoothstep, clamp } = THREE.MathUtils;
const tau = PI * 2;
const face = (r: number) => 0.038 + 0.42 * Math.sqrt(max(0, 1 - r * r));

function tint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex), at = g.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(at.count * 3), 3);
  for (let i = 0; i < at.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
  return g.setAttribute('color', colors);
}

/** Two stuffed faces, rolled piping and a padded gusset. The last few rings follow the cross section of the seam. */
function cushion(low: boolean) {
  const count = low ? 60 : 120;
  const rings = Array.from({ length: low ? 6 : 10 }, (_, i) => {
    const k = i * 0.9 / (low ? 5 : 9);
    return [k, face(k)];
  });
  rings.push([0.922, 0.184], [0.933, 0.157], [0.947, 0.172], [0.965, 0.158]);
  rings.push([0.987, 0.111], [1, 0.038]);
  const edge = Array.from({ length: count }, (_, i) => outline(i * tau / count));
  const points: number[] = [], index: number[] = [], colors: number[] = [];
  const yellow = new THREE.Color(0xf4b444), thread = new THREE.Color(0xf4bf65);
  const section = [...rings, ...rings.slice().reverse().map(([r, z]) => [r, -z])];
  for (const [j, [k, z]] of section.entries()) {
    for (let i = 0; i < count; i++) {
      const t = i * tau / count;
      // Keep the forehead spherical; blend into the icon's edge towards the seam.
      let rim = 0, weight = 0;
      for (let n = -7; n <= 7; n++) {
        const w = Math.exp(-0.5 * (n * 120 / count / (1.3 + 3 * (1 - k))) ** 2);
        rim += edge[(i + count + n) % count] * w;
        weight += w;
      }
      const corner = (1 - cos(5 * t)) / 2;
      const r = k * (0.87 + (rim / weight - 0.87 - 0.084 * corner ** 3) * smoothstep(k, 0.56, 1));
      // Tension gathers into little folds between the points, then releases at the piping.
      const gathers = corner ** 5 * smoothstep(k, 0.58, 0.91);
      const pleat = (0.5 + 0.5 * cos(50 * t + 5 * k + sin(5 * t))) ** 2;
      const pull = gathers * (0.16 + 0.175 * pleat) * (1 - smoothstep(k, 0.9, 1));
      const bulge = 0.115 * (1 - corner) * smoothstep(k, 0.56, 0.78) * (1 - smoothstep(k, 0.78, 1));
      const x = sin(t) * r, y = cos(t) * r;
      const tip = smoothstep(-y, 0.36, 0.86);
      const plump = smoothstep(k, 0.58, 0.96);
      const curl = plump * (0.09 * tip + 0.052 * smoothstep(Math.abs(x), 0.54, 0.89));
      // The top point is tucked inside the rolled brim.
      const tucked = max(0, y - 0.671 - 0.5 * (x + .19)) * smoothstep(x, -0.55, -0.31) * (1 - smoothstep(x, -0.12, 0.27));
      // The feet and arms curve forward and the seam follows them.
      const depth = z * (1 + bulge - pull) * (1 - 0.34 * smoothstep(y - x * 0.4, 0.56, 0.89));
      points.push(x, y - tucked - 0.028 * plump * tip, depth + curl);
      const crease = k === 0.933 ? 0.39 : k === 0.922 ? 0.63 : 1;
      const color = crease * (1 - pull * 0.99) * (1 - 0.2 * smoothstep(k, 0.52, 0.93));
      colors.push(yellow.r * color, yellow.g * color, yellow.b * color);
      const here = j * count + i, next = j * count + (i + 1) % count;
      if (j > 0) index.push(here - count, next, here, here - count, next - count, next);
    }
  }
  if (!low) {
    // Each stitch emerges from the crease, arches over it and returns into the fabric.
    const seam = (j: number, i: number) => new THREE.Vector3().fromArray(points, (j * count + i % count) * 3);
    for (const j of [rings.length - 5, rings.length + 4]) for (let i = 0; i < count; i++) {
      const a = seam(j, i), b = seam(j, i + 1), mid = a.clone().lerp(b, 0.5);
      const cross = new THREE.Vector3(b.y - a.y, a.x - b.x, 0).normalize();
      const base = points.length / 3;
      for (let q = 0; q <= 3; q++) {
        const centre = mid.clone().lerp(q < 2 ? a : b, q === 0 || q === 3 ? 0.84 : 0.56);
        const inside = q === 0 || q === 3;
        centre.z += (j < rings.length ? 1 : -1) * (inside ? 0.003 : 0.015);
        for (let s = 0; s < 4; s++) {
          const angle = s * PI / 2, width = inside ? 0.002 : 0.0058;
          const p = centre.clone().addScaledVector(cross, cos(angle) * width);
          points.push(p.x, p.y, p.z + sin(angle) * width);
          colors.push(thread.r, thread.g, thread.b);
          const u = base + q * 4 + s, v = base + q * 4 + (s + 1) % 4;
          if (q) index.push(u - 4, u, v, u - 4, v, v - 4);
        }
      }
    }
  }
  const shape = (wave: number) => {
    const g = new THREE.BufferGeometry(), p = new THREE.Float32BufferAttribute(points, 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const bend = wave * smoothstep(x, 0.49, 1) * smoothstep(y, -0.3, 0.2);
      p.setXYZ(i, x - 0.095 * bend, y + 0.34 * bend, p.getZ(i) + 0.14 * bend);
    }
    g.setAttribute('position', p);
    g.setIndex(index);
    g.computeVertexNormals();
    for (const pole of [0, (section.length - 1) * count]) for (let i = 0; i < count; i++) g.attributes.normal.setXYZ(pole + i, 0, 0, pole ? -1 : 1);
    return g;
  };
  const g = shape(0), wave = shape(1);
  g.morphAttributes.position = [wave.attributes.position];
  g.morphAttributes.normal = [wave.attributes.normal];
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

function partyHat(low: boolean) {
  const path = [[0.001, -0.041], [0.306, -0.041], [0.344, -0.035], [0.366, -0.012], [0.369, 0.022], [0.353, 0.054], [0.324, 0.068], [0.303, 0.063], [0.281, 0.16], [0.215, 0.31], [0.116, 0.47], [0.001, 0.57]];
  return tint(new THREE.LatheGeometry(path.map(([r, y]) => new THREE.Vector2(r, y)), low ? 24 : 48), 0xc34a37);
}

/** Yarn ends on a Fibonacci sphere. All strands and the core are one draw. */
function wool(low: boolean) {
  const core = tint(new THREE.SphereGeometry(0.124, 16, 10), 0xead6b8);
  if (low) return core;
  const count = 290, points: number[] = [], index: number[] = [];
  for (let i = 0; i < count; i++) {
    const y = (i + 0.5) * 2 / count - 1, a = i * 2.4;
    const axis = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(y), a);
    const across = new THREE.Vector3(cos(a), 0, -sin(a));
    const up = new THREE.Vector3().crossVectors(axis, across);
    const length = 0.065 + 0.008 * sin(71 * a);
    for (let j = 0; j < 5; j++) {
      const t = j / 4, radius = 0.015 * (1 - t ** 6 * 0.72);
      const centre = axis.clone().multiplyScalar(0.085 + length * sin(t * PI / 2))
        .addScaledVector(across, 0.018 * t * sin(5 * a + 2 * t))
        .addScaledVector(up, 0.016 * t * cos(8 * a + t));
      for (let q = 0; q < 4; q++) {
        const angle = q * PI / 2 + t;
        const p = centre.clone().addScaledVector(across, radius * cos(angle)).addScaledVector(up, radius * sin(angle));
        const u = points.length / 3, v = q === 3 ? u - 3 : u + 1;
        points.push(p.x, p.y, p.z);
        if (j) index.push(u - 4, v - 4, u, v - 4, v, u);
      }
    }
  }
  const ends = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  ends.setIndex(index);
  ends.computeVertexNormals();
  core.deleteAttribute('uv');
  return mergeGeometries([core, tint(ends, 0xfff2d9)]);
}

export interface SlopPose {
  /** Radians, and gaze in model units. All other controls blend from zero to one. */
  yaw?: number; pitch?: number; roll?: number; tilt?: number; lag?: number;
  x?: number; y?: number; dx?: number; dy?: number;
  blink?: number; happy?: number; wide?: number; narrow?: number; puzzled?: number; sleepy?: number;
  wave?: number; stretch?: number;
}

const ink = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

/** A ribbon with elliptical ends. Bend it into a smile, then lay every vertex back on the forehead. */
function droplet(side: number) {
  const g = new THREE.BufferGeometry(), steps = 20, rows = 6;
  const p = new THREE.BufferAttribute(new Float32Array((steps + 1) * rows * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const index: number[] = [];
  const shade: number[] = [];
  for (let i = 0; i <= steps; i++) for (let q = 0; q < rows; q++) {
    const j = i * rows + q;
    if (i < steps && q < rows - 1) index.push(j, j + rows, j + 1, j + 1, j + rows, j + rows + 1);
    const color = new THREE.Color(0x201613).lerp(new THREE.Color(0x362621), q / (rows - 1));
    shade.push(color.r, color.g, color.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  g.setAttribute('position', p);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const mesh = new THREE.Mesh(g, ink);
  function pose({ x = 0, y = 0, blink = 0, happy = 0, sleepy = 0, wide = 0, narrow = 0, puzzled = 0, dx = 0, dy = 0 }: SlopPose) {
    const size = 1 + 0.22 * wide + side * 0.27 * puzzled;
    const w = size * (0.075 + happy * 0.026 + 0.014 * narrow);
    const h = size * 0.136 * (1 - 0.86 * blink) * (1 - 0.82 * happy) * (1 - 0.68 * narrow) * (1 - 0.78 * sleepy);
    const speed = hypot(dx, dy), stretch = min(0.28, speed * 0.09) / max(0.001, speed * speed);
    for (let j = 0; j <= steps; j++) {
      const t = PI * j / steps, u = -cos(t) * w;
      for (let i = 0; i < rows; i++) {
        const v = (2 * i / (rows - 1) - 1) * sin(t) * h;
        const along = (u * dx + v * dy) * stretch;
        const a = u + x + side * 0.185 + dx * along;
        const b = v + y + 0.052 + dy * along + side * puzzled * 0.032 + (happy * .083 - sleepy * .024) * (0.42 - cos(t) ** 2);
        p.setXYZ(j * rows + i, a, b, face(hypot(a, b) / 0.87) + 0.003);
      }
    }
    p.needsUpdate = true;
  }
  return { mesh, pose };
}

function pieces(low: boolean) { return { body: cushion(low), hat: partyHat(low), pom: wool(low) }; }
const gold = cloth('CUSHION'), knit = cloth('CAP'), yarn = cloth('WOOL');
let fine: ReturnType<typeof pieces> | undefined, small: typeof fine;

/** Add root to a scene and set position and scale. pose() sets an absolute pose without a clock or the DOM. */
export function makeSlop(low = false) {
  const g = small ??= pieces(true);
  const root = new THREE.Group(), skin = new THREE.Group();
  const body = new THREE.Mesh(g.body, gold), hat = new THREE.Mesh(g.hat, knit), pom = new THREE.Mesh(g.pom, yarn);
  const eyes = [droplet(-1), droplet(1)];
  root.add(skin);
  skin.add(body, hat, ...eyes.map(e => e.mesh));
  hat.add(pom);
  body.castShadow = true;
  hat.position.set(-0.19, 0.69, 0);
  function detail(low: boolean) {
    const shape = low ? g : fine ??= pieces(false);
    body.geometry = shape.body;
    hat.geometry = shape.hat;
    pom.geometry = shape.pom;
  }
  function pose(o: SlopPose = {}) {
    const { yaw = 0, pitch = 0, roll = 0, tilt = 0, lag = 0, wave = 0, stretch = 0 } = o;
    skin.rotation.set(pitch, yaw, roll, 'YXZ');
    skin.scale.set(1 - stretch * 0.58, 1 + stretch, 1 - stretch * 0.42);
    body.morphTargetInfluences![0] = wave;
    hat.rotation.z = 0.48 + tilt * 0.38;
    pom.position.set(clamp(lag, -0.07, 0.07), 0.563, 0);
    pom.rotation.z = -lag * 4;
    for (const eye of eyes) eye.pose(o);
  }
  detail(low);
  pose();
  return { root, pose, detail };
}

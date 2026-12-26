/** Slop for a scene, a loading screen or a portrait. Faces +Z, one unit from centre to top point. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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

const THICK = 0.55;
const sphere = (w = 20, h = 12) => new THREE.SphereGeometry(1, w, h);

function tint(g: THREE.BufferGeometry, hex: number) {
  const c = new THREE.Color(hex), at = g.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(at.count * 3), 3);
  for (let i = 0; i < at.count; i++) colors.setXYZ(i, c.r, c.g, c.b);
  return g.setAttribute('color', colors);
}

/** One continuous cushion. A circular forehead eases into the star, so no creases run through the eyes. */
function cushion() {
  const count = 100, rings = 14;
  const edge = Array.from({ length: count }, (_, i) => outline(i * 2 * PI / count));
  const points: number[] = [], index: number[] = [];
  for (let j = 0; j <= 2 * rings; j++) {
    const a = j * PI / (2 * rings), k = sin(a);
    for (let i = 0; i < count; i++) {
      const t = i * 2 * PI / count;
      // Soften the five inside corners more towards the middle.
      let rim = 0, weight = 0;
      for (let n = -10; n <= 10; n++) {
        const w = Math.exp(-0.5 * (n / (0.78 + 5 * (1 - k * k))) ** 2);
        rim += edge[(i + count + n) % count] * w;
        weight += w;
      }
      const r = k * (0.87 + (rim / weight - 0.87) * k ** 3);
      points.push(sin(t) * r, cos(t) * r, THICK * cos(a) * (1 + 1.6 * (rim / weight - 0.87) * k ** 3));
      const here = j * count + i, next = j * count + (i + 1) % count;
      if (j > 0) index.push(here - count, next, here, here - count, next - count, next);
    }
  }
  const shape = (wave: number) => {
    const g = new THREE.BufferGeometry();
    const p = new THREE.Float32BufferAttribute(points, 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      // Both side points curl forward, so even edge-on the arms stand out from the belly.
      const curl = THREE.MathUtils.smoothstep(Math.abs(x), 0.36, 0.91) * THREE.MathUtils.smoothstep(y, -0.3, 0.26);
      const feet = THREE.MathUtils.smoothstep(-y, 0.2, 0.8) * THREE.MathUtils.smoothstep(Math.abs(x), 0.09, 0.46);
      const bend = wave * THREE.MathUtils.smoothstep(x, 0.43, 1) * THREE.MathUtils.smoothstep(y, -0.3, 0.2);
      p.setXYZ(i, x - 0.09 * bend, y + 0.34 * bend, p.getZ(i) * (1 + 0.91 * curl + 0.33 * feet) + 0.03 * curl + 0.1 * bend);
    }
    g.setAttribute('position', p);
    g.setIndex(index);
    g.computeVertexNormals();
    for (const pole of [0, 2 * rings * count]) for (let i = 0; i < count; i++) g.attributes.normal.setXYZ(pole + i, 0, 0, pole ? -1 : 1);
    return g;
  };
  const g = shape(0), wave = shape(1);
  g.morphAttributes.position = [wave.attributes.position];
  g.morphAttributes.normal = [wave.attributes.normal];
  return tint(g, 0xffc629);
}

function partyHat() {
  const ring = (r: number, y: number, width: number) => tint(new THREE.TorusGeometry(r, width, 8, 28).rotateX(PI / 2).translate(0, y, 0), 0xffffff);
  return mergeGeometries([
    tint(new THREE.ConeGeometry(0.244, 0.48, 32).translate(0, 0.24, 0), 0xdf3027),
    ring(0.232, 0.008, 0.037), ring(0.158, 0.166, 0.036),
    tint(sphere().scale(0.104, 0.104, 0.104).translate(0, 0.468, 0), 0xffffff),
  ]);
}

// Soft light relative to the viewer. The coloured lamps at the gates can't dye the yellow or bleach the eyes.
const finish = new THREE.ShaderMaterial({
  vertexColors: true, toneMapped: false,
  uniforms: { bloom: { value: false } },
  vertexShader: `
    #include <morphtarget_pars_vertex>
    varying vec3 n, paint, local;
    void main() {
      vec3 transformed = position, objectNormal = normal;
      #include <morphtarget_vertex>
      #include <morphnormal_vertex>
      n = normalize(normalMatrix * objectNormal);
      paint = color;
      local = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.);
    }`,
  fragmentShader: `
    uniform bool bloom;
    varying vec3 n, paint, local;
    void main() {
      vec3 N = normalize(n);
      float key = dot(N, vec3(-.44, .72, .54));
      float soft = smoothstep(-.8, .96, key);
      float glint = max(0., dot(N, normalize(vec3(-.34, .49, .81))));
      float edge = pow(1. - clamp(N.z, 0., 1.), 3.);
      vec3 c = paint * mix(vec3(.63, .42, .28), vec3(1.14, 1.28, 1.1), soft);
      c += edge * paint * .32;
      c += vec3(1., .96, .82) * (.12 * pow(glint, 12.) + .17 * pow(glint, 64.));
      if (bloom) {
        // The plaza brightens each channel, then scatters the brightest pixels across their neighbours.
        c *= paint.b > .9 ? vec3(1.) : vec3(.71, .76, .45);
        c += .17 * pow(glint, 48.);
      }
      // A tiny reflected window on each bead. It closes with the blink.
      if (paint.r < .05) {
        float spot = 1. - smoothstep(.10, .225, length((local.xy - vec2(-.26, .44)) * vec2(1., 1.7)));
        c += .76 * spot * step(.0, local.z);
      }
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

finish.onBeforeRender = renderer => {
  finish.uniforms.bloom.value = renderer.getRenderTarget()?.texture.type === THREE.UnsignedInt101111Type;
};

function pieces() {
  return { body: cushion(), hat: partyHat(), eye: tint(sphere(), 0x1d1412) };
}
let shared: ReturnType<typeof pieces> | undefined;

export interface SlopPose {
  /** Angles in radians. */
  yaw?: number; pitch?: number; roll?: number; tilt?: number;
  /** Eye travel in model units. Blink and wave go from 0 to 1. */
  x?: number; y?: number; blink?: number; wave?: number; stretch?: number;
}

/** Add root to a scene and set its position and scale. pose() sets an absolute pose without a clock or the DOM. */
export function makeSlop() {
  const g = shared ??= pieces();
  const root = new THREE.Group(), skin = new THREE.Group();
  const body = new THREE.Mesh(g.body, finish), hat = new THREE.Mesh(g.hat, finish);
  const eyes = [new THREE.Mesh(g.eye, finish), new THREE.Mesh(g.eye, finish)];
  root.add(skin);
  skin.add(body, hat, ...eyes);
  body.castShadow = true;
  hat.position.set(0.06, 0.87, 0);
  function pose({ yaw = 0, pitch = 0, roll = 0, tilt = 0, x = 0, y = 0, blink = 0, wave = 0, stretch = 0 }: SlopPose = {}) {
    skin.rotation.set(pitch, yaw, roll, 'YXZ');
    skin.scale.set(1 - stretch * 0.58, 1 + stretch, 1 - stretch * 0.42);
    body.morphTargetInfluences![0] = wave;
    hat.rotation.z = -14 * PI / 180 + tilt;
    eyes.forEach((eye, i) => {
      const u = x + (i ? 0.2 : -0.2), v = y + 0.036;
      const z = THICK * Math.sqrt(1 - (u * u + v * v) / 0.87 ** 2);
      eye.position.set(u, v, z - 0.006);
      eye.rotation.set(-v * 0.78, u * 0.78, 0);
      eye.scale.set(0.103, 0.177 * (1 - 0.83 * blink), 0.044);
    });
  }
  pose();
  return { root, pose };
}

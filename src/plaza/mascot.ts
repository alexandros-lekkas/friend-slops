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
      p.setXYZ(i, x - 0.09 * bend, y + 0.34 * bend, p.getZ(i) * (1 + 0.78 * curl + 0.33 * feet - 0.09 * Math.exp(-((y + 0.18) ** 2) * 32) * Math.abs(x)) + 0.08 * curl + 0.1 * bend);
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

/** Felt cone with two rolled ivory hems. The tufted wool ball shares the hat's draw. */
function partyHat() {
  const band = (r: number, y: number, h: number) => {
    const path = [[-0.012, -0.01], [0.006, -0.008], [0.012, 0], [0.012, h], [0.007, h + 0.008], [-0.01, h + 0.01]];
    return tint(new THREE.LatheGeometry(path.map(([x, v]) => new THREE.Vector2(r + x - v * 0.54, y + v)), 36), 0xfff6df);
  };
  const hat = [
    tint(new THREE.ConeGeometry(0.26, 0.48, 36).translate(0, 0.24, 0), 0xe4392d),
    band(0.26, 0, 0.053), band(0.169, 0.169, 0.054),
    tint(sphere().scale(0.099, 0.099, 0.099).translate(0, 0.462, 0), 0xfff6df),
  ];
  for (let i = 0; i < 112; i++) {
    const y = (i + 0.5) / 56 - 1, r = Math.sqrt(1 - y * y), a = i * 2.4;
    const tuft = new THREE.IcosahedronGeometry(0.025 + 0.006 * cos(a * 31));
    tuft.translate(0.088 * r * sin(a), 0.462 + y * 0.088, 0.088 * r * cos(a));
    tuft.setIndex(Array.from({ length: tuft.attributes.position.count }, (_, k) => k));
    hat.push(tint(tuft, i % 3 ? 0xfff6df : 0xead8bf));
  }
  return mergeGeometries(hat);
}

/** A small repeat of fine fibre, with mipmaps so the nap never crawls at playing distance. */
function grain() {
  const n = 256, data = new Uint8Array(n * n);
  let seed = 752;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const finish = new THREE.ShaderMaterial({
  vertexColors: true, toneMapped: false,
  uniforms: { bloom: { value: false }, sun: { value: new THREE.Vector3() }, fibre: { value: grain() } },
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
    uniform vec3 sun;
    uniform sampler2D fibre;
    varying vec3 n, paint, local;
    void main() {
      vec3 N = normalize(n);
      vec3 light = normalize(sun + vec3(0., .18, .16));
      float key = dot(N, light);
      float soft = smoothstep(-.74, .94, key);
      float rim = pow(1. - clamp(N.z, 0., 1.), 2.);
      vec3 c;
      if (paint.r < .05) {
        // Dark beads reflecting the sky and one small bright window.
        float glint = max(0., dot(N, normalize(light + vec3(0., .12, 1.))));
        c = paint * (.52 + .42 * soft) + vec3(.022, .025, .04) * smoothstep(.1, .32, N.y);
        c += vec3(1., .86, .65) * (.54 * pow(glint, 90.) + .085 * pow(glint, 12.));
      } else {
        bool body = paint.g > .4 && paint.b < .1;
        vec3 p = local * (body ? 2.65 : 3.4);
        float fine = texture2D(fibre, p.xy * vec2(1., .6) + p.z * vec2(.37, -.5)).r;
        float nap = fine + texture2D(fibre, p.yz * vec2(.65, 1.) + p.x * vec2(.36, .86)).r - 1.;
        float mottle = texture2D(fibre, (p.xy + p.z * .31) * .12).r - .5;
        float pile = .32 * nap + .075 * mottle;
        c = paint * mix(vec3(.48, .29, .21), vec3(1.24, 1.33, 1.18), soft);
        c *= 1. + pile;
        c += vec3(1., .81, .47) * (rim * (.19 + .52 * soft) + .11 * max(0., key)) * (1. + pile);
        if (body) {
          // A shallow pool of shade beneath the hat.
          c *= 1. - .32 * smoothstep(.69, .94, local.y + .18 * local.x);
        } else {
          float a = atan(local.x, local.z);
          if (local.y < .28 && paint.b > .6) {
            // Short running stitches, set into the lighter trim.
            float y = local.y - step(.12, local.y) * .169;
            float stitch = abs(fract(a * 4.456) - .5);
            float d = length(vec2(max(0., stitch - .18) * .054, y - .027));
            c *= 1. - .48 * (1. - smoothstep(.002, .006, d));
          } else if (paint.b < .1) {
            c *= 1. - .35 * (1. - smoothstep(.006, .038, abs(a - .82)));
          } else {
            c *= .86 + .2 * fine;
          }
        }
        if (bloom) c *= paint.b > .6 ? vec3(.92) : vec3(.54, .62, .43);
      }
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

// Use the scene's key, with a portrait light for a bare studio. Bound the fill so the party lights cannot dye Slop.
finish.onBeforeRender = (renderer, scene, camera) => {
  const light = scene.children.find(o => o instanceof THREE.DirectionalLight);
  const sun: THREE.Vector3 = finish.uniforms.sun.value;
  if (light) sun.subVectors(light.position, light.target.position).transformDirection(camera.matrixWorldInverse);
  else sun.set(-0.74, 0.63, 0.26);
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
  hat.position.set(0.065, 0.846, 0);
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

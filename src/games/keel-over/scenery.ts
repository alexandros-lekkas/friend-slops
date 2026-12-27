import { BufferGeometry, Color, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, RingGeometry, ShaderMaterial, TorusGeometry } from 'three';
import { box, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { GLOW, IRON, LEAF, STONE, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { lifering } from './gate';
import { beam, BEAM, LENGTH, waterline, type Voyage } from './rules';

const half = Math.PI / 2;
const random = (n: number) => { const a = Math.sin(n * 71.57 + 0.43) * 43758.5453; return a - Math.floor(a); };
function raft() {
  const parts: BufferGeometry[] = [];
  const plank = ['#966c4d', '#aa8060', '#926d54', '#ad8564', '#aa7953'];
  for (let i = 0; i < 14; i++) {
    const x = (i - 6.5) * 0.75;
    parts.push(shape(tube(0.392, 0.41, LENGTH * 2 + 0.28 * random(i)), '#674e3b', WOOD_Z, { at: [x, -0.56, 0], turn: [half, 0, 0] }));
  }
  for (let i = 0; i < 22; i++) {
    const z = ((i + 0.5) / 22 * 2 - 1) * LENGTH, cut = (random(i + 8) - 0.5) * 5;
    for (const [a, b] of [[-BEAM, cut], [cut, BEAM]]) {
      parts.push(shape(box(b - a - 0.025, 0.2, LENGTH / 11 - 0.015), plank[Math.floor(random(i * 3 + b) * plank.length)], WOOD_X,
        { at: [(a + b) / 2, -0.1, z] }));
      for (const x of [a + 0.15, b - 0.15]) parts.push(shape(tube(0.032, 0.032, 0.012, 6), '#52473c', IRON, { at: [x, 0.005, z] }));
    }
  }
  for (const x of [-4.94, 4.94]) for (const z of [-4.08, 4.08]) {
    parts.push(shape(tube(0.15, 0.18, 0.74, 9), '#614730', WOOD_Z, { at: [x, 0.07, z] }));
    for (let i = 0; i < 4; i++) parts.push(shape(new TorusGeometry(0.166, 0.026, 5, 14), '#bba681', WORN, { at: [x, 0.09 + i * 0.047, z], turn: [half, 0, 0] }));
    for (let i = 0; i < 3; i++) parts.push(shape(new TorusGeometry(0.415, 0.041, 6, 18), '#ad9871', WORN,
      { at: [Math.sign(x) * 4.875, -0.54, z + (i - 1) * 0.09] }));
  }
  return solid(parts, surface);
}
function cask() {
  const parts: BufferGeometry[] = [];
  const rings = [[-0.61, 0.38], [-0.53, 0.43], [0, 0.51], [0.53, 0.43], [0.61, 0.38]];
  for (let i = 1; i < rings.length; i++) {
    const [a, r] = rings[i - 1], [b, t] = rings[i];
    parts.push(shape(tube(t, r, b - a, 16), '#ac7243', WOOD_Z, { at: [0, (a + b) / 2, 0] }));
  }
  for (const y of [-0.53, -0.24, 0.24, 0.53]) {
    const r = Math.abs(y) > 0.3 ? 0.437 : 0.485;
    parts.push(shape(tube(r + 0.006, r, 0.068, 16), '#43474a', IRON, { at: [0, y, 0] }));
  }
  for (const y of [-0.615, 0.615]) {
    parts.push(shape(tube(0.35, 0.35, 0.023, 16), '#bc8b58', WOOD_X, { at: [0, y, 0] }));
    for (const x of [-0.16, 0.07]) parts.push(shape(box(0.012, 0.027, 0.59), '#795739', WOOD_Z, { at: [x, y, 0] }));
  }
  parts.push(shape(tube(0.083, 0.08, 0.055), '#604530', WORN, { at: [0.503, 0, 0], turn: [0, 0, half] }));
  const mesh = solid(parts, surface);
  mesh.rotation.z = half;
  const group = new Group(); group.add(mesh); return group;
}
// Each face joins a broken ridgeline to two shelves of bedrock and scree.
function mountains() {
  const parts: BufferGeometry[] = [];
  for (let layer = 0; layer < 3; layer++) for (const side of [-1, 1]) {
    const strips: Vec3[][] = [];
    for (let i = 0; i <= 38; i++) {
      const z = (i - 19) * 5, noise = random(i + layer * 47 + side);
      const distance = 20 + layer * 16 + 5 * Math.sin(i * 0.45 + side) + 4 * noise;
      const height = 6 + layer * 5 + 5 * Math.sin(i * 0.41 + layer) + 6 * noise;
      strips.push([[-1, 0], [0.3, 1.9], [3.5, height * 0.7], [6, height], [13, height * 0.8]].map(([dx, y]) => [side * (distance + dx), y - 2, z] as Vec3));
    }
    for (let i = 1; i < strips.length; i++) for (let j = 0; j < 4; j++) {
      const a = strips[i - 1], b = strips[i], geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute([a[j], b[j], a[j + 1], b[j], b[j + 1], a[j + 1]].flat(), 3));
      geo.computeVertexNormals();
      const palettes = [['#525b55', '#586661', '#516063', '#7b8276'], ['#616d71', '#768081', '#717a80', '#899391'], ['#88939b', '#999fa1', '#a8adb0', '#c4c6b9']];
      parts.push(shape(geo, new Color(palettes[layer][j]).multiplyScalar(0.91 + random(i + j) * 0.15), STONE));
    }
    if (layer > 0) continue;
    for (let i = 0; i < 90; i++) {
      const n = Math.floor(random(i * 7 + side) * 38), f = random(i + 13);
      const a = strips[n][0], b = strips[n + 1][0], radius = 0.5 + random(i + 176) * 1.7;
      const x = a[0] + (b[0] - a[0]) * f - side * random(i + 17) * 3, z = a[2] + 5 * f;
      parts.push(shape(new IcosahedronGeometry(1, 0), i % 4 ? '#586461' : '#78826b', STONE,
        { at: [x, -1.4, z], size: [radius * 1.5, radius, radius * 1.3], turn: [0.2, i, 0.16] }));
    }
    for (let i = 0; i < 150; i++) {
      const n = Math.floor(random(i * 3 + side) * 38), f = random(i + 307), a = strips[n][1], b = strips[n + 1][1];
      const h = 1.7 + 4 * random(i + 90), x = a[0] + (b[0] - a[0]) * f, z = a[2] + 5 * f;
      parts.push(shape(tube(0.08, 0.14, h * 0.65, 5), '#524537', WOOD_Z, { at: [x, h * 0.24 - 0.4, z] }));
      for (let k = 0; k < 3; k++) parts.push(shape(tube(0.015, h * (0.22 - k * 0.044), h * 0.49, 6),
        ['#283e38', '#334b40', '#425745'][k], LEAF, { at: [x, h * (0.37 + 0.19 * k), z], turn: [0, i, 0] }));
      for (let k = 0; k < 4; k++) {
        const a = i * 2.4 + k * 1.65, r = (0.09 + 0.045 * random(i + k)) * h;
        parts.push(shape(tube(0.015, h * 0.115, h * (0.25 + 0.2 * random(k + i)), 5), '#354d40', LEAF,
          { at: [x + Math.sin(a) * r, h * (0.27 + 0.083 * k), z + Math.cos(a) * r], turn: [0.1, a, 0.13] }));
      }
    }
  }
  return solid(parts, surface);
}
function landing() {
  const p: BufferGeometry[] = [];
  // A red net shed over a pier, with a lifering on the weather wall and lit windows.
  for (const x of [-2.4, 0, 2.4]) for (const z of [-1.65, 1.65]) p.push(shape(tube(0.14, 0.19, 3.2), '#493c33', WOOD_Z, { at: [x, -1.06, z] }));
  p.push(shape(box(6.5, 0.25, 4.1), '#755d48', WOOD_X, { at: [0, 0.43, 0] }));
  for (let i = 0; i < 17; i++) p.push(shape(box(0.246, 2.2, 2.5), i % 3 ? '#924d3f' : '#8b493b', WOOD_Z, { at: [(i - 8) * 0.25, 1.65, -0.3] }));
  for (const s of [-1, 1]) p.push(shape(box(4.8, 0.17, 1.92), '#405453', IRON, { at: [0, 3.05, -0.3 + s * 0.83], turn: [s * 0.42, 0, 0] }));
  p.push(shape(box(0.83, 1.63, 0.08), '#395252', WOOD_Z, { at: [-0.53, 1.36, 0.99] }));
  for (const x of [0.39, 0.69, 0.99]) for (const y of [1.68, 2.02]) p.push(shape(box(0.26, 0.3, 0.04), '#ffd999', GLOW, { at: [x, y, 1] }));
  p.push(...lifering(0.3, [-1.48, 1.91, 1.04]));
  // A small hoist at the pier end with a seine drying between the posts.
  for (const x of [2.6, 6.1]) {
    p.push(shape(tube(0.11, 0.18, 5.5), '#685342', WOOD_Z, { at: [x, 0.42, 1.4] }));
    p.push(shape(tube(0.15, 0.19, 2.8), '#665242', WOOD_Z, { at: [x, -0.8, -0.1] }));
  }
  for (let i = 0; i < 11; i++) p.push(shape(box(0.37, 0.15, 1.85), '#8a7659', WOOD_X, { at: [2.5 + 0.38 * i, 0.37, 0.65] }));
  for (let i = 0; i <= 13; i++) {
    const f = i / 13, sag = Math.sin(Math.PI * f);
    p.push(shape(box(0.039, 1.26, 0.037), '#77644b', WORN, { at: [2.6 + f * 3.5, 2.08 - sag * 0.34, 1.42] }));
    if (i % 2 === 0) p.push(shape(tube(0.062, 0.082, 0.16, 7), '#bb7751', WORN, { at: [2.6 + f * 3.5, 2.71 - sag * 0.34, 1.42] }));
    if (i === 13) continue;
    for (let j = 0; j < 6; j++) p.push(shape(box(0.28, 0.031, 0.03), '#79674d', WORN,
      { at: [2.73 + f * 3.5, 2.66 - j * 0.22 - sag * 0.34, 1.42], turn: [0, 0, -0.28 * Math.cos(Math.PI * f)] }));
  }
  const shed = solid(p, surface); shed.position.set(-13.5, -0.28, -12.7); shed.rotation.y = 0.63;
  return shed;
}
function sea() {
  const mat = new ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 spot; void main(){vec4 w=modelMatrix*vec4(position,1.);spot=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `
      uniform float time; varying vec3 spot;
      void main(){
        vec2 p=spot.xz; float t=time;
        vec2 swell=vec2(sin(p.y*.37+p.x*.19+t*.65),cos(p.x*.36-p.y*.22-t*.49));
        vec2 q=p+swell*.93;
        q.y+=.11*sin(p.x*3.7+t)+.19*sin(p.x*1.1-p.y*1.3-t*.4);
        float wave=sin(q.y*2.4+q.x*.65+t*1.2)+.62*sin(q.x*1.21-q.y*3.1-t*.75);
        float fine=sin(8.1*q.y+2.2*q.x+t*2.8)*sin(q.x*2.4-q.y);
        float ripple=smoothstep(.86,1.59,wave+.27*fine)*(1.-smoothstep(.12,1.4,fwidth(wave)));
        float grain=.5+.5*sin(q.y*12.+3.*swell.x+t)*cos(q.x*2.6+q.y*1.6);
        vec3 eye=normalize(spot-cameraPosition); float haze=1.-exp(-length(p)*.014);
        float path=exp(-pow((eye.x+.24*eye.z)*4.6+swell.x*.32,2.))*smoothstep(.0,.85,-eye.z);
        vec3 c=mix(vec3(.031,.116,.129),vec3(.22,.35,.34),haze);
        c+=swell.x*.011+ripple*(vec3(.033,.061,.059)+path*vec3(1.9,.87,.25)*(.32+.68*grain));
        c+=path*vec3(.15,.068,.022)*(.35+.65*grain);
        c=mix(c,vec3(.65,.65,.55),pow(haze,3.));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new Mesh(new PlaneGeometry(330, 330), mat); water.rotation.x = -half;
  return water;
}
function rig() {
  const pole = solid([
    shape(tube(0.09, 0.17, 3.8), '#715039', WOOD_Z, { at: [0, 1.9, 0] }),
    shape(box(1.36, 0.13, 0.16), '#8b6344', WOOD_X, { at: [0.38, 3.52, 0] }),
    shape(box(0.09, 0.8, 0.09), '#73503b', WOOD_Z, { at: [0.3, 3.21, 0], turn: [0, 0, -0.72] }),
    ...[0.24, 0.32, 3.42, 3.5, 3.58].map(y => shape(tube(0.156, 0.156, 0.055), '#c4a579', WORN, { at: [0, y, 0] })),
  ], surface);
  pole.position.set(-4.15, 0, -3.6);
  const lantern = solid([
    shape(tube(0.022, 0.022, 0.64), '#a58761', WORN, { at: [0, -0.32, 0] }),
    shape(tube(0.19, 0.24, 0.31, 6), '#ffca67', GLOW, { at: [0, -0.82, 0] }),
    shape(tube(0.095, 0.265, 0.13, 6), '#454b4a', IRON, { at: [0, -0.62, 0] }),
    shape(tube(0.25, 0.19, 0.1, 6), '#5b5042', IRON, { at: [0, -1.02, 0] }),
    ...Array.from({ length: 6 }, (_, k) => shape(box(0.027, 0.37, 0.027), '#554736', IRON,
      { at: [0.21 * Math.sin(k * Math.PI / 3), -0.82, 0.21 * Math.cos(k * Math.PI / 3)] })),
  ], surface);
  lantern.position.set(0.94, 3.5, 0);
  const light = new PointLight('#ffaa40', 9, 6);
  light.position.y = -0.88; lantern.add(light); pole.add(lantern);
  return { pole, lantern };
}
function visitors() {
  const log = solid([shape(tube(0.4, 0.32, 4, 10), '#715238', WOOD_Z, { turn: [half, 0, 0] }),
    shape(tube(0.1, 0.17, 0.7, 6), '#876446', WOOD_Z, { at: [0.1, 0.3, 0.7], turn: [0.3, 0, -0.4] })], surface);
  const fish = solid([
    shape(new IcosahedronGeometry(1, 1), '#528884', IRON, { size: [0.94, 0.37, 0.29] }),
    shape(new IcosahedronGeometry(1), '#416c70', IRON, { at: [-0.96, 0, 0], size: [0.28, 0.47, 0.12] }),
    shape(tube(0, 0.21, 0.36, 3), '#436f70', WORN, { at: [-0.09, 0.35, 0] }),
    ...[-1, 1].map(k => shape(new IcosahedronGeometry(0.076), '#202d2c', IRON, { at: [0.66, 0.1, k * 0.19] })),
  ], surface);
  const gulls = Array.from({ length: 5 }, () => solid([
    shape(new IcosahedronGeometry(1, 1), '#ece3cf', WORN, { size: [0.17, 0.15, 0.31] }),
    shape(new IcosahedronGeometry(0.13, 1), '#fff1da', WORN, { at: [0, 0.17, 0.17] }),
    shape(tube(0, 0.055, 0.18, 4), '#e8ab57', WORN, { at: [0, 0.16, 0.33], turn: [half, 0, 0] }),
    ...[-1, 1].map(k => shape(new IcosahedronGeometry(1), '#999a95', WORN,
      { at: [k * 0.28, 0.09, 0], size: [0.34, 0.055, 0.13], turn: [0, k * 0.23, k * 0.22] })),
  ], surface));
  const planks = Array.from({ length: 6 }, (_, i) => solid([
    shape(box(1.45, 0.21, 1.18), i % 2 ? '#987456' : '#a78361', WOOD_X),
  ], surface));
  return { log, fish, gulls, planks };
}
export function fjord(scene: LitScene) {
  const platform = raft(), water = sea(), cargo = [cask(), cask(), cask()];
  const cliffs = mountains(); cliffs.castShadow = false;
  // Water and deck form the playing surface. Only loose cargo should fade in front of the camera.
  const playingSurface = new Group();
  const { pole, lantern } = rig(), { log, fish, gulls, planks } = visitors();
  platform.add(pole);
  playingSurface.add(water, platform, log, fish, ...gulls, ...planks);
  for (const visitor of [log, fish, ...gulls, ...planks]) visitor.visible = false;
  scene.add(playingSurface, cliffs, landing(), ...cargo);
  platform.matrixAutoUpdate = false;
  const foam = Array.from({ length: 11 }, () => {
    const ring = new Mesh(new RingGeometry(0.85, 1, 32), new MeshBasicMaterial({ color: '#c4dfd8', transparent: true, depthWrite: false }));
    ring.rotation.x = -half; ring.visible = false;
    scene.add(ring);
    return { ring, wet: false, at: -2 };
  });
  const drops = solid(Array.from({ length: 18 }, (_, i) => {
    const angle = i * 2.39996, r = 0.4 + random(i) * 0.5;
    return shape(new IcosahedronGeometry(1, 0), '#b5ddd9', GLOW,
      { at: [r * Math.sin(angle), 0.25 + random(i + 21) * 0.65, r * Math.cos(angle)], size: [0.07, 0.16, 0.07] });
  }), surface);
  const spray = foam.map(() => { const burst = drops.clone(); burst.visible = false; scene.add(burst); return burst; });
  let hx = 0, hz = 0, lastRound = 0;
  return (w: Voyage, dt: number, seconds: number) => {
    const s = w.state, blend = 1 - Math.exp(-dt * 20);
    if (s.round !== lastRound) { hx = s.heelX; hz = s.heelZ; }
    const splash = (seat: number, wet: boolean, x: number, z: number) => {
      const f = foam[seat];
      if (s.round !== lastRound) { f.wet = false; f.at = -2; }
      if (wet && !f.wet) { f.at = seconds; f.ring.position.set(x, 0, z); }
      f.wet = wet;
      const age = seconds - f.at;
      f.ring.visible = wet && age < 0.9;
      const burst = spray[seat];
      burst.visible = f.ring.visible && age < 0.55;
      if (burst.visible) {
        burst.position.set(x, waterline(w) + 0.02, z);
        burst.scale.set(0.2 + age * 3, Math.max(0.01, 14 * age - 25 * age * age), 0.2 + age * 3);
      }
      if (f.ring.visible) {
        f.ring.position.y = waterline(w) + 0.025;
        f.ring.scale.setScalar(0.24 + age * 3);
        f.ring.material.opacity = 0.8 * (1 - age / 0.9);
      }
    };
    w.players.forEach(p => splash(p.id, s.wet[p.id], p.x, p.z));
    hx += (s.heelX - hx) * blend; hz += (s.heelZ - hz) * blend;
    const width = beam(w) / BEAM;
    const age = w.clock - s.surpriseAt;
    log.visible = s.surprise === 0 && age < 5;
    log.position.set(-5.55 - age * 0.6, waterline(w) + 0.07, -0.4 + age * 0.5);
    log.rotation.set(0, 0.13 + age * 0.19, age * 0.5);
    fish.visible = s.surprise === 1 && age < 1;
    fish.position.set(-8 + age * 16, waterline(w) + 3.5 * Math.sin(age * Math.PI), 0);
    fish.rotation.z = Math.atan(0.69 * Math.cos(age * Math.PI));
    gulls.forEach((bird, i) => {
      bird.visible = s.surprise === 2;
      const flight = Math.max(0, 1 - age), x = -4.1 + i % 2 * 0.57 - flight * (5 + i), z = -1 + i * 0.95;
      bird.position.set(x, -hx * x - hz * z + 0.21 + flight * (3.2 + i * 0.6), z);
      bird.rotation.set(0, i * 1.7, flight * 0.25 * Math.sin(age * 13 + i));
    });
    planks.forEach((plank, i) => {
      plank.visible = s.surprise === 3;
      plank.position.set((i % 2 ? 1 : -1) * (4.8 + Math.min(8, age) * 0.35), waterline(w) + 0.08, -3.5 + i * 1.35);
      plank.rotation.set(0.1 * Math.cos(seconds + i), i + age * 0.13, 0.1 * Math.sin(seconds + i));
    });
    lantern.rotation.set(-hz + s.rateZ * 0.45, 0, hx - s.rateX * 0.45);
    platform.matrix.set(width, 0, 0, 0, -hx * width, 1, -hz, 0, 0, 0, 1, 0, 0, 0, 0, 1);
    platform.matrixWorldNeedsUpdate = true;
    water.position.y = waterline(w); water.material.uniforms.time.value = seconds;
    s.barrels.forEach((b, i) => {
      const item = cargo[i];
      splash(8 + i, b.away, b.x, b.z);
      item.visible = !b.away;
      item.position.set(b.x, -hx * b.x - hz * b.z + 0.505, b.z);
      item.rotation.set(b.roll, i * 1.1, -hx);
    });
    lastRound = s.round;
  };
}

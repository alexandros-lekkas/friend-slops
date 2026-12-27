import * as T from 'three';
import { barrel, ball, box, crate, join, rand, shape, solid, surface, tube, type Vec3 } from '../../render/kit';
import { Fires } from '../../render/effects';
import type { LitScene, Mood } from '../../render/light';
import { BRICKS, GLOW, PLANKS, SHINGLES, SNOW, STONE, TRUNK, WOOD_X } from '../../render/patterns';
import { COAT, pack } from './props';
import { fadeTo } from '../../render/makeway';
import { FIRE, POND, PONDS } from './rules';

export const blueHour: Mood = {
  sun: ['#b9ccff', 1.7], direction: [-19, 17, 20],
  sky: ['#a6c1fb', '#7d7390', 1.12], zenith: false, fog: ['#8794c4', 0.017],
  exposure: 1.2, saturation: 1.12, contrast: 1.08, glow: 0.9, bloom: 0.7, air: 0.012,
  lamps: [7.5, 1.6, 5],
};

const snow = '#e7f3ff', wood = '#705043', shadow = '#263c53';
const tint = new T.Color();
const groundLevel = (x: number, z: number) => {
  const bank = Math.max(Math.abs(x) - 9.9, Math.abs(z) - 14.1, 0);
  const wave = 0.38 + 0.23 * Math.sin(z * 0.6 + x * 0.4) + 0.24 * Math.cos(x * 0.8 - z * 0.28);
  return Math.min(3.6, bank * 0.16) * (0.45 + wave) - 0.028;
};

function terrain() {
  // Fine underfoot and coarse far away.
  const flat = new T.PlaneGeometry(2, 2, 116, 116).rotateX(-Math.PI / 2), at = flat.attributes.position;
  const far = (u: number) => 62 * (0.3 * u + 0.7 * u ** 3);
  for (let i = 0; i < at.count; i++) {
    const x = far(at.getX(i)), z = far(at.getZ(i));
    at.setXYZ(i, x, groundLevel(x, z), z);
  }
  flat.computeVertexNormals();
  const geo = shape(flat, '#ffffff', SNOW), color = geo.attributes.color, place = geo.attributes.position;
  const fresh = new T.Color('#dbe7f8'), packed = new T.Color('#9fb6d6'), wet = new T.Color('#5d5560');
  for (let i = 0; i < place.count; i++) {
    const x = place.getX(i), z = place.getZ(i), r = Math.hypot(x - FIRE.x, z - FIRE.z);
    const drift = Math.sin(x * 0.67 + Math.cos(z * 0.9)) * Math.cos(z * 0.52 + Math.sin(x * 0.83));
    const blown = Math.sin(x * 1.8 + z * 0.88 + Math.sin(z * 0.45) * 2) * 0.5 + 0.5;
    // Trodden from snowman to snowman and round the fire. Melted right beside it.
    const lane = Math.max(1 - Math.abs(Math.abs(x) - 2.6 * Math.cos(z * 0.13)) / 1.9, 1 - Math.abs(r - 3) / 1.4, 0) * (Math.abs(z) < 13.5 ? 1 : 0);
    const melted = T.MathUtils.smoothstep(2.5 + drift * 0.35 - r, 0, 0.8);
    tint.copy(fresh).lerp(packed, Math.min(1, lane * 0.7 + (0.5 - drift * 0.5) * 0.25)).multiplyScalar(0.93 + blown * 0.07).lerp(wet, melted * 0.85);
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const ground = new T.Mesh(geo, surface);
  ground.receiveShadow = true;
  return ground;
}

/** Ice one can see the sky in, with the snow swept to its edge. */
function ponds() {
  const ice: T.BufferGeometry[] = [], rim: Part[] = [];
  const deep = new T.Color('#6fb3e0'), pale = new T.Color('#e6f6ff');
  for (const [n, { x, z }] of PONDS.entries()) {
    const geo = new T.RingGeometry(0.001, 1, 56, 14).rotateX(-Math.PI / 2), at = geo.attributes.position, colors: number[] = [];
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i), v = at.getZ(i), r = Math.hypot(u, v), a = Math.atan2(v, u);
      const edge = 1 + 0.05 * Math.sin(a * 3 + n) + 0.03 * Math.sin(a * 7);
      const scratch = Math.max(0, Math.sin(u * 19 + v * 7 + 3 * Math.sin(v * 5)) - 0.8) * 5;
      tint.copy(deep).lerp(pale, Math.min(1, r ** 4 * 0.85 + scratch * 0.5));
      colors.push(tint.r, tint.g, tint.b);
      at.setXYZ(i, x + u * POND[0] * edge, 0.022, z + v * POND[1] * edge);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    ice.push(geo);
    for (let i = 0; i < 34; i++) {
      const a = i / 34 * Math.PI * 2, s = 0.12 + rand(i + n * 50) * 0.17;
      rim.push(shape(pack(s, 11, 0.05), '#dfebfa', SNOW, { at: [x + Math.cos(a) * POND[0] * 1.06, 0.01, z + Math.sin(a) * POND[1] * 1.05], size: [1.3, 0.42, 1.3] }));
    }
    // Reeds that froze where they stood, on the side nobody runs along.
    const out = Math.sign(x);
    for (let i = 0; i < 16; i++) {
      const h = 0.55 + rand(i * 3 + n) * 0.6, a = (rand(i * 5 + n) - 0.5) * 1.5, px = x + out * Math.cos(a) * POND[0] * (1.1 + rand(i) * 0.12), pz = z + Math.sin(a) * POND[1] * 1.1;
      if (Math.abs(px) > 10) continue;
      rim.push(shape(tube(0.012, 0.022, h, 5), '#8a7a62', 1, { at: [px, h / 2, pz], turn: [rand(i) * 0.3 - 0.15, 0, rand(i + 9) * 0.3 - 0.15] }));
      if (i % 2) rim.push(shape(tube(0.04, 0.04, 0.17, 6), '#6b4a3b', 1, { at: [px, h, pz] }), shape(pack(0.05, 6), snow, 1, { at: [px, h + 0.1, pz], size: [1, 0.6, 1] }));
    }
  }
  const sheet = new T.Mesh(join(ice), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.12 }));
  sheet.receiveShadow = true;
  const edge = solid(rim, surface);
  edge.castShadow = false;
  return [sheet, edge];
}

function bonfire() {
  const parts: Part[] = [];
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2, s = 0.2 + rand(i + 70) * 0.09;
    parts.push(shape(pack(s, 8, 0.12), i % 3 ? '#6d7284' : '#565b6e', STONE, { at: [Math.cos(a) * 0.98, 0.07, Math.sin(a) * 0.98], size: [1.15, 0.8, 1] }));
    if (i % 2) parts.push(shape(pack(s * 0.75, 7), snow, SNOW, { at: [Math.cos(a) * 1.03, 0.07 + s * 0.66, Math.sin(a) * 1.03], size: [1.15, 0.4, 1] }));
  }
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.3;
    parts.push(shape(tube(0.075, 0.11, 1.35, 7), i % 2 ? '#6a4636' : '#4d3630', TRUNK, { at: [Math.cos(a) * 0.36, 0.5, Math.sin(a) * 0.36], turn: [Math.sin(a) * -0.56, 0, Math.cos(a) * 0.56] }));
  }
  parts.push(shape(pack(0.55, 9, 0.1), '#ff7a2a', GLOW, { at: [0, 0.02, 0], size: [1, 0.24, 1] }));
  const logs = solid(parts, surface), fires = new Fires([{ x: 0, y: 0.16, z: 0, size: 1.32 }]);
  const pit = new T.Group().add(logs, fires.mesh);
  pit.position.set(FIRE.x, 0, FIRE.z);
  // The flames stand where their spots are, not where the group is.
  const flames = fires.mesh.geometry.getAttribute('spot') as T.BufferAttribute, home = Array.from({ length: flames.count }, (_, i) => [flames.getX(i), flames.getZ(i)]);
  return {
    time: fires.mesh.material.uniforms.time, pit,
    /** The flames know their own places. */
    move(x: number, z: number) {
      if (pit.position.x === x && pit.position.z === z) return;
      pit.position.set(x, 0, z);
      home.forEach(([left, back], i) => flames.setXYZ(i, left + x, flames.getY(i), back + z));
      flames.needsUpdate = true;
    },
  };
}

type Part = ReturnType<typeof shape>;
function cabin(cladding: string, trim: string) {
  const triangle = new T.Shape();
  triangle.moveTo(-2.17, 0);
  triangle.lineTo(2.17, 0);
  triangle.lineTo(0, 1.55);
  triangle.closePath();
  const gable = new T.ExtrudeGeometry(triangle, { depth: 3.55, bevelEnabled: false }).translate(0, 0, -1.775);
  const oak: Part[] = [
    shape(box(4.46, 0.48, 3.65), '#576175', STONE, { at: [0, 0.15, 0] }),
    shape(box(4.34, 2.42, 3.55), cladding, PLANKS, { at: [0, 1.44, 0] }),
    shape(box(4.68, 0.17, 0.21), trim, WOOD_X, { at: [0, 2.61, 1.82] }),
    shape(gable, trim, PLANKS, { at: [0, 2.63, 0] }),
    shape(box(0.73, 1.46, 0.77), '#695763', BRICKS, { at: [1.33, 3.54, -0.85] }),
    shape(box(0.91, 0.18, 0.91), '#473d4a', STONE, { at: [1.33, 4.3, -0.85] }),
    shape(pack(0.48, 10), snow, 1, { at: [1.33, 4.42, -0.85], size: [1, 0.32, 1] }),
    shape(box(0.87, 1.69, 0.17), '#344957', PLANKS, { at: [0, 1.13, 1.81] }),
    shape(box(1.15, 0.23, 0.61), '#9399a5', STONE, { at: [0, 0.24, 2] }),
  ];
  for (const s of [-1, 1]) {
    const turn: Vec3 = [0, 0, -s * 0.62];
    oak.push(
      shape(box(3.02, 0.22, 4.3), shadow, SHINGLES, { at: [s * 1.19, 3.36, 0], turn }),
      shape(box(3.07, 0.21, 4.36), snow, 1, { at: [s * 1.26, 3.53, 0], turn }),
      shape(box(0.15, 2.4, 0.17), trim, WOOD_X, { at: [s * 2.12, 1.48, 1.82] }),
      shape(box(3.02, 0.16, 0.2), '#b59379', WOOD_X, { at: [s * 1.19, 3.28, 2.16], turn }),
    );
    for (let i = 0; i < 8; i++) {
      oak.push(shape(pack(0.23, 7), snow, 1, {
        at: [s * (2.43 + 0.06 * Math.cos(i * 9)), 2.69 - 0.07 * Math.sin(i * 6), -1.92 + i * 0.55],
        size: [1.05, 0.5, 1.58],
      }));
    }
  }

  function window(x: number, y: number, z: number, side = 0, scale = 1) {
    const at: Vec3 = [x, y, z], turn: Vec3 = [0, side * Math.PI / 2, 0];
    oak.push(shape(box(0.91, 1.02, 0.105), '#5c3d33', WOOD_X, { at, turn, size: scale }));
    for (const row of [-1, 1]) for (const col of [-1, 1]) {
      const h = col * 0.167 * scale;
      oak.push(shape(box(0.3, 0.38, 0.048), row === -1 ? '#ffb45f' : '#ffd299', GLOW, {
        at: [x + (side ? side * 0.075 : h), y + row * 0.208 * scale, z + (side ? -side * h : 0.075)], turn, size: scale,
      }));
    }
    oak.push(shape(box(1.08, 0.095, 0.24), snow, 1, { at: [x, y - 0.49 * scale, z], turn, size: scale }));
  }

  window(-1.24, 1.57, 1.795);
  window(1.24, 1.57, 1.795);
  window(-2.18, 1.64, 0.63, -1);
  window(2.18, 1.64, 0.63, 1);
  window(0, 3.06, 1.795, 0, 0.69);
  oak.push(shape(box(0.18, 0.26, 0.2), '#ffbe78', GLOW, { at: [0.57, 2.14, 1.84] }));
  return oak;
}

/** One skirt of a fir. It hangs in points, dark inside and white where the snow lies. */
function skirt(wide: number, high: number, seed: number, dark: T.Color, white: T.Color) {
  const points = 11, geo = new T.CylinderGeometry(0.02, 1, 1, points * 2, 3, true), at = geo.attributes.position, colors: number[] = [];
  for (let i = 0; i < at.count; i++) {
    const down = 0.5 - at.getY(i), side = i % (points * 2 + 1) % (points * 2), a = side / (points * 2) * Math.PI * 2, tip = side % 2;
    const reach = wide * (down ** 0.85) * (1 + down * ((tip ? 0.2 : -0.2) + (rand(seed + side) - 0.5) * 0.2));
    at.setXYZ(i, Math.sin(a) * reach, high * (0.5 - down) - down * down * (tip ? 0.26 : 0.02) * high, Math.cos(a) * reach);
    tint.copy(dark).lerp(white, down < 0.1 ? 0.75 : (down > 0.9 ? tip * 0.5 : tip * (0.5 + down * 0.6)) * (0.6 + rand(seed + side * 3) * 0.6));
    colors.push(tint.r, tint.g, tint.b, 1);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
  geo.deleteAttribute('uv');
  return geo.toNonIndexed();
}

function firs(scene: LitScene) {
  const near: T.BufferGeometry[] = [], far: T.BufferGeometry[] = [];
  let next = 977;
  const random = () => rand(next++);
  const greens = ['#17494a', '#1f5956', '#143d44'].map(c => new T.Color(c)), white = [new T.Color('#d3e3f7'), new T.Color('#9db4d6')];
  for (let i = 0; i < 128; i++) {
    const phase = i * 2.39996, close = i < 44, r = (close ? 15.6 : 24) + random() * (close ? 9 : 27);
    const x = Math.cos(phase) * r, z = Math.sin(phase) * r;
    if (Math.abs(x) < 12.6 && Math.abs(z) < 17.6 || Math.abs(x) > 9 && Math.abs(x) < 19 && Math.abs(z) < 10.4 || Math.abs(z) > 16 && Math.abs(z) < 23 && Math.abs(Math.abs(x) - 7) < 3.6) continue;
    const y = groundLevel(x, z), h = 3 + random() * 5.4, wide = h * (0.25 + random() * 0.07), parts = close ? near : far, rows = close ? 5 : 3;
    parts.push(shape(tube(0.07, 0.17, h * 0.4, 7), '#514a4e', TRUNK, { at: [x, y + h * 0.16, z] }));
    for (let k = 0; k < rows; k++) {
      const u = k / (rows - 1), high = h * (close ? 0.34 : 0.48);
      parts.push(skirt(wide * (1 - u * 0.7), high, i * 97 + k * 31, greens[(i + k) % 3], white[close ? 0 : 1])
        .rotateY(i + k * 1.7).translate(x + u * u * Math.sin(i) * 0.14, y + h * (0.3 + u * 0.56), z));
    }
  }
  const trees = solid(far, surface);
  trees.castShadow = false;
  scene.add(trees, solid(near, surface));
}

function ridge(x: number, z: number, height: number, width: number, seed: number) {
  let next = seed * 19;
  const random = () => rand(next++);
  const geometry = new T.CylinderGeometry(0.1, width, height, 19, 7, true).translate(x, height / 2 - 2, z);
  const position = geometry.attributes.position, colors: number[] = [];
  const strata = Array.from({ length: 19 }, () => [0.78 + random() * 0.44, 0.75 + random() * 0.36]);
  const rock = new T.Color('#455978'), ice = new T.Color('#b5c8df');
  for (let i = 0; i < position.count; i++) {
    const band = strata[i % 20 % 19], y = position.getY(i), peak = (y + 2) / height;
    position.setXYZ(i, x + (position.getX(i) - x) * band[0] + peak * peak * width * 0.26,
      y * (0.9 + (band[1] - 0.82) * Math.sin(peak * Math.PI)),
      z + (position.getZ(i) - z) * band[1]);
    const drift = Math.max(0, Math.min(1, (peak + (band[0] - 1) * 0.76 - 0.41) * 1.85));
    tint.copy(rock).lerp(ice, drift).multiplyScalar(band[1]);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  return geometry;
}

function mountains() {
  return new T.Mesh(join(Array.from({ length: 19 }, (_, i) => {
    const phase = i * 2.39996, radius = 41 + (i * 7 % 15);
    return ridge(radius * Math.cos(phase), radius * Math.sin(phase), 13 + (i * 13 % 21), 10 + i % 9, 19 + i);
  })), new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
}

function fences() {
  const parts: Part[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-12, -9, -6, -3, 0, 3, 6, 9, 12]) {
      const x = side * (10.15 + 0.12 * Math.sin(z));
      parts.push(
        shape(box(0.21, 0.87, 0.21), wood, WOOD_X, { at: [x, 0.44, z] }),
        shape(pack(0.154, 8), snow, 1, { at: [x, 0.9, z], size: [1, 0.47, 1] }),
        shape(pack(0.59, 10), '#d1e7f9', 1, { at: [x, 0.045, z], size: [0.64, 0.45, 1.56] }),
      );
      if (z % 6 === 0) {
        parts.push(
          shape(box(0.24, 0.3, 0.24), '#ffc27a', GLOW, { at: [x, 1.13, z] }),
          shape(tube(0.05, 0.24, 0.13, 4), '#3b4457', 1, { at: [x, 1.34, z], turn: [0, Math.PI / 4, 0] }),
          shape(pack(0.13, 7), snow, 1, { at: [x, 1.4, z], size: [1.1, 0.5, 1.1] }),
        );
      }
      if (z === 12) continue;
      for (const h of [0.38, 0.69]) {
        parts.push(shape(box(0.13, 0.11, 3.03), '#5d4750', WOOD_X, { at: [x, h, z + 1.5] }));
      }
      parts.push(shape(box(0.13, 0.043, 3.05), '#d2e5f7', 1, { at: [x, 0.765, z + 1.5] }));
    }
  }
  return solid(parts, surface);
}

/** One by one, so that each can fade when it stands before the camera. */
function wayposts() {
  const all: T.Object3D[] = [];
  for (const end of [-1, 1]) {
    const color = COAT[end > 0 ? 0 : 1];
    for (const side of [-1, 1]) {
      const x = side * 3.6, z = end * 11.7;
      all.push(solid([
        shape(box(0.16, 2.95, 0.18), '#6e5550', WOOD_X, { at: [x, 1.47, z] }),
        shape(box(0.83, 0.48, 0.13), color, PLANKS, { at: [x, 2.32, z] }),
        shape(box(0.92, 0.07, 0.22), snow, 1, { at: [x, 2.61, z] }),
        shape(box(0.27, 0.34, 0.24), '#ffca8c', GLOW, { at: [x, 1.77, z] }),
        shape(tube(0.17, 0.29, 0.08, 4), '#425261', 1, { at: [x, 1.98, z], turn: [0, Math.PI / 4, 0] }),
      ], surface));
    }
    all.push(solid(Array.from({ length: 19 }, (_, i) => {
      const x = (i - 9) * 0.4;
      return shape(ball(0.055, 8), i % 3 ? '#ffc998' : '#ffe3b1', GLOW, { at: [x, 2.5 + x * x * 0.036, end * 11.7] });
    }), surface));
  }
  return all;
}

/** Dusk behind the ridge, the first stars and the northern lights. */
function heavens() {
  const material = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 way; void main() { way = normalize(position); gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      varying vec3 way; uniform float time;
      float dot3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(way); float up = max(0.0, d.y);
        vec3 c = mix(vec3(0.27, 0.29, 0.56), vec3(0.045, 0.075, 0.26), smoothstep(0.0, 0.62, up));
        c += vec3(0.42, 0.13, 0.16) * exp(-up * 9.0) * (0.55 + 0.45 * d.x);
        vec3 g = floor(d * 130.0); float star = dot3(g);
        c += vec3(0.9, 0.95, 1.0) * smoothstep(0.9965, 1.0, star) * smoothstep(0.45, 0.1, length(fract(d * 130.0) - 0.5)) * (0.7 + 0.3 * sin(time * 2.0 + star * 900.0)) * smoothstep(0.12, 0.4, up);
        // Curtains of light: a wavy foot, and rays that rise from it and fade.
        float a = atan(d.x, d.z);
        for (int i = 0; i < 2; i++) {
          float n = float(i), foot = 0.3 + n * 0.16 + 0.07 * sin(a * 3.0 + time * 0.11 + n * 2.0) + 0.035 * sin(a * 8.0 - time * 0.17);
          float h = up - foot, ray = 0.62 + 0.38 * sin(a * 46.0 + 5.0 * sin(a * 7.0 + time * 0.2) + n);
          float veil = smoothstep(0.0, 0.025, h) * exp(-h * (6.5 + n * 2.0)) * ray * (0.55 + 0.45 * sin(a * 2.0 + time * 0.13 + n * 2.6));
          c += mix(vec3(0.1, 0.72, 0.5), vec3(0.42, 0.22, 0.72), smoothstep(0.02, 0.3, h)) * veil * (0.5 - n * 0.18);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(150, 32, 20), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return { dome, time: material.uniforms.time };
}

/** What people left outside their doors. */
function clutter() {
  const parts: Part[] = [];
  const put = (part: T.BufferGeometry, x: number, z: number, yaw = 0, size = 1) => parts.push(part.clone().scale(size, size, size).rotateY(yaw).translate(x, groundLevel(x, z), z));
  const topped = (x: number, z: number, y: number, r: number) => parts.push(shape(pack(r, 9, 0.07), snow, SNOW, { at: [x, groundLevel(x, z) + y, z], size: [1, 0.36, 1] }));
  for (const [x, z, turn] of [[-11.4, -8.3, 0.3], [11.3, 8.5, 2], [11.5, -3.9, 1], [-11.5, 3.6, 2.6]]) {
    put(barrel(), x, z, turn); topped(x, z, 1.0, 0.36);
    put(crate(0.8), x + 0.1, z + 1.1, turn * 1.3); topped(x + 0.1, z + 1.1, 0.8, 0.42);
  }
  // A sledge for each side, leaning on the fence.
  for (const [i, end] of [1, -1].entries()) {
    const x = 9.9 * end, z = 10.4 * end, g: Part[] = [];
    for (const s of [-1, 1]) {
      g.push(shape(box(0.06, 0.07, 1.5), COAT[i], WOOD_X, { at: [s * 0.24, 0, 0] }), shape(new T.TorusGeometry(0.17, 0.034, 6, 9, Math.PI * 0.8).rotateY(Math.PI / 2), COAT[i], WOOD_X, { at: [s * 0.24, 0.17, 0.75], turn: [0.6, 0, 0] }));
      for (const t of [-0.45, 0.1, 0.5]) g.push(shape(box(0.05, 0.2, 0.06), '#6e4a37', WOOD_X, { at: [s * 0.24, 0.12, t] }));
    }
    for (const t of [-0.19, 0, 0.19]) g.push(shape(box(0.16, 0.045, 1.3), '#b98552', WOOD_X, { at: [t, 0.23, 0] }));
    parts.push(join(g).rotateX(-1.18).rotateY(end * Math.PI / 2).translate(x - end * 0.35, 0.72, z));
  }
  return solid(parts, surface);
}

export const chimneys: [number, number, number][] = [];

/** Returns what moves in it. */
export function village(scene: LitScene) {
  const fire = bonfire(), sky = heavens(), posts = wayposts();
  posts.forEach((post, i) => { post.userData.near = i >= posts.length / 2; });
  scene.add(terrain(), fences(), ...posts, mountains(), clutter(), ...ponds(), fire.pit, sky.dome);
  firs(scene);
  const homes = [
    [-14.5, -5.8, 0.99, 1.08], [14.0, -6.7, -0.98, 1.13],
    [-14.7, 5.8, 1.9, 1.17], [14.5, 6.4, -1.99, 1.03],
    [-6.8, -18.9, 0.1, 1.18], [7.1, -20.4, -0.31, 1.14],
    [-7.2, 19.6, 2.95, 1.15], [6.3, 19.1, -2.91, 1.19],
  ];
  const siding = ['#8e4a41', '#93694f', '#4f7480', '#7c6354'];
  chimneys.length = 0;
  // Two and two, as they are seen.
  for (let k = 0; k < 8; k += 2) {
    scene.add(solid([k, k + 1].map(i => {
      const [x, z, yaw, size] = homes[i], turn = new T.Matrix4().compose(new T.Vector3(x, groundLevel(x, z), z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw), new T.Vector3(size, size, size));
      chimneys.push(new T.Vector3(1.33, 4.6, -0.85).applyMatrix4(turn).toArray());
      return join(cabin(siding[i % 4], i % 2 ? '#4c464d' : '#5e4144')).applyMatrix4(turn);
    }), surface));
  }
  for (const [i, lamp] of scene.lights.entries()) {
    const [x, y, z] = [[-3.6, 1.68, 11.7], [3.6, 1.68, 11.7], [-3.6, 1.68, -11.7], [3.6, 1.68, -11.7], [FIRE.x, 1.35, FIRE.z]][i];
    lamp.position.set(x, y, z);
    lamp.intensity = 20;
  }
  const blaze = scene.lights[4];
  blaze.distance = 15;
  blaze.color.set('#ff9a4a');
  // In the lobby and for the results people stand where the fire burns in play. It moves back, into a gap between them.
  // What can stand before the camera is seen through once, so that its shaders are there. See field.ts.
  const fading = [...posts, fire.pit];
  return (seconds: number, stage: boolean, count: number) => {
    for (const thing of fading.splice(0)) fadeTo(thing, 0.96, 1);
    const x = stage ? count === 1 ? 1.45 : count % 2 * 0.72 : FIRE.x, z = stage ? -2.7 : FIRE.z;
    fire.move(x, z);
    blaze.position.set(x, 1.35, z);
    // The camera stands far back for a long row.
    for (const post of posts) post.visible = !stage || !post.userData.near;
    fire.time.value = sky.time.value = seconds;
    blaze.intensity = 62 + 7 * Math.sin(seconds * 9.1) + 5 * Math.sin(seconds * 14.7 + 1);
  };
}

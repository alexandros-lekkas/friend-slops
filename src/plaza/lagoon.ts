/** A pair of sagging footbridges above the shallows. */
import * as THREE from 'three';
import { Clay } from '../render/clay';
import { rand } from '../render/kit';
import { LIVING, MOSSY, STONE, WOOD_X } from '../render/patterns';
import { PLAIN, WIND } from '../render/surface';
import { GRAINS } from '../render/thrift';
import { FALLS, BRIDGES, ROCKS, SEATS, TERRACES, bridgeHeight, inland, land } from './layout';

const wood = { color: '#785037', pattern: WOOD_X, rough: 0.02 };

/** Darken only the stone below the splash line, in the same mesh as the dry rock. */
export function wetFeet(mesh: THREE.Mesh) {
  const { position, color } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (Math.floor(color.getW(i)) !== STONE) continue;
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const spray = Math.max(0, 1 - Math.hypot(x + 11.85, z + 6.4) / 5.2);
    const wet = 1 - THREE.MathUtils.smoothstep(y, 0.28, 0.75 + 1.71 * spray + 0.11 * Math.sin(x * 5 + z));
    color.setXYZ(i, color.getX(i) * (1 - 0.91 * wet), color.getY(i) * (1 - 0.83 * wet), color.getZ(i) * (1 - 0.68 * wet));
  }
  return mesh;
}

export function crossings() {
  const c = new Clay(803);
  for (const { x, z, top, r } of ROCKS) {
    const h = top + 0.64;
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + z, width = r * (0.39 + 0.19 * Math.cos(x + j));
      const height = Math.min(0.74, top * 0.47) * (0.91 + 0.39 * Math.sin(a));
      c.blob([x + 1.07 * r * Math.cos(a), 0.04, z + 1.07 * r * Math.sin(a)], [width, height, width * 1.12],
        { color: '#565952', pattern: STONE, lump: 0.14, fine: 6 });
    }
    if (top > 1.9) {
      // Broken ledges, roots and moss break the waterline at the feet of the taller pillars.
      for (let j = 0; j < 8; j++) {
        const a = j * 2.4, k = r * 0.79, size = c.rand(0.47, 1) * r;
        const u = x + k * Math.cos(a), v = z + k * Math.sin(a);
        const y = top * c.rand(0.31, 0.75);
        c.blob([u, y * 0.3, v], [size, y * 0.77, size * 0.81], { color: '#6f7067', fine: 6, pattern: STONE, lump: 0.23 });
        c.blob([u, y, v], [size * 0.64, 0.21, size * 0.49], { color: '#606d39', fine: 5 });
      }
    }
    c.lathe([x, top, z], [[r * 1.33, -h], [r * 1.25, 0.23 - top], [r * 1.13, -0.48], [r, -0.15], [r * 0.8, -0.07], [0, -0.07]], 12, { color: '#6b6d65', pattern: STONE, wobble: 0.06 });
    c.lathe([x, top, z], [[r * 1.05, -0.29], [r, -0.05], [r * 0.71, 0], [0, 0]], 12, { color: x < -13 ? '#637235' : '#798039', pattern: MOSSY, wobble: 0.14 });
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + x;
      c.blob([x + r * Math.cos(a), top - 0.3 + 0.08 * Math.sin(a), z + r * Math.sin(a)], [0.39 + 0.11 * Math.sin(a), 0.24, 0.33 + 0.17 * Math.cos(a)], { fine: 5, color: '#65702f' });
    }
  }
  for (const [a, b] of BRIDGES) {
    const dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz), n = Math.round(long / 0.31);
    c.at([a.x, 0, a.z], Math.atan2(dx, dz), () => {
      for (let j = 0; j <= n; j++) {
        const t = j / n;
        c.box([0, bridgeHeight(a, b, t) - 0.075, long * t], [1.73 + c.rand(-0.15, 0.16), 0.14, 0.91 * long / n], { ...wood, turn: [0, c.rand(-0.019, 0.019), 0], bevel: 0.022 });
      }
      for (const side of [-0.84, 0.84]) {
        for (const t of [0, 1]) {
          const y = bridgeHeight(a, b, t);
          c.tube([[side, y - 0.41, long * t], [side, y + 1.1, long * t]], 0.1, { ...wood });
          for (let j = 0; j < 3; j++) c.lathe([side, y + 0.75 + j * 0.07, long * t], [[0.1, 0], [0.15, 0.035], [0.1, 0.07]], 7);
        }
        for (const h of [-0.1, 0.87]) c.rope([side, a.top + h, 0], [side, b.top + h, long], 0.36, 0.052);
        for (let i = 1; i < n; i += 2) {
          const z = i * long / n, y = bridgeHeight(a, b, i / n);
          c.tube([[side, y - 0.14, z], [side, y + 0.88, z]], 0.026);
        }
      }
    });
  }
  return wetFeet(c.mesh());
}

export function camp() {
  const c = new Clay(17);
  for (const row of TERRACES) {
    const { x, z, top, half } = row;
    const blocks = Math.ceil(half * 1.42), step = 2 * half / blocks;
    for (let j = 0; j < blocks; j++) {
      const centre = z - half + (j + 0.5) * step;
      c.box([x, top - 1.03, centre], [1.32, 1.58, step], { pattern: STONE, color: '#5e5147', rough: 0.056, bevel: 0.11, soft: true });
      c.box([x, top - 0.15, centre], [1.28, 0.31, step - 0.02], { pattern: STONE, color: '#95816a', rough: 0.025, bevel: 0.073, soft: true });
      c.moss([x - 0.65, top - 0.21, centre - 0.39], [x - 0.65, top - 0.18, centre + c.rand(0.1, 0.57)], 0.057);
    }
  }
  for (const start of [0, 4]) {
    const seats = SEATS.slice(start, start + 4);
    const line = seats.map(({ x, z }) => [x, land(x, z) + 0.1, z] as const);
    c.tube(line, 0.39, { pattern: LIVING, color: '#624334', sides: 12 });
    for (const end of [0, 3]) {
      const [x, y, z] = line[end];
      const [x1, , z1] = line[end === 0 ? 1 : 2];
      const u = (x - x1) * 0.64, v = (z - z1) * 0.64;
      c.tube([[x, y, z], [x + u, y + 0.12, z + v]], 0.38, { pattern: LIVING, color: '#68412d', sides: 12 });
      c.tube([[x, y, z], [x + u * 1.04, y + 0.12, z + v * 1.04]], 0.31, { ...wood, color: '#b98352', sides: 12 });
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = -17 + i * 0.98;
    const z = -8.13 - (i - 5) ** 2 * 0.061 + 0.38 * Math.sin(i * 2.4);
    // Separate blocks catch the spray below the cliff and interrupt the vertical wall.
    const toe = 0.52 + 0.44 * Math.sin(i * 2.4) ** 2;
    c.blob([x, 0.18, z + 0.61], [1.01, toe, 1.24], { color: '#525750', pattern: STONE, lump: 0.11, fine: 7 });
    const y = 4.56 - 0.44 * Math.cos(i * 1.4);
    c.blob([x, y / 2 - 0.54, z - 1.39], [1.41, y * 0.59, 1.94], { color: '#817b6e', pattern: STONE, lump: 0.067, fine: 11, turn: [0.09, i / 7, 0.17 * Math.sin(i * 5)] });
    c.blob([x, y - 0.24, z - 0.95], [1.25, 0.37, 1.45], { color: '#556e31' });
  }
  return wetFeet(c.mesh());
}

/** The cheaper render settings already have this noise field for the island. */
function grain() {
  const size = 32;
  const g = new THREE.Data3DTexture(Uint8Array.from({ length: size ** 3 }, (_, i) => rand(i) * 256), size, size, size);
  g.format = THREE.RedFormat;
  g.wrapS = g.wrapT = g.wrapR = THREE.RepeatWrapping;
  g.minFilter = g.magFilter = THREE.LinearFilter;
  g.needsUpdate = true;
  return g;
}
const water = { grains: { value: GRAINS.grains.value ?? grain() }, time: WIND };

export function falls() {
  const g = new THREE.PlaneGeometry(1, 1, 42, 18);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), t = 0.5 - p.getY(i);
    p.setXYZ(i, FALLS[0] + u * (2.65 + 0.87 * t), 4.76 + 0.077 * Math.cos(u * 24) * (1 - t) - 4.93 * t * t, -9.27 + t * 3.84 + Math.sin(u * 35) * 0.036);
  }
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: water, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform highp sampler3D grains;
      uniform float time;
      varying vec2 st;
      void main() {
        float t = 1. - st.y;
        vec3 p = vec3(st.x * 23.,t * 5. - time * 6.,time * 1.1);
        float n = texture(grains,p / 32.).r * .7 + texture(grains,p * 2.4 / 32.).r * .3;
        float foam = smoothstep(.83,1.02,t+n*.1);
        vec3 col = mix(vec3(.11,.31,.34),vec3(.99,.97,.86),smoothstep(.21,.89,n)+foam*.43);
        gl_FragColor=vec4(col, (.54+n*.49)*(1.-smoothstep(.36,.5,abs(st.x-.5))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

/** Patchy light reflected off ripples. Use the same noise field as the leaves and shore. */
export function lagoon() {
  const g = new THREE.PlaneGeometry(112, 112, PLAIN ? 34 : 49, PLAIN ? 34 : 49).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) depth[i] = -inland(p.getX(i), p.getZ(i));
  g.setAttribute('deep', new THREE.BufferAttribute(depth, 1));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...water, stones: { value: ROCKS.map(({ x, z, r }) => new THREE.Vector3(x, z, r)) } },
    vertexShader: `
      attribute float deep;
      varying vec3 shore;
      uniform float time;
      void main() {
        vec3 p = position;
        p.y = 0.058 + 0.023 * sin(p.x * 2.1 + p.z - time * 1.8) + 0.015 * sin(p.z * 2.1 + time);
        shore = vec3(p.x, p.z, deep + p.y * 3.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform highp sampler3D grains;
      varying vec3 shore;
      uniform float time;
      uniform vec3 stones[${ROCKS.length}];
      void main() {
        vec2 p = shore.xy;
        float rip = texture(grains, vec3(p * vec2(2.4,6.1) + time * vec2(-0.3,1.), 0.54*time) / 32.).r;
        float n = texture(grains, vec3(p * vec2(3.8,9.3) + vec2(time,rip), -0.32*time) / 32.).r;
        float edge = shore.z + 0.25 * sin(p.x * 2. + time) + 0.31 * (n - 0.4);
        vec3 water = mix(vec3(0.086,0.36,0.285), vec3(0.012,0.12,0.16), smoothstep(0.,9.,edge));
        water += vec3(.59,.79,.74) * (smoothstep(1.44,1.81,n + rip) + 0.085 * smoothstep(0.55,0.94,rip));
        // Sunlit sand shows through the shallows in a narrow, uneven band.
        water = mix(water, vec3(.12,.55,.44), .63 * (1. - smoothstep(.46,3.8,edge)));
        water = mix(water, vec3(.49,.45,.26), (1. - smoothstep(-.48,1.26,edge)) * (.57 + .27*n));
        water += vec3(.19,.21,.15) * (1.-smoothstep(.0,.103,abs(edge-.3))) * (.32+.6*rip);
        water += vec3(.77,.88,.91) * (1.-smoothstep(0.64,3.74,length((p-vec2(-11.85,-5.7))*vec2(.73,1.4)))) * (0.39+n);
        // Broken glints from reflected sky, confined to the shallows around the stones.
        if (p.x < -4.5 && p.x > -20. && abs(p.y + 3.) < 12.) {
          float bank = 10.;
          for (int i = 0; i < ${ROCKS.length}; i++) {
            bank = min(bank, distance(p, stones[i].xy) - 1.3 * stones[i].z);
          }
          float wave = sin(17.*bank - time*2.7 + n*3.);
          water *= .65 + .35*smoothstep(-.2,.46,bank);
          water += vec3(.23,.41,.38)*smoothstep(.76,.97,wave)*(1.-smoothstep(.05,.81,bank))*rip;
        }
        float haze = smoothstep(18.,48.,length(p)+n*3.+4.*sin(p.x*.66+p.y*.23));
        water = mix(water,vec3(.088,.201,.235),haze);
        gl_FragColor = vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

/** Individual drops catch the sun at the foot of the falls. */
export function spray() {
  const count = PLAIN ? 110 : 260;
  const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3);
  for (let i = 0; i < p.length; i++) p[i] = rand(i + 100);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const drops = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { time: WIND }, depthWrite: false, transparent: true,
    vertexShader: `
      uniform float time;
      varying float age;
      void main() {
        age = fract(position.x + time * (0.62 + 0.83 * position.z));
        vec3 p = vec3((position.y-.5)*(3.1+age), 4. * age*(1.-age)*position.z, .83*age + sin(position.x*63.)*.36);
        vec4 mv = modelViewMatrix * vec4(p,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((120.-78.*position.z)/-mv.z,1.,28.);
      }`,
    fragmentShader: `
      varying float age;
      void main() {
        float a = 1.-smoothstep(.07,.5,length(gl_PointCoord-.5));
        gl_FragColor = vec4(.96,.97,.94,a*(1.-age)*.73);
      }`,
  }));
  drops.position.set(FALLS[0], 0.09, FALLS[1]);
  return drops;
}

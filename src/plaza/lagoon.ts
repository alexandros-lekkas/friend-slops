/** A pair of sagging footbridges above the shallows. */
import * as THREE from 'three';
import { Clay } from '../render/clay';
import { LIVING, MOSSY, STONE, WOOD_X } from '../render/patterns';
import { WIND } from '../render/surface';
import { GRAINS } from '../render/thrift';
import { BRIDGES, ROCKS, SEATS, bridgeHeight, inland, land } from './layout';

const wood = { color: '#785037', pattern: WOOD_X, rough: 0.02 };

export function crossings() {
  const c = new Clay(803);
  for (const { x, z, top, r } of ROCKS) {
    const h = top + 0.64;
    c.lathe([x, top, z], [[r * 1.33, -h], [r * 1.12, -0.5], [r, -0.15], [r * 0.8, -0.07], [0, -0.07]], 12, { color: '#776f60', pattern: STONE, wobble: 0.06 });
    c.lathe([x, top, z], [[r * 1.04, -0.23], [r, -0.05], [r * 0.82, 0], [0, 0]], 12, { color: '#808139', pattern: MOSSY, wobble: 0.08 });
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4;
      c.blob([x + r * Math.cos(a), top - 0.23, z + r * Math.sin(a)], [0.35, 0.21, 0.29], { fine: 5, color: '#65702f' });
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
  return c.mesh();
}

export function camp() {
  const c = new Clay(17);
  for (const s of SEATS) {
    const y = land(s.x, s.z);
    c.lathe([s.x, y, s.z], [[0.61, -0.19], [0.48, 0.31], [0.5, 0.44], [0.44, 0.45]], 10, { pattern: LIVING, color: '#634330', wobble: 0.06 });
    c.lathe([s.x, y, s.z], [[0.44, 0.45], [0, 0.451]], 10, { ...wood, color: '#b4804d' });
  }
  return c.mesh();
}

/** Patchy light reflected off ripples. Use the same noise field as the leaves and shore. */
export function lagoon() {
  const g = new THREE.PlaneGeometry(112, 112, 92, 92).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), depth = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) depth[i] = -inland(p.getX(i), p.getZ(i));
  g.setAttribute('deep', new THREE.BufferAttribute(depth, 1));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...GRAINS, time: WIND },
    vertexShader: `
      attribute float deep;
      varying vec3 shore;
      uniform float time;
      void main() {
        vec3 p = position;
        p.y = 0.058 + 0.055 * sin(p.x * 2.1 + p.z - time * 1.8) + 0.036 * sin(p.z * 2.1 + time);
        shore = vec3(p.x, p.z, deep + p.y * 3.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
      }`,
    fragmentShader: `
      uniform highp sampler3D grains;
      varying vec3 shore;
      uniform float time;
      void main() {
        vec2 p = shore.xy;
        float rip = texture(grains, vec3(p * vec2(1.7,5.1) + time * vec2(-0.3,1.), 0.54*time) / 32.).r;
        float n = texture(grains, vec3(p * vec2(2.6,8.2) + vec2(time,rip), -0.32*time) / 32.).r;
        float edge = shore.z + 0.25 * sin(p.x * 2. + time) + 0.31 * (n - 0.4);
        vec3 water = mix(vec3(0.105,0.42,0.33), vec3(0.012,0.12,0.16), smoothstep(0.,9.,edge));
        water += vec3(.98,.87,.61) * (smoothstep(1.27,1.66,n + rip) + 0.45 * smoothstep(0.48,0.94,rip));
        water = mix(water, vec3(.72,.79,.64), (1. - smoothstep(.05,.23,abs(edge))) * n);
        water = mix(water,vec3(0.56,0.66,0.64),smoothstep(18.,46.,length(p)));
        gl_FragColor = vec4(water,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
}

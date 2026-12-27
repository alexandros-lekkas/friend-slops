/** Air under the pendant lamps. Smoke, drifting dust and glints, in three draws. */
import * as THREE from 'three';
import { BAR, CRAPS, JACK, LIARS, PIT, ROULETTE, slotSide, SLOTS, TRACK } from '../sim/room';
import { PENDANT } from './lamps';

export function haze(weak: boolean) {
  const lamps = [
    [ROULETTE.x, 3.6 + PIT.y, ROULETTE.z, 1.24], [JACK.x, 5.03 + PIT.y, JACK.z - 1.2, 1.24], [PENDANT.x, PENDANT.y, PENDANT.z, 0.8],
    [LIARS.x, PENDANT.y, LIARS.z, 0.8], [CRAPS.x, 3.35, CRAPS.z - 0.4, 1.25],
    [-4, 4.12, 5.2, 1.58], [4, 4.12, 5.2, 1.58],
    ...[-2.05, 0.05, 2.15].map(z => [BAR.x - 0.1, 2.32, BAR.z + z, 0.46]),
  ];
  const root = new THREE.Group(), time = { value: 0 };
  const beam = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.66, 1.68, 1, 16, 1, true), new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      varying vec3 eye, norm, at;
      varying float h;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.);
        at = p.xyz;
        p = modelViewMatrix * p;
        eye = -p.xyz; norm = normalMatrix * normal; h = uv.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 eye, norm, at;
      varying float h;
      uniform float time;
      void main() {
        float d = smoothstep(0., .87, h) * (1.-smoothstep(.88, 1., h));
        float a = max(0., dot(normalize(norm), normalize(eye)));
        float wisp = sin(4.*at.x + 7.*at.y + sin(3.*at.z + time*.55) + time*.4);
        d *= a*a * smoothstep(1., 3., length(eye)) * (1. + .17*wisp);
        gl_FragColor = vec4(1., .43, .14, .032 * d);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }), lamps.length);
  const dots: number[] = [];
  lamps.forEach(([x, y, z, span], i) => {
    beam.setMatrixAt(i, new THREE.Matrix4().makeScale(span, y, span * 0.82).setPosition(x, y / 2, z));
    for (let j = 0; j < (weak ? 13 : 32); j++) {
      const t = i * 36 + j, a = t * 2.4, r = (t * 13 % 29) / 28;
      dots.push(x + Math.sin(a) * r * span, y * (0.32 + (t * 31 % 53) / 85), z + Math.cos(a) * r * span);
    }
  });
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)), new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      uniform float time;
      varying float glow;
      void main() {
        float seed = dot(position, vec3(24., 73., 33.));
        float t = time * .53 + seed;
        vec4 p = modelViewMatrix * vec4(position + vec3(.16*sin(t), .21*cos(t*.62), .1*cos(t)), 1.);
        glow = (.44 + .34*sin(t * 2.3)) * smoothstep(.7, 2., -p.z);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp((10. + 5.*sin(seed)) / -p.z, 1., 5.);
      }`,
    fragmentShader: `
      varying float glow;
      void main() {
        gl_FragColor = vec4(1., .71, .35, glow * (1. - smoothstep(.06, .5, distance(gl_PointCoord, vec2(.5)))));
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  // Small amber halos at the actual bulbs, all in one draw. No full-screen blur on the felt or clock.
  const lights: number[] = [];
  const halo = (x: number, y: number, z: number, size: number, power: number, chase = -1) => lights.push(x, y, z, size, power, chase);
  for (const [x, y, z] of lamps) halo(x, y - 0.13, z, y < 3 ? 1.15 : 2.72, y < 3 ? 0.45 : x === JACK.x ? 0.055 : 0.18);
  for (const [x, y, z] of lamps.slice(0, 2)) {
    for (const offset of [-0.78, -0.39, 0, 0.39, 0.78]) halo(x + offset, y - 0.04, z + 0.16, 1.15, x === JACK.x ? 0.074 : 0.22);
  }
  for (const x of [-4, 4]) for (const [r, y, n] of [[1.2, 4.35, 18], [0.84, 4.1, 12], [0.48, 3.85, 8]]) {
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n;
      halo(x + r * Math.cos(a), y + 0.09, 5.2 + r * Math.sin(a), 0.59, 0.25);
    }
  }
  SLOTS.forEach(({ x, z }, i) => {
    for (let j = -2; j <= 2; j++) halo(x + slotSide(x) * 0.22, 2.2 + [0.4, 0.27, 0.15][Math.abs(j)], z - j * 0.176, 0.63, 0.56, i * 6 + j + 2);
  });
  for (const d of [-2, 0, 2]) halo(BAR.x + 1.5, 1.13, BAR.z + d, 1.85, 0.17);
  // The bar's neon cocktail fizzes. Three bubbles take turns popping above the rim.
  for (let i = 0; i < 3; i++) halo(BAR.x - 0.44, 4.33, BAR.z - 2.87 + 0.13 * (i - 1), 0.29, 1.6, -10 - i);
  halo(TRACK.x, 3.42, TRACK.z - 4.77, 2.52, 0.25);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) halo(TRACK.x + 1.63 * side, 1.04 + i * 0.216, TRACK.z - 4.75, 0.72, 0.66, i);
    // Reflected blue light ripples over the tank's brass frame.
    for (let i = 0; i < 6; i++) halo(BAR.x + 1, 1.61 + i * 0.45, BAR.z + side * 3.25, 1.46, 0.16, -2 - i);
  }
  const bulbs = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry();
  bulbs.setIndex(quad.index);
  bulbs.setAttribute('position', quad.attributes.position);
  const rows = new THREE.InstancedInterleavedBuffer(new Float32Array(lights), 6);
  bulbs.setAttribute('at', new THREE.InterleavedBufferAttribute(rows, 3, 0));
  bulbs.setAttribute('lamp', new THREE.InterleavedBufferAttribute(rows, 3, 3));
  bulbs.instanceCount = lights.length / 6;
  const glow = new THREE.Mesh(bulbs, new THREE.ShaderMaterial({
    uniforms: { time },
    vertexShader: `
      uniform float time;
      attribute vec3 at, lamp;
      varying vec2 offset;
      varying float strength, water, bubble;
      void main() {
        vec4 p = modelViewMatrix * vec4(at, 1.);
        p.z += .095;
        p.xy += position.xy * lamp.x;
        offset = position.xy * 2.;
        water = step(lamp.z, -1.5);
        bubble = step(lamp.z, -9.);
        strength = lamp.y * smoothstep(.5, 1.9, -p.z);
        if (lamp.z >= 0.) strength *= .12 + .88 * pow(.5 + .5 * cos(time * 3. - lamp.z * 1.11), 4.);
        else if (bubble > .5) {
          float age = fract(time * .57 + lamp.z / 3.);
          p.y += .55 * age;
          strength *= sin(age * 3.14159);
        } else if (water > .5) {
          p.xy += vec2(.11 * sin(time + lamp.z), .12 * cos(1.43 * time + lamp.z));
          strength *= .5 + .5 * sin(time * 1.7 + at.x + lamp.z);
        }
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 offset;
      varying float strength, water, bubble;
      void main() {
        float a = max(0., 1. - length(offset));
        vec3 light = mix(vec3(1., .42, .105), vec3(.08, .93, .95), water);
        float ring = 1. - smoothstep(.045, .18, abs(length(offset) - .32));
        gl_FragColor = vec4(light, (a*a*a + bubble * ring) * strength);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  glow.frustumCulled = false;
  root.add(beam, dust, glow);
  return { root, time };
}

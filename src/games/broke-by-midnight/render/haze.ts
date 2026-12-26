/** Air under the pendant lamps. A veil of smoke and a few bright drifting specks, in two draws. */
import * as THREE from 'three';
import { JACK, POKER, ROULETTE } from '../sim/room';

export function haze(weak: boolean) {
  const lamps = [
    [ROULETTE.x, 3.6, ROULETTE.z, 1.24], [JACK.x, 4.14, JACK.z - 0.4, 1.24], [POKER.x, 3.6, POKER.z - 0.4, 1.24],
    [-4, 4.12, 5.2, 1.58], [4, 4.12, 5.2, 1.58],
    ...[12.3, 14.4, 16.5].map((x) => [x, 2.32, -10.9, 0.46]),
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
        gl_FragColor = vec4(1., .41, .15, .043 * d);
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
  root.add(beam, dust);
  return { root, time };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pipe } from '../../render/deco';
import { BRASS } from '../../render/furniture';
import type { Kit } from '../../party/kit';

/** Recessed die, rolled lip and a spade struck above the face. The cabinet lamps
 * are local reflections so the whole heap costs one draw and no extra room lights. */
export function tokens() {
  const rim = new THREE.LatheGeometry([
    [0, -0.024], [0.104, -0.024], [0.111, -0.018], [0.111, 0.018], [0.108, 0.025],
    [0.101, 0.027], [0.097, 0.026], [0.094, 0.02], [0, 0.02],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  const mark = new THREE.Shape();
  mark.moveTo(0, 0.065);
  mark.bezierCurveTo(0.115, -0.025, 0.042, -0.065, 0.006, -0.023);
  mark.lineTo(0.023, -0.06); mark.lineTo(-0.023, -0.06); mark.lineTo(-0.006, -0.023);
  mark.bezierCurveTo(-0.042, -0.065, -0.115, -0.025, 0, 0.065);
  const badge = new THREE.ExtrudeGeometry(mark, { depth: 0.004, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 7 })
    .rotateX(-Math.PI / 2).translate(0, 0.021, 0);
  const metal = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 n, v, local;
      void main() {
        vec4 at = modelViewMatrix * instanceMatrix * vec4(position,1.);
        local = position;
        n = normalMatrix * mat3(instanceMatrix) * normal;
        v = -at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying vec3 n, v, local;
      void main() {
        vec3 N = normalize(n);
        vec3 R = reflect(-normalize(v), N);
        float lamp = pow(max(0., dot(R, normalize(vec3(-.25,.78,-.60)))), 9.);
        float gleam = pow(max(0., cos(7.*R.x + 2.*R.y)), 48.);
        float shine = .085 + .31 * max(N.y,0.) + .09 * max(0., R.x) + .13 * lamp;
        float face = smoothstep(.015,.021,local.y);
        float glint = max(gleam*.45, lamp*.17) + .34*smoothstep(.021,.027,local.y);
        vec3 color = vec3(1.,.51,.018) * shine + vec3(1.,.78,.19) * glint;
        color *= .1 + .9*smoothstep(-.011,.008,local.y);
        color += face * vec3(.08,.045,.001);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const coins = new THREE.InstancedMesh(mergeGeometries([rim.toNonIndexed(), badge]), metal, 180);
  coins.frustumCulled = false;
  return coins;
}

const bend = (x: number, u: number): [number, number, number] => [x, 0.99 + 1.28 * u, 0.85 - 0.62 * u ** 2];
export function bead(k: Kit, x: number) {
  k.add('metal', BRASS, pipe(Array.from({ length: 10 }, (_, j) => bend(x, j / 9)), 0.027));
}

/** The front bows out over the shelf. Long streaks of the ceiling lights turn with it. */
export function canopy() {
  const geo = new THREE.PlaneGeometry(1, 1, 24, 20), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, [u, y, z] = bend(x * 1.465, p.getY(i) + 0.5);
    p.setXYZ(i, u, y, z + 0.11 * (1 - x ** 6));
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 n, v;
      void main() {
        vec4 at = modelViewMatrix * vec4(position,1.);
        n = normalMatrix * normal;
        v = -at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying vec3 n, v;
      void main() {
        vec3 N = normalize(n), V = normalize(v), R = reflect(-V,N);
        float band = abs(abs(R.x + .14*R.y) - .76);
        float a = .012 + .22 * pow(1.-abs(dot(N,V)), 2.)
          + .12 * (1.-smoothstep(.004,.045,band)) + .07 * (1.-smoothstep(0.,.24,band));
        gl_FragColor = vec4(1.,.87,.67,a);
        #include <colorspace_fragment>
      }`,
  }));
}

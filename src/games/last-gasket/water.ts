import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { BOW, STERN, WIDTH } from './rules';

/** The water inside. It stays level while the boat tilts round it, throws the lamps back and rings round every pair of legs. */
export function flood() {
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: {
      time: { value: 0 }, lit: { value: 1 }, rough: { value: 0 }, day: { value: 0 },
      people: { value: Array.from({ length: 8 }, () => new Vector3(99, 99, 0)) }, jets: { value: Array.from({ length: 4 }, () => new Vector3(99, 99, 0)) },
      lamps: { value: [new Vector3(), new Vector3(), new Vector3()] },
    },
    vertexShader: `
      uniform float time, rough;
      varying vec3 at;
      float wave(vec2 p) { return sin(p.x * 1.1 + time * 1.5) * 0.4 + sin(p.y * 1.4 - time * 1.9 + p.x * 0.6) * 0.4 + sin((p.x + p.y) * 2.7 + time * 2.6) * 0.2; }
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        w.y += wave(w.xz) * (0.025 + rough * 0.11);
        at = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float time, lit, rough, day;
      uniform vec3 people[8], jets[4], lamps[3];
      varying vec3 at;
      float height(vec2 p) {
        float h = 0.5 * sin(dot(p, vec2(1.9, 0.7)) + time * 1.1 + 0.9 * sin(p.y * 1.3 - time * 0.6))
          + 0.32 * sin(dot(p, vec2(-1.3, 2.6)) - time * 1.4 + 0.8 * sin(p.x * 1.9 + time * 0.5))
          + 0.15 * sin(dot(p, vec2(4.1, 3.3)) + time * 2.1 + 0.9 * sin(p.y * 2.7 + time))
          + 0.08 * sin(dot(p, vec2(-7.2, 4.9)) - time * 2.9 + sin(p.x * 4.1 - time));
        for (int i = 0; i < 8; i++) { float d = distance(p, people[i].xy); if (d < 2.2) h += sin(d * 15.0 - time * 9.0) * exp(-d * 2.3) * (0.16 + people[i].z * 0.2); }
        for (int i = 0; i < 4; i++) { float d = distance(p, jets[i].xy); if (d < 2.5) h += sin(d * 17.0 - time * 16.0) * exp(-d * 1.6) * 0.5 * jets[i].z; }
        return h;
      }
      void main() {
        vec2 p = at.xz;
        float e = 0.045, h = height(p);
        vec3 n = normalize(vec3(h - height(p + vec2(e, 0.0)), e * (6.5 - rough * 3.0), h - height(p + vec2(0.0, e))));
        vec3 eye = normalize(at - cameraPosition);
        bool below = eye.y > 0.0;
        if (below) n = -n;
        float facing = max(0.0, dot(-eye, n)), fresnel = 0.05 + 0.95 * pow(1.0 - facing, 4.0);
        vec3 back = reflect(eye, n);
        // Cream walls and dark ribs above, the window at the bow.
        vec3 room = mix(vec3(0.10, 0.085, 0.055), vec3(0.42, 0.31, 0.17), smoothstep(-0.1, 0.8, back.y) * (0.65 + 0.35 * sin(back.z * 9.0 + at.z))) * mix(0.12, 1.0, lit);
        room += vec3(0.12, 0.55, 0.55) * smoothstep(0.55, 1.0, -back.z) * 0.6;
        vec3 deep = mix(vec3(0.004, 0.075, 0.09), vec3(0.015, 0.27, 0.27), 0.45 + 0.3 * h) * mix(0.3, 1.0, lit) + day * vec3(0.05, 0.10, 0.08);
        vec3 c = mix(deep, room, fresnel * 0.85);
        for (int i = 0; i < 3; i++) {
          vec3 to = lamps[i] - at; float far = length(to);
          c += vec3(1.0, 0.62, 0.27) * lit * (pow(max(0.0, dot(back, to / far)), 90.0) * 2.4 + pow(max(0.0, dot(back, to / far)), 9.0) * 0.12);
        }
        // Froth along the walls, round legs and where the jets come down.
        float foam = 0.75 * smoothstep(0.5, 0.0, min(${WIDTH.toFixed(2)} - 0.05 - abs(at.x), min(at.z - ${BOW.toFixed(1)}, ${STERN.toFixed(1)} - 0.3 - at.z)));
        for (int i = 0; i < 8; i++) { float d = distance(p, people[i].xy); foam = max(foam, smoothstep(0.62 + people[i].z * 0.3, 0.2, d) * (0.45 + people[i].z * 0.5)); }
        for (int i = 0; i < 4; i++) foam = max(foam, smoothstep(1.15, 0.0, distance(p, jets[i].xy)) * jets[i].z);
        vec2 q = p * 5.5 + 0.8 * vec2(sin(p.y * 4.3 + time * 0.8), sin(p.x * 3.7 - time * 0.6));
        float lace = 0.5 + 0.22 * sin(q.x + 1.3 * sin(q.y * 0.7 + time * 0.5)) + 0.16 * sin(q.y * 2.3 - q.x * 1.1 + time) + 0.12 * sin(q.x * 3.9 + q.y * 3.1 - time * 1.3);
        float fine = 0.5 + 0.5 * sin(q.x * 3.1 + 1.7 * sin(q.y * 2.6 - time)) * sin(q.y * 3.7 + 1.4 * sin(q.x * 2.2 + time * 0.8));
        foam = smoothstep(0.6, 0.82, lace * 0.62 + fine * 0.38 + foam * 0.55 + rough * 0.1 - 0.06) * min(1.0, foam * 1.5 + rough * 0.35);
        c = mix(c, vec3(0.62, 0.78, 0.7) * mix(0.25, 1.0, lit), foam * 0.72);
        gl_FragColor = vec4(c, below ? 0.86 : clamp(0.62 + fresnel * 0.36 + foam * 0.4, 0.0, 0.97));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(WIDTH * 2 + 0.6, STERN - BOW + 0.4, 28, 44).rotateX(-Math.PI / 2).translate(0, 0, (BOW + STERN) / 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, uniforms: mat.uniforms };
}

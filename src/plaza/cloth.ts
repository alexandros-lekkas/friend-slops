/** A tile of alternating warp and weft. Bake height, slopes and fibre into one mipmapped tile shared by the cast of stars. */
import * as THREE from 'three';

function weave() {
  const n = 256, data = new Uint8Array(n * n * 4), h = new Float32Array(n * n);
  let seed = 752;
  for (let i = 0; i < h.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const fuzz = seed >>> 24, x = (i % n) * Math.PI / 8, y = Math.floor(i / n) * Math.PI / 8;
    const u = Math.sin(x + 0.12 * Math.cos(y)), v = Math.sin(y + 0.12 * Math.cos(x));
    h[i] = 0.48 + 0.22 * u * v + 0.17 * Math.cos(2 * x) + 0.13 * Math.cos(2 * y) + 0.16 * (fuzz / 255 - 0.5);
    data[4 * i + 3] = fuzz;
  }
  const get = (x: number, y: number) => h[((y + n) % n) * n + (x + n) % n];
  for (let i = 0; i < h.length; i++) {
    const x = i % n, y = Math.floor(i / n);
    data[4 * i] = 128 + (h[i] - 0.48) * 190;
    data[4 * i + 1] = 128 + (get(x + 1, y) - get(x - 1, y)) * 176;
    data[4 * i + 2] = 128 + (get(x, y + 1) - get(x, y - 1)) * 176;
  }
  const map = new THREE.DataTexture(data, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const fibre = weave();

/** Use the plaza's sun, with a portrait light for a bare studio. The coloured lamps cannot dye the cloth. */
export function cloth(piece: 'CUSHION' | 'CAP' | 'WOOL') {
  const material = new THREE.ShaderMaterial({
    defines: { [piece]: 1 }, vertexColors: true, toneMapped: false,
    uniforms: { bloom: { value: false }, sun: { value: new THREE.Vector3() }, fibre: { value: fibre } },
    vertexShader: `
      #include <morphtarget_pars_vertex>
      varying vec3 n, paint, local, axis;
      void main() {
        vec3 transformed = position, objectNormal = normal;
        #include <morphtarget_vertex>
        #include <morphnormal_vertex>
        n = normalize(normalMatrix * objectNormal);
        axis = normal;
        paint = color;
        local = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.);
      }`,
    fragmentShader: `
      uniform bool bloom;
      uniform vec3 sun;
      uniform sampler2D fibre;
      varying vec3 n, paint, local, axis;
      void main() {
        vec3 N = normalize(n);
        vec3 dye = paint;
        vec2 uv0 = (local.xy + local.z * vec2(.38, -.43)) * 1.92;
        #ifdef CAP
          float a = atan(local.x, local.z);
          float y = local.y;
          float bands = sin((y - .063) * 29.);
          float stripe = smoothstep(-.06, .06, bands) * step(.063, y);
          dye = mix(paint, vec3(1., .79, .53), stripe);
          uv0 = vec2(a * .795775, y * 4.);
          // Opposing slants on adjacent wales, with a tighter rib at the fold.
          float knit = 44. * a + 2.5 * abs(fract(48. * y) - .5);
          dye *= 1. + .24 * cos(knit) * (1. - smoothstep(.5, 2., fwidth(knit)));
          if (y < .064) {
            float rib = cos(82. * a + y * 16.);
            dye *= 1. + rib * .2;
            N.x += .13 * sin(82. * a + y * 16.);
          }
        #endif
        #ifdef CUSHION
          // Wrap the cloth around the padded edge without stretching the threads in profile.
          vec3 weight = pow(abs(axis), vec3(4.));
          weight /= max(.001, weight.x + weight.y + weight.z);
          vec3 uvw = local * 2.3;
          vec4 f = texture2D(fibre, uvw.zy) * weight.x + texture2D(fibre, uvw.xz) * weight.y + texture2D(fibre, uvw.xy) * weight.z;
        #else
          vec4 f = texture2D(fibre, uv0);
        #endif
        float nap = texture2D(fibre, uv0 * .51 + vec2(.31, .62)).a - .5;
        N.xy += (f.gb - .5) * 0.99;
        N = normalize(N);
        vec3 light = normalize(sun + vec3(0., .14, .21));
        float key = dot(N, light);
        float soft = smoothstep(-.93, .97, key);
        float rim = pow(1. - clamp(N.z, 0., 1.), 3.);
        vec3 c = dye * mix(vec3(.47, .31, .23), vec3(1.1, 1.09, 1.04), soft);
        float pile = .65 * (f.r - .5) + .42 * nap;
        c *= 1. + pile;
        c += vec3(1., .77, .44) * rim * (.075 + .24 * soft) * (1. + 2.5 * pile);
        #ifdef CUSHION
          // A broad bounce off the ground, with less light reaching the hollows.
          c *= .86 + .15 * smoothstep(-.7, .45, local.y);
          float under = local.y - .50 * local.x;
          c *= 1. - .68 * smoothstep(.54, .77, under);
          c *= 1. + .115 * (texture2D(fibre, local.xy * .11).r - .5);
          c += vec3(.08, .055, .025) * smoothstep(.78, .97, rim) * (1. + 2. * nap);
        #endif
        #ifdef WOOL
          c *= .58 + .5 * smoothstep(.11, .153, length(local));
        #endif
        if (bloom) c *= dye.b > .5 ? vec3(.87) : vec3(.56, .61, .47);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  material.onBeforeRender = (renderer, scene, camera) => {
    const light = scene.children.find(o => o instanceof THREE.DirectionalLight);
    const sun: THREE.Vector3 = material.uniforms.sun.value;
    if (light) sun.subVectors(light.position, light.target.position).transformDirection(camera.matrixWorldInverse);
    else sun.set(-0.74, 0.63, 0.26);
    material.uniforms.bloom.value = renderer.getRenderTarget()?.texture.type === THREE.UnsignedInt101111Type;
  };
  return material;
}

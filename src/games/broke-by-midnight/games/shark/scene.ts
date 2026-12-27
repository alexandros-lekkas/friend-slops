import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit } from '../../party/kit';
import { BAR, SHARK } from '../../sim/room';
import type { Scene, Tables } from '../../render/tables';
import { counterCamera } from '../../render/framing';
import { BOSS } from '../../render/people';
import { board, fuse, mix, moving, outline, pane } from '../../render/deco';
import { moved, rounded, slab, sweep } from '../../render/joinery';
import { BRASS, cushion, DEEP, HIDE, IVORY, panel, sheet, WALNUT } from '../../render/fittings';

export function scene(tables: Tables, ids: number[]): Scene {
  const water = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 u; uniform float t;
      // A ribbon of weed that sways more towards its tip.
      float weed(vec2 p, float x, float tall, float s){
        float k = p.y / tall;
        float way = sin(p.y * 16. + s - t * .7) * .012 * (.3 + k * 1.6);
        return step(k, 1.) * smoothstep(.0012, -.0012, abs(p.x - x - way) - .0105 * sqrt(max(0., 1. - k * k)) * (1. - .25 * sin(p.y * 32. + s)));
      }
      float rock(vec2 p, float x, float w, float h){ return smoothstep(.02, -.02, length((p - vec2(x, 0.)) / vec2(w, h)) - 1.); }
      void main(){
        vec3 c = mix(vec3(.002,.06,.105), vec3(.022,.4,.44), pow(u.y, 1.05));
        float lean = u.x + u.y * .28;
        float ray = pow(.5 + .5 * sin(lean * 13. + sin(t * .22 + lean * 5.) * 1.4), 3.) * smoothstep(.1, 1., u.y);
        float ripple = pow(.5 + .5 * sin(u.x * 48. + sin(u.y * 34. + t) * 2. + t * 1.2), 10.) * smoothstep(.86, 1., u.y);
        c += vec3(.05,.3,.3) * ray * .55 + vec3(.4,.9,.9) * ripple * .35;
        // Rocks and weed keep to the corners, clear of the man at the desk.
        float side = min(u.x, 1. - u.x), left = step(u.x, .5);
        vec2 p = vec2(side, u.y);
        c = mix(c, vec3(.004,.13,.16), rock(p, .2, .075, .12) * .8);
        float green = max(weed(p, .035, .5 - .1 * left, 1. + left), max(weed(p, .075, .33 + .12 * left, 3.), weed(p, .125, .24, 5. - left)));
        c = mix(c, mix(vec3(.004,.12,.08), vec3(.03,.33,.16), u.y * 2.), green * .92);
        c = mix(c, vec3(.004,.075,.11), max(rock(p, .06, .06, .1), rock(p, .13, .05, .07)));
        c = mix(c, vec3(.004,.06,.085), smoothstep(.005, -.005, u.y - .03 - .012 * sin(u.x * 11.)));
        // Bubbles in two columns.
        for (int i = 0; i < 9; i++) {
          float k = float(i), y = fract(t * .07 + k * .37), x = (mod(k, 2.) < 1. ? .12 : .87) + sin(y * 19. + k) * .008;
          float d = length((u - vec2(x, y)) * vec2(6.5, 2.8));
          c += vec3(.25,.7,.7) * (smoothstep(.045, .035, d) - .75 * smoothstep(.033, .02, d)) * (1. - y);
        }
        c *= .72 + .28 * smoothstep(0., .1, min(u.x, 1. - u.x));
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const tank = new THREE.Group();
  tank.rotation.y = -Math.PI / 2;
  tables.add(tank, BAR.x - 0.56, 0, BAR.z);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 2.8), water);
  glass.position.set(0, 2.78, -1.96);
  tank.add(glass);

  // The shark swims towards +x. Slate above, pale below, and the last third swings.
  const girth = (t: number) => 0.32 * Math.sin(Math.PI * Math.min(1, t * 0.965) ** 0.62) ** 0.8;
  const half = (from: number, to: number, top: boolean) => sheet(12, 9, (u, v) => {
    const t = from + (to - from) * (1 - u) ** (from ? 1 : 2), a = (top ? -0.32 : Math.PI + 0.32) + v * (top ? Math.PI + 0.64 : Math.PI - 0.64), r = girth(t);
    return [0.98 - t * 1.75, Math.sin(a) * r * (top ? 1 : 0.86) + 0.05 * t, -Math.cos(a) * r * 0.62];
  });
  // Two boards back to back, as he is seen from both sides.
  const fin = (points: [number, number][]) => mergeGeometries([
    board(outline(points), 0.035, 0.012),
    board(outline(points.map(([x, y]) => [-x, y])), 0.012, 0.004).rotateY(Math.PI),
  ].map((g) => g.index ? g.toNonIndexed() : g));
  const skin = 0x4d7088, under = 0xd9e6e6, edge = 0x3c5a70;
  const shark = moving(new Kit()
    .add('satin', skin, half(0, 0.68, true)).add('satin', under, half(0, 0.68, false))
    .add('satin', edge, fin([[0.28, 0], [-0.2, 0], [-0.26, 0.36], [-0.16, 0.33], [0.06, 0.2]]), { x: 0.08, y: 0.25, z: -0.017 })
    .add('satin', edge, fin([[0.17, 0], [-0.13, 0], [-0.36, -0.4], [-0.24, -0.38], [0.02, -0.2]]), { x: 0.3, y: -0.12, z: 0.1, rx: -0.65 })
    .add('satin', edge, fin([[0.17, 0], [-0.13, 0], [-0.36, -0.4], [-0.24, -0.38], [0.02, -0.2]]), { x: 0.3, y: -0.12, z: -0.13, rx: 0.65 })
    .ball('matte', 0x07090c, 0.03, { x: 0.71, y: 0.05, z: 0.135, sz: 0.6 }, 12).ball('matte', 0xffffff, 0.009, { x: 0.722, y: 0.063, z: 0.155 }, 6)
    .box('matte', 0x24394a, 0.23, 0.013, 0.012, { x: 0.7, y: -0.095, z: 0.128, rz: 0.2, ry: 0.32 }, 0)
    .box('matte', 0x2f4a5e, 0.012, 0.15, 0.012, { x: 0.41, y: 0.0, z: 0.186, rz: 0.16 }, 0)
    .box('matte', 0x2f4a5e, 0.012, 0.14, 0.012, { x: 0.36, y: 0.0, z: 0.19, rz: 0.16 }, 0)
    .box('matte', 0x2f4a5e, 0.012, 0.12, 0.012, { x: 0.31, y: 0.0, z: 0.192, rz: 0.16 }, 0));
  const tail = moving(new Kit()
    .add('satin', skin, half(0.58, 1, true), { x: 0.2 }).add('satin', under, half(0.58, 1, false), { x: 0.2 })
    .add('satin', edge, fin([[0.12, 0.05], [0.02, -0.02], [-0.16, -0.3], [-0.2, -0.27], [-0.1, 0.02], [-0.3, 0.44], [-0.24, 0.46], [-0.02, 0.2]]), { x: -0.52, y: 0.05, z: -0.017 }));
  shark.castShadow = tail.castShadow = false;
  tail.position.x = -0.2;
  shark.add(tail);
  // Flattened from front to back, so that he can turn round inside the shallow tank.
  const swim = new THREE.Group();
  swim.scale.z = 0.22;
  swim.add(shark);
  tank.add(swim);

  // Small fish: a body, a forked tail, an eye.
  const fish = new THREE.InstancedMesh(fuse(new Kit()
    .ball('satin', 0xffffff, 0.07, { sx: 1.35, sy: 0.85, sz: 0.45 }, 10)
    .add('satin', 0xe8d8c0, fin([[0.02, 0], [-0.075, 0.07], [-0.05, 0], [-0.075, -0.07]]), { x: -0.085, z: -0.012, sz: 0.5 })
    .add('satin', 0xe8d8c0, fin([[0.03, 0], [-0.045, 0.045], [-0.04, 0]]), { y: 0.05, z: -0.01, sz: 0.5 })
    .ball('matte', 0xffffff, 0.017, { x: 0.05, y: 0.014, sz: 1.75 }, 7).ball('matte', 0x0a0a0a, 0.01, { x: 0.055, y: 0.014, sz: 3.5 }, 6)), mix(), 16);
  for (let i = 0; i < 16; i++) fish.setColorAt(i, new THREE.Color(i % 4 ? 0xffb640 : 0xf07050));
  fish.frustumCulled = false;
  tank.add(fish);
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3();
  return {
    staff: [BOSS, SHARK.x, SHARK.z - 0.95, 0, -0.12],
    still({ k, stools }) {
      k.from(SHARK.x, 0, SHARK.z);
      // Two pedestals with drawers, and room for the knees between them.
      const foot = rounded(0.92, 1, [0.07, 0.07, 0.07, 0.07], 4);
      for (const s of [-1, 1]) {
        const plan = moved(foot, s * 0.88, 0);
        k.add('wood', DEEP, sweep(plan, [[0.05, 0], [0.05, 0.08], [0.03, 0.1], [0, 0.1]]));
        k.add('metal', BRASS, sweep(plan, [[0.02, 0.1], [0.045, 0.106], [0.045, 0.13], [0.02, 0.137], [0, 0.137]]));
        k.add('wood', WALNUT, sweep(plan, [[0, 0.12], [0, 0.8], [0.03, 0.83]]));
      }
      k.box('wood', DEEP, 0.9, 0.72, 0.03, { y: 0.46, z: 0.2 }, 0);
      panel(k, 0, 0.47, 0.216, 0.74, 0.54);
      const top = rounded(2.84, 1.12, [0.12, 0.12, 0.12, 0.12], 6);
      k.add('wood', WALNUT, sweep(top, [[0, 0.82], [0.045, 0.83], [0.06, 0.85], [0.06, 0.875], [0.045, 0.9], [0.01, 0.91]]));
      k.add('wood', WALNUT, slab(rounded(2.86, 1.14, [0.12, 0.12, 0.12, 0.12], 6), 0.91));
      for (const x of [-0.88, 0.88]) for (const y of [0.29, 0.62]) { panel(k, x, y, 0.5, 0.76, 0.28, WALNUT, 0.03); k.ball('metal', BRASS, 0.025, { x, y, z: 0.55 }, 9); }
      // Brass caps on the corners of the top.
      for (const x of [-1.3, 1.3]) for (const z of [-0.44, 0.44]) k.tube('metal', BRASS, 0.186, 0.186, 0.062, { x, y: 0.866, z }, 28);
      for (const s of [-1, 1]) { k.from(SHARK.x + s * 1.34, 0, SHARK.z, s * Math.PI / 2); panel(k, 0, 0.47, 0, 0.72, 0.54); }
      k.from(SHARK.x, 0, SHARK.z);
      // A blotter with brass corners, where the money is counted.
      k.box('leather', HIDE, 0.94, 0.014, 0.56, { y: 0.917, z: 0.1 }, 0.005);
      k.box('felt', 0x17503f, 0.84, 0.012, 0.46, { y: 0.922, z: 0.1 }, 0);
      for (const x of [-1, 1]) for (const z of [-1, 1]) k.add('metal', BRASS, board(outline([[0, 0], [x * 0.1, 0], [0, z * -0.1]].slice() as [number, number][]), 0.006, 0), { x: x * -0.472, y: 0.921, z: 0.1 + z * -0.282, rx: -Math.PI / 2 });
      // Bundles of notes: loose edges and a paper band.
      const cash = (x: number, y: number, z: number, ry: number) => {
        const c = Math.cos(ry), n = Math.sin(ry);
        for (let i = 0; i < 4; i++) k.box('matte', i % 2 ? 0x9cc09a : 0x3f8458, 0.205 - (i % 2) * 0.008, 0.0125, 0.098 - (i % 2) * 0.006, { x: x + Math.sin(i * 5) * 0.003, y: y + 0.007 + i * 0.0125, z, ry }, 0);
        k.box('matte', IVORY, 0.05, 0.054, 0.102, { x, y: y + 0.026, z, ry }, 0);
        k.box('matte', 0x2e6b45, 0.022, 0.056, 0.022, { x: x + 0.065 * c, y: y + 0.024, z: z - 0.065 * n, ry }, 0);
      };
      [[0.74, 0, 0.2, 0.06], [0.97, 0, 0.22, -0.05], [1.2, 0, 0.18, 0.12], [0.75, 0, 0.06, -0.04], [0.98, 0, 0.08, 0.03], [0.85, 1, 0.15, 0.08], [1.08, 1, 0.16, -0.1], [0.96, 2, 0.14, 0.3]].forEach(([x, up, z, ry]) => cash(x, 0.911 + up * 0.053, z, ry));
      // The lamp: brass stem, green glass shade.
      k.turned('metal', BRASS, [[0, 0], [0.115, 0], [0.115, 0.015], [0.09, 0.03], [0.03, 0.05], [0.02, 0.1], [0.028, 0.13], [0.018, 0.16], [0.018, 0.29], [0, 0.3]], { x: -1.05, y: 0.911 }, 22);
      k.turned('gloss', 0x176a4a, [[0.205, 0.235], [0.19, 0.3], [0.13, 0.36], [0.05, 0.39], [0, 0.393]], { x: -1.05, y: 0.911 }, 26);
      k.turned('metal', BRASS, [[0.2, 0.228], [0.212, 0.228], [0.212, 0.243], [0.2, 0.243]], { x: -1.05, y: 0.911 }, 26);
      k.turned('metal', BRASS, [[0.02, 0.39], [0.014, 0.41], [0.02, 0.425], [0, 0.44]], { x: -1.05, y: 0.911 }, 10);
      k.turned('glow', 0xffd890, [[0, 0.262], [0.195, 0.24]], { x: -1.05, y: 0.911, bright: 1.7, rx: 0 }, 22);
      k.ball('glow', 0xffe0a0, 0.05, { x: -1.05, y: 1.15, bright: 1.9 }, 10);
      // An ashtray.
      k.turned('gloss', 0x0e2a28, [[0.05, 0], [0.085, 0.004], [0.09, 0.03], [0.075, 0.032], [0.06, 0.012], [0, 0.01]], { x: -0.68, y: 0.911, z: 0.2 }, 20);
      k.pill('matte', 0x5a3018, 0.012, 0.09, { x: -0.62, y: 0.95, z: 0.2, rz: 1.35 });
      // His chair: a high crowned back with a stitched panel.
      k.add('leather', 0x8c1f34, board(pane(1.54, 1.69, 0.23), 0.2, 0.06, 7), { y: 1.265, z: -1.48 });
      k.add('leather', 0x6e1a2c, board(pane(1.38, 1.54, 0.2), 0.045, 0.03, 6), { y: 1.29, z: -1.29 });
      for (const x of [-0.2, 0.2]) for (const y of [1.2, 1.5]) k.ball('metal', BRASS, 0.018, { x, y, z: -1.243 }, 8);
      k.add('leather', 0x6e1a2c, cushion(1.05, 0.2, 0.9, 0.07, 0.03), { y: 0.5, z: -0.95 });
      k.from(tank.position.x, 0, tank.position.z, tank.rotation.y);
      // A stepped brass proscenium and a lit fan above the aquarium.
      for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
        const x = side * (3.37 + j * 0.14), h = 3.34 - j * 0.43;
        k.box('metal', BRASS, 0.12, h, 0.21, { x, y: 2.77, z: -1.71 }, 0.015);
        k.box('glow', 0x2bffe6, 0.032, h - 0.13, 0.04, { x, y: 2.77, z: -1.59, bright: 1.55 }, 0);
      }
      for (let i = -8; i <= 8; i++) {
        const h = 0.86 - Math.abs(i) * 0.073;
        k.box('metal', BRASS, 0.18, h, 0.13, { x: i * 0.212, y: 4.2 + h / 2, z: -1.54 }, 0.015);
        k.box('glow', 0xffbc50, 0.059, h - 0.09, 0.024, { x: i * 0.212, y: 4.2 + h / 2, z: -1.46, bright: 1.75 }, 0);
      }
      for (const y of [1.45, 4.104]) k.box('glow', 0x2bffe6, 6.54, 0.045, 0.045, { y, z: -1.66, bright: 1.55 }, 0);
      // Frame of the tank behind him.
      k.box('metal', BRASS, 6.7, 0.14, 0.4, { y: 1.35, z: -1.85 });
      k.box('metal', BRASS, 6.7, 0.14, 0.4, { y: 4.2, z: -1.85 });
      for (const x of [-3.3, 3.3]) k.box('metal', BRASS, 0.14, 2.9, 0.4, { x, y: 2.78, z: -1.85 });
      stools(ids[0]);
    },
    camera(shot) {
      counterCamera(shot);
      if (shot.portrait) shot.box(shot.x, 1.25, shot.target.z, 2.05, 0.85, 0.24);
    },
    frame(w) {
      const now = w.clock;
      water.uniforms.t.value = now;
      const lap = now * 0.32;
      swim.position.set(Math.sin(lap) * 2.05, 2.95 + Math.sin(now * 0.5) * 0.35, -1.78);
      const way = THREE.MathUtils.clamp(Math.cos(lap) * 3.2, -1, 1);
      shark.rotation.y = (1 - Math.sin((way * Math.PI) / 2)) * Math.PI * -0.5;
      tail.rotation.y = Math.sin(now * 4) * 0.45;
      for (let i = 0; i < 16; i++) {
        const a = now * (0.13 + ((i * 7) % 5) * 0.028) + i * 2.4;
        const s = i % 3 ? 0.8 : 1.25;
        matrix.makeRotationY(Math.cos(a) > 0 ? 0 : Math.PI).scale(size.set(s, s, s));
        matrix.setPosition(Math.sin(a) * 2.9, 1.75 + ((i * 3) % 7) * 0.32 + Math.sin(a * 3) * 0.06, -1.9);
        fish.setMatrixAt(i, matrix);
      }
      fish.instanceMatrix.needsUpdate = true;
    },
  };
}

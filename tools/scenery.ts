/** A living example of the shared kit. Dev-only, with no effect on the game's first load. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as kit from '../src/render/kit';
import { cliff, meadow, rock, bush, fern, tree } from '../src/render/plants';
import { Drawing } from '../src/render/drawing';
import { LitScene, day, night, dawnMist, goldenHour, blueHour, lamplitNight, storm } from '../src/render/light';
import { PLANKS, TRUNK, WOOD_X, WOOD_Z, BRICKS, GROUND } from '../src/render/patterns';
import { WIND } from '../src/render/surface';
import { tilesReady } from '../src/render/tiles';
import { Person, bodiesReady, makeBody } from '../src/render/person';
import { wearing } from '../src/render/cast';
import type { Player } from '../src/sim/game';

const moods = { Day: day, Night: night, 'Dawn mist': dawnMist, 'Golden hour': goldenHour, 'Blue hour': blueHour, 'Lamplit night': lamplitNight, Storm: storm };
const makers = {
  Workshop: workshop,
  'Plaster wall': () => kit.wall(4, 3), 'Brick wall': () => kit.wall(4, 3, 'brick'), 'Plank wall': () => kit.wall(4, 3, 'planks'),
  'Lit window': () => kit.windowFrame(), 'Unlit window': () => kit.windowFrame(1.2, 1.4, false),
  Roof: () => kit.roof(4, 4), Stairs: () => kit.stairs(2, 6), Table: () => kit.table(), Bench: () => kit.bench(),
  Crate: () => kit.crate(), Barrel: () => kit.barrel(), Rope: () => kit.rope([-2, 2, 0], [2, 2, 0], 0.5),
  Lamp: () => kit.lamp(), Metal: () => kit.metal(2, 2, 0.4).translate(0, 1, 0), Glass: () => kit.glass(2, 2).translate(0, 1, 0),
  Tiles: () => kit.tiles(4, 4), Snow: () => kit.snow(4, 4), Water: () => kit.water(6, 6), Cliff: () => cliff(), Meadow: () => meadow(),
};
function workshop() {
  const p: THREE.BufferGeometry[] = [], add = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => p.push(g.rotateY(turn).translate(x, y, z));
  // Bank, staggered cliffs and a lower quay. The broad clear floor stays readable for play.
  add(kit.water(180, 180), 0, -0.52, 0);
  const bank = new THREE.CylinderGeometry(1, 1.08, 1.1, 48, 1);
  const pos = bank.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getX(i), pos.getZ(i)), edge = 1 + 0.055 * Math.sin(a * 5) + 0.045 * Math.cos(a * 7);
    pos.setX(i, pos.getX(i) * 10.3 * edge); pos.setZ(i, pos.getZ(i) * 8.5 * edge);
  }
  bank.computeVertexNormals();
  add(kit.shape(bank, '#786c47', GROUND), 0, -0.6, -3);
  const shore = rock();
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2, edge = 1 + 0.055 * Math.sin(a * 5) + 0.045 * Math.cos(a * 7);
    const x = Math.sin(a) * 10.3 * edge, z = Math.cos(a) * 8.5 * edge - 3, s = 0.55 + 0.25 * Math.sin(i * 2.7);
    if (x > -0.5 && x < 3.7 && z > 2.7) continue;
    add(shore.clone().scale(s * 1.6, s * 0.65, s), x, -0.25, z, i * 1.8);
  }
  add(meadow(15, 5, 2), 0, 0, -6.5);
  add(meadow(2, 7, 3), -7.2, 0, -1); add(meadow(2, 6, 3), 7.4, 0, -1);
  for (let i = 0; i < 7; i++) add(kit.tiles(2, 0.9, '#968a72'), -1 + i * 0.44, 0.01, -1.5 + i * 0.88, -0.18);
  add(kit.tiles(3.3, 3.2, '#8c816b'), -4.7, 0.015, 0.3);
  add(kit.tiles(4, 3.8, '#8c816b'), 4.6, 0.015, -4.3);
  for (const [x, y, z, s] of [[-10, -1.6, -10, 1.8], [1, -2.5, -17, 2.2], [13, -1.5, -16, 2.2], [-19, -2, -30, 4], [16, -2, -42, 5]]) add(cliff(7, 4, 3, x + 30).scale(s, s, s), x, y, z);
  const oak = tree(0.36), distantOak = tree(0.7), shrub = bush(), stone = rock();
  for (const [x, z, s] of [[-8, -7, 1.05], [7, -8, 1.15], [-13, -15, 0.85], [14, -21, 0.9], [-16, -26, 1.2]]) add((z < -10 ? distantOak : oak).clone().scale(s, s, s), x, 0, z);
  for (let i = 0; i < 28; i++) {
    const x = i % 2 ? 7.4 : -7.5, z = 3 - Math.floor(i / 2) * 0.78;
    add((i % 3 ? shrub : stone).clone().scale(0.7, 0.85, 0.7), x + Math.sin(i) * 0.6, 0, z, i);
    if (i % 4 === 0) add(fern(), x * 0.88, 0, z);
  }
  // Plaster workshop, brick base and timber framed gables.
  add(kit.block(6.2, 0.4, 4.8, '#9f705d', BRICKS), -1, 0.2, -4.8);
  add(kit.wall(6, 3.2), -1, 0.4, -2.5); add(kit.wall(6, 3.2), -1, 0.4, -7.1);
  for (const x of [-4, 2]) add(kit.wall(4.6, 3.2, 'planks'), x, 0.4, -4.8, Math.PI / 2);
  for (const x of [-4, -1, 2]) add(kit.block(0.16, 3.4, 0.18, '#624632', TRUNK), x, 1.95, -2.34);
  add(kit.roof(6.9, 5.7, 1.8), -1, 3.6, -4.8);
  // A triangle closes the gable, so the roof never floats over an empty attic.
  const gable = new THREE.BufferGeometry();
  gable.setAttribute('position', new THREE.Float32BufferAttribute([-3,0,0, 3,0,0, 0,1.7,0], 3)); gable.computeVertexNormals();
  for (const z of [-2.49, -7.11]) add(kit.shape(gable.clone(), '#ba9168', PLANKS), -1, 3.6, z);
  add(kit.wall(0.9, 2, 'brick', 0.85), 0.5, 3.9, -5.8);
  for (const x of [-2.5, 0.55]) add(kit.windowFrame(1.25, 1.35), x, 1.35, -2.32);
  add(kit.wall(0.85, 2.3, 'planks', 0.1, '#486465'), -1, 0.4, -2.31);
  add(kit.metal(0.07, 0.07, 0.1, '#bfa16a'), -0.73, 1.55, -2.22);
  add(kit.stairs(1.3, 2, 0.2), -1, 0, -2.15);
  // Open timber lean-to, its workbench and cargo.
  for (const x of [3.2, 6]) for (const z of [-5.7, -2.8]) add(kit.block(0.18, 2.8, 0.18, '#796044', TRUNK), x, 1.4, z);
  add(kit.roof(3.8, 3.8, 0.65, '#6d766d'), 4.6, 2.8, -4.25);
  add(kit.table(2.3), 4.6, 0, -4.8); add(kit.crate(0.65), 4.9, 0.8, -4.8);
  add(kit.metal(0.6, 0.16, 0.4), 3.9, 0.88, -4.6);
  add(kit.glass(0.6, 1.2).rotateZ(0.14), 5.7, 0.65, -5.3);
  for (const [x, z, s] of [[3, -2, 0.75], [3.7, -1.8, 0.8], [3.1, -1.8, 0.6]]) add(kit.crate(s), x, x === 3.1 ? 0.75 : 0, z, x / 7);
  add(kit.barrel(), -4.9, 0, -2.3); add(kit.barrel(), -5.8, 0, -2.8);
  add(kit.table(), -4.7, 0, 0.3); add(kit.bench(), -4.7, 0, 1.4, Math.PI);
  add(kit.bench(), -4.7, 0, -0.8);
  // A partly planked boat on trestles gives the yard a purpose.
  const boat: THREE.BufferGeometry[] = [], hull: number[] = [];
  const point = (t: number, ring: number) => [Math.sin(Math.PI * t) ** 0.7 * Math.sin(ring) * 0.85, 0.75 - Math.cos(ring) * 0.6 + Math.abs(t - 0.5) ** 2, (t - 0.5) * 3.7];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 14; i++) {
    if (j === 4 && i > 4 && i < 10) continue;
    const a = point(i / 14, -1.5 + j * 0.6), b = point((i + 1) / 14, -1.5 + j * 0.6);
    const c = point((i + 1) / 14, -0.91 + j * 0.6), d = point(i / 14, -0.91 + j * 0.6);
    hull.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3)); shell.computeVertexNormals();
  boat.push(kit.shape(shell, '#a27149', PLANKS));
  for (const t of [0.15, 0.3, 0.5, 0.7, 0.85]) {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => new THREE.Vector3(...point(t, -1.5 + i * 0.375) as [number, number, number])));
    boat.push(kit.shape(new THREE.TubeGeometry(curve, 12, 0.035, 5, false), '#57432f', TRUNK));
  }
  for (const side of [-1, 1]) {
    const rail = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => new THREE.Vector3(...point(i / 14, side * 1.5) as [number, number, number])));
    boat.push(kit.shape(new THREE.TubeGeometry(rail, 20, 0.045, 5, false), '#d4ad76', TRUNK));
  }
  for (const z of [-0.8, 0.8]) {
    boat.push(kit.block(1.5, 0.12, 0.25, '#5d4937', WOOD_X).translate(0, 0, z));
    for (const x of [-0.6, 0.6]) boat.push(kit.block(0.14, 0.5, 0.18, '#796044', TRUNK).translate(x, -0.25, z));
  }
  add(kit.join(boat), 5.3, 0.5, 1, -0.45);
  for (let i = 0; i < 3; i++) add(kit.block(0.2, 0.08, 2.4, '#9d7851', WOOD_Z), 4 + i * 0.24, 0.08, 0.5, -0.4);
  // Launch skids continue the hull's axis down towards the water.
  for (const x of [3.85, 4.9]) add(kit.block(0.22, 0.12, 4.2, '#826548', WOOD_Z), x, 0.05, 3.6, -0.45);
  add(kit.rope([5.5, 0.12, 3], [6.5, 0.12, 2.4], 0.08));
  // Pier and hand ropes, with separate lamps to show the light recipe.
  add(kit.block(3.2, 0.22, 6.8, '#887358', PLANKS), 1.6, -0.02, 6.1);
  for (const x of [0, 3.2]) {
    for (const z of [3, 6, 9]) add(kit.block(0.16, 1.5, 0.16, '#695039', TRUNK), x, 0.2, z);
    for (const z of [3, 6]) add(kit.rope([x, 0.85, z], [x, 0.85, z + 3], 0.22));
  }
  for (const [x, y, z] of lampPositions) add(kit.lamp(), x, y, z);
  add(kit.rope([-4, 2.8, -2.2], [2, 2.8, -2.2], 0.6));
  add(kit.block(6.2, 0.14, 0.15, '#795039', WOOD_X), -1, 3.6, -2.32);
  add(kit.block(0.18, 0.16, 5.5, '#795039', WOOD_Z), 2, 3.6, -4.8);
  return kit.join(p);
}
const lampPositions = [[-4.7, 0.8, 0.3], [0, 0.95, 6], [3.2, 0.95, 9], [4.6, 0.8, -4.8]];
async function start() {
  const drawing = new Drawing(document.querySelector('canvas')!);
  for (const _ of drawing.buildSteps()) { void _; }
  await tilesReady();
  const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.1, 250);
  const controls = new OrbitControls(camera, drawing.element);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 1.5; controls.maxDistance = 90;
  const moodInput = document.querySelector<HTMLSelectElement>('#mood')!, partInput = document.querySelector<HTMLSelectElement>('#part')!;
  for (const key of Object.keys(moods)) moodInput.add(new Option(key, key));
  for (const key of Object.keys(makers)) partInput.add(new Option(key, key));
  const person = new Person(makeBody(wearing('plaza', 0)), false);
  while (!bodiesReady()) await new Promise((done) => setTimeout(done, 30));
  const player = {
    id: 0, role: 'survivor', look: 0, status: 'up', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0.5, aim: 0.5, speed: 0, grounded: true, pose: 0, poseTime: 0,
    limp: 0, q: [0, 0, 0, 1], heldBy: -1, hiding: -1, carry: -1, grip: -1, stun: 0, windup: 0, swings: 0, stamina: 100, hold: 0, ledge: 0, food: 0, snared: 0, hp: 3, emote: 0, tilt: 0,
  } as unknown as Player;
  let scene: LitScene, mesh: THREE.Mesh, triangles = 0, builtPart = '';
  function reset() {
    const whole = partInput.value === 'Workshop';
    controls.target.set(0, whole ? 1.4 : 0.8, whole ? -2 : 0);
    camera.position.set(whole ? 14 : 5, whole ? 9 : 3.4, whole ? 20 : 6);
    const aspect = innerWidth / innerHeight;
    camera.fov = aspect < 0.8 ? 68 : 44;
    camera.updateProjectionMatrix();
    const scale = aspect < 0.8 ? 1.4 : aspect > 2 ? 0.85 : 1;
    camera.position.sub(controls.target).multiplyScalar(scale).add(controls.target);
    controls.update();
  }
  function rebuild() {
    const samePart = builtPart === partInput.value;
    if (scene) {
      scene.remove(person.root);
      if (samePart) scene.remove(mesh);
      scene.leave(); drawing.release(scene);
    }
    scene = new LitScene(moods[moodInput.value as keyof typeof moods]);
    if (!samePart) mesh = kit.solid([makers[partInput.value as keyof typeof makers]()], kit.surface);
    builtPart = partInput.value; scene.add(mesh);
    triangles = mesh.geometry.attributes.position.count / 3;
    if (partInput.value === 'Workshop') { scene.add(person.root); triangles += person.triangles; }
    scene.lights.forEach((lamp, i) => { lamp.position.set(...lampPositions[i % lampPositions.length] as [number, number, number]); lamp.position.y += 0.25; lamp.intensity = partInput.value === 'Workshop' ? 10 : 0; });
    scene.enter(drawing.renderer);
  }
  moodInput.value = new URLSearchParams(location.search).get('mood') ?? 'Golden hour';
  if (!(moodInput.value in moods)) moodInput.value = 'Day';
  partInput.value = 'Workshop';
  rebuild(); reset(); moodInput.onchange = rebuild;
  partInput.onchange = () => { rebuild(); reset(); };
  document.querySelector<HTMLButtonElement>('#reset')!.onclick = reset;
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  let frames = 0, total = 0;
  const stats = { triangles, calls: 0, drawMs: 0, frames: 0 };
  Object.assign(window, { scenery: { stats, camera, controls, drawing, setMood(name: string) { moodInput.value = name; rebuild(); }, setPart(name: string) { partInput.value = name; rebuild(); reset(); } } });
  function frame(t: number) {
    const before = performance.now(); controls.update(); WIND.value = t / 1000;
    if (partInput.value === 'Workshop') person.update(player, 1 / 60, t / 1000);
    drawing.draw(scene, camera, t / 1000, { every: 3 });
    total += performance.now() - before; frames++;
    if (frames % 30 === 0) {
      Object.assign(stats, { triangles, calls: drawing.stats.calls, drawMs: total / 30, frames }); total = 0;
      document.querySelector('output')!.textContent = `${Math.round(triangles / 1000)}k triangles · ${stats.calls} calls · ${stats.drawMs.toFixed(1)} ms submit`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch((error: unknown) => { document.querySelector('#error')!.textContent = `Could not draw scenery. ${String(error)}`; console.error(error); });

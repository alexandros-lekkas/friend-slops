/** A living example of the shared kit. Dev-only, with no effect on the game's first load. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as kit from '../src/render/kit';
import { cliff, meadow, rock, bush, fern, tree } from '../src/render/plants';
import { Drawing } from '../src/render/drawing';
import { LitScene, day, night, dawnMist, goldenHour, blueHour, lamplitNight, storm } from '../src/render/light';
import { PLANKS, TRUNK, WOOD_X, WOOD_Z, PLASTER } from '../src/render/patterns';
import { WIND } from '../src/render/surface';
import { tilesReady } from '../src/render/tiles';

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
  add(kit.block(19, 1.1, 15, '#645d4b', PLASTER, 0.4), 0, -0.6, -3);
  add(meadow(19, 6, 1.6), 0, 0, -7.5);
  add(meadow(3, 9, 2), -8, 0, -1); add(meadow(3, 9, 2), 8, 0, -1);
  add(kit.tiles(12, 7, '#9a8d77'), 0, 0.015, -0.5);
  for (const [x, y, z, s] of [[-10, -1.6, -10, 1.8], [1, -1, -14, 2.2], [13, -1.5, -14, 2.7], [-19, -2, -30, 4], [16, -2, -42, 5]]) add(cliff(7, 4, 3, x + 30).scale(s, s, s), x, y, z);
  const oak = tree(0.5), shrub = bush(), stone = rock();
  for (const [x, z, s] of [[-8, -7, 0.6], [7, -8, 0.85], [-13, -15, 0.85], [14, -21, 0.9], [-16, -26, 1.2]]) add(oak.clone().scale(s, s, s), x, 0, z);
  for (let i = 0; i < 18; i++) {
    const x = i % 2 ? 7.4 : -7.5, z = 3 - Math.floor(i / 2) * 1.3;
    add((i % 3 ? shrub : stone).clone().scale(0.45, 0.45, 0.45), x + Math.sin(i) * 0.6, 0, z, i);
    if (i % 4 === 0) add(fern(), x * 0.88, 0, z);
  }
  // Plaster workshop, brick base and timber framed gables.
  add(kit.block(6.2, 0.4, 4.8, '#9f705d', 8), -1, 0.2, -4.8);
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
  // Pier and hand ropes, with separate lamps to show the light recipe.
  add(kit.block(3.2, 0.22, 6.8, '#887358', PLANKS), 1.6, -0.02, 6.1);
  for (const x of [0, 3.2]) {
    for (const z of [3, 6, 9]) add(kit.block(0.16, 1.5, 0.16, '#695039', TRUNK), x, 0.2, z);
    for (const z of [3, 6]) add(kit.rope([x, 0.85, z], [x, 0.85, z + 3], 0.22));
  }
  for (const [x, y, z] of lampPositions) add(kit.lamp(), x, y, z);
  add(kit.rope([-4, 2.8, -2.2], [2, 2.8, -2.2], 0.6));
  add(kit.snow(3, 2, 0.3), 11, 5.5, -14);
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
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 1.5; controls.maxDistance = 55;
  const moodInput = document.querySelector<HTMLSelectElement>('#mood')!, partInput = document.querySelector<HTMLSelectElement>('#part')!;
  for (const key of Object.keys(moods)) moodInput.add(new Option(key, key));
  for (const key of Object.keys(makers)) partInput.add(new Option(key, key));
  let scene: LitScene, mesh: THREE.Mesh, triangles = 0;
  function reset() {
    const whole = partInput.value === 'Workshop';
    controls.target.set(whole ? 0 : 0, whole ? 1.4 : 0.8, whole ? -2 : 0);
    camera.position.set(whole ? 16 : 5, whole ? 11 : 3.4, whole ? 22 : 6);
    if (innerWidth < 600) camera.position.multiplyScalar(1.5);
    controls.update();
  }
  function rebuild() {
    if (scene) { scene.leave(); drawing.release(scene); }
    scene = new LitScene(moods[moodInput.value as keyof typeof moods]);
    const geo = makers[partInput.value as keyof typeof makers]();
    mesh = kit.solid([geo], kit.surface); scene.add(mesh);
    triangles = mesh.geometry.attributes.position.count / 3;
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

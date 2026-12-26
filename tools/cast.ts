/**
 * The people of cast.ts side by side in the daylight of the plaza, before lines that tell how tall they are. Open /tools/cast.html in the dev server.
 *   ?keys=plaza0,plaza1,3   who; everybody in plaza clothes otherwise
 *   ?turn=0|side|back   ?pose=stand|walk|run|wave|carry   ?near=1.4 from the chest up, aimed at that height   ?w=1600&h=900
 */
import * as THREE from 'three';
import '../src/render/shade';
import { PEOPLE, wearing } from '../src/render/cast';
import { LOCK } from '../src/render/locks';
import { KILLERS } from '../src/render/outfits';
import { Person, bodiesReady, makeBody } from '../src/render/person';
import { quality } from '../src/render/quality';
import { Emote } from '../src/sim/emotes';
import type { Player } from '../src/sim/game';

const q = new URLSearchParams(location.search);
const keys = q.get('keys')?.split(',') ?? PEOPLE.map((_, i) => wearing('plaza', i));
const [w, h] = [Number(q.get('w') ?? 1600), Number(q.get('h') ?? 900)];
const pose = q.get('pose') ?? 'stand';
quality.now.reach = 99;
const r = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true, preserveDrawingBuffer: true });
r.setSize(w, h);
r.toneMapping = THREE.CustomToneMapping;
r.toneMappingExposure = Number(q.get('light') ?? 1);
r.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8ec7d8');
scene.add(new THREE.HemisphereLight('#d8efff', '#b7d59a', 1.35));
const sun = new THREE.DirectionalLight('#fff3dc', 2.6);
sun.position.set(-4.2, 7.8, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#cbb994', roughness: 1 }));
floor.receiveShadow = true;
scene.add(floor);
// A line every ten centimetres, the darker ones at every half metre.
for (let i = 1; i <= 20; i++) {
  const line = new THREE.Mesh(new THREE.PlaneGeometry(40, i % 5 ? 0.004 : 0.01), new THREE.MeshBasicMaterial({ color: i % 5 ? '#79b2c4' : '#4f8ea3' }));
  line.position.set(0, i / 10, -0.9);
  scene.add(line);
}
const turn = { side: Math.PI / 2, back: Math.PI }[q.get('turn') ?? ''] ?? Number(q.get('turn') ?? 0);
const gap = Number(q.get('gap') ?? 1.05);
const people = keys.map((key, i) => {
  const p = {
    id: i, role: key in KILLERS ? 'killer' : 'survivor', look: 0, status: 'up', x: (i - (keys.length - 1) / 2) * gap, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: turn, aim: turn, speed: 0, grounded: true, pose: 0, poseTime: 0,
    limp: 0, q: [0, 0, 0, 1], heldBy: -1, hiding: -1, carry: -1, grip: -1, stun: 0, windup: 0, swings: 0, stamina: 100, hold: 0, ledge: 0, food: 0, snared: 0, hp: 3, emote: 0, tilt: 0,
  } as unknown as Player;
  const person = new Person(makeBody(key), key in KILLERS);
  scene.add(person.root);
  return { p, person };
});
while (!bodiesReady()) await new Promise((done) => setTimeout(done, 30));
const speed = { walk: 1.9, run: 6 }[pose] ?? 0;
for (let f = 0; f < Number(q.get('frames') ?? (speed ? 80 : 60)); f++) for (const { p, person } of people) {
  Object.assign(p, { speed, vx: Math.sin(turn) * speed, vz: Math.cos(turn) * speed });
  p.x += p.vx / 60;
  p.z += p.vz / 60;
  if (pose === 'carry') p.carry = 1;
  if (pose === 'wave') p.emote = Emote.wave;
  person.update(p, 1 / 60, f / 60);
}
// Nobody looks about on a picture that is there to compare them.
if (pose === 'stand') for (const { person } of people) {
  const { bones, rest } = person as unknown as { bones: THREE.Bone[]; rest: THREE.Vector3[] };
  bones[2].quaternion.identity();
  for (let n = LOCK; n < LOCK + 5 && bones[n]; n++) { bones[n].quaternion.identity(); bones[n].position.copy(bones[2].position).add(rest[n]).sub(rest[2]); }
}
const near = Number(q.get('near') ?? 0);
const cam = new THREE.PerspectiveCamera(near ? 13 : 20, w / h, 0.1, 60);
// Far off, so that nobody looks taller for standing in the middle.
const wide = keys.length * gap + 0.3, far = max(near ? 0.95 : 2.05, wide / (w / h)) / (2 * Math.tan((cam.fov * Math.PI) / 360));
const [x, z] = [people.reduce((sum, { p }) => sum + p.x / people.length, 0), people[0].p.z];
cam.position.set(x, near || 0.95, z + far);
cam.lookAt(x, near || 0.95, z);
await r.compileAsync(scene, cam);
r.render(scene, cam);
document.title = people.map(({ person }) => `${Math.round(person.triangles / 1000)}k`).join(' ');
document.body.dataset.ready = '1';
function max(a: number, b: number) { return a > b ? a : b; }

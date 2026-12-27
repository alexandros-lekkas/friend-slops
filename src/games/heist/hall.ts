import * as THREE from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import type { LitScene } from '../../render/light';
import { Actor, Place } from '../../render/stage';
import { wearing } from '../../render/cast';
import { walker } from '../../sim/stride';
import type { Anchors } from '../game';
import { beamOn, displays, goose, lasers, type Hall } from './rules';

type Part = THREE.BufferGeometry;
const brass = '#c79b52';
const cube = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
  shape(box(w, h, d), c, undefined, { at: [x, y, z] });
const orb = (x: number, y: number, z: number, r: number, c: string) =>
  shape(ball(r, 12), c, undefined, { at: [x, y, z] });
const rod = (x: number, y: number, z: number, r: number, h: number, c: string, turn: [number, number, number] = [0, 0, 0]) =>
  shape(tube(r, r, h, 9), c, undefined, { at: [x, y, z], turn });

/** A silly trophy, heavy enough that friends must leave together. */
export function bird(): THREE.Mesh {
  return solid([
    orb(0, 0.85, 0, 0.56, '#e7b74b'), orb(0, 1.28, -0.37, 0.29, '#f1cf78'),
    orb(0, 1.50, -0.52, 0.23, '#edc66a'), orb(0, 1.45, -0.77, 0.12, '#c77a3f'),
    ...[-1, 1].flatMap(s => [orb(s * 0.44, 0.95, 0.08, 0.27, '#f4d27c'),
      orb(s * 0.13, 1.56, -0.72, 0.028, '#2f2631'),
      rod(s * 0.24, 0.30, 0.15, 0.04, 0.36, '#c58d42')]),
    orb(0, 1.05, 0.58, 0.23, '#c79749'),
  ]);
}

function jewel(x: number, z: number, i: number) {
  const color = ['#6be3dc', '#e97b8c', '#baa4ed'][i % 3];
  const thing = solid([
    cube(0, 0.37, 0, 1.25, 0.74, 1.25, '#e7ddd0'),
    cube(0, 0.73, 0, 1.37, 0.10, 1.37, brass),
    cube(0, 0.83, 0, 1.15, 0.10, 1.15, '#fff1d8'),
    shape(tube(0.09, 0.3, 0.52, 6), color, undefined, { at: [0, 1.15, 0] }),
    orb(0, 1.44, 0, 0.12, '#fff5d3'),
    ...[-1, 1].flatMap(s => [-1, 1].map(t => cube(s * 0.53, 1.21, t * 0.53, 0.045, 0.73, 0.045, brass))),
    cube(0, 1.59, 0, 1.18, 0.06, 1.18, brass),
  ]);
  thing.position.set(x, 0, z);
  return thing;
}

function bones() {
  const p: Part[] = [];
  const ivory = '#dfd5b8';
  // A long neck, ribs, tail and ridiculous big toothed head float above the aisle.
  for (let i = 0; i < 15; i++) {
    const z = -13.4 + i * 0.43, y = 3.25 + Math.sin(i * 0.23) * 0.28;
    p.push(orb(0, y, z, 0.17, ivory));
    if (i > 2 && i < 12) for (const s of [-1, 1]) {
      p.push(rod(s * 0.52, y - 0.35, z, 0.07, 1.2, ivory, [0, 0, s * 0.72]));
      p.push(orb(s * 0.94, y - 0.75, z, 0.10, ivory));
    }
  }
  p.push(rod(0, 3.65, -14.6, 0.16, 1.25, ivory, [0.8, 0, 0]));
  p.push(orb(0, 4.17, -15.1, 0.47, ivory));
  p.push(cube(0, 3.96, -15.45, 0.67, 0.20, 0.72, ivory));
  for (const s of [-1, 1]) {
    p.push(orb(s * 0.25, 4.23, -15.43, 0.105, '#42372b'));
    p.push(rod(s * 0.76, 1.9, -8.9, 0.12, 2.5, ivory, [0, 0, s * 0.17]));
    p.push(rod(s * 0.72, 3.1, -11.7, 0.14, 2.3, ivory, [0, 0, s * 0.16]));
  }
  const mesh = solid(p, surface);
  mesh.castShadow = true;
  return mesh;
}

function portrait(x: number, z: number, i: number) {
  const s = Math.sign(x), group = new THREE.Group();
  group.position.set(x - s * 0.38, 3.4, z);
  group.rotation.y = s * Math.PI / 2;
  group.add(solid([
    cube(0, 0, 0, 0.12, 2.3, 1.6, brass),
    cube(-s * 0.025, 0, 0, 0.13, 1.94, 1.26, ['#516b75', '#945e64', '#68805f', '#5f607c'][i % 4]),
    orb(-s * 0.11, 0.05, 0, 0.48, ['#c49a76', '#e0b595', '#9d7059'][i % 3]),
    orb(-s * 0.12, -0.6, 0, 0.55, ['#63505b', '#594d75', '#365762'][i % 3]),
    orb(-s * 0.14, 0.47, 0, 0.36, ['#352d3e', '#6c4c33', '#2d313b'][i % 3]),
  ]));
  const eyes = new THREE.Group();
  for (const side of [-1, 1]) eyes.add(solid([
    orb(-s * 0.47, 0.15, side * 0.17, 0.095, '#fff1e3'),
    orb(-s * 0.55, 0.15, side * 0.17, 0.045, '#211d24'),
  ]));
  group.add(eyes);
  return { group, eyes };
}

function vase(x: number, z: number, color: string) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.add(solid([
    cube(0, 0.33, 0, 1.3, 0.65, 1.3, '#d5c6ad'),
    rod(0, 1.08, 0, 0.28, 0.74, color),
    orb(0, 1.38, 0, 0.38, color),
    rod(0, 1.69, 0, 0.32, 0.13, brass),
  ]));
  return group;
}

function bag() {
  const group = new THREE.Group();
  group.add(solid([
    orb(0, -0.2, -0.29, 0.35, '#a7794e'),
    rod(0, 0.1, -0.29, 0.18, 0.25, '#8c5d39'),
    rod(0, 0.23, -0.29, 0.15, 0.055, brass),
  ]));
  group.position.set(0, 0.15, -0.36);
  return group;
}

function glyph(text: string) {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff1bd';
  ctx.shadowColor = '#543c25'; ctx.shadowBlur = 8; ctx.fillText(text, 64, 82);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false }));
  sprite.scale.set(1.25, 1.25, 1);
  return sprite;
}

function watchman(scene: LitScene, sleeping = false) {
  const actor = new Actor(new Place(0, 0, 0), wearing('plaza', 1), [0, 0], 0, false, sleeping ? 0.7 : 0.3).enter(scene);
  const cap = solid([
    orb(0, 0.05, 0, 0.31, '#2a3745'),
    cube(0, -0.08, 0.22, 0.70, 0.09, 0.37, '#1d2835'),
    cube(0, 0.09, 0.3, 0.08, 0.08, 0.08, brass),
  ]);
  actor.person.wear(cap);
  const lamp = new THREE.SpotLight('#ffe0a0', sleeping ? 0 : 24, 8, 0.42, 0.58, 1.6);
  const target = new THREE.Object3D(); scene.add(lamp, target); lamp.target = target;
  const call = glyph('hm?'); scene.add(call);
  return { actor, lamp, target, call };
}

export function hall(scene: LitScene) {
  const parts: Part[] = [];
  // Polished parquet in a herringbone-like pattern; marble is confined to the edge.
  parts.push(cube(0, -0.16, -6, 21.5, 0.28, 25.8, '#54463d'));
  for (let zi = 0; zi < 42; zi++) for (let xi = 0; xi < 20; xi++) {
    const x = (xi - 9.5) * 1.04, z = 6.1 - zi * 0.59;
    const color = ['#a77a50', '#bd9061', '#926946', '#b98756'][(xi * 7 + zi * 3) % 4];
    parts.push(cube(x, 0.005, z, 1.01, 0.025, 0.55, color));
  }
  for (const s of [-1, 1]) {
    parts.push(cube(s * 9.65, 0.04, -6, 1.65, 0.07, 25, '#d8c9b4'));
    parts.push(cube(s * 8.81, 0.07, -6, 0.065, 0.03, 25, brass));
    for (let i = 0; i < 23; i++) {
      parts.push(cube(s * 8.15, 0.06, 5.5 - i, 1.55, 0.055, 0.89, i % 2 ? '#916849' : '#aa7752'));
      parts.push(cube(s * 8.15, 0.09, 5.04 - i, 1.5, 0.01, 0.025, '#493c35'));
    }
  }
  parts.push(cube(0, 0.035, -6, 2.35, 0.038, 24.3, '#873e44'));
  for (const x of [-1.22, 1.22]) parts.push(cube(x, 0.07, -6, 0.06, 0.018, 24.3, brass));
  for (const s of [-1, 1]) {
    const x = s * 10.85;
    parts.push(cube(x, 2.9, -6, 0.32, 5.8, 26, '#373744'));
    parts.push(cube(x - s * 0.22, 0.36, -6, 0.32, 0.72, 26, '#d7c7af'));
    for (const z of [-16.5, -11.5, -6.5, -1.5, 3.5]) {
      parts.push(cube(x - s * 0.52, 2.8, z, 0.72, 5.6, 0.72, '#d9cbb8'));
      parts.push(cube(x - s * 0.52, 5.6, z, 1.0, 0.28, 1.0, brass));
      parts.push(cube(x - s * 0.52, 0.26, z, 1.0, 0.52, 1.0, '#a28c78'));
    }
    for (const z of [-14, -9, -4, 1]) {
      // Tall blue windows read as moonlit openings behind the gallery objects.
      parts.push(cube(x - s * 0.16, 3.25, z, 0.04, 3.55, 2.36, brass));
      parts.push(cube(x - s * 0.21, 3.25, z, 0.04, 3.33, 2.15, '#42637a'));
      parts.push(cube(x - s * 0.24, 3.25, z, 0.04, 3.29, 0.055, '#c0dcea'));
      parts.push(cube(x - s * 0.24, 3.25, z, 0.04, 0.055, 2.1, '#c0dcea'));
      parts.push(cube(x - s * 0.27, 1.48, z, 0.18, 0.20, 2.45, '#e5d7bd'));
    }
  }
  // Lintels divide the long hall into three galleries while leaving the floor open.
  for (const z of [-5.5, -12.5]) {
    for (const s of [-1, 1]) parts.push(cube(s * 6.3, 4.6, z, 0.42, 2.4, 0.55, '#d8c7ad'));
    parts.push(cube(0, 5.48, z, 13.0, 0.5, 0.6, '#d8c7ad'));
    parts.push(cube(0, 5.79, z, 13.0, 0.11, 0.65, brass));
  }
  parts.push(cube(0, 3.1, -19.0, 22, 6.2, 0.32, '#343642'));
  parts.push(cube(0, 3.3, -18.72, 5.2, 4.7, 0.10, brass));
  parts.push(cube(0, 3.3, -18.62, 4.75, 4.28, 0.1, '#4a505e'));
  parts.push(orb(0, 3.15, -18.45, 1.15, '#dab467'));
  for (const x of [-2.35, 2.35]) parts.push(cube(x, 2.5, 6.05, 0.42, 5.0, 0.50, '#e4d2b7'));
  parts.push(cube(0, 5.03, 6.05, 5.1, 0.38, 0.55, brass));
  parts.push(cube(0, 4.55, 6.04, 4.2, 0.12, 0.27, '#91e2bd'));
  scene.add(solid(parts, surface));

  // Moonlight is long and legible across the wood, separate from the parquet material.
  const moon = new THREE.MeshBasicMaterial({ color: '#bcd6e7', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
  for (const s of [-1, 1]) for (const z of [-14, -9, -4, 1]) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.5), moon);
    stripe.rotation.x = -Math.PI / 2; stripe.rotation.z = s * 0.27;
    stripe.position.set(s * 6.0, 0.105, z + 0.6); scene.add(stripe);
  }
  scene.lights.forEach((light, i) => {
    light.color.set(i % 2 ? '#e9c18e' : '#ffe2ac'); light.intensity = i % 2 ? 30 : 24;
    light.position.set(i % 2 ? 7 : -7, 4.9, 4 - i * 4.5);
  });

  const jewels = displays.map((p, i) => { const v = jewel(p.x, p.z, i); scene.add(v); return v; });
  const prize = bird(); prize.scale.setScalar(1.22); prize.position.set(goose.x, 0.9, goose.z);
  const prizeLight = new THREE.PointLight('#f8c559', 10, 5); prizeLight.position.set(0, 2.5, -16);
  const pedestal = solid([cube(0, 0.42, 0, 2.4, 0.84, 2.4, '#e4d5c1'), cube(0, 0.89, 0, 2.55, 0.12, 2.55, brass)]);
  pedestal.position.set(goose.x, 0, goose.z); scene.add(prize, pedestal, prizeLight);
  scene.add(bones());
  // A mummy sarcophagus, suits of armour and vases make the sides into exhibits.
  scene.add(solid([
    cube(9.72, 1.8, -12.3, 0.65, 3.35, 1.25, '#9d7250'),
    cube(9.3, 1.8, -12.3, 0.12, 3.05, 1.08, brass),
    orb(9.21, 2.8, -12.3, 0.26, '#d8c4a0'),
    ...Array.from({ length: 8 }, (_, i) => cube(9.2, 0.75 + i * 0.24, -12.3, 0.04, 0.035, 0.8, '#ebd8b6')),
  ]));
  for (const z of [-3.6, -10.1, -16.3]) for (const s of [-1, 1]) {
    scene.add(solid([
      rod(s * 9.5, 1.1, z, 0.38, 1.15, '#848a91'),
      orb(s * 9.5, 1.91, z, 0.34, '#abb3b9'),
      cube(s * 9.5, 1.42, z + 0.25, 0.45, 0.23, 0.15, brass),
      rod(s * 9.5, 0.45, z, 0.18, 0.8, '#585964'),
    ]));
  }
  const vases = [vase(-9.35, -7.4, '#6e8b8b'), vase(9.3, -2.0, '#a4686e'), vase(-9.3, -15.3, '#927ea3')];
  vases.forEach(v => scene.add(v));
  const portraits = [-10.6, 10.6].flatMap((x, s) => [-14, -9, -4, 1].map((z, i) => portrait(x, z, i + s)));
  portraits.forEach(p => scene.add(p.group));

  const shutter = solid([cube(0, 2.2, 0, 4.6, 4.4, 0.12, '#4d505c'),
    ...Array.from({ length: 11 }, (_, i) => cube(0, 0.2 + i * 0.4, 0.09, 4.6, 0.035, 0.05, brass))], surface);
  shutter.position.set(0, 5.2, 5.98); scene.add(shutter);
  const beams = lasers.map(z => {
    const b = solid([cube(0, 0.77, 0, 12, 0.045, 0.045, '#ff3d61'), ...[-1, 1].map(s => orb(s * 6, 0.77, 0, 0.17, '#ff7a85'))]);
    b.position.z = z; scene.add(b); return b;
  });
  let guards: ReturnType<typeof watchman>[] | undefined;
  let sleeper: ReturnType<typeof watchman> | undefined;
  scene.add(solid([cube(-9.2, 0.47, -17.2, 1.2, 0.25, 1.2, '#734c3e'),
    cube(-9.2, 1.13, -17.8, 1.2, 1.5, 0.20, '#734c3e'),
    ...[-1, 1].flatMap(s => [-1, 1].map(t => cube(-9.2 + s * 0.48, 0.23, -17.2 + t * 0.48, 0.12, 0.46, 0.12, '#5c3a32')))]));
  const bags: THREE.Group[] = [];
  return (w: Hall, dt: number, _seconds: number, _me: number, people: Anchors[]) => {
    // Play measures static scene bounds immediately after construction. Cast
    // bodies load asynchronously, so put them on stage on the first frame.
    guards ??= [watchman(scene), watchman(scene)];
    sleeper ??= watchman(scene, true);
    const { clock, state, players } = w;
    jewels.forEach((j, i) => { j.visible = clock >= state.refill[i]; });
    prize.visible = clock >= state.returned;
    const [a, b] = state.lift.map(id => players[id]);
    prize.position.set(b ? (a.x + b.x) / 2 : goose.x, b ? 0.8 + Math.max(a.y, b.y) : 0.9,
      b ? (a.z + b.z) / 2 : goose.z);
    prize.scale.setScalar(b ? 0.65 : 1.22);
    prizeLight.position.copy(prize.position).add(new THREE.Vector3(0, 1.4, 0));
    prizeLight.intensity = prize.visible ? 10 : 0;
    shutter.position.y = clock >= 90 ? 0 : 5.2;
    beams.forEach((beam, i) => { beam.visible = beamOn(clock, i); });
    guards.forEach((g, i) => {
      const stateGuard = state.guards[i], awake = !stateGuard.asleep;
      const speed = stateGuard.alert > clock ? 3.2 : awake ? 1.2 : 0;
      g.actor.mood.scared = stateGuard.alert > clock ? 0.6 : 0;
      g.actor.walk({ ...walker(stateGuard.x, stateGuard.z, stateGuard.yaw), speed, grounded: true }, dt, clock);
      g.lamp.visible = awake;
      g.lamp.position.set(stateGuard.x + Math.sin(stateGuard.yaw) * 0.3, 1.1, stateGuard.z + Math.cos(stateGuard.yaw) * 0.3);
      g.target.position.set(stateGuard.x + Math.sin(stateGuard.yaw) * 3, 0, stateGuard.z + Math.cos(stateGuard.yaw) * 3);
      g.call.visible = stateGuard.alert > clock || stateGuard.asleep;
      g.call.position.set(stateGuard.x, 2.5, stateGuard.z);
      g.call.material.map = stateGuard.asleep ? asleepMap : alertMap;
    });
    sleeper.actor.walk({ ...walker(-9.2, -17.2, 0), speed: 0, grounded: true }, dt, clock);
    sleeper.actor.person.root.rotation.z = 0.28; sleeper.lamp.visible = false;
    sleeper.call.visible = true; sleeper.call.position.set(-9.2, 2.5, -17.2); sleeper.call.material.map = asleepMap;
    people.forEach((anchor, i) => {
      const sack = bags[i] ??= bag();
      if (sack.parent !== anchor.chest) anchor.chest.add(sack);
      const load = state.bags[i]?.loot ?? 0;
      sack.visible = load > 0;
      sack.scale.setScalar(Math.min(1.65, 0.65 + load * 0.095));
      sack.rotation.z = Math.sin(clock * 10 + i) * Math.min(0.13, load * 0.012);
    });
    vases.forEach((v, i) => { const near = players.some(p => p.here && Math.hypot(p.x - v.position.x, p.z - v.position.z) < 1.7);
      v.rotation.z = near ? Math.sin(clock * 14 + i) * 0.13 : 0; });
    portraits.forEach(p => { const near = players.find(q => q.here);
      p.eyes.position.z = near ? THREE.MathUtils.clamp((near.z - p.group.position.z) * 0.025, -0.07, 0.07) : 0; });
  };
}

const alertMap = glyph('hm?').material.map!;
const asleepMap = glyph('Zz').material.map!;

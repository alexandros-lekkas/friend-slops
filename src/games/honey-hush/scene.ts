import { BufferGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry } from 'three';
import type { Anchors } from '../game';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { WOOD_X, WOOD_Z } from '../../render/patterns';
import { day, type LitScene, type Mood } from '../../render/light';
import { bear } from './bear';
import { HOME, POTS, type HoneyWorld } from './rules';

export const winter: Mood = {
  ...day, sun: ['#e3edff', 1.9], sky: ['#b8cee0', '#665241', 0.85],
  direction: [-0.65, 0.8, 0.55], fog: ['#879db1', 0.022], zenith: '#7c99b6',
  exposure: 1.12, lamps: [13, 2, 3], bloom: 0.12,
};
const snow = '#d5e2e7', stone = '#65717a';
const lump = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color = stone, seed = 0) =>
  shape(new IcosahedronGeometry(1, 1), color, 0.32, { at: [x, y, z], size: [sx, sy, sz], turn: [seed * 0.7, seed, seed * 0.13] });
const ell = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string) =>
  shape(ball(1, 14), color, undefined, { at: [x, y, z], size: [sx, sy, sz] });

function jar(scale = 1) {
  const g = new Group();
  g.add(solid([
    shape(tube(0.42, 0.31, 0.65, 14), '#aa632a', undefined, { at: [0, 0.34, 0] }),
    shape(tube(0.46, 0.46, 0.11, 14), '#d19a55', undefined, { at: [0, 0.64, 0] }),
    shape(tube(0.39, 0.39, 0.025, 20), '#e6b042', undefined, { at: [0, 0.705, 0] }),
    ell(0.23, 0.52, 0.31, 0.08, 0.2, 0.055, '#e7b23d'),
    shape(box(0.22, 0.23, 0.025), '#ecce8b', undefined, { at: [0, 0.35, 0.37] }),
  ], surface));
  g.scale.setScalar(scale); return g;
}

export function scene(scene: LitScene) {
  const ground: BufferGeometry[] = [shape(box(100, 0.5, 100), snow, undefined, { at: [0, -0.31, 0] }),
    shape(box(12.8, 0.08, 14), '#766b5b', undefined, { at: [0, -0.045, -3] })];
  // Ragged snow fingers reach into the cave. Worn trails join the two honey shelves.
  for (let i = 0; i < 20; i++) ground.push(ell((i - 9.5) * 0.64, -0.08, 2.3 + Math.sin(i * 4) * 0.6, 0.62, 0.12, 1.2 + i % 3 * 0.2, snow));
  for (let i = 0; i < 60; i++) {
    const x = Math.sin(i * 2.39) * (2 + i % 5), z = Math.cos(i * 1.71) * 6 - 1;
    ground.push(ell(x, -0.01, z, 0.12 + i % 4 * 0.04, 0.025, 0.2, i % 2 ? '#8a7e68' : '#5c564d'));
  }
  // A line of branches marks where a stolen jar becomes safe.
  for (let i = 0; i < 9; i++) ground.push(shape(tube(0.055, 0.075, 1.1, 7), '#705540', WOOD_X, { at: [(i - 4) * 1.25, 0.05, HOME], turn: [0, 0, Math.PI / 2] }));
  scene.add(solid(ground, surface));
  const cliffs: BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 11; i++) {
      const x = side * (7.3 + Math.sin(i * 1.7) * 0.5), z = 3 - i * 1.45, h = 2.5 + (i % 3) * 0.7;
      cliffs.push(lump(x, h * 0.48, z, 1.6, h, 1.5, i % 2 ? '#69747b' : '#77818a', i));
      cliffs.push(lump(x, h * 1.33, z, 1.5, 0.45, 1.4, snow, i));
      if (i < 4) cliffs.push(lump(side * 6.9, 0.2, z + 0.1, 1.2, 0.4, 1.5, snow, i));
    }
  }
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 1.45;
    cliffs.push(lump(x, 2.6, -10, 1.7, 3.2, 1.5, '#57616a', i + 5));
    cliffs.push(lump(x, 5.3, -9, 1.8, 1, 2.2, '#68737d', i + 2));
    if (i % 2) cliffs.push(shape(tube(0.22, 0.015, 1.2, 6), '#c0d6df', undefined, { at: [x, 4.7, -7.6] }));
  }
  // A deep overhang makes the honey end a den, with the entrance open to winter.
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 1.65;
    cliffs.push(lump(x, 6.15 + Math.sin(i * 2) * 0.2, -5.7, 2, 1.2, 3.6, '#4c5963', i + 17));
    cliffs.push(lump(x, 7.05, -4.5, 2, 0.45, 3.1, snow, i + 17));
    if (i % 2 === 0) cliffs.push(shape(tube(0.2, 0.015, 0.85, 6), '#c0d6df', undefined, { at: [x, 4.8, -2.9] }));
  }
  scene.add(solid(cliffs, surface));
  const forest: BufferGeometry[] = [];
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1, x = side * (9 + i % 5 * 3), z = 6 + Math.floor(i / 2) * 2.5, h = 5 + i % 4;
    forest.push(shape(tube(0.12, 0.28, h, 9), '#635744', WOOD_Z, { at: [x, h / 2, z] }));
    for (let j = 0; j < 5; j++) {
      const y = h * (0.32 + j * 0.14), r = (1 - j / 6) * 2;
      forest.push(shape(tube(0.04, r, 2.1, 9), '#425c60', undefined, { at: [x, y, z], turn: [0, i + j, 0] }));
      forest.push(shape(tube(0.04, r * 0.88, 1.5, 9), '#c5d7df', undefined, { at: [x, y + 0.35, z], turn: [0, i + j, 0] }));
    }
    forest.push(lump(x, 0.1, z, 2.3, 0.5, 2, snow, i));
  }
  scene.add(solid(forest, surface));
  const nest: BufferGeometry[] = [];
  for (let i = 0; i < 85; i++) {
    const a = i * 2.39996, r = 1 + (i % 13) / 13 * 2.2;
    nest.push(shape(tube(0.025, 0.04, 0.9, 5), i % 2 ? '#9a8259' : '#b39b6d', WOOD_X, { at: [Math.sin(a) * r, 0.04 + i % 3 * 0.025, -7.2 + Math.cos(a) * r * 0.6], turn: [Math.PI / 2, 0, a] }));
  }
  scene.add(solid(nest, surface));
  const sleeper = bear(); sleeper.root.position.set(0, 0, -7.1); scene.add(sleeper.root);
  for (const x of POTS) {
    const shelf = solid([lump(x, 0.14, -5, 1.2, 0.3, 0.9, '#62605a', x), ell(x, 0.015, -4.45, 1.05, 0.025, 0.85, '#c49546')], surface); scene.add(shelf);
    for (let i = 0; i < 3; i++) { const pot = jar(1 + i * 0.1); pot.position.set(x + (i - 1) * 0.65, 0.35, -5.1 - (i % 2) * 0.35); scene.add(pot); }
  }
  // The empty sled is the bank: its warm timber is visible against the snow.
  const sled = solid([
    ...[-1, 1].map(s => shape(box(0.1, 0.16, 2), '#5b4535', WOOD_Z, { at: [s * 0.64 - 4.6, 0.12, 6.2] })),
    ...Array.from({ length: 6 }, (_, i) => shape(box(1.5, 0.12, 0.22), '#a88356', WOOD_X, { at: [-4.6, 0.3, 5.5 + i * 0.27] })),
  ], surface); scene.add(sled);
  const homeJars = Array.from({ length: 9 }, (_, i) => { const p = jar(0.6); p.position.set(-5.08 + i % 3 * 0.47, 0.36, 5.7 + Math.floor(i / 3) * 0.45); scene.add(p); return p; });
  // Frost, loose pebbles and fallen timber break the edge into human-sized detail.
  const detail: BufferGeometry[] = [];
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1, x = side * (5.9 + (i % 7) * 0.16), z = (i % 27) * 0.5 - 6;
    detail.push(lump(x, 0.07, z, 0.12 + i % 3 * 0.07, 0.12, 0.2, i % 4 ? '#7c8790' : snow, i));
    if (i % 4 === 0) detail.push(shape(tube(0.01, 0.025, 0.5, 5), '#968b76', undefined, { at: [x, 0.23, z], turn: [0.3, i, 0.3] }));
  }
  scene.add(solid(detail, surface));
  scene.lights.forEach((light, i) => {
    light.color.set('#ffcc7b'); light.intensity = i < 2 ? 18 : 24;
    light.position.set(i < 2 ? POTS[i] : -0.8, i < 2 ? 2.4 : 3.8, i < 2 ? -4 : -3.7);
  });
  const ring = new Mesh(new RingGeometry(2.43, 2.5, 64), new MeshBasicMaterial({ color: '#e7be65', transparent: true, opacity: 0.75, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.035; scene.add(ring);
  const pebble = solid([lump(0, 0, 0, 0.1, 0.08, 0.12, '#333d47')], surface); scene.add(pebble);
  const breaths = Array.from({ length: 3 }, () => {
    const p = new Mesh(ball(1, 12), new MeshBasicMaterial({ color: '#d5e3e5', transparent: true, opacity: 0, depthWrite: false })); scene.add(p); return p;
  });
  const flakes = new Float32Array(100 * 3);
  for (let i = 0; i < 100; i++) { flakes[i * 3] = Math.sin(i * 9.7) * 15; flakes[i * 3 + 1] = (i * 1.37) % 9; flakes[i * 3 + 2] = 3.5 + (i * 1.93) % 22; }
  const flakeGeo = new BufferGeometry(); flakeGeo.setAttribute('position', new Float32BufferAttribute(flakes, 3));
  const snowfall = new Points(flakeGeo, new PointsMaterial({ size: 0.045, color: '#e8f1f5', transparent: true, opacity: 0.7, depthWrite: false })); scene.add(snowfall);
  const carried: Group[] = [];
  let alert = 0;
  return (w: HoneyWorld, dt: number, seconds: number, _me: number, people: Anchors[]) => {
    const s = w.state, asleep = s.phase === 'sleep', target = asleep ? 0 : s.phase === 'settle' ? 0.15 : s.phase === 'stir' ? 0.65 : 1;
    alert += (target - alert) * Math.min(1, dt * (target > alert ? 3.5 : 1.5));
    const breath = Math.sin(seconds * 1.5);
    sleeper.chest.scale.set(1 + breath * 0.018 * (1 - alert), 1 + breath * 0.04 * (1 - alert), 1 + breath * 0.025);
    sleeper.chest.position.y = 1.65 + alert * 0.15;
    sleeper.head.rotation.x = 0.2 * (1 - alert) - alert * 0.08 + breath * 0.035;
    sleeper.head.rotation.z = -0.1 * (1 - alert);
    sleeper.head.rotation.y = alert * (s.noise ? Math.atan2(s.noise.x, s.noise.z + 7.1) : Math.sin(seconds * 0.75) * 0.32);
    sleeper.jaw.rotation.x = (1 - alert) * (0.09 + Math.max(0, breath) * 0.22);
    sleeper.eyes.forEach(eye => eye.scale.y = Math.max(0.06, alert));
    sleeper.brows.forEach((b, i) => b.rotation.z = (i ? -1 : 1) * alert * 0.18);
    const swipe = Math.max(0, 1 - (w.clock - s.swat) / 0.75);
    sleeper.paws.forEach((p, i) => { const active = (s.swatX < 0 ? 0 : 1) === i; p.rotation.z = (i ? 1 : -1) * (alert * 0.08 + (active ? Math.sin(swipe * Math.PI) * 1.2 : 0)); p.rotation.x = active ? -Math.sin(swipe * Math.PI) * 0.8 : 0; });
    for (const [i, puff] of breaths.entries()) {
      const t = ((seconds * 0.48 + i / 3) % 1); puff.position.set(-0.2 + t * 0.5, 2.6 + t * 0.45, -4.9 + t * 1.1);
      puff.scale.setScalar(0.12 + t * 0.35); puff.material.opacity = (1 - alert) * Math.sin(t * Math.PI) * 0.16;
    }
    ring.visible = !!s.noise; pebble.visible = !!s.noise && w.clock - s.noise.at < 0.45;
    if (s.noise) {
      ring.position.set(s.noise.x, 0.035, s.noise.z); ring.material.opacity = s.phase === 'watch' ? 0.85 : 0.35 + Math.sin(seconds * 12) * 0.15;
      const t = Math.min(1, (w.clock - s.noise.at) / 0.45);
      pebble.position.set(s.noise.fromX * (1 - t) + s.noise.x * t, 1 * (1 - t) + Math.sin(t * Math.PI) * 1.6, s.noise.fromZ * (1 - t) + s.noise.z * t);
    }
    for (const p of w.players) {
      if (!people[p.id]) continue;
      if (!carried[p.id]) { const pot = jar(0.44); pot.position.set(0, -0.12, 0); people[p.id].hand.add(pot); carried[p.id] = pot; }
      if (carried[p.id].parent !== people[p.id].hand) people[p.id].hand.add(carried[p.id]);
      carried[p.id].visible = s.pockets[p.id].honey > 0;
      carried[p.id].scale.setScalar(0.38 + s.pockets[p.id].honey * 0.06);
    }
    const banked = s.pockets.reduce((sum, p) => sum + p.bank, 0);
    homeJars.forEach((p, i) => p.visible = i < banked);
    snowfall.position.y = -(seconds * 0.22) % 3;
  };
}

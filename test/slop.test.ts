import { expect, it, vi } from 'vitest';
import { BANK } from '../src/audio/bank';
import { chirpOf } from '../src/plaza/chirps';
import * as THREE from 'three';
import { makeSlop } from '../src/plaza/mascot';
import { outline, Slop, type Around } from '../src/plaza/slop';

it('has a sound for every letter, and none for what is no letter', () => {
  for (const c of 'abcdefghijklmnopqrstuvwxyzABCXYZ') {
    const { name, take } = chirpOf(c)!;
    expect(BANK).toHaveProperty([name]);
    expect(take).toBeLessThan(BANK[name].takes!);
  }
  for (const c of ' .!?,\'éж1') expect(chirpOf(c)).toBeUndefined();
});
it('is a star with five points, upright and the same on both sides', () => {
  const tip = outline(0);
  expect(tip).toBeCloseTo(1, 1);
  for (let i = 0; i < 5; i++) {
    expect(outline((i / 5) * Math.PI * 2)).toBeCloseTo(tip, 3);
    expect(outline(((i + 0.5) / 5) * Math.PI * 2)).toBeLessThan(tip * 0.85);
  }
  for (const a of [0.2, 0.5, 1.1, 2.3]) expect(outline(-a)).toBeCloseTo(outline(a), 6);
});

it('shares the meshes across portraits but keeps poses independent and repeatable', () => {
  const a = makeSlop(), b = makeSlop();
  const meshes = (root: THREE.Group) => {
    const all: THREE.Mesh[] = [];
    root.traverse(o => { if (o instanceof THREE.Mesh) all.push(o); });
    return all;
  };
  const one = meshes(a.root), two = meshes(b.root);
  expect(one.length + one.filter(m => m.castShadow).length).toBeLessThan(8);
  expect(one[0].geometry).toBe(two[0].geometry);
  const bounds = (root: THREE.Group) => new THREE.Box3().setFromObject(root, true);
  const plain = bounds(a.root);
  a.pose({ wave: 1, roll: 0.3, blink: 1, stretch: 0.15 });
  expect(bounds(a.root)).not.toEqual(plain);
  expect(bounds(b.root)).toEqual(plain);
  a.pose();
  expect(bounds(a.root)).toEqual(plain);
});

it('stays clear of the lens through a cut, a wall and a return from a gate', () => {
  const part = () => ({ append() {} });
  vi.stubGlobal('document', { createElement: part, body: part(), getElementById: () => null });
  try {
    const s = new Slop(), camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 160);
    const mine = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, yaw: Math.PI, room: 0, actor: { p: { emote: 0 } }, peer: 'me' };
    const me: Around = { x: 0, z: 0, yaw: Math.PI, title: false, tall: false, camera, mine, host: mine, people: [mine] };
    for (const aspect of [16 / 9, 390 / 844]) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      me.tall = aspect < 1;
      for (const [z, distance] of [[12, 4.8], [12, 0.6], [14.6, 0.6], [-8, 2.4]]) {
        me.z = mine.z = z;
        camera.position.set(0, 1.97, z + distance);
        camera.updateMatrixWorld();
        s.update(1 / 60, 0, me, (x, y, z, v) => v.set(x, y, z));
        const point = s.seen(camera);
        expect(point.x).toBeGreaterThan(0.08);
        expect(point.x).toBeLessThan(0.92);
        expect(camera.position.z - s.root.position.z).toBeGreaterThan(3);
      }
    }
  } finally { vi.unstubAllGlobals(); }
});

it('keeps celebrating the winner when another friend jumps', () => {
  const part = () => ({ append() {} });
  vi.stubGlobal('document', { createElement: part, body: part(), getElementById: () => null });
  try {
    const s = new Slop(), camera = new THREE.PerspectiveCamera();
    camera.position.z = 6;
    camera.updateMatrixWorld();
    const friend = (peer: string) => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, yaw: 0, room: 0, actor: { p: { emote: 0 } }, peer });
    const winner = friend('winner'), other = friend('other');
    const me: Around = { x: 0, z: 0, yaw: 0, title: false, tall: false, camera, mine: winner, host: winner, people: [winner, other] };
    const step = () => s.update(1 / 60, 0, me, (x, y, z, v) => v.set(x, y, z));
    step();
    s.cheer(winner);
    other.grounded = false;
    for (let i = 0; i < 60; i++) step();
    expect(s['trick']?.kind).toBe('spin');
    expect(s['focus']).toBe(winner);
  } finally { vi.unstubAllGlobals(); }
});

it('sounds each letter when it appears, pauses for punctuation and stops when hushed', () => {
  const part = () => ({ append() {}, textContent: '' });
  const bubble = part(), words = part(), rest = part(), parts = [bubble, words, rest];
  vi.stubGlobal('document', { createElement: () => parts.shift(), body: part() });
  try {
    const s = new Slop(), camera = new THREE.PerspectiveCamera();
    camera.position.z = 5;
    camera.updateMatrixWorld();
    const me = { x: 0, z: 0, yaw: 0, title: true, tall: false, camera, people: [] };
    const step = () => s.update(0.01, 0, me, (x, y, z, v) => v.set(x, y, z));
    const beats: number[] = [];
    let tick = 0;
    s.voice = () => beats.push(tick);
    s.say('A, B!');
    for (; tick < 60; tick++) {
      step();
      expect(beats.length).toBe(words.textContent.replace(/[^A-Z]/g, '').length);
    }
    expect(beats).toHaveLength(2);
    expect(beats[1] - beats[0]).toBeGreaterThan(25);
    s.say('Again!');
    s.hush();
    for (; tick < 100; tick++) step();
    expect(beats).toHaveLength(2);
  } finally { vi.unstubAllGlobals(); }
});

it('keeps the eyes ahead of the turn, overshoots a glance and settles without snapping', async () => {
  const { Eyes } = await import('../src/plaza/eyes');
  const eyes = new Eyes(), target = new THREE.Vector2(.15, .06);
  const first = eyes.follow(1 / 60, target, 'happy', 0);
  expect(first.x).toBeGreaterThan(eyes.turn.x);
  expect(first.happy).toBeGreaterThan(0);
  expect(first.happy).toBeLessThan(1);
  let peak = 0;
  for (let i = 0; i < 90; i++) peak = Math.max(peak, eyes.follow(1 / 60, target, 'happy', 0).x);
  expect(peak).toBeGreaterThan(target.x);
  expect(peak).toBeLessThan(1.12 * target.x);
  expect(eyes.gaze.x).toBeCloseTo(target.x, 5);
  expect(eyes.turn.x).toBeCloseTo(target.x, 3);
});

it('keeps wide and puzzled eyes above the cloth between vertices on both models', () => {
  const star = makeSlop(), ray = new THREE.Raycaster();
  for (const low of [false, true]) {
    star.detail(low);
    const meshes: THREE.Mesh[] = [];
    star.root.traverse(o => { if (o instanceof THREE.Mesh) meshes.push(o); });
    const triangles = meshes.reduce((n, mesh) => n + mesh.geometry.index!.count / 3, 0);
    expect(triangles).toBeLessThan(low ? 5000 : 25000);
    for (const pose of [{ wide: 1.55, x: .16, y: .08 }, { puzzled: 1, x: -.15, y: .02 }]) {
      star.pose(pose);
      star.root.updateMatrixWorld();
      for (const eye of meshes.slice(-2)) {
        const centre = new THREE.Box3().setFromObject(eye, true).getCenter(new THREE.Vector3());
        ray.set(centre.setZ(1), new THREE.Vector3(0, 0, -1));
        expect(ray.intersectObjects(meshes, false)[0]?.object === eye).toBe(true);
      }
    }
  }
});

it('fits both levels of detail and the shared cloth tile, including mipmaps, in 2 MB', () => {
  const star = makeSlop(), seen = new Set<THREE.BufferGeometry>();
  let bytes = 0;
  const textures = new Set<THREE.DataTexture>();
  for (const low of [false, true]) {
    star.detail(low);
    star.root.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const g: THREE.BufferGeometry = o.geometry;
      if (seen.has(g)) return;
      seen.add(g);
      for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
      bytes += g.index!.array.byteLength;
      // WebGL packs each pose into an RGBA float texel per position and normal.
      for (const pose of Object.values(g.morphAttributes).flat()) bytes += pose.count * 16;
      if (o.material.uniforms?.fibre) textures.add(o.material.uniforms.fibre.value);
    });
  }
  for (const { image } of textures) bytes += Math.floor(image.data!.byteLength * 4 / 3);
  expect(textures.size).toBe(1);
  expect(bytes).toBeLessThan(2_000_000);
});

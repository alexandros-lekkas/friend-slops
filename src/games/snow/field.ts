import * as T from 'three';
import type { Anchors } from '../game';
import type { LitScene } from '../../render/light';
import { box, rand, shape, solid, surface } from '../../render/kit';
import { SMOOTH } from '../../render/patterns';
import { COAT, pack, snowman, topHat } from './props';
import { bases, duration, height, radius, team, type Rink } from './rules';

const frost = new T.Color('#e8f7ff'), shade = new T.Color('#abc9e4');
const TAU = 2 * Math.PI;

function flurries(scene: T.Group) {
  const count = 600;
  const seeds = Array.from({ length: count }, (_, i) => [rand(i * 4 + 1), rand(i * 4 + 2), rand(i * 4 + 3), rand(i * 4 + 4)]);
  const geometry = new T.BufferGeometry();
  const positions = new T.Float32BufferAttribute(new Float32Array(count * 3), 3);
  positions.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position', positions);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const pen = canvas.getContext('2d')!;
  const soft = pen.createRadialGradient(16, 16, 1, 16, 16, 16);
  soft.addColorStop(0, '#ffffff');
  soft.addColorStop(0.4, '#ffffffbb');
  soft.addColorStop(1, '#ffffff00');
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 32, 32);
  const texture = new T.CanvasTexture(canvas);
  const material = new T.PointsMaterial({
    color: '#e5f5ff', size: 0.058, map: texture, transparent: true, opacity: 0.8, depthWrite: false,
  });
  const snow = new T.Points(geometry, material);
  snow.frustumCulled = false;
  scene.add(snow);
  return (seconds: number) => {
    for (let i = 0; i < count; i++) {
      const [a, b, c, speed] = seeds[i], crystal = i < 225;
      const fall = seconds * (0.046 + speed * 0.051);
      const y = crystal ? 0.025 + 0.042 * (1 + Math.sin(seconds * (2 + speed * 3) + b * 53)) : 7.5 * ((c - fall % 1 + 1) % 1);
      const x = crystal ? (a - 0.5) * 23 : (a - 0.5) * 32 + 0.64 * Math.sin(seconds * 0.86 + b * 27);
      positions.setXYZ(i, x, y, (b - 0.5) * (crystal ? 31 : 38));
    }
    positions.needsUpdate = true;
  };
}

const gird = (color: string) => solid([
  shape(box(0.42, 0.14, 0.45), color, SMOOTH, { at: [0, 0.12, 0] }),
  shape(box(0.14, 0.28, 0.045), color, SMOOTH, { at: [0.15, -0.02, 0.248], turn: [0.12, 0, 0.21] }),
], surface);

export function snowfield(scene: LitScene) {
  const dynamic = new T.Group();
  const snow = pack(1, 15), chip = new T.DodecahedronGeometry(1, 0);
  const material = new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.67 });
  const marks = new T.MeshBasicMaterial({ color: '#aabfd6', transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  function batch(geometry: T.BufferGeometry, max: number, skin: T.Material, shadows = false) {
    const mesh = new T.InstancedMesh(geometry, skin, max);
    mesh.count = 0;
    mesh.castShadow = mesh.receiveShadow = shadows;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    dynamic.add(mesh);
    return mesh;
  }
  const piles = batch(snow, 48 * 7, material, true);
  const balls = batch(snow, 48, material, true);
  const dust = batch(chip, 512, material);
  const tracks = batch(new T.CircleGeometry(1, 11).rotateX(-Math.PI / 2), 180, marks);
  const trails: { x: number; z: number; size: number; yaw: number; end: number }[] = [];
  let tracked = -1;
  const dummy = new T.Object3D(), tint = new T.Color(), axis = new T.Vector3();
  function write(mesh: T.InstancedMesh, x: number, y: number, z: number, sx: number, sy: number, sz: number, color?: T.Color) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.count++;
  }

  const altars = bases.map(({ x, z }, i) => {
    const pal = snowman(COAT[i], true);
    pal.position.set(x, 0, z);
    pal.rotation.y = i ? 0 : Math.PI;
    scene.add(pal);
    const trace = new T.Mesh(new T.TorusGeometry(1.62, 0.038, 6, 48), new T.MeshBasicMaterial({ color: COAT[i] }));
    trace.rotation.x = -Math.PI / 2;
    trace.position.set(x, 0.02, z);
    scene.add(trace);
    const hat = topHat(COAT[i]);
    hat.position.y = 1.91;
    pal.add(hat);
    return { pal, hat, trace };
  });
  const frozen = Array.from({ length: 8 }, (_, id) => snowman(COAT[team(id)], true));
  const scarves = Array.from({ length: 8 }, (_, id) => gird(COAT[team(id)]));
  const costumes = new T.Group();
  frozen.forEach(pal => {
    pal.scale.set(1.15, 1.08, 1.15);
    pal.visible = false;
    costumes.add(pal);
  });
  dynamic.add(costumes);
  const flurry = flurries(dynamic);

  return (w: Rink, _dt: number, seconds: number, _me: number, people: Anchors[]) => {
    if (!dynamic.parent) scene.add(dynamic);
    const { clock, players, state: { owner, coats, walls, shots, powder } } = w;
    flurry(seconds);
    altars.forEach(({ pal, hat, trace }, t) => {
      const carrier = clock < duration ? people[owner[t]] : undefined;
      const place = carrier?.head ?? pal;
      if (hat.parent !== place) place.add(hat);
      hat.position.y = carrier ? 0 : 1.91 + Math.sin(seconds * 3 + t) * 0.028;
      hat.rotation.z = carrier ? 0.16 : Math.sin(seconds * 1.5 + t) * 0.09;
      trace.scale.setScalar(carrier ? 1 : 1 + Math.sin(seconds * 2.5) * 0.025);
    });
    frozen.forEach((pal, id) => {
      const p = players[id], ice = coats[id]?.ice;
      pal.visible = clock > 0 && clock < duration && !!p?.here && !!ice;
      if (pal.visible && ice) {
        pal.position.set(ice.x, 0, ice.z);
        pal.rotation.y = p.yaw;
      }
      const chest = people[id]?.chest;
      if (chest && scarves[id].parent !== chest) chest.add(scarves[id]);
    });

    piles.count = balls.count = dust.count = tracks.count = 0;
    dummy.rotation.set(0, 0, 0);
    for (const { x, z, hp, until } of walls) {
      const salt = Math.floor((x + 10) * 491 + (z + 14) * 17);
      const rise = Math.min(1, (12 - until + clock) * 7 + 0.16, (until - clock) * 2 + 0.05);
      const high = (0.29 + hp * 0.45) * rise;
      for (let i = 0; i < 7; i++) {
        const spread = i < 4 ? 0.32 : 0.18;
        const angle = i * 2.39996 + rand(salt) * TAU;
        const size = 0.33 + rand(salt + i + 1) * 0.21;
        const y = i < 4 ? high * 0.25 : high * 0.71;
        const sy = i < 4 ? high * 0.53 : high * 0.27;
        tint.copy(frost).lerp(shade, rand(salt + i + 9) * 0.59);
        write(piles, x + Math.sin(angle) * spread, y, z + Math.cos(angle) * spread, size, sy, size, tint);
      }
    }
    if (clock < tracked) trails.length = 0;
    if (clock !== tracked) {
      tracked = clock;
      for (const s of shots) if (s.roll && s.travel > 0.55) {
        if (trails.length >= tracks.instanceMatrix.count) trails.shift();
        trails.push({ x: s.x - s.dx * 0.55, z: s.z - s.dz * 0.55, size: radius(s), yaw: Math.atan2(s.dx, s.dz), end: clock + 4 });
      }
    }
    while (trails.length && trails[0].end <= clock) trails.shift();
    for (const track of trails) {
      dummy.rotation.set(0, track.yaw, 0);
      const fade = Math.min(1, (track.end - clock) * 1.85);
      write(tracks, track.x, 0.016, track.z, track.size * 0.68 * fade, 1, 0.177 * fade);
    }
    for (const s of shots) {
      const r = radius(s);
      axis.set(s.dz, 0, -s.dx).normalize();
      dummy.quaternion.setFromAxisAngle(axis, s.travel / r);
      write(balls, s.x, height(s), s.z, r, r, r, frost);
      for (let i = 0; i < (s.roll ? 8 : 3); i++) {
        const spread = rand(i + s.owner * 7) - 0.5, wake = (i + 1) * (s.roll ? 0.17 : 0.13);
        const y = s.roll ? (0.11 + rand(i + 14) * 0.31) * r : height(s) + spread * 0.16;
        const size = (0.06 - i * 0.004) * (s.roll ? 1.3 : 0.65);
        write(dust, s.x - s.dx * wake + s.dz * spread * r, y, s.z - s.dz * wake - s.dx * spread * r, size, size, size, frost);
      }
    }
    for (const { x, z, time, big } of powder) {
      const age = clock - time;
      const salt = Math.floor((x + 11) * 999 + (z + 15) * 44);
      for (let i = 0; i < (big ? 21 : 11); i++) {
        const angle = i * 2.39996 + x + z;
        const fling = (0.4 + rand(salt + i) * 2.6) * age;
        const y = Math.max(0.025, 0.23 + (1.05 + rand(salt + i * 3) * 4.9) * age - 8.1 * age * age);
        const size = (0.035 + rand(salt + i + 7) * 0.12) * (1 - age / 0.56);
        dummy.rotation.set(i * 9 * age, i * 0.4, i * 3 * age);
        write(dust, x + Math.cos(angle) * fling, y, z + Math.sin(angle) * fling, size, size, size, frost);
      }
    }
    for (const mesh of [piles, balls, dust, tracks]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}

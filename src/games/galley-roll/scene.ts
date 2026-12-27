import { ExtrudeGeometry, Group, Path, Shape, Mesh, MeshBasicMaterial, TorusGeometry, type BufferGeometry } from 'three';
import { ball, box, shape, solid, surface, tube } from '../../render/kit';
import { PLASTER, SMOOTH, WOOD_X, WOOD_Z } from '../../render/patterns';
import type { Game } from '../game';
import { GOAL, LENGTH, panAt, roll, wave, wash, deck, type Action, type Event, type Kind, type World } from './rules';
import './style.css';

const brass = '#b89c67', navy = '#29474b', cream = '#e5d5ac';
export const pictogram = (kind: Kind) => kind === 'tomato'
  ? '<svg viewBox="0 0 64 52" role="img" aria-label="Tomato"><path fill="#bf553c" d="M32 12C8 3 3 44 27 47c30 9 38-36 13-35z"/><path fill="#557343" d="m31 19-14-9 13 1 3-11 4 11 13-1-13 10z"/></svg>'
  : '<svg viewBox="0 0 64 52" role="img" aria-label="Fish"><path fill="#739b9c" d="M11 25C24 5 44 9 50 24l12-12v28L50 29c-12 16-30 14-39-4"/><circle cx="23" cy="22" r="3" fill="#263e43"/></svg>';
function foodModel(kind: Kind, chopped = false, cooked = false, burnt = false) {
  const parts: BufferGeometry[] = [];
  const color = burnt ? '#312c25' : cooked ? (kind === 'tomato' ? '#a94d2b' : '#d3ad68') : kind === 'tomato' ? '#bb4e37' : '#8ba8a4';
  if (chopped) {
    for (let i = 0; i < 3; i++) parts.push(shape(tube(0.18, 0.17, 0.12, 12), color, 0, { at: [(i - 1) * 0.24, 0, (i % 2) * 0.07], turn: [0, i * 0.4, 0] }));
  } else if (kind === 'tomato') {
    parts.push(shape(ball(0.24), color, 0, { size: [1, 0.85, 1] }));
    for (let i = 0; i < 5; i++) parts.push(shape(box(0.08, 0.035, 0.22), '#50643b', 0, { at: [0, 0.2, 0], turn: [0, i * 1.2, 0] }));
  } else {
    parts.push(shape(ball(0.28), color, 0, { size: [1.7, 0.6, 0.8] }));
    parts.push(shape(tube(0.17, 0, 0.22, 3), color, 0, { at: [0.46, 0, 0], turn: [0, 0, Math.PI / 2] }));
    parts.push(shape(ball(0.035, 8), '#172f34', 0, { at: [-0.29, 0.12, 0.15] }));
  }
  if (cooked) parts.push(shape(tube(0.37, 0.3, 0.06, 24), cream, 0, { at: [0, -0.11, 0] }));
  return solid(parts, surface);
}
function pan() {
  return solid([
    shape(tube(0.34, 0.28, 0.12, 20), '#242f31', PLASTER),
    shape(tube(0.28, 0.28, 0.025, 20), '#586360', PLASTER, { at: [0, 0.065, 0] }),
    shape(box(0.14, 0.09, 0.66), '#283134', PLASTER, { at: [0, 0, 0.57] }),
  ], surface);
}
export const scene: Game<World, Action, Event>['scene'] = (scene, signal) => {
  document.body.classList.add('galley-room');
  signal.addEventListener('abort', () => document.body.classList.remove('galley-room'), { once: true });
  const room = new Group(); scene.add(room);
  const add = (parts: BufferGeometry[]) => { const mesh = solid(parts, surface); room.add(mesh); return mesh; };
  // A working boat: narrow ribs, worn teak, tiled worktops and a view through the storm.
  add([
    ...Array.from({ length: 20 }, (_, i) => Array.from({ length: 4 }, (_, j) => shape(box(3.07, 0.3, 0.48), ['#786047', '#81694f', '#8c7051', '#74614b'][(i + j * 3) % 4], PLASTER, { at: [-4.65 + j * 3.1, -0.17, i * 0.5 - 5.75] }))).flat(),
    shape(box(8.2, 0.42, 2.3), '#796047', PLASTER, { at: [0, 0.21, -4.45] }),
    shape(box(8.2, 0.16, 0.65), '#a58a5d', PLASTER, { at: [0, 0.16, -2.95], turn: [-0.57, 0, 0] }),
    shape(box(12.6, 1.15, 0.3), navy, PLASTER, { at: [0, 0.52, -5.8] }),
    shape(box(0.2, 0.24, 10), navy, PLASTER, { at: [-6, 3.9, -1] }),
    ...[-5.5, -2.8, 0, 3.7].map((z) => shape(box(0.2, 3.9, 0.2), navy, PLASTER, { at: [-6, 1.95, z] })),
  ]);
  for (const side of [-1, 1]) {
    const wall = new Shape(); wall.moveTo(-5.8, 1.15); wall.lineTo(4, 1.15); wall.lineTo(4, 3.8); wall.lineTo(-5.8, 3.8); wall.closePath();
    for (const z of [-3.7, 0.6, 3.9]) { const hole = new Path(); hole.absarc(-z, 2.3, 0.69, 0, Math.PI * 2, true); wall.holes.push(hole); }
    if (side < 0) add([shape(new ExtrudeGeometry(wall, { depth: 0.12, bevelEnabled: false, curveSegments: 20 }), '#8eaaa7', PLASTER, { at: [side * 6 - 0.06, 0, 0], turn: [0, Math.PI / 2, 0] })]);
    add([
      shape(box(1.65, 0.95, 7), navy, PLASTER, { at: [side * 5, 0.47, 0.2] }),
      shape(box(1.8, 0.12, 7.2), '#b9bca6', SMOOTH, { at: [side * 5, 1, 0.2] }),
      ...[-2.3, -0.6, 1.1, 2.8].flatMap((z) => [
        shape(box(0.035, 0.62, 1.45), '#38585a', PLASTER, { at: [side * 4.16, 0.5, z] }),
        shape(box(0.08, 0.05, 0.5), brass, SMOOTH, { at: [side * 4.1, 0.77, z] }),
      ]),
    ]);
    const basket = add([
      shape(box(1.2, 0.22, 1.1), '#725039', WOOD_Z, { at: [side * 4.8, 1.15, 2.4] }),
      ...[-0.55, 0.55].map((z) => shape(box(1.3, 0.35, 0.08), '#a58554', WOOD_X, { at: [side * 4.8, 1.26, 2.4 + z] })),
    ]); basket.userData.station = true;
    for (let i = 0; i < 6; i++) { const f = foodModel(side < 0 ? 'tomato' : 'fish'); f.position.set(side * 4.8 + (i % 2 - 0.5) * 0.45, 1.39, 2 + Math.floor(i / 2) * 0.35); room.add(f); }
    if (side < 0) for (const z of [-3.7, 0.6, 3.9]) {
      add([
        shape(new TorusGeometry(0.72, 0.065, 8, 32), brass, SMOOTH, { at: [side * 6, 2.3, z], turn: [0, Math.PI / 2, 0] }),
        ...Array.from({ length: 8 }, (_, i) => shape(ball(0.065, 6), '#ded2a6', SMOOTH, { at: [side * 6 - side * 0.06, 2.3 + Math.sin(i * Math.PI / 4) * 0.72, z + Math.cos(i * Math.PI / 4) * 0.72] })),
      ]);
    }
  }
  add([
    shape(box(1.3, 0.09, 1.8), '#ba9055', WOOD_Z, { at: [-4.75, 1.12, -1.3] }),
    shape(box(0.48, 0.2, 0.035), '#b6c0b5', PLASTER, { at: [-4.8, 1.27, -1.4], turn: [0, 0.4, 0] }),
    shape(box(0.33, 0.1, 0.08), '#473c31', WOOD_X, { at: [-5.16, 1.25, -1.25], turn: [0, 0.4, 0] }),
    shape(box(1.45, 0.13, 2), '#324447', PLASTER, { at: [4.75, 1.13, -1.3] }),
    ...[-1.78, -0.82].flatMap((z) => [shape(tube(0.39, 0.4, 0.05, 20), '#b87042', PLASTER, { at: [4.7, 1.22, z] }), shape(tube(0.28, 0.3, 0.1, 16), '#303d3d', PLASTER, { at: [4.7, 1.27, z] })]),
  ]);
  add([-1, 1].flatMap((side) => [-4.95, -3.45].flatMap((x) => [
    shape(box(0.035, 3.6, 0.035), '#b0a381', SMOOTH, { at: [side * Math.abs(x), 1.9, -5.43] }),
    ...[0.35, 1.2, 2.1, 3.1, 3.65].map((y) => shape(ball(0.035, 6), brass, SMOOTH, { at: [side * Math.abs(x), y, -5.39] })),
  ])));
  // The service hatch opens onto a sheltered passenger passage.
  add([
    ...[-1, 1].map((side) => shape(box(3.7, 3.8, 0.3), '#d0c4a4', PLASTER, { at: [side * 4.15, 1.9, -5.6] })),
    shape(box(4.7, 1.05, 0.4), navy, PLASTER, { at: [0, 0.5, -5.2] }),
    shape(box(5, 0.13, 1.2), '#a28152', WOOD_X, { at: [0, 1.08, -5.25] }),
    shape(box(4.8, 0.85, 0.35), navy, PLASTER, { at: [0, 3.3, -5.6] }),
    shape(box(12, 0.8, 0.3), navy, PLASTER, { at: [0, 0.4, -8.2] }),
    shape(box(12, 0.1, 0.2), brass, SMOOTH, { at: [0, 1.1, -8.2] }),
    ...[-5.5, -2.8, 0, 2.8, 5.5].map((x) => shape(box(0.08, 1.1, 0.08), cream, SMOOTH, { at: [x, 0.55, -8.2] })),
    shape(box(12, 0.2, 3), '#75654e', WOOD_X, { at: [0, -0.1, -7] }),
  ]);
  // Pipework, crockery and towels give the edges the density of a real galley.
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    add([shape(tube(0.22, 0.2, 0.06, 20), cream, 0, { at: [side * 5.35, 1.1 + i * 0.065, -2.8] })]);
  }
  const lamps = [-2.5, 2.5].map((x) => {
    const lamp = new Group(); lamp.position.set(x, 4, -5.1);
    lamp.add(solid([
      shape(tube(0.035, 0.035, 0.8), brass, SMOOTH, { at: [0, -0.4, 0] }),
      shape(tube(0.25, 0.38, 0.3, 16), navy, PLASTER, { at: [0, -0.9, 0] }),
      shape(ball(0.19), '#fff0bc', 10, { at: [0, -1.08, 0] }),
    ], surface)); room.add(lamp); return lamp;
  });
  // Provision stores, a shelf cat, and onions tied to the ribs.
  for (const x of [-3, 3]) {
    add([shape(tube(0.6, 0.5, 1.1, 16), '#987246', WOOD_Z, { at: [x, 0.9, -4.5] }),
      ...[0.45, 1.3].map((y) => shape(new TorusGeometry(0.55, 0.045, 6, 20), navy, SMOOTH, { at: [x, y, -4.5], turn: [Math.PI / 2, 0, 0] }))]);
  }
  add([shape(box(2.6, 0.15, 0.7), '#a18450', WOOD_X, { at: [-4.3, 2.7, -5.2] }),
    shape(ball(0.35), '#777572', PLASTER, { at: [-4.4, 2.99, -5.1], size: [1.6, 0.7, 0.9] }),
    shape(ball(0.25), '#777572', PLASTER, { at: [-3.95, 3.2, -5.03] }),
    ...[-1, 1].flatMap((side) => [
      shape(tube(0.11, 0, 0.24, 3), '#777572', PLASTER, { at: [-3.95 + side * 0.15, 3.42, -5.03] }),
      shape(box(0.09, 0.035, 0.035), '#d5c77a', 0, { at: [-3.95 + side * 0.1, 3.22, -4.8], turn: [0, 0, side * 0.2] }),
    ]),
    shape(new TorusGeometry(0.28, 0.07, 8, 16, Math.PI * 1.5), '#777572', PLASTER, { at: [-4.8, 2.9, -5] }),
    shape(tube(0.2, 0.36, 0.32, 20), brass, SMOOTH, { at: [1.9, 1.65, -5.1] }),
    shape(ball(0.07), '#493d2d', 0, { at: [1.9, 1.42, -5.1] }),
  ]);
  for (let i = 0; i < 7; i++) add([
    shape(tube(0.018, 0.018, 1.4), '#a69b78', 0, { at: [-5.7, 2.8, -2.5 + i * 0.22] }),
    ...[0, 1, 2].map((j) => shape(ball(0.12), '#d1b48a', PLASTER, { at: [-5.7, 2.25 + j * 0.19, -2.5 + i * 0.22], size: [1, 1.2, 1] })),
  ]);
  const lobster = new Group();
  lobster.add(solid([
    shape(ball(0.2), '#ac4a32', PLASTER, { size: [0.8, 0.65, 1.7] }),
    ...[-1, 1].flatMap((side) => [
      shape(ball(0.16), '#c35839', PLASTER, { at: [side * 0.24, 0.05, 0.32], size: [1, 0.7, 1.4] }),
      ...[0, 1, 2].map((i) => shape(box(0.4, 0.04, 0.035), '#b15435', 0, { at: [side * 0.2, -0.05, i * 0.13 - 0.2], turn: [0, side * 0.5, 0] })),
      shape(ball(0.035), '#242e2b', 0, { at: [side * 0.09, 0.18, 0.2] }),
    ]),
  ], surface)); room.add(lobster);
  const flood = new Group(); room.add(flood);
  for (let i = 0; i < 12; i++) {
    const foam = new Mesh(box(7.6, 0.035, 0.28), new MeshBasicMaterial({ color: i % 3 ? '#8ab4b9' : '#d4e3d7', transparent: true, opacity: 0.35, depthWrite: false }));
    foam.position.set(0, 0.04 + i * 0.004, i * 0.3); flood.add(foam);
  }
  const lightning = solid([
    ...[0, 1, 2, 3].map((i) => shape(box(0.15, 2.8, 0.15), '#eef6ed', 10, { at: [-8 + i % 2, 8 - i * 1.8, -17], turn: [0, 0, i % 2 ? -0.6 : 0.4] })),
  ], surface); scene.add(lightning);
  scene.lights.forEach((lamp, i) => { lamp.position.set(i ? 3.2 : -3.2, 3, -1.5); lamp.intensity = 22; });
  const sea = solid([shape(box(180, 0.3, 180), '#344f5b', PLASTER, { at: [0, -1.5, 0] })], surface); scene.add(sea);
  const waves = new Group(); scene.add(waves);
  for (let i = 0; i < 40; i++) {
    const strip = solid([shape(box(3 + i % 5, 0.08, 0.3), i % 3 ? '#627f87' : '#a3b1ac', 0)], surface);
    strip.position.set((i % 2 ? 1 : -1) * (9 + (i * 13 % 43)), -1.1, (i * 7 % 90) - 45); strip.rotation.y = -0.18; waves.add(strip);
  }
  // Another ferry and low islands provide a silhouette beyond the rail.
  scene.add(solid([
    shape(box(8, 1.2, 24), '#37484d', PLASTER, { at: [-34, 0, -37], turn: [0, 0.3, 0] }),
    shape(box(6, 3, 13), '#73847f', PLASTER, { at: [-34, 2, -37], turn: [0, 0.3, 0] }),
    shape(tube(1, 1.3, 4), '#754b38', PLASTER, { at: [-34, 4, -38] }),
    ...Array.from({ length: 12 }, (_, i) => shape(ball(10, 8), '#465d62', 0, { at: [i * 18 - 100, -5, -92], size: [1.6, 0.7 + (i % 3) * 0.3, 1] })),
  ], surface));
  const utensils = [-1, 1].map((side) => {
    const rack = new Group(); rack.position.set(side * 4.8, 3.5, -2.8);
    rack.add(solid([shape(tube(0.025, 0.025, 0.5), brass, SMOOTH, { at: [0, -0.25, 0] }), shape(new TorusGeometry(0.09, 0.02, 6, 12), brass, SMOOTH, { at: [0, -0.55, 0] })], surface));
    const skillet = pan(); skillet.rotation.x = Math.PI / 2; skillet.position.y = -1; rack.add(skillet); room.add(rack); return rack;
  });
  const rain = new Group(); scene.add(rain);
  for (let i = 0; i < 42; i++) {
    const drop = solid([shape(box(0.016, 0.45, 0.016), '#b6cdd0', SMOOTH)], surface);
    drop.position.set((i * 17 % 31) - 15, i % 7, -11 - i % 19); drop.rotation.z = -0.3; rain.add(drop);
  }
  const pans = Array.from({ length: 3 }, () => { const p = pan(); room.add(p); return p; });
  const steam = Array.from({ length: 2 }, (_, burner) => {
    const group = new Group(); group.position.set(4.7, 1.35, -1.78 + burner * 0.96);
    for (let i = 0; i < 4; i++) {
      const puff = new Mesh(ball(0.09, 8), new MeshBasicMaterial({ color: '#e8e5d0', transparent: true, opacity: 0.3, depthWrite: false }));
      group.add(puff);
    }
    room.add(group); return group;
  });
  const flames = steam.map((group) => {
    const skillet = pan(); skillet.position.copy(group.position); skillet.position.y = 1.3; room.add(skillet);
    const fire = new Group(); fire.position.copy(group.position); fire.position.y = 1.25;
    for (let i = 0; i < 7; i++) fire.add(solid([shape(tube(0.045, 0, 0.3, 5), i % 2 ? '#ee9d48' : '#f5ca69', 10, { at: [Math.sin(i) * 0.32, 0, Math.cos(i) * 0.32] })], surface));
    room.add(fire); return fire;
  });
  const readyRings = steam.map((group) => {
    const ring = new Mesh(new TorusGeometry(0.42, 0.025, 6, 24), new MeshBasicMaterial({ color: '#f3d57c' }));
    ring.position.copy(group.position); ring.rotation.x = Math.PI / 2; room.add(ring); return ring;
  });
  const models = new Map<number, { mesh: Mesh; key: string }>();
  const tickets = Array.from({ length: 3 }, (_, i) => { const board = new Group(); board.position.set((i - 1) * 1.2, 2.35, -5.32); room.add(board); board.add(solid([shape(box(0.85, 0.9, 0.04), cream, 0)], surface)); return board; });
  let ticketKey = '';
  const hud = document.createElement('div'); hud.className = 'galley-status'; document.body.append(hud);
  let lastHud = '';
  signal.addEventListener('abort', () => hud.remove(), { once: true });
  return (w, _dt, seconds, _me, people) => {
    const clock = w.clock || seconds;
    room.rotation.z = -roll(clock) * 0.16;
    lamps.forEach((lamp) => { lamp.rotation.z = roll(clock - 0.8) * 0.32; });
    lobster.position.set(Math.sin(clock * 0.7) * 2.8, 0.19, 2.9 + Math.cos(clock) * 0.3);
    lobster.rotation.y = Math.cos(clock * 0.7) > 0 ? Math.PI / 2 : -Math.PI / 2;
    const surge = wash(clock); flood.visible = surge > 0;
    flood.position.z = -5.7 + Math.max(0, clock % 22 - 15) * 2.4;
    flood.position.y = deck(flood.position.z);
    lightning.visible = clock % 22 > 14.3 && clock % 22 < 14.65;
    scene.lights.forEach((lamp) => { lamp.intensity = lightning.visible ? 75 : 22; });
    utensils.forEach((rack, i) => { rack.rotation.z = roll(clock - 0.6 - i * 0.2) * 0.4; });
    rain.children.forEach((drop, i) => { drop.position.y = 6 - (clock * 5 + i * 0.7) % 8; });
    sea.position.y = Math.sin(clock * 1.45) * 0.17;
    waves.position.x = Math.sin(clock * 0.35) * 2; waves.position.y = Math.sin(clock * 1.45) * 0.24;
    pans.forEach((p, i) => { const at = panAt(clock, i); p.visible = i < wave(w); p.position.set(at.x, 0.13 + deck(at.z), at.z); p.rotation.y = clock * 0.4 + i; });
    for (const [id, model] of models) if (!w.state.food.some((f) => f.id === id)) { model.mesh.removeFromParent(); model.mesh.geometry.dispose(); models.delete(id); }
    for (const f of w.state.food) {
      const key = `${f.kind}-${f.stage >= 3}-${f.stage >= 4}-${f.stage === 5}`;
      let model = models.get(f.id);
      if (model?.key !== key) {
        model?.mesh.removeFromParent(); model?.mesh.geometry.dispose();
        model = { mesh: foodModel(f.kind, f.stage >= 3, f.stage >= 4, f.stage === 5), key }; models.set(f.id, model);
      }
      const mesh = model!.mesh;
      const anchor = f.holder >= 0 ? people[f.holder]?.[f.stuck ? 'head' : 'hand'] : undefined;
      if (anchor) { anchor.add(mesh); mesh.position.set(f.stuck ? (f.id % 3 - 1) * 0.22 : 0, f.stuck ? -0.27 : 0, f.stuck ? 0.3 : 0.06); mesh.rotation.set(f.stuck ? 0.6 : 0, 0, f.stuck ? f.id : 0); }
      else { room.add(mesh); mesh.position.set(f.x, f.y + (f.cook || f.flight ? 0 : deck(f.z)) + (f.cook ? Math.sin(seconds * 7) * 0.02 : 0), f.z); mesh.rotation.set(0, f.flight ? seconds * 8 : 0, 0); }
    }
    steam.forEach((group, burner) => {
      const food = w.state.food.find((f) => f.cook && Math.abs(f.z - group.position.z) < 0.1);
      flames[burner].scale.y = 0.7 + (food ? 0.7 : 0) + Math.sin(seconds * 17) * 0.25;
      group.visible = !!food; readyRings[burner].visible = food?.stage === 4;
      readyRings[burner].scale.setScalar(1 + Math.sin(seconds * 4) * 0.08);
      group.children.forEach((puff, i) => {
        const rise = (seconds * 0.55 + i * 0.25) % 1;
        puff.position.set(Math.sin(seconds * 2 + i) * 0.1, rise * 0.85, Math.cos(i) * 0.08);
        puff.scale.setScalar(0.6 + rise); const material = (puff as Mesh<BufferGeometry, MeshBasicMaterial>).material; material.opacity = (1 - rise) * (food?.stage === 5 ? 0.75 : 0.35); material.color.set(food?.stage === 5 ? '#49433c' : '#e8e5d0');
      });
    });
    const nextTickets = w.state.orders.join();
    if (ticketKey !== nextTickets) {
      ticketKey = nextTickets;
      tickets.forEach((board, i) => {
        const old = board.children[1] as Mesh | undefined; old?.removeFromParent(); old?.geometry.dispose();
        const picture = foodModel(w.state.orders[i]); picture.position.set(0, 0, 0.14); picture.scale.setScalar(1.2); picture.rotation.x = 0.4; board.add(picture);
      });
    }
    const remaining = Math.max(0, Math.ceil(LENGTH - w.clock));
    const key = `${remaining}-${w.state.delivered}-${nextTickets}`;
    if (key !== lastHud) {
      lastHud = key;
      hud.innerHTML = `<div class="galley-meter"><b>${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}</b><span>〰 ${wave(w)} / 3</span><b>${w.state.delivered} / ${GOAL}</b></div><div class="galley-tickets">${w.state.orders.map((kind) => `<span>${pictogram(kind)}</span>`).join('')}</div>`;
    }
  };
};

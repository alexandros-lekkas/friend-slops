import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three';
import { game } from '../game';
import { day } from '../../render/light';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { BRICKS, GROUND, PLASTER, SHINGLES, STONE, WOOD_X } from '../../render/patterns';
import { DURATION, LENGTH, platform, rope, STEPS } from './rules';

export default game({
  title: 'Tied to Time', players: [1, 8], rules: rope,
  color: '#d7b66b', style: { letters: '#f2e4c5', plate: '#233f42' }, music: 'silent',
  mood: { ...day, direction: [-32, 48, 20], sun: ['#ffe1a3', 2.6], sky: ['#bfd4db', '#685443', 1.1], zenith: '#638e9f', fog: ['#b5c6c5', 0.008], exposure: 1.12 },
  framing: { back: 1.55, up: 0.35, pitch: 0.16 },
  winner: w => `${Math.floor(w.state.height)} metres together`,
  scores: w => w.players.map(() => Math.floor(w.state.height)),
  prompt: (w, me) => `${Math.floor(w.state.height)} m · ${Math.max(0, Math.ceil(DURATION - w.clock))}s · ${w.players[me]?.held ? 'Anchored' : 'Climb together'}`,
  buttons: [{ label: 'Anchor', key: 'KeyE', action: { k: 'hold' } }],
  scene(scene) {
    const parts = [];
    // Open masonry ribs let the rope pass through the heart of the tower.
    parts.push(shape(tube(9.5, 10.2, 1, 48), '#6a655c', STONE, { at: [0, -0.5, 0] }));
    for (let side = 0; side < 4; side++) {
      const a = side * Math.PI / 2 + Math.PI / 4, x = Math.sin(a) * 3.1, z = Math.cos(a) * 3.1;
      for (let tier = 0; tier < 24; tier++) {
        const y = tier * 4.6;
        parts.push(shape(box(0.85, 4.45, 0.85), tier % 3 ? '#847b6c' : '#958873', STONE, { at: [x, y + 2.225, z] }));
        parts.push(shape(box(1.05, 0.15, 1.05), '#b1a18a', STONE, { at: [x, y + 4.5, z] }));
        for (let brick = 1; brick < 5; brick++) parts.push(shape(box(0.87, 0.025, 0.87), '#615e56', undefined, { at: [x, y + brick * 0.88, z] }));
      }
    }
    // Tall window bays leave the inside open and show the route through the masonry.
    for (let tier = 0; tier < 24; tier++) for (let side = 0; side < 4; side++) {
      const wall = [], y = tier * 4.6, angle = side * Math.PI / 2;
      for (const x of [-1.7, 1.7]) wall.push(shape(box(0.65, 3.9, 0.45), tier % 3 ? '#a18e72' : '#b19b7a', BRICKS, { at: [x, y + 2.1, 2.2] }));
      wall.push(shape(box(4.5, 0.45, 0.55), '#baa589', STONE, { at: [0, y + 4.15, 2.2] }));
      wall.push(shape(box(4.8, 0.22, 0.8), '#9b8c72', STONE, { at: [0, y + 4.55, 2.2] }));
      wall.push(shape(new TorusGeometry(1.25, 0.22, 6, 20, Math.PI), '#bbaa8c', STONE, { at: [0, y + 2.65, 2.2] }));
      for (const stone of wall) { stone.rotateY(angle); parts.push(stone); }
    }
    parts.push(shape(tube(9.5, 11, 12, 48), '#8d806a', BRICKS, { at: [0, -7, 0] }));
    parts.push(shape(tube(130, 130, 1, 64), '#575d46', GROUND, { at: [0, -13.6, 0] }));
    const decks: { mesh: Mesh; i: number }[] = [];
    for (let i = 0; i < STEPS; i++) {
      const q = platform(i), pieces = [];
      for (let plank = 0; plank < 7; plank++) pieces.push(shape(box(0.268, 0.18, 2), plank % 3 ? '#856443' : '#9c7950', WOOD_X, { at: [(plank - 3) * 0.285, -0.09, 0] }));
      for (const x of [-0.76, 0.76]) {
        pieces.push(shape(box(0.13, 0.3, 1.9), '#334b4b', undefined, { at: [x, -0.32, 0] }));
        for (const z of [-0.79, 0.79]) pieces.push(shape(tube(0.055, 0.055, 0.025, 6), '#ba9550', undefined, { at: [x, 0.015, z] }));
      }
      // Diagonal iron brackets reach back into the tower masonry.
      for (const x of [-0.76, 0.76]) pieces.push(shape(box(0.10, 1.2, 0.10), '#334b4b', undefined, { at: [x, -0.7, -0.48], turn: [-0.65, 0, 0] }));
      if (i % 12 === 11) pieces.push(shape(box(1.98, 0.03, 0.19), '#d7b66b', undefined, { at: [0, 0.025, 0.85] }));
      const deck = solid(pieces, surface); deck.position.set(q.x, q.y, q.z); scene.add(deck); if (q.moving) decks.push({ mesh: deck, i });
    }
    // Slender cross braces, copper clockworks and massive hour faces give scale.
    const gears: Group[] = [];
    for (let level = 0; level < 8; level++) {
      const y = level * 13.8 + 9;
      parts.push(shape(tube(0.17, 0.17, 11, 12), '#3b5150', undefined, { at: [0, y, 0], turn: [0, 0, Math.PI / 2] }));
      const gear = new Group();
      gear.add(solid([
        shape(new TorusGeometry(2.1, 0.16, 8, 48), '#a07c3f'),
        ...Array.from({ length: 24 }, (_, t) => shape(box(0.25, 0.4, 0.38), '#ad8a4e', undefined, { at: [Math.sin(t * Math.PI / 12) * 2.23, Math.cos(t * Math.PI / 12) * 2.23, 0], turn: [0, 0, -t * Math.PI / 12] })),
        ...[0, 1, 2].map(t => shape(box(0.17, 4, 0.17), '#6b654a', undefined, { turn: [0, 0, t * Math.PI / 3] })),
        shape(tube(0.3, 0.3, 0.5), '#3a4a47', undefined, { turn: [Math.PI / 2, 0, 0] }),
      ], surface));
      gear.position.set(0, y, level % 2 ? -2.1 : 2.1); scene.add(gear); gears.push(gear);
      if (level % 2 === 0) {
        const face = solid([
          shape(tube(2.6, 2.6, 0.25, 64), '#c3b797', undefined, { turn: [Math.PI / 2, 0, 0] }),
          shape(new TorusGeometry(2.65, 0.16, 8, 64), '#4c6a65'),
          ...Array.from({ length: 12 }, (_, t) => shape(box(0.1, 0.4, 0.08), '#384b49', undefined, { at: [Math.sin(t * Math.PI / 6) * 2.15, Math.cos(t * Math.PI / 6) * 2.15, 0.17], turn: [0, 0, -t * Math.PI / 6] })),
          shape(box(0.12, 1.95, 0.1), '#3c4b44', undefined, { at: [0, 0.8, 0.25], turn: [0, 0, -0.35] }),
          shape(box(1.3, 0.14, 0.1), '#3c4b44', undefined, { at: [0.55, 0, 0.26] }),
        ], surface); face.position.set(0, level ? y + 4 : 5, -3.7); scene.add(face);
      }
    }
    // Rooftops far below, layered into the mist.
    for (let i = 0; i < 40; i++) {
      const a = i * 2.399, r = 19 + i * 1.8, h = 3 + i % 7;
      const hx = Math.sin(a) * r, hz = Math.cos(a) * r;
      parts.push(shape(box(0.7, 2, 0.7), '#8a7769', BRICKS, { at: [hx + 1.2, h - 10, hz] }));
      for (const wx of [-1.5, 1.5]) for (let row = 0; row < Math.floor(h / 2); row++) parts.push(shape(box(0.7, 1, 0.08), '#374e50', undefined, { at: [hx + wx, -11.7 + row * 2, hz + 3.05] }));
      parts.push(shape(box(5 + i % 3, h, 6), ['#787c73', '#8b8474', '#6d7e7c'][i % 3], PLASTER, { at: [Math.sin(a) * r, h / 2 - 13, Math.cos(a) * r] }));
      parts.push(shape(tube(0, 4.6, 3, 4), '#526b68', SHINGLES, { at: [Math.sin(a) * r, h - 11.5, Math.cos(a) * r], turn: [0, Math.PI / 4, 0] }));
    }
    scene.add(solid(parts, surface));
    // Reuse small cylinders: no geometry allocations as the chain moves.
    const ropeMaterial = new MeshStandardMaterial({ color: '#e3bc70', roughness: 0.92 });
    const ropeGeometry = new CylinderGeometry(0.045, 0.045, 1, 6);
    const segments = Array.from({ length: 7 }, () => Array.from({ length: 12 }, () => { const mesh = new Mesh(ropeGeometry, ropeMaterial); mesh.castShadow = true; mesh.visible = false; scene.add(mesh); return mesh; }));
    const up = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), c = new Vector3(), d = new Vector3(), delta = new Vector3(), rotation = new Quaternion();
    return (w, _dt, seconds, _me, people) => {
      for (const { mesh, i } of decks) { const q = platform(i, w.clock); mesh.position.set(q.x, q.y, q.z); }
      gears.forEach((g, i) => g.rotation.z = (i % 2 ? -1 : 1) * w.clock * (0.18 + i * 0.02));
      const active = w.players.filter(p => p.here);
      segments.forEach((chain, i) => {
        const first = active[i], next = active[i + 1];
        const present = !!first && !!next && !!people[first.id] && !!people[next.id];
        chain.forEach(mesh => mesh.visible = present);
        if (!present) return;
        people[first.id].chest.updateWorldMatrix(true, false); people[next.id].chest.updateWorldMatrix(true, false);
        people[first.id].chest.getWorldPosition(a); people[next.id].chest.getWorldPosition(b);
        const sag = Math.min(0.8, Math.max(0, LENGTH - a.distanceTo(b)) * 0.45);
        for (let n = 0; n < chain.length; n++) {
          const t = n / chain.length, u = (n + 1) / chain.length;
          c.copy(a).lerp(b, t); c.y -= Math.sin(t * Math.PI) * sag;
          d.copy(a).lerp(b, u); d.y -= Math.sin(u * Math.PI) * sag;
          const mesh = chain[n]; mesh.position.copy(c).add(d).multiplyScalar(0.5); delta.copy(d).sub(c);
          mesh.scale.set(1, delta.length(), 1); rotation.setFromUnitVectors(up, delta.normalize()); mesh.quaternion.copy(rotation);
        }
      });
      void seconds;
    };
  },
});

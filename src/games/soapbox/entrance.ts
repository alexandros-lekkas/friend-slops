import { Group, Object3D } from 'three';
import { game } from '../game';
import { box, shape, solid, surface, tube } from '../../render/kit';
import { BRICKS, CANVAS, IRON, PLASTER, SHINGLES, STONE, WOOD_X } from '../../render/patterns';
import { day } from '../../render/light';
import { CANAL, crates, FINISH, grade, race, ranking, street, team, type Race } from './rules';

const walls = ['#c97959', '#edca9c', '#e7a969', '#9e9f84', '#d9bba2', '#b97572'];
const roofs = ['#704f4b', '#765743', '#887453', '#645c59'];
const cloth = ['#e8ebe0', '#dd7764', '#e7c981', '#75aaa9'];
const paint = ['#e9ddc4', '#b7d7cd', '#eed17b', '#dc8b78'];
const put = (pieces: ReturnType<typeof shape>[], kind: ReturnType<typeof box>, color: string, pattern: number, at: [number, number, number], size?: [number, number, number]) =>
  pieces.push(shape(kind, color, pattern, { at, size }));

/** One cart for two friends, built from a found object and four small wheels. */
function cart(kind: number): Group {
  const out = new Group(), p: ReturnType<typeof shape>[] = [];
  const color = paint[kind];
  put(p, box(2.25, 0.16, 2.5), '#634a3c', WOOD_X, [0, 0.35, 0]);
  for (const x of [-0.93, 0.93]) for (const z of [-0.79, 0.79]) {
    p.push(shape(tube(0.30, 0.30, 0.16, 12), '#353a38', IRON, { at: [x, 0.22, z], turn: [0, 0, Math.PI / 2] }));
    p.push(shape(tube(0.12, 0.12, 0.17, 10), '#c8aa73', IRON, { at: [x, 0.22, z], turn: [0, 0, Math.PI / 2] }));
  }
  if (kind % 3 === 0) {
    put(p, box(1.9, 0.35, 1.9), '#dbddd3', PLASTER, [0, 0.62, 0]);
    for (const x of [-0.93, 0.93]) put(p, box(0.18, 0.73, 1.95), color, PLASTER, [x, 0.92, 0]);
    for (const z of [-0.94, 0.94]) put(p, box(2.04, 0.73, 0.18), color, PLASTER, [0, 0.92, z]);
    put(p, box(0.13, 0.68, 0.13), '#bbb2a3', IRON, [-0.55, 1.4, -0.75]);
    p.push(shape(tube(0.25, 0.25, 0.08, 12), '#bbb2a3', IRON, { at: [-0.55, 1.75, -0.75], turn: [Math.PI / 2, 0, 0] }));
  } else if (kind % 3 === 1) {
    put(p, box(2.15, 0.25, 2.2), '#8e6546', WOOD_X, [0, 0.57, 0]);
    put(p, box(1.93, 0.22, 1.95), '#faf0d6', CANVAS, [0, 0.78, 0]);
    put(p, box(2.15, 1.12, 0.18), '#77543d', WOOD_X, [0, 1.15, 1.03]);
    put(p, box(2.15, 0.55, 0.18), '#77543d', WOOD_X, [0, 0.87, -1.03]);
    for (const x of [-0.98, 0.98]) put(p, box(0.12, 0.35, 2.3), '#77543d', WOOD_X, [x, 0.89, 0]);
    put(p, box(0.8, 0.21, 0.54), color, CANVAS, [-0.5, 1.01, 0.44]);
    put(p, box(0.8, 0.21, 0.54), color, CANVAS, [0.5, 1.01, 0.44]);
  } else {
    p.push(shape(tube(0.81, 0.81, 1.85, 12), '#a77547', WOOD_X, { at: [0, 0.97, 0], turn: [Math.PI / 2, 0, 0] }));
    for (const z of [-0.72, 0.72]) p.push(shape(tube(0.83, 0.83, 0.15, 12), '#56544b', IRON, { at: [0, 0.97, z], turn: [Math.PI / 2, 0, 0] }));
    put(p, box(1.75, 0.19, 1.65), color, PLASTER, [0, 1.42, 0]);
    put(p, box(0.12, 0.8, 0.12), '#76533c', WOOD_X, [-0.95, 1.55, -0.86]);
    put(p, box(0.12, 0.8, 0.12), '#76533c', WOOD_X, [0.95, 1.55, -0.86]);
  }
  out.add(solid(p, surface));
  return out;
}

function build(scene: Object3D) {
  // Short batches give the view culling and keep the harbour's lower roofs readable.
  for (let zone = 0; zone < 12; zone++) {
    const p: ReturnType<typeof shape>[] = [];
    for (let d = zone * 100; d < Math.min(FINISH + 20, (zone + 1) * 100); d += 10) {
      const mid = d + 5, x = street(mid), y = grade(mid), z = -mid;
      if (mid < CANAL - 2 || mid > CANAL + 25) {
        p.push(shape(box(13.8, 0.35, 10.35), d % 30 ? '#b8a389' : '#c4ad91', STONE, { at: [x, y - 0.23, z], turn: [-0.159, 0, 0] }));
        for (const side of [-1, 1]) {
          p.push(shape(box(0.35, 0.45, 10), '#dfc9a4', STONE, { at: [x + side * 7.1, y - 0.04, z], turn: [-0.159, 0, 0] }));
          p.push(shape(box(2.4, 0.23, 10), '#918777', STONE, { at: [x + side * 8.2, y - 0.28, z], turn: [-0.159, 0, 0] }));
        }
        // Road setts along the centre are a worn seam, not a bright racing stripe.
        p.push(shape(box(0.17, 0.012, 8.8), '#907f6e', STONE, { at: [x, y - 0.04, z], turn: [-0.159, 0, 0] }));
      }
      for (const side of [-1, 1]) {
        const k = (Math.floor(d / 10) + (side + 1) * 3) % walls.length;
        const tall = 7.5 + (k % 3) * 2.4, bx = x + side * (11.4 + k % 3 * 0.35);
        p.push(shape(box(4.8, tall, 10.1), walls[k], PLASTER, { at: [bx, y + tall / 2 - 0.24, z] }));
        p.push(shape(box(5.2, 0.5, 10.5), roofs[k % roofs.length], SHINGLES, { at: [bx, y + tall + 0.05, z] }));
        p.push(shape(box(0.22, 0.3, 9.6), '#f4d9a8', PLASTER, { at: [bx - side * 2.38, y + tall * 0.66, z] }));
        for (const h of [2.6, 5.1]) for (const offset of [-2.7, 2.5]) {
          p.push(shape(box(0.10, 1.37, 1.07), '#304b50', PLASTER, { at: [bx - side * 2.47, y + h, z + offset] }));
          p.push(shape(box(0.19, 0.13, 1.36), '#f5ddad', STONE, { at: [bx - side * 2.5, y + h - 0.73, z + offset] }));
          p.push(shape(box(0.14, 1.5, 0.13), '#f2dfbd', WOOD_X, { at: [bx - side * 2.55, y + h, z + offset] }));
          p.push(shape(box(0.13, 0.13, 1.16), '#f2dfbd', WOOD_X, { at: [bx - side * 2.55, y + h, z + offset] }));
        }
        if (d % 30 === 0) {
          p.push(shape(box(0.15, 0.14, 3.6), '#6c5141', IRON, { at: [bx - side * 2.65, y + 3.9, z] }));
          for (const q of [-1.4, 1.4]) p.push(shape(box(0.1, 0.9, 0.1), '#6c5141', IRON, { at: [bx - side * 2.65, y + 3.48, z + q] }));
        }
      }
      if (d % 40 === 0 && d > 50 && d < FINISH - 40) {
        // Washing lines zigzag across the roofs; garments become hazards only when thrown.
        p.push(shape(box(20, 0.035, 0.035), '#76665c', IRON, { at: [x, y + 5.5, z] }));
        for (let j = -3; j <= 3; j++) {
          p.push(shape(box(0.75, 0.8 + (j % 3) * 0.16, 0.05), cloth[(j + 4 + d / 40) % cloth.length], CANVAS, { at: [x + j * 2.1, y + 5.05, z] }));
        }
      }
      if (d % 50 === 0) {
        for (const side of [-1, 1]) {
          p.push(shape(box(3.8, 0.16, 2.8), d % 100 ? '#d88a65' : '#e7c47c', CANVAS, { at: [x + side * 8.6, y + 2.5, z] }));
          for (const q of [-1.3, 1.3]) p.push(shape(box(0.08, 2.45, 0.08), '#765544', WOOD_X, { at: [x + side * 8.6 + q, y + 1.23, z] }));
        }
      }
    }
    if (p.length) scene.add(solid(p, surface));
  }
  const extras: ReturnType<typeof shape>[] = [];
  for (const { d, lane } of crates) {
    extras.push(shape(box(1.4, 1.25, 1.4), '#8b613f', WOOD_X, { at: [street(d) + lane, grade(d) + 0.6, -d] }));
    extras.push(shape(box(1.46, 0.11, 1.46), '#654937', WOOD_X, { at: [street(d) + lane, grade(d) + 1.21, -d] }));
  }
  for (const d of [246, 258, 270, 282, 944, 956, 968]) {
    extras.push(shape(box(13, 0.13, 0.46), '#e8d1af', STONE, { at: [street(d), grade(d) + 0.09, -d] }));
  }
  // Under the jump is a canal opening to the sea, bordered by pale cut stone.
  extras.push(shape(box(100, 0.25, 31), '#3c8798', PLASTER, { at: [street(CANAL + 10), grade(CANAL) - 3.8, -CANAL - 11] }));
  for (const d of [CANAL - 4, CANAL + 28]) extras.push(shape(box(50, 1.5, 1.3), '#dbbb91', BRICKS, { at: [street(d), grade(d) - 0.7, -d] }));
  for (const side of [-1, 1]) {
    extras.push(shape(box(0.3, 1.6, 27), '#e8d6b4', STONE, { at: [street(CANAL) + side * 7, grade(CANAL) - 0.4, -CANAL - 11] }));
  }
  // A long harbour edge and a rough finish gantry.
  extras.push(shape(box(80, 0.3, 35), '#47899a', PLASTER, { at: [street(FINISH) + 26, grade(FINISH) - 1.4, -FINISH - 4] }));
  for (const side of [-1, 1]) extras.push(shape(box(0.24, 5.1, 0.24), '#72543f', WOOD_X, { at: [street(FINISH) + side * 6.5, grade(FINISH) + 2.55, -FINISH] }));
  extras.push(shape(box(13.3, 0.22, 0.3), '#72543f', WOOD_X, { at: [street(FINISH), grade(FINISH) + 5.2, -FINISH] }));
  for (let i = 0; i < 9; i++) extras.push(shape(box(1.44, 0.8, 0.08), i % 2 ? '#f1d791' : '#dd765e', CANVAS, { at: [street(FINISH) - 5.75 + i * 1.44, grade(FINISH) + 4.65, -FINISH] }));
  scene.add(solid(extras, surface));
}

function readout(w: Race, me: number) {
  if (w.clock < 3) return String(Math.max(1, Math.ceil(3 - w.clock))) + ' · Go downhill!';
  if (w.clock < 9) return me % 2 ? 'Mate: lean ← → · brake ↓ · throw Space / A' : 'Driver: steer ← → · your mate throws';
  const place = ranking(w).indexOf(team(me)) + 1;
  return Math.max(0, Math.ceil(FINISH + w.players[me].z)) + ' m · ' + place + (place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th');
}

export default game({
  title: 'Washday Rush', players: [1, 8], rules: race,
  color: '#d47760', style: { letters: '#233d43', plate: '#f3e5c8', font: 'Lexend' },
  mood: { ...day, sun: ['#ffe1b5', 3.1], sky: ['#cce4e6', '#a39378', 1.45], fog: ['#9ec9cb', 0.007], zenith: '#87bad0', exposure: 1.18 },
  winner: w => w.order.length ? w.order[0] * 2 : 'The harbour wins!',
  scores: w => w.players.map(p => Math.round(-p.z)),
  prompt: readout,
  event: (e, me, sound) => { if (Math.floor(me / 2) === e.team) sound.effect(e.sound); },
  scene(scene) {
    build(scene);
    const carts = Array.from({ length: 4 }, (_, i) => cart(i));
    for (const c of carts) scene.add(c);
    const sheets = Array.from({ length: 4 }, () => solid([
      shape(box(0.95, 0.72, 0.06), '#f3e9d6', CANVAS, { at: [0, 0, 0] }),
      shape(box(0.92, 0.1, 0.07), '#cf6b54', CANVAS, { at: [0, 0.27, 0] }),
    ], surface));
    for (const s of sheets) scene.add(s);
    return (w, _dt, seconds, _me, people) => {
      carts.forEach((c, i) => {
        const p = w.players[i * 2];
        c.visible = !!p;
        if (!p) return;
        c.position.set(p.x + 0.45, p.y - 0.12, p.z + 0.18);
        c.rotation.y = p.yaw - Math.PI;
        // Two seats stay above the rim as the carts roll.
        for (const id of [i * 2, i * 2 + 1]) {
          if (!w.players[id] || !people[id]) continue;
          let root = people[id].head.parent;
          while (root?.parent && root.parent !== scene) root = root.parent;
          if (root?.parent === scene) root.position.y -= 0.4;
        }
      });
      sheets.forEach((o, i) => {
        const s = w.sheets[i];
        o.visible = !!s;
        if (!s) return;
        const from = w.players[s.from * 2], to = w.players[s.to * 2];
        if (!from || !to) return;
        const t = Math.min(1, (w.clock - s.sent) / 0.65);
        o.position.set(from.x + (to.x - from.x) * t, from.y + 2.2 + Math.sin(t * Math.PI) * 2, from.z + (to.z - from.z) * t);
        o.rotation.set(0.15 * seconds, 0.9 * seconds, 0);
      });
    };
  },
});

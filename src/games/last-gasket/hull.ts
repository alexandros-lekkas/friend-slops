import { Shape, ShapeGeometry, type Group } from 'three';
import { barrel, shape, solid, surface } from '../../render/kit';
import { GLOW, IRON, METAL, PLANKS, PLASTER, SMOOTH, WOOD_X, WOOD_Z, WORN } from '../../render/patterns';
import { BRASS, COPPER, CREAM, ENAMEL, INK, LINEN, OAK, PIPES, RIB, bent, knob, ring, rod, slab, type Parts } from './parts';
import { BOW, STERN, pipeSide, stations } from './rules';

export const WINDOW = { y: 1.86, r: 1.42 };
/** The hull from the floor on one side over the top to the other, `a` from 0 to 1. */
export function round(a: number, inner = 0): [number, number] {
  const t = -0.22 + a * (Math.PI + 0.44), c = Math.cos(t), s = Math.sin(t);
  return [Math.sign(c) * (4.95 - inner) * Math.abs(c) ** 0.8, s < 0 ? 1.2 + s * 5.5 : 1.2 + (2.95 - inner) * s ** 0.85];
}
const RIBS = [-8.1, -5.45, -3.65, -0.62, 2.75, 5.65, 8];
/** Between the ribs, away from what hangs on the walls. */
export const PORTS = [-4.55, 6.75].flatMap((z) => [[-1, z], [1, z]]);

function shell(out: Parts) {
  const n = 15;
  for (let r = 0; r + 1 < RIBS.length; r++) {
    const from = RIBS[r], to = RIBS[r + 1];
    for (let i = 0; i < n; i++) {
      const [ax, ay] = round(i / n), [bx, by] = round((i + 1) / n), y = (ay + by) / 2;
      const color = y < 1.35 ? (r + i) % 3 ? ENAMEL : '#39655f' : y < 3.4 ? (r * 3 + i) % 4 ? CREAM : '#ac9466' : '#927b55';
      out.push(slab(Math.hypot(bx - ax, by - ay) + 0.05, 0.12, to - from + 0.06, color, [(ax + bx) / 2, y, (from + to) / 2], [0, 0, Math.atan2(by - ay, bx - ax)], METAL));
      // A row of rivets along each seam.
      if (y > 0.4 && y < 3.7) for (let z = from + 0.32; z < to - 0.2; z += 0.46) {
        const [x, h] = round(i / n, 0.07);
        out.push(knob(0.028, y < 1.35 ? '#2d4f4a' : '#8b7550', [x, h, z], [1, 1, 1], METAL, 5));
      }
    }
    for (const s of [-1, 1]) out.push(slab(0.09, 0.13, to - from, OAK, [s * 4.8, 1.33, (from + to) / 2], [0, 0, 0], WOOD_Z));
  }
  for (const z of RIBS) {
    out.push(bent(0.13, RIB, Array.from({ length: 19 }, (_, i) => [...round(i / 18, 0.12), z]), 44, IRON), slab(9.3, 0.05, 0.2, RIB, [0, 0.01, z], [0, 0, 0], IRON));
    for (let i = 1; i < 18; i++) out.push(knob(0.045, BRASS, [...round(i / 18, 0.25), z], [1, 1, 1], METAL, 6));
  }
  // Boards, and a grating down the middle.
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.8;
    if (Math.abs(x) < 0.5) continue;
    for (let j = 0; j < 5; j++) out.push(slab(0.785, 0.12, 3.3, ['#6d4a34', '#7b553a', '#64442f', '#735038'][(i * 5 + j * 3) % 4], [x, -0.06, BOW + 1.66 + j * 3.32], [0, 0, 0], WOOD_Z));
  }
  out.push(slab(1.6, 0.06, 16.6, '#1c2526', [0, -0.09, 0], [0, 0, 0], IRON));
  for (let z = BOW + 0.2; z < STERN; z += 0.27) out.push(slab(1.56, 0.07, 0.07, '#4b5452', [0, -0.034, z], [0, 0, 0], IRON));
  for (const x of [-0.79, -0.27, 0.27, 0.79]) out.push(slab(0.07, 0.085, 16.6, '#5a625e', [x, -0.032, 0], [0, 0, 0], IRON));
}

function bow(out: Parts) {
  const { y, r } = WINDOW, front = new Shape(), hole = new Shape();
  front.moveTo(-5, -0.1); front.lineTo(5, -0.1); front.lineTo(5, 4.4); front.lineTo(-5, 4.4); front.closePath();
  hole.absellipse(0, y, r, r, 0, Math.PI * 2, true, 0);
  front.holes.push(hole);
  out.push(shape(new ShapeGeometry(front, 40), ENAMEL, METAL, { at: [0, 0, BOW] }));
  // Upper half in cream like the walls, in curved strips round the window.
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = s * (1.98 + i * 0.78), top = 3.86 - i * 0.3;
    out.push(slab(0.76, top - 1.4, 0.06, i % 2 ? CREAM : '#ac9466', [x, (top + 1.4) / 2, BOW + 0.06]));
    for (let h = 1.6; h < top - 0.1; h += 0.42) out.push(knob(0.03, '#7c6746', [x - 0.32, h, BOW + 0.1], [1, 1, 1], METAL, 5));
  }
  out.push(slab(9.6, 0.13, 0.1, OAK, [0, 1.33, BOW + 0.1], [0, 0, 0], WOOD_X).translate(0, -1.28, 0));
  for (const s of [-1, 1]) out.push(slab(3.1, 0.13, 0.1, OAK, [s * 3.2, 1.36, BOW + 0.1], [0, 0, 0], WOOD_X));
  out.push(ring(r + 0.17, 0.2, RIB, [0, y, BOW + 0.08], [0, 0, 0], 56, IRON), ring(r + 0.02, 0.075, BRASS, [0, y, BOW + 0.25], [0, 0, 0], 56), ring(r + 0.33, 0.05, BRASS, [0, y, BOW + 0.24], [0, 0, 0], 56));
  // The board with the three arrows.
  out.push(slab(2.7, 0.66, 0.12, INK, [0, 3.77, BOW + 0.36], [0.16, 0, 0], WOOD_X), slab(2.84, 0.07, 0.2, BRASS, [0, 3.43, BOW + 0.36]));
}

function stern(out: Parts) {
  out.push(slab(9.9, 4.5, 0.2, '#9c8659', [0, 2.1, STERN]));
  for (let i = 0; i < 7; i++) out.push(slab(0.09, 4.2, 0.1, RIB, [(i - 3) * 1.45, 2.1, STERN - 0.12], [0, 0, 0], IRON));
  out.push(slab(9.7, 1.36, 0.08, ENAMEL, [0, 0.66, STERN - 0.12]));
  // The way out, with a wheel on it.
  out.push(ring(1.08, 0.17, RIB, [0, 1.5, STERN - 0.2], [0, 0, 0], 40, IRON), rod(1.04, 0.16, '#a5432f', [0, 1.5, STERN - 0.2], [Math.PI / 2, 0, 0], METAL, 1.04, 36), ring(0.42, 0.05, BRASS, [0, 1.5, STERN - 0.42]));
  for (let i = 0; i < 4; i++) out.push(rod(0.03, 0.84, BRASS, [0, 1.5, STERN - 0.4], [0, 0, i * Math.PI / 4]));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; out.push(knob(0.06, BRASS, [Math.sin(a) * 1.07, 1.5 + Math.cos(a) * 1.07, STERN - 0.36], [1, 1, 1], METAL, 7)); }
  // Two bunks on each side, with somebody's blanket.
  for (const s of [-1, 1]) for (const [i, y] of [0.55, 1.75].entries()) {
    const x = s * 3.35, blanket = [['#a5432f', '#d2a04a'], ['#3b6c7e', '#c7b98f']][s > 0 ? i : 1 - i];
    out.push(slab(2.1, 0.1, 0.8, OAK, [x, y, STERN - 0.55], [0, 0, 0], WOOD_X), slab(1.95, 0.17, 0.7, LINEN, [x, y + 0.13, STERN - 0.55], [0, 0, 0], WORN), slab(1.25, 0.19, 0.74, blanket[0], [x + 0.36, y + 0.145, STERN - 0.555], [0, 0, 0], WORN),
      slab(0.18, 0.2, 0.75, blanket[1], [x + 0.02, y + 0.15, STERN - 0.555], [0, 0, 0], WORN), knob(0.24, '#e9ddc0', [x - 0.68, y + 0.27, STERN - 0.55], [1.1, 0.42, 1.2], WORN), slab(2.1, 0.13, 0.05, OAK, [x, y + 0.1, STERN - 0.95], [0, 0, 0], WOOD_X));
    for (const e of [-1, 1]) out.push(rod(0.035, 1.3, RIB, [x + e * 1.03, y + 0.5, STERN - 0.93], [0, 0, 0], IRON));
  }
}

function pipework(out: Parts) {
  for (const s of [-1, 1]) {
    out.push(bent(0.1, COPPER, [[s * 3.75, 3.3, -8], [s * 3.75, 3.3, -3], [s * 3.8, 3.26, 2], [s * 3.75, 3.3, 8]], 40), bent(0.06, BRASS, [[s * 3.45, 3.52, -8], [s * 3.47, 3.5, 0], [s * 3.45, 3.52, 8]], 30), bent(0.15, '#6d6a58', [[s * 2.7, 3.72, -8], [s * 2.7, 3.72, 8]], 4));
    for (const z of [-6.8, -4.3, -1.6, 0.4, 3.4, 6.7]) out.push(ring(0.12, 0.035, BRASS, [s * 3.76, 3.3, z]), slab(0.44, 0.06, 0.07, RIB, [s * 3.62, 3.4, z + 0.1], [0, 0, s * 0.7], IRON));
  }
  stations.slice(4).forEach(({ z }, i) => {
    const s = pipeSide(i), x = s * 4.42, color = PIPES[i];
    out.push(bent(0.2, color, [[s * 3.5, 3.3, z - 0.4], [s * 3.88, 2.98, z - 0.16], [s * 4.26, 2.55, z], [x, 2.05, z], [x, 1.4, z], [x, 0.5, z], [s * 4.75, 0.2, z]], 36));
    for (const y of [0.55, 0.95, 1.7]) out.push(rod(0.265, 0.09, BRASS, [x, y, z]));
    out.push(slab(0.1, 1.2, 1.15, '#d4c193', [s * 4.72, 1.75, z], [0, 0, s * -0.02], PLASTER), rod(0.09, 0.34, BRASS, [s * 4.2, 1.3, z], [0, 0, Math.PI / 2]));
    // Stripes on the floor say whose it is.
    out.push(shape(ringOnFloor(), color, SMOOTH, { at: [s * 3.4, 0.012, z] }));
  });
}
const ringOnFloor = () => {
  const s = new Shape(), h = new Shape();
  s.absellipse(0, 0, 0.62, 0.62, 0, Math.PI * 2, false, 0);
  h.absellipse(0, 0, 0.5, 0.5, 0, Math.PI * 2, true, 0);
  s.holes.push(h);
  return new ShapeGeometry(s, 24).rotateX(-Math.PI / 2);
};

function furniture(out: Parts) {
  const at = (parts: Parts, x: number, z: number, turn = 0) => out.push(...parts.map((g) => g.rotateY(turn).translate(x, 0, z)));
  // Helm.
  at([slab(1.5, 0.75, 0.62, '#7a4b31', [0, 0.38, 0], [0, 0, 0], WOOD_X), slab(1.62, 0.09, 0.8, OAK, [0, 0.79, 0.02], [0, 0, 0], WOOD_X), slab(1.2, 0.5, 0.07, ENAMEL, [0, 0.38, 0.32]), slab(0.26, 0.5, 0.3, '#7a4b31', [0, 1.06, 0.02], [0, 0, 0], WOOD_Z),
    slab(1.5, 0.52, 0.2, '#7a4b31', [0, 1.98, -0.33], [-0.12, 0, 0], WOOD_X), slab(1.6, 0.07, 0.3, BRASS, [0, 2.26, -0.28]), rod(0.05, 1, BRASS, [-0.62, 1.3, -0.3]), rod(0.05, 1, BRASS, [0.62, 1.3, -0.3])], -2.5, -7.35);
  // The scope comes down through the ceiling.
  at([rod(0.2, 2.5, BRASS, [0, 2.8, 0]), rod(0.26, 0.5, ENAMEL, [0, 1.62, 0]), ring(0.27, 0.035, BRASS, [0, 1.88, 0], [Math.PI / 2, 0, 0]), ring(0.27, 0.035, BRASS, [0, 1.37, 0], [Math.PI / 2, 0, 0]), rod(0.13, 0.3, INK, [0, 1.62, 0.3], [Math.PI / 2, 0, 0]), ring(0.14, 0.035, BRASS, [0, 1.62, 0.45]),
    rod(0.035, 0.9, INK, [0, 1.48, 0], [0, 0, Math.PI / 2]), rod(0.055, 0.22, OAK, [-0.44, 1.48, 0], [0, 0, Math.PI / 2], WOOD_X), rod(0.055, 0.22, OAK, [0.44, 1.48, 0], [0, 0, Math.PI / 2], WOOD_X), rod(0.62, 0.05, RIB, [0, 0.02, 0.6], [0, 0, 0], IRON, 0.62, 26), rod(0.14, 1.4, '#6d6a58', [0, 0.7, 0])], 2.5, -7.1);
  // Pump: a trunk, a jar in which one sees it work, and the beam apart.
  at([slab(1.1, 0.16, 1.5, RIB, [0, 0.08, 0], [0, 0, 0], IRON), rod(0.38, 0.8, COPPER, [0, 0.55, 0]), ring(0.39, 0.05, BRASS, [0, 0.9, 0], [Math.PI / 2, 0, 0]), ring(0.39, 0.05, BRASS, [0, 0.28, 0], [Math.PI / 2, 0, 0]), slab(0.16, 0.72, 0.2, INK, [0, 1.22, 0], [0, 0, 0], IRON),
    bent(0.12, COPPER, [[-0.3, 0.5, 0], [-0.75, 0.55, 0], [-0.98, 1.1, 0], [-1, 2.3, 0]])], -3.72, 4.4);
  // The breaker.
  at([slab(0.2, 1.7, 1.5, '#4a4a48', [0.36, 1.35, 0], [0, 0, 0], IRON), slab(0.1, 1.4, 1.2, INK, [0.24, 1.35, 0], [0, 0, 0], WOOD_Z), slab(0.12, 0.12, 0.5, BRASS, [0.15, 1.05, 0]), slab(0.12, 0.12, 0.5, BRASS, [0.15, 1.72, 0]), slab(0.7, 0.4, 1.4, RIB, [0.2, 0.2, 0], [0, 0, 0], IRON),
    bent(0.05, INK, [[0.3, 2.2, -0.5], [0.3, 2.6, -0.5], [0, 3.2, -0.4]]), bent(0.05, INK, [[0.3, 2.2, 0.5], [0.3, 2.7, 0.5], [-0.1, 3.2, 0.5]])], 4.1, 4.4);
  // What people live with: shelves with jars and books, a chart, a kettle, onions.
  for (const [s, z] of [[-1, -0.6], [1, -0.6], [1, 2.85]]) {
    const x = s * 4.55;
    out.push(slab(0.34, 0.06, 1.3, OAK, [x, 2.15, z], [0, 0, 0], WOOD_Z), slab(0.05, 0.05, 1.3, BRASS, [x - s * 0.16, 2.3, z]));
    for (let i = 0; i < 6; i++) {
      const at = z - 0.5 + i * 0.2, h = 0.2 + (i * 7 % 4) * 0.035;
      out.push((i + s) % 3 ? slab(0.2, h, 0.12, ['#a5432f', '#3b6c7e', '#c7a355', '#5d7445'][(i * 3 + s + 4) % 4], [x, 2.18 + h / 2, at], [i === 4 ? 0.2 : 0, 0, 0], WORN) : rod(0.075, 0.2, '#c9b37a', [x, 2.28, at], [0, 0, 0], SMOOTH));
    }
  }
  out.push(slab(0.05, 0.9, 1.25, '#dcc58c', [-4.68, 2.05, 2.8], [0, 0, 0.05], WORN), slab(0.06, 0.05, 1.35, OAK, [-4.62, 2.52, 2.8], [0, 0, 0], WOOD_Z), slab(0.06, 0.28, 0.4, '#8fae9b', [-4.65, 2.1, 2.6], [0.3, 0, 0.05], WORN), slab(0.06, 0.3, 0.3, '#b9764a', [-4.65, 1.95, 3.05], [0.6, 0, 0.05], WORN));
  out.push(barrel('#7b4e34').scale(0.8, 0.8, 0.8).translate(-4.05, 0, 6.35), barrel('#80543a').scale(0.66, 0.66, 0.66).translate(4.15, 0, -1.0));
  for (const [s, z] of PORTS) {
    const x = s * 4.72;
    out.push(ring(0.46, 0.1, RIB, [x, 2.1, z], [0, Math.PI / 2, 0], 28, IRON), ring(0.4, 0.05, BRASS, [x - s * 0.09, 2.1, z], [0, Math.PI / 2, 0]));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; out.push(knob(0.04, BRASS, [x - s * 0.08, 2.1 + Math.cos(a) * 0.47, z + Math.sin(a) * 0.47], [1, 1, 1], METAL, 6)); }
  }
}

export function hull(scene: Group) {
  const shellParts: Parts = [], fittings: Parts = [];
  shell(shellParts);
  bow(shellParts);
  stern(fittings);
  pipework(fittings);
  furniture(fittings);
  scene.add(solid(shellParts, surface), solid(fittings, surface));
}
export { GLOW, PLANKS };

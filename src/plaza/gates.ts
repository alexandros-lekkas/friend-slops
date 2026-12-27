/** The shrine and the old casino villa. */
import { marquee } from './casino';
import { Clay } from '../render/clay';
import { makeTotem } from '../render/models';
import { GLOW, IRON, MOSSY, STONE, WOOD_X, WORN } from '../render/patterns';
import { GATES, LEVEL, RADIUS, along } from './layout';

export function temple() {
  const totem = makeTotem();
  totem.root.scale.set(12.3, 11.6, 11);
  totem.root.position.set(0, LEVEL - 2.33, -RADIUS - 2.93);
  return totem;
}

export function lintel() {
  const c = new Clay(671);
  c.arch([0, 0.06, 0], 3.16, 3.48, 0.65, 1.12, 13, '#756554');
  for (const side of [-1, 1]) {
    c.stones([side * 4.38, 1.95, -0.85], [2.01, 4.84, 2.34], { size: 1.54, color: '#655f55', rough: 0.075, soft: true });
    c.box([side * 2.53, 4.54, -0.34], [4.67, 0.68, 1.19], { color: '#776c5f', pattern: STONE, bevel: 0.16, turn: [0, 0, side * 0.034], rough: 0.06 });
    for (let i = 0; i < 4; i++) c.vine([side * (4.72 + i * 0.23), 8.67 - i * 0.8, -0.38 + i * 0.28], 3.7 + c.rand(-1, 2));
    c.ivy(() => ({ p: [side * c.rand(4.2, 5.79), c.rand(0.47, 5.23), 0.54], n: [0, 0, 1] }), 49, 0.59);
    for (let i = 0; i < 11; i++) {
      const t = (i / 10) * 1.2;
      c.blob([side * 3.71 * cos(t), 4.07 * sin(t), 0.37], [0.36, 0.31, 0.24], { color: '#53632c', fine: 5 });
    }
  }
  // The old paving peters out into the path before the fork.
  for (let row = -2; row < 5; row++) for (let i = -2; i <= 2; i++) {
    if ((row === 4 && i % 2) || (row === 3 && i === 2)) continue;
    const x = i * 0.86 + (row % 2 ? 0.16 : -0.07), z = 0.47 + row * 0.71;
    c.box([x, -0.056, z], [0.83, 0.19, 0.68], { color: row < 0 ? '#584938' : '#81795d', pattern: STONE, rough: 0.035, bevel: 0.083, soft: true });
    if (Math.abs(i) === 2 || (i + row) % 3 === 0) c.blob([x + 0.16, 0.036, z - 0.23], [0.29, 0.045, 0.11], { color: '#657131', pattern: MOSSY, fine: 6 });
  }
  const mesh = c.mesh();
  mesh.position.set(0, LEVEL, -16.68);
  return mesh;
}

const { sin, cos } = Math;

/** The real room in miniature. Its own lamps are baked into the wood and velvet.
 * Keep the gold doors out over the path, with an old stone quay behind them. */
export function midnight() {
  const gate = GATES[1], room = marquee(gate);
  const [x, z] = along(gate.turn, RADIUS - 1.94);
  room.position.set(x, LEVEL, z);
  const c = new Clay(157);
  const oak = { color: '#663525', pattern: WOOD_X }, gold = { color: '#bd8541', pattern: IRON };
  for (const s of [-1, 1]) {
    c.stones([s * 4.13, 1.41, -2.95], [1.71, 4.24, 5.64], { size: 1.64, color: '#635a49', soft: true });
    c.at([s * 2.67, 0, 0.39], s * 0.55, () => {
      c.box([0, 1.62, 0.84], [0.18, 3.24, 1.69], oak);
      for (const y of [0.69, 2.05]) {
        c.box([-s * 0.09, y, 0.84], [0.11, y < 1 ? 0.77 : 1.63, 1.37], gold);
        c.box([-s * 0.11, y, 0.84], [0.14, y < 1 ? 0.65 : 1.52, 1.23], oak);
      }
      c.blob([-s * 0.19, 1.38, 1.56], [0.13, 0.13, 0.13], { ...gold, fine: 6 });
    });
    for (let i = 0; i < 7; i++) {
      const px = s * (4.38 + c.rand(-0.49, 0.4)), pz = 0.4 - i * 0.82;
      c.blob([px, 3.78, pz], [1.02, 0.48, 0.84], { color: '#48552d', fine: 6 });
    }
  }
  for (let i = 0; i < 6; i++) {
    c.box([0, 0.031 - 0.014 * i, 0.09 + i * 0.38], [5.36 + i * 0.11, 0.13, 0.36], { ...oak, rough: 0.012, color: '#88593a' });
  }
  // A short velvet runner follows the steps out to the last pair of lamps.
  c.box([0, 0.055, 2.12], [2.67, 0.052, 4.65], { color: '#af1f32', pattern: WORN, turn: [0.026, 0, 0], bevel: 0.018 });
  for (const side of [-1, 1]) {
    c.box([1.23 * side, 0.084, 2.12], [0.049, 0.009, 4.63], { color: '#ebb657', pattern: WORN, turn: [0.026, 0, 0] });
    const x = side * 1.65;
    for (const z of [1.32, 3.95]) {
      c.lathe([x, 0, z], [[0.22, 0], [0.22, 0.09], [0.068, 0.16], [0.048, 0.91], [0.12, 0.98], [0.10, 1.04]], 10, gold);
      c.blob([x, 1.15, z], [0.133, 0.156, 0.133], { color: '#ffbc52', pattern: GLOW, fine: 8 });
      c.lathe([x, 1.28, z], [[0.142, 0], [0.1, 0.061], [0, 0.099]], 9, gold);
    }
    c.rope([x, 0.94, 1.32], [x, 0.94, 3.95], 0.31, 0.048, '#981938');
  }
  room.add(c.mesh());
  return room;
}

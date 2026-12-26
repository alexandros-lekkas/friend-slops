/** The shrine and the old casino villa. */
import { Clay } from '../render/clay';
import { makeTotem } from '../render/models';
import { CANVAS, GLOW, IRON, PLASTER, SHINGLES, STONE, WOOD_X } from '../render/patterns';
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
  const mesh = c.mesh();
  mesh.position.set(0, LEVEL, -16.68);
  return mesh;
}

const timber = { color: '#563628', pattern: WOOD_X };
const brass = { color: '#c18845', pattern: IRON };
const curtain = { color: '#8e1e27', pattern: CANVAS };
const lamp = { color: '#ffb248', pattern: GLOW };
const { cos, sin, PI } = Math;

function clock(c: Clay) {
  c.at([0, 4.65, 1.18], [PI / 2, 0, 0], () => {
    c.lathe([0, 0, 0], [[0.92, -0.5], [1, 0], [1, 0.21], [0.83, 0.24], [0.8, 0.18]], 28, brass);
    c.lathe([0, 0, 0], [[0.84, 0.18], [0, 0.18]], 28, { color: '#ffdf98', pattern: PLASTER });
    for (let i = 0; i < 12; i++) {
      const a = i * PI / 6;
      c.box([0.68 * sin(a), 0.2, 0.68 * cos(a)], [0.061, 0.05, i % 3 ? 0.12 : 0.19], { ...timber, turn: [0,a,0], bevel: 0.01 });
    }
    for (const [a, r] of [[-0.64, 0.43], [-0.27, 0.62]]) c.beam([0, 0.22, 0], [sin(a) * r, 0.22, -cos(a) * r], 0.086, 0.058, timber);
    c.lathe([0, 0.255, 0], [[0.11, 0], [0, 0.08]], 10, brass);
  });
}

export function midnight() {
  const c = new Clay(157);
  c.stones([0, -0.48, -1.6], [12.5, 1.19, 5], { size: 1.4 });
  c.box([0, 2, -3.48], [11.9, 4.1, 0.5], { ...timber, color: '#241412' });
  c.box([0, 0.09, -0.32], [3.65, 0.06, 3.78], curtain);
  c.box([0, 3.56, 0], [12.28, 0.51, 1.4], timber);
  for (const s of [-1, 1]) {
    const x = s * 3.89;
    c.box([x, 1.8, -1.68], [4.1, 3.6, 4], { color: '#284736', pattern: PLASTER });
    c.box([x, 2.1, 0.34], [2.77, 1.84, 0.11], { color: '#311b14', pattern: WOOD_X });
    for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) {
      c.box([x + (j - 2) * 0.5, 1.6 + i * 0.5, 0.4], [0.411, 0.43, 0.05], { ...lamp, color: i > 0 ? '#bd6d2c' : '#754729', bevel: 0.018 });
    }
    for (const y of [0.36, 1.03, 3.11]) c.box([x, y, 0.45], [3.92, 0.14, 0.37], timber);
    for (const side of [1.97, 5.84]) {
      c.box([s * side, 1.9, 0.62], [0.34, 3.83, 0.39], timber);
      for (const y of [0.34, 3.3, 3.45]) c.box([s * side, y, 0.62], [0.44, 0.085, 0.48], brass);
      c.lamp([s * side, 2.36, 1.03], 0.8);
    }
    c.sheet((u, v) => [s * (1.87 - u * (1.32 - 0.96 * sin(2.4 * v))), 3.4 - 3.3 * v, 0.68 + 0.16 * sin(21 * u)], 19, 8, curtain);
    c.box([1.66 * s, 1.23, 0.7], [0.67, 0.17, 0.35], brass);
    c.box([s * 1.74, 1.66, -0.42], [0.13, 3.3, 2.08], { ...timber, turn: [0,s * 0.24,0] });
    c.box([3.17 * s, 4.4, -1.45], [6.9, 0.35, 5.45], { pattern: SHINGLES, color: '#823d27', turn: [0, 0, -0.23 * s] });
    c.beam([0, 5.28, 1.19], [6.61 * s, 3.67, 1.19], 0.28, 0.28, timber);
    c.beam([0, 5.36, 1.38], [6.61 * s, 3.75, 1.38], 0.08, 0.08, brass);
    c.tile([0, 3.68, 0.68], [6.3 * s, 3.68, 0.68], [6.3 * s, 3.73, 0.68], [0, 5.28, 0.68], 0.12, timber);
    c.vine([s * 5.97, 3.89, 1.17], 2.53);
    for (let i = 0; i < 6; i++) c.blob([s * (5.5 + 0.24 * i), 3.9 - i * 0.11, 1], [0.59, 0.25, 0.62], { fine: 6 });
  }
  // A felt table, wall lamps, gilt frames and the chandelier beyond the velvet.
  c.box([0, 1.77, -3.1], [3.66, 3.42, 0.26], { color: '#331715', pattern: PLASTER });
  c.lathe([0, 0, -0.83], [[0.59, 0], [0.31, 0.68], [1.32, 0.82], [1.37, 0.94], [0, 1.07]], 16, timber);
  c.lathe([0, 1.05, -0.83], [[1.14, 0], [1.09, 0.076], [0, 0.04]], 16, { ...curtain, color: '#23704d', pattern: GLOW });
  for (let j = 0; j < 5; j++) c.box([(j - 2) * 0.26, 1.14, -0.32], [0.19, 0.025, 0.26], { pattern: PLASTER, color: '#fff3d4', turn: [0, (j - 2) * 0.21, 0], bevel: 0.009 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2 * PI / 7;
    c.beam([0, 2.53, -1.7], [sin(a) * 0.69, 2.78, -1.7 + cos(a) * 0.69], 0.06, 0.06, brass);
    c.lamp([sin(a) * 0.69, 2.8, -1.7 + cos(a) * 0.69], 1.1);
  }
  c.tube([[0, 2.54, -1.7], [0, 3.9, -1.7]], 0.06, brass);
  for (const s of [-1, 1]) {
    for (const i of [1, 2, 3]) c.box([s * i * 0.43, 1.66, -2.95], [0.2, 0.47, 0.08], { ...lamp, color: '#b63e16' });
    c.box([s * 1.32, 0.82, -0.16], [0.08, 1.52, 0.08], brass);
    c.blob([s * 1.32, 1.61, -0.16], [0.13, 0.13, 0.13], lamp);
  }
  for (let i = 0; i < 5; i++) c.box([0, 0.012 - 0.017 * i, 1.23 + i * 0.35], [4.1 + i * 0.12, 0.17, 0.34], { ...timber, color: '#976443', rough: 0.014 });
  // The door has a hand of cards pinned to the lintel.
  for (let i = -1; i < 2; i++) c.at([i * 0.37, 3.49 - 0.055 * Math.abs(i), 0.89], [0, 0, -i * 0.32], () => {
    c.box([0, 0, 0], [0.42, 0.58, 0.052], { pattern: PLASTER, color: '#f5d399', bevel: 0.018 });
    c.box([0, 0, 0.035], [0.18, 0.18, 0.037], { ...curtain, turn: [0, 0, PI / 4], bevel: 0.011 });
  });
  clock(c);
  const villa = c.mesh(), [x, z] = along(GATES[1].turn, RADIUS - 1.36);
  villa.position.set(x, LEVEL, z);
  villa.rotation.y = -GATES[1].turn;
  return villa;
}

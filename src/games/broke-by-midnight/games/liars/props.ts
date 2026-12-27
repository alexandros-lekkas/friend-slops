import { Kit } from '../../party/kit';
import { moving } from '../../render/deco';
import { BRASS } from '../../render/furniture';

export function leather() {
  const k = new Kit();
  k.turned('leather', 0x791b21, [[0, 0], [0.139, 0], [0.15, 0.012], [0.17, 0.19], [0.164, 0.203], [0.154, 0.2]], {}, 40);
  k.turned('felt', 0x173b2e, [[0.155, 0.201], [0.136, 0.028], [0, 0.028]], {}, 40);
  k.tube('metal', BRASS, 0.065, 0.065, 0.01);
  for (const [y, radius] of [[0.011, 0.143], [0.027, 0.15], [0.18, 0.168], [0.2, 0.163]]) {
    k.ring('metal', BRASS, radius, 0.006, { y, rx: Math.PI / 2 });
  }
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    k.box('satin', 0xffc880, 0.018, 0.018, 0.003, { x: 0.161 * Math.sin(a), z: 0.161 * Math.cos(a), y: 0.105, ry: a, rz: Math.PI / 4 }, 0);
  }
  return moving(k);
}

export const places = [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]];
export function die(face: number) {
  const k = new Kit();
  k.box('satin', 0xfff1d4, 0.069, 0.069, 0.069, {}, 0.008);
  const pips = [[2], [0, 4], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 3, 4, 5, 6]];
  const holes = [...places, [-1, 0], [1, 0]];
  for (const index of pips[face - 1]) {
    const [dx, dz] = holes[index];
    k.tube('matte', face === 1 ? 0xb10b16 : 0x120910, face === 1 ? 0.011 : 0.006, 0.006, 0.0016,
      { x: dx * 0.018, y: 0.0346, z: dz * 0.018 }, 12);
  }
  // The sides make the height legible even at a shallow glance along the rail.
  const aSide = face === 1 || face === 6 ? 2 : 1;
  const bSide = face === 3 || face === 4 ? 2 : 3;
  const sides = [aSide, bSide, 7 - aSide, 7 - bSide];
  for (let i = 0; i < 4; i++) {
    const next = sides[i], a = i * Math.PI / 2;
    k.from(0, 0, 0, a);
    for (const index of pips[next - 1]) {
      const [x, y] = holes[index];
      k.tube('matte', 0x865f4a, 0.0043, 0.005, 0.0016, { x: x * 0.017, y: y * 0.017, z: 0.0346, rx: Math.PI / 2 }, 9);
    }
  }
  return moving(k);
}

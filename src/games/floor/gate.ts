import type { BufferGeometry } from 'three';
import { SMOOTH } from '../../render/patterns';
import { box, shape, solid, tube, type Vec3 } from '../../render/kit';

export const iron = '#dcdcc6', brass = '#ac823e', brick = '#915744';
export function bar(parts: BufferGeometry[], at: Vec3, size: Vec3, color = iron, tilt = 0, pattern = SMOOTH) {
  parts.push(shape(box(...size), color, pattern, { at, turn: [0, 0, tilt] }));
}

/** A barrel-vaulted palm house, with scalloped ironwork and a lantern along its ridge. */
export function house(length: number, glazed: boolean) {
  const parts: BufferGeometry[] = [], bays = Math.ceil(length / 2);
  const arch = (a: number) => [3.65 * Math.cos(a), 2.9 + 2.9 * Math.sin(a)];
  for (let j = 0; j <= bays; j++) {
    const z = length * (j / bays - 0.5);
    for (const x of [-3.65, 3.65]) {
      bar(parts, [x, 1.45, z], [0.18, 2.9, 0.18]);
      bar(parts, [x, 0.22, z], [0.4, 0.44, 0.4], brick);
      bar(parts, [x, 2.85, z], [0.36, 0.21, 0.35], brass);
    }
    for (let k = 0; k < 12; k++) {
      const [x, y] = arch(k * Math.PI / 12), [u, v] = arch((k + 1) * Math.PI / 12);
      const tilt = Math.atan2(v - y, u - x);
      bar(parts, [(x + u) / 2, (y + v) / 2, z], [Math.hypot(u - x, v - y) + 0.04, 0.12, 0.16], iron, tilt);
      if (j === 0) {
        bar(parts, [x, y, 0], [0.075, 0.075, length], brass);
        if (glazed) bar(parts, [(x + u) / 2, (y + v) / 2 - 0.09, 0], [Math.hypot(u - x, v - y), 0.035, length], k % 3 ? '#77b6ae' : '#93c6ba', tilt);
      }
    }
    if (j === 0 || j === bays) {
      bar(parts, [0, 3, z], [7.4, 0.16, 0.18]);
      for (let k = 1; k < 8; k++) {
        const [x, y] = arch(k * Math.PI / 8);
        bar(parts, [x / 2, (y + 3) / 2, z], [Math.hypot(x, y - 3), 0.07, 0.1], brass, Math.atan2(y - 3, x));
      }
      parts.push(shape(tube(0, 0.16, 0.75), brass, undefined, { at: [0, 6.1, z] }));
    }
  }
  for (const side of [-1, 1]) {
    bar(parts, [side * 3.65, 0.38, 0], [0.34, 0.76, length], brick);
    for (const y of [0.84, 2.9]) bar(parts, [side * 3.65, y, 0], [0.3, 0.15, length], iron);
  }
  return solid(parts);
}
export default () => house(3.2, true);

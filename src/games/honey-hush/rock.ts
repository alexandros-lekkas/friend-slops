import { cut, egg, grow, limb, melt } from '../../render/sculpt';

const { sin } = Math;
/** Layers of stone, worn at different speeds. */
const ledges = (x: number, y: number, z: number) => 0.34 * (0.5 - Math.abs(sin(y * 1.5 + sin(x * 0.7 + z * 0.5) * 0.9))) + 0.26 * sin(x * 1.1 + z * 1.7) * sin(y * 0.9 + z * 0.8) + 0.12 * sin(x * 2.7 + y * 1.3) * sin(z * 2.9 - y * 2.1) + 0.09 * Math.abs(sin(x * 2.1 + y * 3.4 + sin(z * 1.9) * 1.3)) * Math.abs(sin(z * 2.4 - y * 1.8 + x));
export const hill = grow(melt(2.2, egg([0, 1.2, -8], [13.5, 9, 12.6]), egg([-9.5, 0, -1], [4.8, 5.2, 5.4]), egg([9.8, 0, -1.6], [4.8, 6, 5.8])), (x, y, z) => ledges(x, y, z) * 1.5);
export const den = grow(melt(1.6, egg([0, 0.7, -5], [6.95, 4.9, 8.4]), limb([0, 0.6, -2], [0, 0.4, 9], 5.3, 7.6)), (x, y, z) => -ledges(x + 5, y, z) * 0.9);
export const rock = cut(hill, den);

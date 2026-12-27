/** All heights here are in plaza coordinates. The trunk floats low enough to jump
 * back on from the water, with a little more purchase than its curved surface. */
export const LOG = { x: -9.2, z: 0.6, half: 3.45, top: 0.76 };
export const onLog = (x: number, z: number) => Math.abs(x - LOG.x) < 0.43 && Math.abs(z - LOG.z) < LOG.half;
export const KEYS = [0, 2, 4, 7, 9, 12, 14, 16];
export const barX = 6.65;
export const barZ = (i: number) => 6.55 - i * 0.91;
export const width = (i: number) => 1.86 - i * 0.094;
export function barAt(x: number, z: number) {
  const i = Math.round((barZ(0) - z) / 0.91);
  return i >= 0 && i < KEYS.length && Math.abs(x - barX) < width(i) / 2 && Math.abs(z - barZ(i)) < 0.32 ? i : -1;
}

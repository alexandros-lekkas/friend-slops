import { HILO } from '../../sim/room';
import { TOP } from '../../render/furniture';
import { Boxes } from '../boxes';

/** Higher is on the right and lower on the left, this far from the middle of the table. */
export const HALF = { x: 0.68, z: 0.51, w: 1.22, d: 0.34 };
export const boxes = new Boxes('hilo', [1, -1].map((s) => ({ x: HILO.x + s * HALF.x, z: HILO.z - 0.4 + HALF.z, w: HALF.w, d: HALF.d })), () => TOP);
/** What a choice pays, as short as it can be said. */
export const times = (n: number) => `${Math.floor(n * 100 + 1e-6) / 100}×`;

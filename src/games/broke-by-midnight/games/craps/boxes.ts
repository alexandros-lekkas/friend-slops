import { CRAPS } from '../../sim/room';
import { TOP } from '../../render/furniture';
import { Boxes } from '../boxes';

/** Pass and don't pass on the cloth: how far from the middle of the table, how long and how deep. */
export const PASS = [{ z: 0.5, w: 2.72, d: 0.32 }, { z: 0.15, w: 2.2, d: 0.24 }];
export const boxes = new Boxes('craps', PASS.map(({ z, w, d }) => ({ x: CRAPS.x, z: CRAPS.z - 0.4 + z, w, d })), () => TOP);

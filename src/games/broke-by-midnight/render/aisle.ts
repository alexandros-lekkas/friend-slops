import { clearTo, freeCamera, type Inside } from '../../../render/makeway';
import { BOXES, HALF_X, HALF_Z, SALON, TRACK, type Box } from '../sim/room';

const tall = BOXES.filter(b => b.h >= 1.15);
/** Curtains and the front doors stand proud of the plaster, like Hungry Totem’s drawn solids. */
const curtains: Box[] = [
  { x: 0, z: SALON.front + 0.55, w: 14.15, d: 0.5, h: 5.3 },
  { x: -12.98, z: -14.52, w: 5.1, d: 0.5, h: 4.4 },
  { x: 0, z: HALF_Z - 0.44, w: 7.6, d: 0.5, h: 4.3 },
  { x: -HALF_X + 0.32, z: TRACK.z, w: 0.5, d: 5.04, h: 4.3 },
  { x: -HALF_X + 0.2, z: 9, w: 0.4, d: 2.9, h: 3.7 },
  { x: 0, z: HALF_Z - 0.2, w: 4.8, d: 0.45, h: 3.4 },
];
const blocks = [...tall, ...curtains];

const inside: Inside = (x, z, pad) =>
  Math.abs(x) > HALF_X - pad || Math.abs(z) > HALF_Z - pad ||
  blocks.some(box => Math.abs(x - box.x) < box.w * 0.5 + pad && Math.abs(z - box.z) < box.d * 0.5 + pad);

/** The two shoulder rays stop at the walls, doors, curtains and tall cabinets. Low felt stays in shot. */
export const clearAisle = clearTo(inside);
export const freeAisle = (cam: { x: number; y: number; z: number }, from: { x: number; z: number }): void => freeCamera(cam, from, inside);

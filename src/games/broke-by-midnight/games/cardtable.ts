/** Looking down on a card table from my seat. */
import type { CameraSetup } from '../render/framing';
import { SEAT_ANGLES } from '../sim/room';

type Box = Parameters<CameraSetup>[0]['box'];
/**
 * (x, z) is the middle of the straight edge. My own cards are always in the picture, and what `middle` adds.
 * `near` from 0 to 1 leaves out the others' cards. A phone has no room for them, unless `wide` says so.
 */
export function cardTable(x: number, z: number, near: () => number, middle: (box: Box) => void, wide: () => number = () => 0): CameraSetup {
  return ({ eye, target, box }) => {
    const flat = innerHeight < 521, phone = innerWidth < 641 || flat, close = phone ? 1 - wide() : 0.49 * (1 - wide()) + 0.51 * near(), a = Math.atan2(eye.x - x, eye.z - z);
    const mine = [x + Math.sin(a) * 1.4, z + Math.cos(a) * 1.4];
    eye.y = phone && !flat ? 2.75 : 3.1;
    target.set(x, 1, z + (flat ? 0.7 : 0.35));
    // A phone on its side has no height to spare for the dealer's face.
    if (!flat) box(x, phone ? 1.6 : 1.28 - 0.31 * near(), z - 0.55, 0.5, phone ? 0.5 : 0.2, 0.3);
    middle(box);
    box(x + Math.sin(a) * 1.5, 0.9, z + Math.cos(a) * 1.5, 0.65, 0, 0.56);
    for (const deg of SEAT_ANGLES) {
      const b = (deg * Math.PI) / 180, far = (from: number, to: number) => from + (to - from) * close;
      box(far(x + Math.sin(b) * 1.4, mine[0]), 0.9, far(z + Math.cos(b) * 1.4, mine[1]), 0.42, 0, 0.32);
    }
    // There the ranking stands beside the table, not above it.
    return flat ? 112 : 0;
  };
}

/** Where hands find something to rest on, at every place people play. */
import type { Kind } from '../sim/room';

/** No stool there: people stand. The number is how far they step up to it from where the rules have them. */
export const ON_FOOT: Partial<Record<Kind, number>> = { pusher: 0, sink: 0.34, shop: 0.42, rocket: 0, plinko: 0 };

/** The rim in front of each seat: its height, then how far ahead it begins on the line of the left hand and of the right. */
const RIMS: Partial<Record<Kind, readonly (readonly [high: number, left: number, right: number])[]>> = {
  roulette: [[0.88, 0.5, 0.9], [0.88, 0.54, 0.54], [0.88, 0.9, 0.58], [0.88, 0.9, 0.58], [0.88, 0.54, 0.54], [0.88, 0.58, 0.9]],
  blackjack: [[0.96, 0.78, 0.9], [0.96, 0.72, 0.82], [0.96, 0.62, 0.66], [0.96, 0.66, 0.62], [0.96, 0.82, 0.72], [0.96, 0.9, 0.78]],
  poker: [[0.96, 0.76, 0.86], [0.97, 0.66, 0.82], [0.97, 0.56, 0.62], [0.97, 0.62, 0.56], [0.97, 0.82, 0.66], [0.96, 0.86, 0.76]],
  craps: [[1.04, 0.58, 0.48], [1.05, 0.2, 0.58], [1.04, 0.6, 0.72], [1.04, 0.72, 0.6], [1.05, 0.58, 0.2], [1.04, 0.48, 0.58]],
  hilo: [[0.96, 0.56, 0.46], [0.96, 0.2, 0.54], [0.96, 0.58, 0.7], [0.96, 0.7, 0.58], [0.96, 0.54, 0.2], [0.96, 0.46, 0.56]],
  shop: [[1.04, 0.93, 0.93]],
  bar: [[1.09, 0.54, 0.54]],
};
/** Further than this from the body nobody reaches, however they lean. */
const FAR = 0.79;

export interface Rest { high: number; ahead: number }
/** What a hand can lie on, side 0 the left one, or nothing. */
export function restAt(kind: Kind, seat: number, s: number, reach = false): Rest | undefined {
  const rims = RIMS[kind];
  if (!rims) return;
  const rim = rims[seat % rims.length];
  const ahead = rim[1 + s] - (ON_FOOT[kind] ?? 0);
  return reach || ahead < FAR ? { high: rim[0], ahead } : undefined;
}

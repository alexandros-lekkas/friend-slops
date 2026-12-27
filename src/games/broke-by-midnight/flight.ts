import type { Event } from './sim/world';

/** Seconds until a thrown shoe lands. The host says when, so the fall, the shoe and the thump meet. */
export function flight(e: Event, clock: number): number {
  const land = 'land' in e && typeof e.land === 'number' ? e.land : 0;
  return Math.max(0.12, Math.min(1.5, land - clock));
}

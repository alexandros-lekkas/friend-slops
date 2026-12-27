import { expect, it } from 'vitest';
import { PLACES } from '../sim/room';
import type { Regular } from '../sim/regulars';
import { stroll } from './stroll';

it('walks a guest round sharp corners without a jump, and hands them their stool before they stand in it', () => {
  const at = PLACES.findIndex((p) => p.kind === 'roulette'), seat = PLACES[at].seats[1];
  const r = { look: 1, way: [0, 9, -3, 9, -3, 8.6, -5, 8.6, seat.x, seat.z], since: 10, at, seat: 1, until: 99, down: 0 } as unknown as Regular;
  let last = stroll(r, 10), sat = false;
  for (let clock = 10; clock < 24; clock += 1 / 60) {
    const now = stroll(r, clock);
    if (now.there) { sat = true; expect([now.x, now.z]).toEqual([seat.x, seat.z]); expect(Math.hypot(last.x - seat.x, last.z - seat.z)).toBeLessThan(0.8); break; }
    expect(Math.hypot(now.x - last.x, now.z - last.z)).toBeLessThan(0.05);
    expect(Math.hypot(now.vx, now.vz)).toBeLessThan(1.6);
    last = now;
  }
  expect(sat).toBe(true);
});

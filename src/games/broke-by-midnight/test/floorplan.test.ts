import { expect, it } from 'vitest';
import { isOpen } from '../sim/evening';
import { inside, route } from '../sim/regulars';
import { ALLEY_START, arrival, HALF_X, HALF_Z, PLACES, START } from '../sim/room';
import { freshWorld, MOST } from '../sim/world';

it('keeps eight arriving friends clear of the furniture and one another on both sides of the kitchen door', () => {
  for (const alley of [false, true]) {
    const row = Array.from({ length: MOST }, (_, i) => arrival(i, alley));
    for (const [i, { x, z }] of row.entries()) {
      expect(inside(x, z, 0.33)).toBe(false);
      expect(Math.abs(x)).toBeLessThan(HALF_X - 0.33);
      expect(Math.abs(z)).toBeLessThan(HALF_Z - 0.33);
      for (const other of row.slice(0, i)) expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(0.66);
    }
  }
});

it('lets guests reach open tables without slipping through the ropes or kitchen door', () => {
  const w = freshWorld();
  w.phase = 'day';
  for (w.day = 1; w.day <= 4; w.day++) {
    for (const place of PLACES) {
      const alley = place.area === 'alley';
      const seat = place.seats[0];
      expect(route(START, seat, w).length > 0, place.name + ' on night ' + w.day).toBe(!alley && isOpen(w, place.area));
      if (alley) expect(route(ALLEY_START, seat, w).length, place.name).toBeGreaterThan(3);
    }
  }
});

import type { Doing } from '../../people/acts';
import type { Stance } from '../../people/motion';
import type { Posing } from '../../people/posing';
import { C, swell } from '../../people/row';
import type { Table } from '../../sim/world';

export function accusation(t: Table | undefined, id: number): Partial<Stance> | undefined {
  const r = t?.liars;
  if (t?.phase === 'deal' && r?.hands[r.turn].p === id) return { move: { act: 'accuse', at: t.since } };
}

/** The last bidder sits clockwise behind us. Jab over the rail before we lift. */
export function accuse(b: Posing, { t }: Doing) {
  const thrust = swell(t, 0, 0.18, 0.62, 1);
  b.add(C.hp, 0.16 * thrust);
  b.add(C.cw, -0.44 * thrust);
  b.add(C.nw, -0.22 * thrust);
  b.palm(1, -0.48, 1.28, 0.42, thrust, -1.14, 0.26, 0.9);
  b.grip(1, 0.05, thrust);
  b.elbow(1, 0.84, thrust);
}

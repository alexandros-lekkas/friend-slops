export const ITEMS = [
  { name: 'Sofa', width: 2.46, depth: 0.98, mass: 1 },
  { name: 'Piano', width: 2.16, depth: 0.88, mass: 1.35 },
  { name: 'Bathtub', width: 2.28, depth: 1.16, mass: 1.15 },
] as const;

export interface Spot { x: number; z: number }
export interface Slab extends Spot { w: number; d: number }
export const START = { x: 0, z: 1.5 };
export const VAN = { x: 12, z: -12 };
export const ROUTE = [
  START, { x: 0, z: -8 }, { x: 6, z: -8 }, { x: 6, z: 1 }, { x: 12, z: 1 }, VAN,
] as const;

/** Bedroom, first floor, ground. Two flights join them. */
export const FLOORS = [0, -2.5, -5.5] as const;
export const FLIGHTS = [
  { x: 0, top: -0.9, foot: -5.7, from: FLOORS[0], to: FLOORS[1], steps: 14 },
  { x: 6, top: -5.7, foot: -1.1, from: FLOORS[1], to: FLOORS[2], steps: 16 },
] as const;

const down = ({ top, foot, from, to }: typeof FLIGHTS[number], z: number) =>
  from + (to - from) * Math.max(0, Math.min(1, (z - top) / (foot - top)));
export function height(x: number, z: number): number {
  if (x < 3.1 && z > FLIGHTS[0].foot) return down(FLIGHTS[0], z);
  // The van's ramp.
  if (x > 9.1) return FLOORS[2] + 0.5 * Math.max(0, Math.min(1, (-10.1 - z) / 1.35));
  return z < FLIGHTS[1].top ? FLOORS[1] : down(FLIGHTS[1], z);
}

export const OPENING = 2.2;
/** The wall a door stands in: `across` runs along x. */
export const DOORS = [
  { x: 0, z: -0.75, across: true, reach: 2.05 }, { x: 3.05, z: -8, across: false, reach: 2.2 },
  { x: 6, z: -5.6, across: true, reach: 1.85 }, { x: 9, z: 1, across: false, reach: 2.05 },
  { x: 12, z: -3.6, across: true, reach: 1.85 },
];

/** Things in the way that do not survive it. */
export const PROPS = [
  { x: 1.5, z: 0.35 }, { x: -1.45, z: -7.1 }, { x: 1.4, z: -9.45 },
  { x: 4.6, z: -9.4 }, { x: 7.5, z: -7.0 }, { x: 7.45, z: 0.4 },
  { x: 4.75, z: 2.4 }, { x: 13.4, z: 2.2 }, { x: 10.75, z: -2.6 }, { x: 13.35, z: -7.6 },
];

function slab(x1: number, z1: number, x2: number, z2: number): Slab {
  return { x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: x2 - x1, d: z2 - z1 };
}
/** What stops the furniture. The house draws walls, a row of cupboards or a hedge just there. */
export const WALLS = [
  slab(-2.23, -10.24, -2.01, 3.8), slab(-2.23, 3.6, 2.22, 3.82), slab(2.01, -6.0, 2.23, 3.82),
  slab(-2.23, -10.24, 8.22, -10.02), slab(8.0, -10.24, 8.22, -1.0), slab(2.01, -6.0, 4.21, -5.78),
  slab(3.99, -6.0, 4.21, 3.21), slab(3.99, 2.99, 14.22, 3.21), slab(8.0, -1.22, 10.21, -1.0),
  slab(9.99, -9.0, 10.21, -1.0), slab(13.99, -9.0, 14.21, 3.21),
];
export const JAMBS = DOORS.flatMap(({ x, z, across, reach }) => [-1, 1].map((side) => {
  const a = side * OPENING / 2, b = side * reach, lo = Math.min(a, b), hi = Math.max(a, b);
  return across ? slab(x + lo, z - 0.13, x + hi, z + 0.13) : slab(x - 0.13, z + lo, x + 0.13, z + hi);
}));

export const ITEMS = [
  { name: 'Sofa', width: 2.46, depth: 0.98, mass: 1 },
  { name: 'Piano', width: 2.16, depth: 0.88, mass: 1.25 },
  { name: 'Bathtub', width: 2.28, depth: 1.16, mass: 1.1 },
] as const;

export interface Spot { x: number; z: number }
export interface Slab extends Spot { w: number; d: number; y: number }
export const ROUTE = [
  { x: 0, z: 0, y: 0 },
  { x: 0, z: -8, y: -2.5 },
  { x: 6, z: -8, y: -2.5 },
  { x: 6, z: 1, y: -5.5 },
  { x: 12, z: 1, y: -5.5 },
  { x: 12, z: -12, y: -5.5 },
] as const;

export const DOORS = [
  { x: 0, z: -2.65, across: true }, { x: 3.05, z: -8, across: false },
  { x: 6, z: -4.8, across: true }, { x: 9, z: 1, across: false },
  { x: 12, z: -3.6, across: true },
];
export const OPENING = 2.2;
export const VAN = { x: 12, z: -12 };
export const PROPS = [
  { x: -1.38, z: -4.15 }, { x: 1.45, z: -6.95 }, { x: 4.1, z: -9.22 },
  { x: 7.6, z: -5.85 }, { x: 4.48, z: -1.1 }, { x: 7.53, z: 2.23 },
  { x: 10.28, z: -0.22 }, { x: 13.48, z: -2.72 }, { x: 10.4, z: -5.5 },
];

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function height(x: number, z: number): number {
  let distance = Infinity, y = 0;
  for (let i = 1; i < ROUTE.length; i++) {
    const a = ROUTE[i - 1], b = ROUTE[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz));
    const near = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
    if (near >= distance) continue;
    distance = near;
    const drop = clamp((t - 0.16) / 0.68);
    y = a.y + (b.y - a.y) * drop;
  }
  return y;
}

function slab(x1: number, z1: number, x2: number, z2: number): Slab {
  const x = (x1 + x2) / 2, z = (z1 + z2) / 2;
  return { x, z, w: x2 - x1, d: z2 - z1, y: height(x, z) };
}

// The same wall footprint draws the plaster and keeps the furniture in the house.
export const WALLS = [
  slab(-2.23, -10.24, -2.01, 2.25), slab(-2.23, 2.2, 2.22, 2.42),
  slab(-2.23, -10.24, 8.22, -10.02), slab(8.0, -10.24, 8.22, -1.22),
  slab(1.99, -6.0, 4.02, -5.78), slab(1.99, -5.99, 2.21, 2.43),
  slab(3.99, -6.0, 4.21, 3.21), slab(3.99, 2.99, 14.22, 3.21),
  slab(8.0, -1.22, 9.99, -1.0), slab(9.99, -9.0, 10.21, -1.0),
  slab(13.99, -9.0, 14.21, 3.21),
];

export const JAMBS = DOORS.flatMap(({ x, z, across }) => [-1, 1].map((side) => {
  const edge = across ? (x === 0 ? 2.01 : x === 6 ? 1.79 : 1.79) : 1.82;
  const near = side * OPENING / 2, far = side * edge;
  const lo = Math.min(near, far), hi = Math.max(near, far);
  return across ? slab(x + lo, z - 0.13, x + hi, z + 0.13) : slab(x - 0.13, z + lo, x + 0.13, z + hi);
}));

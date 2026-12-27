/** The casino floor: where everything stands, what you bump into and where you sit. */
import { areaOf, isOpen, type Area } from './evening';

export type Kind = keyof typeof import('../games/rules');

export interface Seat { x: number; z: number; yaw: number }
export interface Box { x: number; z: number; w: number; d: number; h: number }
export interface Place {
  kind: Kind;
  area: Area;
  name: string;
  x: number;
  z: number;
  /** Where you look while you sit here. */
  look: [number, number, number];
  seats: Seat[];
}

export const HALF_X = 18;
export const HALF_Z = 15;
export const START = { x: 0, z: 13.35 };

const facing = (x: number, z: number, tx: number, tz: number): Seat => ({ x, z, yaw: Math.atan2(tx - x, tz - z) });
const row = (from: number, step: number, n: number, seat: (at: number) => Seat) => Array.from({ length: n }, (_, i) => seat(from + step * i));
/** Six chairs around the front of a card table. */
export const SEAT_ANGLES = [-68, -41, -14, 14, 41, 68];
export const ROUND_ANGLES = [0, -45, -90, -135, 180, 135, 90, 45];
export const POKER_ANGLES = ROUND_ANGLES;
export const roundSeats = ({ x, z }: { x: number; z: number }) => ROUND_ANGLES.map((deg) => {
  const a = deg * Math.PI / 180;
  return facing(x + 1.91 * Math.sin(a), z + 1.91 * Math.cos(a), x, z);
});
// Crossed strips follow the round rail, leaving room for the four diagonal stools.
export const roundBoxes = ({ x, z }: { x: number; z: number }) =>
  [[2.96, 1.02], [2.04, 2.04], [1.02, 2.96]].map(([w, d]) => ({ x, z, w, d, h: 0.89 }));
const arc = (x: number, z: number, angles = SEAT_ANGLES) => angles.map((deg) => {
  const a = (deg * Math.PI) / 180;
  return facing(x + Math.sin(a) * 2.5, z - 0.4 + Math.cos(a) * 1.75, x, z - 0.5);
});

// The entrance is south (+z). A clear loop runs round the lowered pit to all four rooms.
export const PIT = { x: 8.35, north: -5.6, south: 4.65, y: -0.22 };
export const SALON = { x: 7.35, front: -8.25, y: 0.54 };
export const RACES = { edge: -9.83, front: 5.1 };
export const BACK_DOOR = { x: 14, z: -10 };
export const ALLEY_START = { x: 13.5, z: -11.95 };
/** A clear centreline when alone. Two staggered rows leave the doors and chairs clear at eight. */
export function arrival(id: number, alley: boolean) {
  const seat = id % 4, row = Math.floor(id / 4);
  return alley
    ? { x: ALLEY_START.x + seat * 1.04, z: ALLEY_START.z + row }
    : { x: START.x + [0, -1.12, 1.12, -2.24][seat] + row * 0.56, z: START.z + row * 1.06 };
}
const bank = -5.42;
export const slotSide = (x: number) => x > bank ? 1 : -1;
export const SLOTS = [bank + 0.65, bank - 0.65].flatMap(x => [6.82, 8.53].map(z => ({ x, z })));
export const MINES_Z = [-13.4, -11.2];
export const ROULETTE = { x: -4.85, z: 1.15 };
export const JACK = { x: 0, z: -2.55 };
export const POKER = { x: -3.7, z: -11.55 };
export const LIARS = { x: 3.7, z: -11.55 };
export const TRACK = { x: -15.45, z: -1.65 };
export const ROCKET = { x: -12.98, z: -13.5 };
export const PLINKO = { x: 14.45, z: 6.7 };
export const CRAPS = { x: 4.85, z: 1.3 };
export const MONEY_WHEEL_AT = { x: -11.7, z: 6.93 };
export const HILO = { x: 8.19, z: 11.6 };
export const PUSHER = { x: 9.5, z: 7.25 };
export const SHARK = { x: 10, z: -12.8 };
export const SINK = { x: 15.95, z: -7.35 };
export const CUPS = { x: 15.35, z: -13.65 };
export const SHOP = { x: 15.35, z: -4.9 };
export const BAR = { x: 15.95, z: 0.68 };

/** Bodies, cards and cameras are measured from their local floor. Ease the step underfoot. */
export function ground(x: number, z: number): number {
  const pit = Math.min(PIT.x - Math.abs(x), z - PIT.north, PIT.south - z);
  if (pit > -0.14) return PIT.y * Math.min(1, (pit + 0.14) / 0.28);
  if (Math.abs(x) <= SALON.x) return SALON.y * Math.max(0, Math.min(1, (SALON.front + 0.72 - z) / 0.9));
  return 0;
}

type Site = Omit<Place, 'area'>;
const sites: Site[] = [
  ...SLOTS.map(({ x, z }): Site => ({ kind: 'slots', name: 'Slots', x, z, look: [x, 1.4, z], seats: [{ x: x + slotSide(x) * 1.65, z, yaw: -slotSide(x) * Math.PI / 2 }] })),
  ...MINES_Z.map((z): Site => ({ kind: 'mines', name: 'Mines', x: -16.9, z, look: [-16.9, 1.3, z], seats: [{ x: -15.1, z, yaw: -Math.PI / 2 }] })),
  {
    kind: 'roulette', name: 'Roulette', ...ROULETTE, look: [ROULETTE.x, 0.8, ROULETTE.z],
    seats: [[-1.5, 1.62], [0, 1.62], [1.5, 1.62], [-1.5, -1.62], [0, -1.62], [1.5, -1.62]].map(([x, z]) => facing(ROULETTE.x + x, ROULETTE.z + z, ROULETTE.x, ROULETTE.z)),
  },
  { kind: 'blackjack', name: 'Blackjack', ...JACK, look: [JACK.x, 0.9, JACK.z - 0.6], seats: SEAT_ANGLES.map((deg) => {
    const a = deg * Math.PI / 180;
    return facing(JACK.x + 2.4 * Math.sin(a), JACK.z - 1.2 + 2.4 * Math.cos(a), JACK.x, JACK.z - 1.2);
  }) },
  { kind: 'poker', name: 'Poker', ...POKER, look: [POKER.x, 0.9, POKER.z], seats: roundSeats(POKER) },
  { kind: 'rocket', name: 'Rocket', ...ROCKET, look: [ROCKET.x, 2.1, ROCKET.z], seats: row(ROCKET.x - 2.9, 1.16, 6, (x) => facing(x, ROCKET.z + 3.4, ROCKET.x, ROCKET.z)) },
  { kind: 'plinko', name: 'Plinko', ...PLINKO, look: [PLINKO.x, 2.05, PLINKO.z], seats: row(PLINKO.x - 2.9, 1.16, 6, (x) => facing(x, PLINKO.z + 3.6, PLINKO.x, PLINKO.z)) },
  { kind: 'horses', name: 'Horses', ...TRACK, look: [TRACK.x - 0.3, 0.4, TRACK.z], seats: row(TRACK.z - 3.7, 1.48, 6, (z) => facing(TRACK.x + 2.9, z, TRACK.x, (z + TRACK.z) / 2)) },
  { kind: 'craps', name: 'Street Craps', ...CRAPS, look: [CRAPS.x, 0.88, CRAPS.z - 0.4], seats: [1, -1].flatMap((side) =>
    [-1.34, 0, 1.34].map((x) => facing(CRAPS.x + x * side, CRAPS.z - 0.4 + side * 1.8, CRAPS.x, CRAPS.z - 0.4))) },
  { kind: 'wheel', name: 'Money Wheel', ...MONEY_WHEEL_AT, look: [MONEY_WHEEL_AT.x, 1.9, MONEY_WHEEL_AT.z],
    seats: row(MONEY_WHEEL_AT.x - 2.35, 0.94, 6, (x) => facing(x, MONEY_WHEEL_AT.z + 2.74 - 0.18 * (x - MONEY_WHEEL_AT.x) ** 2, MONEY_WHEEL_AT.x, MONEY_WHEEL_AT.z)) },
  { kind: 'hilo', name: 'Hi-Lo', ...HILO, look: [HILO.x, 0.88, HILO.z - 0.4], seats: arc(HILO.x, HILO.z) },
  { kind: 'sink', name: 'Wash up', ...SINK, look: [SINK.x, 0.95, SINK.z], seats: [0, -1, 1].map((x) => ({ x: SINK.x + x, z: SINK.z - 1.3, yaw: 0 })) },
  { kind: 'shop', name: 'Shop', ...SHOP, look: [SHOP.x, 1.35, SHOP.z - 0.9], seats: row(SHOP.x - 1.5, 1, 4, (x) => ({ x, z: SHOP.z + 1.45, yaw: Math.PI })) },
  { kind: 'shark', name: 'The Shark', ...SHARK, look: [SHARK.x, 1.5, SHARK.z - 0.8], seats: row(SHARK.x - 1.5, 1.5, 3, (x) => facing(x, SHARK.z + 2, SHARK.x, SHARK.z - 0.8)) },
  { kind: 'bar', name: 'Bar', ...BAR, look: [BAR.x + 1.8, 1.6, BAR.z], seats: row(BAR.z - 2.45, 0.98, 6, (z) => ({ x: BAR.x - 1, z, yaw: Math.PI / 2 })) },
  { kind: 'pusher', name: 'Coin Pusher', ...PUSHER, look: [PUSHER.x, 1.5, PUSHER.z], seats: [facing(PUSHER.x, PUSHER.z + 1.6, PUSHER.x, PUSHER.z)] },
  { kind: 'cups', name: 'Cups', ...CUPS, look: [CUPS.x, 1.1, CUPS.z], seats: [facing(CUPS.x, CUPS.z + 1.25, CUPS.x, CUPS.z)] },
  { kind: 'liars', name: "Liar's Dice", ...LIARS, look: [LIARS.x, 0.9, LIARS.z], seats: roundSeats(LIARS) },
];
export const PLACES: Place[] = sites.map(site => ({ ...site, area: areaOf(site.kind) }));

const table = ({ x, z }: { x: number; z: number }): Box => ({ x, z: z - 0.4, w: 3.7, d: 1.96, h: 0.86 });
export const PLANTS = [[-17, 14], [17, 14], [-7.65, -7.8], [7.65, -7.8], [-8.26, 13.5], [6.15, 14], [-8.2, 4.6], [8.2, 4.6]];
export const SOFAS = [{ x: -13.25, z: 14 }, { x: 13.25, z: 14 }];
const wall = (x: number, z: number, w: number, d: number, h = 4): Box => ({ x, z, w, d, h });
/** Four low corner rails leave broad cross aisles between the games. */
export const RAILS = [-1, 1].flatMap(side => [PIT.north, PIT.south].flatMap(z => [
  wall(side * (PIT.x - 2.45), z, 4.9, 0.15, 0.74),
  wall(side * PIT.x, z + (z < 0 ? 1.33 : -1.33), 0.15, 2.66, 0.74),
]));

export const BOXES: Box[] = [
  ...RAILS,
  ...SLOTS.map(({ x, z }) => wall(x, z, 1.3, 1.5, 2.2)),
  ...MINES_Z.map((z) => ({ x: -17.1, z, w: 1.7, d: 1.7, h: 1.9 })),
  { ...ROULETTE, w: 4.2, d: 2.1, h: 0.86 },
  // Two steps follow the half moon, leaving the seats at 41 degrees clear.
  { x: JACK.x, z: JACK.z - 0.8, w: 3.5, d: 1.12, h: 0.86 },
  { x: JACK.x, z: JACK.z + 0.1, w: 2.4, d: 0.9, h: 0.86 },
  table(CRAPS), table(HILO),
  ...roundBoxes(POKER),
  { ...MONEY_WHEEL_AT, w: 3, d: 1.4, h: 3.3 },
  { ...ROCKET, w: 3, d: 2.4, h: 1 },
  { ...PLINKO, w: 4.6, d: 1.6, h: 3 },
  { ...TRACK, w: 3.6, d: 12, h: 0.5 },
  { ...SINK, w: 3.4, d: 1.4, h: 0.95 },
  wall(SHOP.x, SHOP.z - 0.57, 5, 2.15, 3.15),
  wall(SHARK.x, SHARK.z - 0.8, 4.95, 2.8),
  wall(BAR.x + 0.78, BAR.z, 2.4, 7.3, 3),
  wall(PUSHER.x, PUSHER.z, 3.2, 1.8, 2.6),
  wall(CUPS.x, CUPS.z, 2.2, 1.3, 0.92),
  ...roundBoxes(LIARS),
  wall(13.38, -13.49, 0.79, 1.67, 1.22), wall(17.12, -13.86, 0.78, 0.79, 1.22),
  // Cloakroom, cage, kitchen, alley and the two sides of the raised salon.
  ...[-3.78, 3.78].map(x => wall(x, 12.88, 2.1, 3.8, 2.94)),
  wall(12.65, -12.5, 0.24, 5.25), wall(16.62, -10, 2.76, 0.25), wall(12.73, -10, 0.26, 0.25),
  wall(12.65, -6.94, 0.24, 1.9), wall(15.35, -6.35, 5.3, 0.2),
  ...[-SALON.x, SALON.x].map(x => wall(x, -11.5, 0.16, 7)),
  ...SOFAS.map(({ x, z }) => ({ x, z, w: 4, d: 1.4, h: 0.55 })),
  ...PLANTS.map(([x, z]) => ({ x, z, w: 0.8, d: 0.8, h: 1 })),
];

/** Both the ropes people see and the barriers they touch come from these runs. */
export const BARRIERS: Record<Area, Box[]> = {
  hall: [],
  pit: [
    ...[PIT.north, PIT.south].map(z => wall(0, z, PIT.x * 2, 0.1)),
    ...[-PIT.x, PIT.x].map(x => wall(x, (PIT.north + PIT.south) / 2, 0.1, PIT.south - PIT.north)),
  ],
  races: [wall((RACES.edge - HALF_X) / 2, RACES.front, RACES.edge + HALF_X, 0.1),
    wall(RACES.edge, (RACES.front - HALF_Z) / 2, 0.1, HALF_Z + RACES.front)],
  salon: [wall(0, SALON.front + 0.65, SALON.x * 2, 0.1)],
  alley: [wall(12.65, -8.95, 0.22, 2.1)],
};

export const gated = ['pit', 'races', 'salon'] as const;
const closed = new Map<number, Box[]>();
export function barriers(w: Parameters<typeof isOpen>[0]): Box[] {
  const key = w.phase === 'lobby' ? 0 : w.day;
  let walls = closed.get(key);
  if (!walls) {
    // At midnight the shark takes evictees through the door. During play the door locks from both sides.
    walls = [...BARRIERS.alley, ...gated.flatMap(area => isOpen(w, area) ? [] : BARRIERS[area])];
    closed.set(key, walls);
  }
  return walls;
}

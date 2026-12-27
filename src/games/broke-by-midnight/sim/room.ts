/** The casino floor: where everything stands, what you bump into and where you sit. */
export type Kind = keyof typeof import('../games/rules');

export interface Seat { x: number; z: number; yaw: number }
export interface Box { x: number; z: number; w: number; d: number; h: number }
export interface Place {
  kind: Kind;
  name: string;
  x: number;
  z: number;
  /** Where you look while you sit here. */
  look: [number, number, number];
  seats: Seat[];
}

export const HALF_X = 18;
export const HALF_Z = 13;
export const START = { x: 0, z: 8.6 };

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

export const SLOT_Z = [-6.5, -4.1, -1.7, 0.7];
export const MINES_Z = [4.2, 6.8];
export const ROULETTE = { x: -8.2, z: 0.6 };
export const JACK = { x: 0, z: -2 };
export const POKER = { x: 7.6, z: 0.8 };
export const TRACK = { x: 15.4, z: 0 };
export const ROCKET = { x: 7.2, z: -11.2 };
export const PLINKO = { x: -8.6, z: -11.6 };
export const CRAPS = { x: -5.7, z: 5.4 };
export const MONEY_WHEEL_AT = { x: 13.6, z: 8.2 };
export const HILO = { x: 5.7, z: 5.4 };
export const SHARK = { x: 0, z: -11 };
export const SINK = { x: -8, z: 12.2 };
export const SHOP = { x: 8.5, z: 11.4 };
/** The middle of the bar's counter. It runs from x 10.7 to the wall, and the man behind it has the corner to himself. */
export const BAR = { x: 14.35, z: -11 };

export const PUSHER = { x: -12.9, z: -10.6 };
export const CUPS = { x: -12.9, z: 5.1 };
export const LIARS = { x: 4.2, z: -5.3 };
export const PLACES: Place[] = [
  ...SLOT_Z.map((z): Place => ({ kind: 'slots', name: 'Slots', x: -16.9, z, look: [-16.9, 1.4, z], seats: [{ x: -15.3, z, yaw: -Math.PI / 2 }] })),
  ...MINES_Z.map((z): Place => ({ kind: 'mines', name: 'Mines', x: -16.9, z, look: [-16.9, 1.3, z], seats: [{ x: -15.1, z, yaw: -Math.PI / 2 }] })),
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
  { kind: 'horses', name: 'Horses', ...TRACK, look: [TRACK.x + 0.3, 0.4, TRACK.z], seats: row(-3.7, 1.48, 6, (z) => facing(12.5, z, TRACK.x, z * 0.5)) },
  { kind: 'craps', name: 'Street Craps', ...CRAPS, look: [CRAPS.x, 0.88, CRAPS.z - 0.4], seats: arc(CRAPS.x, CRAPS.z) },
  { kind: 'wheel', name: 'Money Wheel', ...MONEY_WHEEL_AT, look: [MONEY_WHEEL_AT.x, 1.9, MONEY_WHEEL_AT.z],
    seats: row(MONEY_WHEEL_AT.x - 2.35, 0.94, 6, (x) => facing(x, MONEY_WHEEL_AT.z + 2.74 - 0.18 * (x - MONEY_WHEEL_AT.x) ** 2, MONEY_WHEEL_AT.x, MONEY_WHEEL_AT.z)) },
  { kind: 'hilo', name: 'Hi-Lo', ...HILO, look: [HILO.x, 0.88, HILO.z - 0.4], seats: arc(HILO.x, HILO.z) },
  { kind: 'sink', name: 'Wash up', ...SINK, look: [SINK.x, 0.95, SINK.z], seats: [0, -1, 1].map((x) => ({ x: SINK.x + x, z: 10.9, yaw: 0 })) },
  { kind: 'shop', name: 'Shop', ...SHOP, look: [SHOP.x, 1.35, SHOP.z + 0.9], seats: row(SHOP.x - 1.5, 1, 4, (x) => ({ x, z: 9.95, yaw: 0 })) },
  { kind: 'shark', name: 'The Shark', ...SHARK, look: [SHARK.x, 1.5, SHARK.z - 0.8], seats: row(-1.5, 1.5, 3, (x) => facing(x, SHARK.z + 2, 0, SHARK.z - 0.8)) },
  { kind: 'bar', name: 'Bar', ...BAR, look: [BAR.x, 1.6, BAR.z - 1.8], seats: row(11.9, 0.98, 6, (x) => ({ x, z: BAR.z + 1, yaw: Math.PI })) },
  { kind: 'pusher', name: 'Coin Pusher', ...PUSHER, look: [PUSHER.x, 1.5, PUSHER.z], seats: [facing(PUSHER.x, PUSHER.z + 1.6, PUSHER.x, PUSHER.z)] },
  { kind: 'cups', name: 'Cups', ...CUPS, look: [CUPS.x, 1.1, CUPS.z], seats: [facing(CUPS.x, CUPS.z + 1.25, CUPS.x, CUPS.z)] },
  { kind: 'liars', name: "Liar's Dice", ...LIARS, look: [LIARS.x, 0.9, LIARS.z], seats: roundSeats(LIARS) },
];

const table = ({ x, z }: { x: number; z: number }): Box => ({ x, z: z - 0.4, w: 3.7, d: 2.2, h: 0.86 });
export const PLANTS = [[-17, -12], [17.3, -7.4], [-17, 12], [17, 12], [-3.6, -12.2], [3.6, -12.2]];
export const SOFAS = [{ x: -13, z: 12 }, { x: 14, z: 12 }];
export const BOXES: Box[] = [
  ...roundBoxes(LIARS),
  { ...CUPS, w: 2.2, d: 1.3, h: 0.92 },
  { ...PUSHER, w: 3.2, d: 1.8, h: 2.6 },
  ...SLOT_Z.map((z) => ({ x: -17.1, z, w: 1.6, d: 1.5, h: 2.2 })),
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
  { ...SHOP, w: 5, d: 1, h: 1.05 },
  { ...SHARK, w: 3, d: 1.2, h: 0.9 },
  { ...BAR, w: 7.3, d: 0.84, h: 1.05 },
  { x: BAR.x, z: -12.2, w: 7.3, d: 1.6, h: 3 },
  { x: 0, z: -12, w: 1.2, d: 1.2, h: 1.6 },
  ...SOFAS.map(({ x, z }) => ({ x, z, w: 4, d: 1.4, h: 0.55 })),
  ...PLANTS.map(([x, z]) => ({ x, z, w: 0.8, d: 0.8, h: 1 })),
];

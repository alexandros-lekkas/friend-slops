/** Where the light of the still room comes from. Read by tools/broke-by-midnight/light.mjs, which works out how it falls; the game only sees the result. */
import { BAR, CRAPS, HILO, HALF_X, HALF_Z, JACK, LIARS, CUPS, PUSHER, slotSide, MINES_Z, MONEY_WHEEL_AT, PLINKO, POKER, SALON, ROCKET, ROULETTE, SHARK, SHOP, SINK, SLOTS, TRACK } from '../sim/room';

/** The box the light is known in, and how many points across, up and deep. */
export const GRID = { x: -HALF_X, y: -0.15, z: -HALF_Z, w: HALF_X * 2, h: 5.7, d: HALF_Z * 2, nx: 72, ny: 14, nz: 60 };
/** The brightest light that the pictures can hold. */
export const MOST = 1.2;
/** Bottom of the green shade. It hangs in the middle of the felt, above the sightline across it. */
export const PENDANT = { ...POKER, y: SALON.y + 2.06 };

/** The two shades over the track. They leave the sign on the wall free. */
export const RUNNERS = [-3.1, 3.1].map((d) => ({ x: TRACK.x, y: 3.8, z: TRACK.z + d }));

export interface Lamp {
  at: [x: number, y: number, z: number];
  /** Towards here; without it the lamp shines all round. */
  to?: [x: number, y: number, z: number];
  size: [w: number, d: number];
  /** How wide it opens, in degrees. */
  wide?: number;
  color: number;
  power: number;
}
const down = (x: number, y: number, z: number, w: number, d: number, power: number, color = 0xffd6a4, wide = 120): Lamp => ({ at: [x, y, z], to: [x, 0, z], size: [w, d], wide, color, power });

/** The dome lights the cards. The lip throws a softer reflection out towards every face. */
function shade({ x, z }: typeof POKER): Lamp[] {
  return [
    down(x, PENDANT.y - 0.09, z, 0.76, 0.72, 165, 0xffd49a, 112),
    ...Array.from({ length: 8 }, (_, i): Lamp => {
      const dx = Math.sin(i * Math.PI / 4), dz = Math.cos(i * Math.PI / 4);
      return {
        at: [x + 0.37 * dx, PENDANT.y - 0.12, z + 0.37 * dz],
        to: [x + 1.91 * dx, SALON.y + 1.43, z + 1.91 * dz],
        size: [0.38, 0.18], wide: 58, color: 0xffd2a0, power: 10,
      };
    }),
  ];
}

export const LAMPS: Lamp[] = [
  // Warm pools on the pit, cutting off before the dark aisle.
  down(ROULETTE.x, 3.19, ROULETTE.z, 2.2, 0.6, 400, 0xffc683, 70),
  down(JACK.x, 4.45, JACK.z - 0.8, 2.2, 0.6, 560, 0xffc683, 54),
  down(CRAPS.x, 3.15, CRAPS.z - 0.4, 1.2, 1, 390, 0xffc579, 70),
  down(HILO.x, 3.5, HILO.z - 0.4, 1.6, 1, 262, 0xffc577, 78),
  ...shade(POKER), ...shade(LIARS),
  // Three steps up to the golden salon. Pick out the edge of the clock and the curtain pleats.
  down(0, 4.1, SALON.front + 1.36, 4.4, 0.72, 129, 0xffb255, 75),
  { at: [0, 4.65, -5.3], to: [0, 3.6, -7.5], size: [1.8, 0.6], wide: 93, color: 0xffb569, power: 65 },
  { at: [0, 4.5, -12.98], to: [0, 2.5, -14.7], size: [2.4, 0.62], wide: 80, color: 0xffa94e, power: 150 },
  ...[-1, 1].flatMap((side): Lamp[] => [
    { at: [side * 5.5, 4.9, -6.16], to: [side * 6.4, 2.4, -7.6], size: [0.84, 0.5], wide: 81, color: 0xffbe6e, power: 87 },
    { at: [side * 4, 4.06, 5.2], size: [0.9, 0.9], color: 0xffb665, power: 127 },
    down(side * 4, 3.76, 5.2, 1.2, 1.2, 74, 0xffba70, 65),
    down(side * 3.43, 2.66, 12.86, 0.65, 2.8, 99, 0xffbf6d, 99),
    { at: [side * 2.32, 2.55, 11.6], to: [side * 3.78, 1.25, 12.55], size: [0.87, 0.48], wide: 94, color: 0xffd286, power: 47 },
  ]),
  // A warm pool on the green before the steps, and one on the landing: they lead up to the tables.
  down(0, 4.2, -6.55, 0.9, 0.9, 330, 0xffb765, 74),
  down(0, 4.6, -9.9, 0.8, 1.6, 120, 0xffb765, 66),
  // Windows and gilt behind the two round tables: the goal of the view from the door.
  ...[-1, 1].map((side): Lamp => ({ at: [side * 3.7, 4.75, -13.3], to: [side * 3.7, 2.2, -15], size: [2.8, 0.5], wide: 90, color: 0xffa04a, power: 52 })),
  // The two banks of machines cast in opposite directions.
  ...SLOTS.map(({ x, z }): Lamp => ({ at: [x + slotSide(x) * 0.72, 1.75, z], to: [x + slotSide(x) * 3.3, 0.5, z], size: [0.9, 1], wide: 134, color: 0xff5353, power: 18 })),
  ...[-7.6, -3.4].map(x => down(x, 4.3, 7.72, 0.92, 3.1, 105, 0xffc066, 96)),
  { at: [PLINKO.x, 2.2, PLINKO.z + 1], to: [PLINKO.x, 0.8, PLINKO.z + 5], size: [3.6, 2.4], wide: 150, color: 0x9367ff, power: 72 },
  down(PLINKO.x, 4.8, PLINKO.z + 2.66, 3, 0.6, 118, 0xffc595, 98),
  down(PUSHER.x, 4.1, PUSHER.z + 1.44, 2, 0.56, 130, 0xffcd6f, 93),
  down(MONEY_WHEEL_AT.x, 4.45, MONEY_WHEEL_AT.z + 1.6, 2.28, 0.8, 190, 0xffbd63, 90),
  // Cool light from the wall of water and the lamps over the bar.
  { at: [BAR.x + 0.93, 2.82, BAR.z], to: [11.5, 1.26, BAR.z], size: [5.9, 2.2], wide: 137, color: 0x3fd4eb, power: 167 },
  ...[-2.05, 0.05, 2.15].map(d => down(BAR.x - 0.1, 2.26, BAR.z + d, 0.4, 0.4, 76, 0xffba68, 122)),
  down(SHOP.x, 3.24, SHOP.z + 0.34, 4.45, 0.54, 117, 0xffbd60, 101),
  down(SHARK.x, 3.05, SHARK.z + 0.2, 1.83, 0.77, 98, 0xffb45c, 93),
  // The passage between the desk and the kitchen door.
  down(11.2, 4.4, -9.4, 1.4, 1, 92, 0xffb867, 88),
  { at: [SHARK.x + 1.92, 1.38, SHARK.z], size: [0.28, 0.22], color: 0xffc172, power: 17 },
  // Behind the kitchen the light changes abruptly to moonlight and the pink of the neon fish.
  down(SINK.x, 3.46, SINK.z - 0.67, 2, 0.7, 61, 0xffd4a0, 93),
  down(15.27, 4.96, -12.49, 3.9, 3.33, 92, 0x5e8cff, 126),
  { at: [CUPS.x, 2.62, -14.17], size: [1.83, 0.45], color: 0xff1458, power: 13 },
  down(CUPS.x + 0.15, 3.3, CUPS.z + 0.47, 0.7, 0.7, 74, 0xffe2b8, 84),
  down(14, 2.79, -10.25, 1.65, 0.45, 38, 0xffbf73, 91),
  // The runners in the light, the floor before them dark. Then the monitors.
  ...RUNNERS.map(({ x, y, z }) => down(x, y - 0.09, z, 0.9, 1.1, 330, 0xffcf96, 84)),
  down(TRACK.x, 4.6, TRACK.z, 1, 8, 90, 0xffc98d, 70),
  { at: [-17.2, 2.73, TRACK.z], to: [-12.5, 0.95, TRACK.z], size: [8.8, 1.13], wide: 101, color: 0x7cead5, power: 91 },
  ...MINES_Z.map((z): Lamp => ({ at: [-15.9, 1.6, z], to: [-12.5, 0.4, z], size: [0.9, 0.9], wide: 150, color: 0x6affa8, power: 13 })),
  down(-15.15, 4.26, -11.79, 0.65, 3.2, 81, 0xffba69, 92),
  { at: [ROCKET.x, 1.8, ROCKET.z + 1.5], to: [ROCKET.x, 0, ROCKET.z + 4], size: [1.4, 1.6], wide: 157, color: 0xff6a22, power: 59 },
  { at: [ROCKET.x, 3.8, ROCKET.z + 2.6], to: [ROCKET.x, 2, ROCKET.z], size: [1.2, 0.6], wide: 80, color: 0xffd2a8, power: 60 },
  // Amber cornice and a little fill on the aisles.
  ...[-1, 1].flatMap((s): Lamp[] => [
    { at: [0, 4.4, s * (HALF_Z - 1.1)], to: [0, 1.4, s * HALF_Z], size: [34, 0.3], wide: 120, color: 0xffb870, power: 78 },
    { at: [s * (HALF_X - 1.1), 4.4, 0], to: [s * HALF_X, 1.4, 0], size: [26, 0.3], wide: 120, color: 0xffb870, power: 72 },
  ]),
  down(0, 4.4, 10.1, 2.2, 1.6, 58, 0xffca8c, 89),
  down(0, 5.2, 0, 32, 25, 105, 0xb4c8e6, 170),
];

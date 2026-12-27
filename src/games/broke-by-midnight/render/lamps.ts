/** Where the light of the still room comes from. Read by tools/broke-by-midnight/light.mjs, which works out how it falls; the game only sees the result. */
import { BAR, CRAPS, HILO, HALF_X, HALF_Z, JACK, MINES_Z, MONEY_WHEEL_AT, PLINKO, POKER, SALON, ROCKET, ROULETTE, SHARK, SHOP, SINK, SLOTS, TRACK } from '../sim/room';

/** The box the light is known in, and how many points across, up and deep. */
export const GRID = { x: -HALF_X, y: 0.05, z: -HALF_Z, w: HALF_X * 2, h: 5.5, d: HALF_Z * 2, nx: 72, ny: 14, nz: 52 };
/** The brightest light that the pictures can hold. */
export const MOST = 1.2;
/** Bottom of the green shade. It hangs in the middle of the felt, above the sightline across it. */
export const PENDANT = { ...POKER, y: SALON.y + 2.06 };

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

export const LAMPS: Lamp[] = [
  // The long lamps over the tables: each table sits in its own pool.
  down(ROULETTE.x, 3, ROULETTE.z, 2.2, 0.6, 260, 0xffc683, 83),
  down(JACK.x, 3.5, JACK.z - 0.4, 2.2, 0.6, 279, 0xffc683, 78),
  { at: [JACK.x + 0.4, 3.2, JACK.z - 0.4], to: [JACK.x, 1.24, JACK.z - 1.7], size: [1.32, 0.55], wide: 93, color: 0xffdb9a, power: 37 },
  // The opal bowl lights the cards. Its brass lip reflects light out towards all eight faces.
  down(POKER.x, PENDANT.y - 0.09, POKER.z, 0.72, 0.72, 138, 0xffd69a, 126),
  ...Array.from({ length: 8 }, (_, i): Lamp => {
    const x = Math.sin(i * Math.PI / 4), z = Math.cos(i * Math.PI / 4);
    return {
      at: [POKER.x + 0.37 * x, PENDANT.y - 0.12, POKER.z + 0.37 * z],
      to: [POKER.x + 1.91 * x, 1.43, POKER.z + 1.91 * z],
      size: [0.38, 0.18], wide: 72, color: 0xffdcad, power: 16,
    };
  }),
  // The chandeliers light the two front tables and the clock on the carpet between them.
  ...[-4, 4].map((x): Lamp => ({ at: [x, 4.05, 5.2], size: [0.9, 0.9], color: 0xffb665, power: 185 })),
  ...[-4, 4].map((x) => down(x, 3.78, 5.2, 1.2, 1.2, 105, 0xffc377, 74)),
  down(CRAPS.x, 3.7, CRAPS.z - 0.4, 1.4, 1, 221, 0xffc051, 78),
  down(HILO.x, 3.7, HILO.z - 0.4, 1.6, 1, 248, 0xffc051, 86),
  // Brass surround of the watch, and the folds on either side of the tank.
  { at: [0, 4.65, 3.8], to: [0, 3.6, 2.55], size: [1.8, 0.6], wide: 94, color: 0xffb569, power: 32 },
  ...[-13.8, -5.35, 4.8].map((x): Lamp => ({ at: [x, 4.16, -10.7], to: [x, 2.3, -12.7], size: [1.3, 0.48], wide: 84, color: 0xffc777, power: 43 })),
  // The machines glow in their own colours.
  ...SLOTS.map(({ x, z }): Lamp => ({ at: [x + 0.72, 1.75, z], to: [x + 3.7, 0.4, z], size: [0.9, 1], wide: 150, color: 0xff5a5a, power: 16 })),
  ...MINES_Z.map((z): Lamp => ({ at: [-15.9, 1.6, z], to: [-12.5, 0.4, z], size: [0.9, 0.9], wide: 150, color: 0x6affa8, power: 9 })),
  down(-14.6, 4.6, -2.9, 0.8, 5, 60, 0xffb070, 100),
  { at: [PLINKO.x, 2.2, PLINKO.z + 1], to: [PLINKO.x, 0.8, PLINKO.z + 6], size: [3.6, 2.4], wide: 150, color: 0x8a6aff, power: 60 },
  { at: [ROCKET.x, 1.8, ROCKET.z + 1.5], to: [ROCKET.x, 0, ROCKET.z + 4], size: [1.4, 1.6], wide: 160, color: 0xff7a32, power: 34 },
  // The tank throws its water light over the desk and the floor before it.
  { at: [SHARK.x, 2.5, -HALF_Z + 0.75], to: [SHARK.x, 1, -4], size: [5, 1.9], wide: 150, color: 0x3fd4dc, power: 142 },
  down(SHARK.x, 4, SHARK.z + 0.2, 1.2, 0.6, 34, 0xffd09a, 80),
  // The bar.
  ...[12.3, 14.4, 16.5].map((x) => down(x, 2.28, BAR.z + 0.1, 0.4, 0.4, 88, 0xffc080, 140)),
  { at: [BAR.x + 0.2, 2.1, -HALF_Z + 0.6], to: [BAR.x + 0.2, 1.4, -8], size: [6, 2], wide: 160, color: 0xff9a48, power: 120 },
  // A skim along the shoulders of the bottles. The three bays get different coloured glass.
  ...[12.4, 14.55, 16.7].map((x, i): Lamp => ({
    at: [x - 0.6, 3.25, -HALF_Z + 0.88], to: [x + 0.3, 1.65, -HALF_Z + 0.26],
    size: [1.32, 0.25], wide: 84, color: [0xffc879, 0x9de6cb, 0xffab5d][i], power: 38,
  })),
  // Light the brass arch, betting board and the two ends of the track.
  { at: [TRACK.x - 0.75, 4.2, TRACK.z - 2.4], to: [TRACK.x, 1.9, TRACK.z - 5], size: [2.4, 0.55], wide: 90, color: 0xffb350, power: 155 },
  { at: [13.7, 3.5, 0.5], to: [17.5, 2.45, 0], size: [1, 4.7], wide: 104, color: 0xffddaa, power: 122 },
  // Counters along the front, the wheel and the track.
  down(SHOP.x, 3.3, SHOP.z + 0.2, 4.4, 0.5, 75, 0xffc37a, 110),
  down(SINK.x, 3.3, SINK.z - 0.3, 2, 0.6, 24, 0xffdcb4, 105),
  down(MONEY_WHEEL_AT.x, 4.4, MONEY_WHEEL_AT.z + 1.6, 1.6, 0.8, 90, 0xffcc8c, 90),
  ...[-4, 0, 4].map((z) => down(TRACK.x, 4.4, z, 1, 2, 131, 0xffc98d, 84)),
  // Lamps hidden behind the ledge wash the walls, so the paper and the panels show.
  ...[-1, 1].flatMap((s): Lamp[] => [
    { at: [0, 4.4, s * (HALF_Z - 1.1)], to: [0, 1.4, s * HALF_Z], size: [34, 0.3], wide: 120, color: 0xffd2a0, power: 210 },
    { at: [s * (HALF_X - 1.1), 4.4, 0], to: [s * HALF_X, 1.4, 0], size: [24, 0.3], wide: 120, color: 0xffd2a0, power: 150 },
  ]),
  // Light on what stands against the walls.
  { at: [0, 3.2, -HALF_Z + 1.6], to: [0, 2.7, -HALF_Z], size: [5, 0.6], wide: 120, color: 0x9fe8ee, power: 60 },
  { at: [PLINKO.x, 3.6, PLINKO.z + 3.2], to: [PLINKO.x, 1.9, PLINKO.z], size: [3, 0.6], wide: 80, color: 0xd6c4ff, power: 110 },
  { at: [ROCKET.x, 3.8, ROCKET.z + 2.6], to: [ROCKET.x, 2, ROCKET.z], size: [1.2, 0.6], wide: 80, color: 0xffd2a8, power: 60 },
  { at: [-13.6, 3.8, -2.9], to: [-17, 1.2, -2.9], size: [0.6, 9], wide: 90, color: 0xffd2b0, power: 120 },
  { at: [-13.6, 3.8, 5.5], to: [-17, 1.2, 5.5], size: [0.6, 4], wide: 90, color: 0xe6ffe0, power: 60 },
  { at: [-15.8, 4.2, 9.2], to: [-18, 1.6, 9.2], size: [0.4, 2], wide: 80, color: 0xffc890, power: 36 },
  // Where people come in, and a little everywhere, so nobody walks in the dark.
  down(0, 4.4, 9.6, 2.4, 1.6, 90, 0xffcf98, 100),
  down(0, 5.2, 0, 32, 22, 330, 0xd4e6d6, 170),
];

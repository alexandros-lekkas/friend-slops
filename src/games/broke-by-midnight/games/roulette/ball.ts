/** The way of the ball, the same for everybody: only the clock, when it was thrown and, once it falls, its number. */
import { FALL, ROLL, WHEEL } from './rules';

/** Radians a second: the wheel one way, the ball the other, at the throw and when it leaves the rim. */
const TURN = 0.5, FAST = 12.5, SLOW = 6.6;
const RIM = 0.8, POCKET = 0.495, ROUND = Math.PI * 2;
/** When it touches down on its way, as parts of the fall, and how high it jumps before each. */
const HOPS = [[0.2, 0], [0.36, 0.1], [0.49, 0.075], [0.6, 0.05], [0.69, 0.034], [0.76, 0.022], [0.82, 0.014], [0.87, 0.008]];

export interface Ball {
  /** Angle in the room and distance from the middle, height above the bowl. */
  a: number; r: number; up: number;
  /** 0 to 1: how far it has fallen. */
  fall: number;
  /** How fast it goes round the wheel, against its speed at the throw. */
  speed: number;
  /** Jumps and dividers it has knocked against. */
  knocks: number;
}
export const wheelAt = (clock: number) => clock * TURN;
/** Where number n lies on the wheel. */
export const pocketAt = (n: number) => -(WHEEL.indexOf(n) / 37) * ROUND;

export function ballAt(since: number, n: number | undefined, clock: number): Ball {
  const t = Math.max(0, clock - since), roll = Math.min(t, ROLL);
  // Against the wheel, so that a resting ball has a steady angle.
  const thrown = since * 1.7 - wheelAt(since);
  const free = thrown - TURN * t - FAST * roll + ((FAST - SLOW) / ROLL) * roll * roll / 2;
  const v = SLOW + TURN, x = Math.min(1, (t - ROLL) / FALL + 1e-9);
  if (n === undefined || x <= 0) return { a: free - SLOW * (t - roll) + wheelAt(clock), r: RIM, up: 0, fall: 0, speed: x > 0 ? SLOW / FAST : 1 - (1 - SLOW / FAST) * roll / ROLL, knocks: 0 };
  // It leaves the rim at the speed it had and comes to rest in its pocket.
  const from = thrown - (TURN + (FAST + SLOW) / 2) * ROLL;
  const gap = (((from - pocketAt(n)) % ROUND) + ROUND) % ROUND;
  const way = gap + ROUND * Math.ceil((v * FALL * 0.29 - gap) / ROUND);
  const slowing = (v * FALL) / way - 1, gone = way * (1 - (1 - x) ** (slowing + 1));
  const mix = (a: number, b: number) => { const s = Math.min(1, Math.max(0, (x - a) / (b - a))); return s * s * (3 - 2 * s); };
  const r = RIM - (RIM - 0.63) * mix(0, 0.36) - (0.63 - POCKET) * mix(0.36, 0.69);
  const i = HOPS.findIndex(([at]) => x < at);
  let up = 0;
  if (i > 0) { const [a] = HOPS[i - 1], [b, high] = HOPS[i], s = (x - a) / (b - a); up = 4 * high * s * (1 - s); }
  const landed = HOPS.filter(([at], k) => k && x >= at).length;
  // From the moment it is down among the pockets every divider clicks.
  const down = way * (1 - (1 - 0.49) ** (slowing + 1));
  const clicks = Math.floor(Math.max(0, gone - down) * 37 / ROUND);
  return { a: from - gone + wheelAt(clock), r, up, fall: x, speed: (v / FAST) * (1 - x) ** slowing, knocks: landed + clicks };
}

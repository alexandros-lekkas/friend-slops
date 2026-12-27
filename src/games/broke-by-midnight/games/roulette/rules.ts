import type { Game } from '../../sim/game';
import { LEAST, most, type Bet, type Player, type Table } from '../../sim/world';
import { pick, ready, type TableRules } from '../types';

export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
/** 0 to 36 are the numbers. The bets on the felt round them come next, then the ones on its lines. */
export const RED = 37, BLACK = 38, ODD = 39, EVEN = 40, DOZEN = 41, COLUMN = 44, LOW = 47, HIGH = 48, LINES = 49;

const from = (a: number, n: number, step = 1) => Array.from({ length: n }, (_, i) => a + i * step);
const all = from(1, 36);
/** The numbers each bet covers. Its place in this list is its pick. */
export const BETS: number[][] = [
  ...from(0, 37).map((n) => [n]),
  all.filter((n) => REDS.has(n)), all.filter((n) => !REDS.has(n)), all.filter((n) => n % 2), all.filter((n) => n % 2 === 0),
  from(1, 12), from(13, 12), from(25, 12), from(1, 12, 3), from(2, 12, 3), from(3, 12, 3), from(1, 18), from(19, 18),
  // Splits, streets, corners and double streets. Then the ones that touch zero.
  ...all.filter((n) => n % 3).map((n) => [n, n + 1]), ...from(1, 33).map((n) => [n, n + 3]),
  ...from(1, 12, 3).map((n) => from(n, 3)), ...from(1, 33).filter((n) => n % 3).map((n) => [n, n + 1, n + 3, n + 4]), ...from(1, 11, 3).map((n) => from(n, 6)),
  [0, 1], [0, 2], [0, 3], [0, 1, 2], [0, 2, 3], [0, 1, 2, 3],
];
/** What a dollar comes back as, the dollar included. The same share of the wheel is the house's on every bet: zero. */
export const worth = (choice: number) => 36 / BETS[choice].length;
export const roulettePay = (choice: number, n: number) => (BETS[choice].includes(n) ? worth(choice) : 0);

/** Different places one player can hold in a round. */
export const MOST_PICKS = 12;
/** Seconds the ball runs round the rim, then until it lies still, and until it is paid. */
export const ROLL = 3, FALL = 3.1, SPIN = ROLL + FALL + 0.6;
/** Every chip gives this long for another one, up to a limit nobody can stretch. */
const MORE = 5, LONGEST = 22;

function place(g: Game, t: Table, p: Player, mine: Bet[], list: unknown): void {
  const w = g.world;
  if (!Array.isArray(list) || !list.length || list.length > MOST_PICKS) return;
  const bets: [number, number][] = list;
  const held = new Set(mine.map((b) => b.pick));
  let sum = 0;
  for (const b of bets) {
    if (!Array.isArray(b)) return;
    const [choice, amt] = b;
    if (!Number.isInteger(choice) || !BETS[choice] || !Number.isSafeInteger(amt) || amt < (held.has(choice) ? 1 : Math.max(1, Math.min(LEAST, p.cash)))) return;
    sum += amt;
  }
  const top = most(w, p.at, p.id);
  // All of it goes down as it is, or nothing.
  if (sum > top || new Set([...held, ...bets.map(([choice]) => choice)]).size > MOST_PICKS) return;
  p.cash -= sum;
  for (const b of mine) delete b.stood;
  for (const [choice, amt] of bets) {
    const same = t.bets.find((b) => b.p === p.id && b.pick === choice);
    if (same) same.amt += amt;
    else t.bets.push({ p: p.id, amt, pick: choice });
  }
  g.events.push({ k: 'bet', p: p.id, s: p.at, amt: sum });
  g.countdown(rules, t, p.at);
  t.until = Math.max(t.until, Math.min(w.clock + MORE, t.since + LONGEST));
}

function takeBack(g: Game, t: Table, mine: Bet[], choice?: number, amt?: number): void {
  // Without a pick this means the entire stake, never a partial refund on several bets.
  if (choice === undefined && amt !== undefined) return;
  for (const b of mine) {
    if (choice !== undefined && b.pick !== choice) continue;
    const some = amt ?? b.amt;
    if (!Number.isInteger(some) || some < 1 || some > b.amt) return;
    b.amt -= some;
    g.world.players[b.p].cash += some;
  }
  t.bets = t.bets.filter((b) => b.amt > 0);
  if (!t.bets.length) g.go(t, 'open', 0);
}

export const rules: TableRules = {
  maxPick: BETS.length - 1, multiple: true, count: [9, 4],
  act(g, t, p, a) {
    if (a.k === 'again' && t.phase === 'done') return ready(g, t, p);
    const { phase } = g.world;
    if ((phase !== 'day' && phase !== 'lobby') || (t.phase !== 'open' && t.phase !== 'count')) return;
    const mine = t.bets.filter((b) => b.p === p.id);
    if (a.k === 'bets') place(g, t, p, mine, a.bets);
    if (a.k === 'back') takeBack(g, t, mine, a.pick, a.amt);
    // Everybody is happy with their chips: no more bets.
    if (a.k === 'roll' && !g.waiting(t, p.at)) ready(g, t, p, 0.3);
  },
  start(g, t) {
    for (const b of t.bets) delete b.stood;
    t.result = [];
    g.go(t, 'run', SPIN);
  },
  step(g, t, s) {
    const { clock } = g.world;
    // Nobody knows the number while the ball is on the rim, not even the host.
    if (!t.result.length && clock >= t.since + ROLL) t.result = [pick(37, g.luck)];
    if (clock < t.until || !t.result.length) return;
    const [n] = t.result;
    for (const b of t.bets) g.settle(s, b, roulettePay(b.pick, n));
    t.last = [n, ...(t.last ?? [])].slice(0, 12);
    g.go(t, 'done', 4);
  },
};

/** How the guests of the house play poker. Each has a habit you can find out, and none of them looks at your cards. */
import type { Luck } from '../games/types';
import { bestFive, groups, kind } from './hands';

/** nerve: stays in with less. push: raises with less. bluff: how often they raise with nothing. */
interface Habit { nerve: number; push: number; bluff: number }
const HABITS: Habit[] = [
  /** Mickey stays in to see. */ { nerve: 0.13, push: -0.06, bluff: 0.02 },
  /** Lola bluffs. */ { nerve: 0.02, push: 0.04, bluff: 0.24 },
  /** Vince pushes. */ { nerve: 0.04, push: 0.19, bluff: 0.12 },
  /** Dot waits for good cards. */ { nerve: -0.1, push: 0, bluff: 0.01 },
  /** Roxy knows what she is doing. */ { nerve: 0, push: 0.07, bluff: 0.08 },
  /** Earl hardly ever raises. When he does, run. */ { nerve: 0.04, push: -0.24, bluff: 0 },
];

/** Strength from the two hole cards and the visible board only. */
export function promise(cards: number[], board: number[]): number {
  const [[top, n], low] = groups(cards);
  const suited = Math.floor(cards[0] / 13) === Math.floor(cards[1] / 13);
  if (!board.length) {
    if (n === 2) return 0.53 + top * 0.023;
    const gap = top - low[0];
    return 0.12 + top * 0.025 + low[0] * 0.016 + (suited ? 0.055 : 0) + (gap < 3 ? 0.04 : 0);
  }
  const all = [...cards, ...board], best = bestFive(all), made = kind(best), [[a]] = groups(best);
  const live = groups(cards).some(([r]) => r === a);
  if (made <= 5) return 0.96;
  if (made === 6) return live ? 0.89 : 0.35;
  if (made === 7) return live ? 0.75 : 0.48;
  const draw = board.length < 5 && cards.some((c) => all.filter((o) => Math.floor(o / 13) === Math.floor(c / 13)).length === 4);
  const pair = made === 8 && live;
  const high = pair ? 0.42 + a * 0.021 : 0.06 + (top / 14) ** 2 * 0.24;
  return high + (draw ? 0.2 : 0);
}

export interface View { price: number; pot: number; others: number; raises: number; board: number[]; canRaise: boolean }
export function decide(look: number, cards: number[], v: View, luck: Luck): 'fold' | 'call' | 'raise' {
  const { nerve, push, bluff } = HABITS[look % HABITS.length];
  const good = promise(cards, v.board) ** (1 + 0.34 * (v.others - 1)) - v.raises * 0.05 + (luck() - 0.5) * 0.1;
  const mood = luck();
  if (v.canRaise && good > 0.58 + v.raises * 0.13 - push) return 'raise';
  if (v.canRaise && v.raises < 2 && good < 0.32 && mood < bluff / (1 + v.raises)) return 'raise';
  if (!v.price) return 'call';
  return good + nerve > v.price / (v.pot + v.price) ? 'call' : 'fold';
}

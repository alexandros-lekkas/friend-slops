/** How the guests of the house play poker. Each has a habit you can find out, and none of them looks at your cards. */
import type { Luck } from '../games/types';
import { groups, kind } from './hands';

/** nerve: stays in with less. push: raises with less. bluff: how often they raise with nothing. */
interface Habit { nerve: number; push: number; bluff: number }
const HABITS: Habit[] = [
  /** Mickey stays in to see. */ { nerve: 0.13, push: -0.06, bluff: 0.02 },
  /** Lola bluffs. */ { nerve: 0.02, push: 0.04, bluff: 0.24 },
  /** Vince pushes. */ { nerve: 0.04, push: 0.17, bluff: 0.12 },
  /** Dot waits for good cards. */ { nerve: -0.1, push: 0, bluff: 0.01 },
  /** Roxy knows what she is doing. */ { nerve: 0, push: 0.07, bluff: 0.08 },
  /** Earl hardly ever raises. When he does, run. */ { nerve: 0.04, push: -0.24, bluff: 0 },
];

/** About how often these cards beat one other hand in the end. */
export function promise(cards: number[], drawn: boolean): number {
  const hand = kind(cards), [[a]] = groups(cards), high = (a - 2) / 12;
  if (hand <= 5) return 0.97;
  if (hand === 6) return 0.9;
  if (hand === 7) return drawn ? 0.74 + high * 0.1 : 0.82;
  if (hand === 8) return drawn ? 0.34 + high * 0.34 : 0.42 + high * 0.3;
  if (!drawn && [0, 1, 2, 3].some((s) => cards.filter((c) => Math.floor(c / 13) === s).length === 4)) return 0.46;
  return high * high * (drawn ? 0.2 : 0.34);
}

/** What they can see: the price to stay in, the pot, how many are left, how often it was raised and who took no new cards. */
export interface View { price: number; pot: number; others: number; raises: number; pat: boolean; drawn: boolean; canRaise: boolean }
export function decide(look: number, cards: number[], v: View, luck: Luck): 'fold' | 'call' | 'raise' {
  const { nerve, push, bluff } = HABITS[look % HABITS.length];
  const good = promise(cards, v.drawn) ** (1 + 0.28 * (v.others - 1)) - v.raises * 0.05 - (v.pat ? 0.12 : 0) + (luck() - 0.5) * 0.1;
  const mood = luck();
  if (v.canRaise && good > 0.56 + v.raises * 0.12 - push) return 'raise';
  if (v.canRaise && v.raises < 2 && good < 0.3 && mood < bluff) return 'raise';
  if (!v.price) return 'call';
  return good + nerve > v.price / (v.pot + v.price) - (v.drawn ? 0 : 0.06) ? 'call' : 'fold';
}

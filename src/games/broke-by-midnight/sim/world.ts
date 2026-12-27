import { DAYS, NIGHTS, canLight, night, type Entry, type Perk } from './evening';
export { DAY, DAYS, NIGHT } from './evening';
import type { Body } from '../../party/types';
import { PLACES } from './room';
import type { Regular } from './regulars';

export const MOST = 8;
/** The guests of the house, by look. The first HOUSE of them play the evening, all others only come in off the street. */
export const GUESTS = ['Mickey', 'Lola', 'Vince', 'Dot', 'Roxy', 'Earl', 'Pip', 'Ziggy', 'Gus', 'Pearl'];
export const HOUSE = 6;
export const LOANS = NIGHTS.map((n) => n.stake);
export const GOLDEN = 60;
/** The table in the light pays double: this much more on what somebody wins. In golden hour every table is lit. */
export const BOOST = 1;

/** Some nights have one more thing. Read it with twist(). Envelopes go to the shark, and a shove drops them. */
export const TWISTS = [undefined, undefined, { k: 'parcel', name: 'Special delivery' }, undefined, { k: 'parcel', name: 'Special delivery' }] as const;
export type Twist = NonNullable<(typeof TWISTS)[number]>['k'];
/** What an envelope is worth, as a share of the night's debt. */
export const PARCEL = 0.06;
export const PARCEL_GAP = 35;
export const SPOT = 30;
/** Scrubs to a plate, what it pays as a share of the debt, and the plates in a night, for all together. */
export const SCRUBS = 12;
export const PLATE = 1 / 150;
export const PILE = 30;
/** Five plates per friend at the opening bell. Joining the room again never restocks the sink. */
export const pileFor = (friends: number) => Math.min(PILE, friends * 5);
/** The most one person may have on a table, by night. In the last minute there is no limit. */
export const LIMITS = NIGHTS.map((n) => n.limit);
export const NO_LIMIT = 60;
/** A knock spills this share of what somebody has on them, in this many piles, and not again for some seconds. */
export const SPILL = 0.1;
export const PILES = 3;
export const SPILT = 45;
/** The shark is on his feet for the last seconds before midnight, and has this long to drag people off. */
export const PROWL = 30;
export const DRAG = 4.2;
/** Seconds on your back, then seconds nobody can knock you over again. */
export const DOWN = 1.5;
export const RECOVER = 2;

export type Phase = 'lobby' | 'day' | 'last' | 'night' | 'final' | 'over';
/** Everything the shop sells. */
export type Ware = 'shoe' | 'glove' | 'rope' | 'coffee';
/** Prices are shares of the night's debt. */
export const ITEMS: Record<Ware, { name: string; does: string; share: number; stock: number }> = {
  shoe: { name: 'Shoes', does: 'Three to throw', share: 0.03, stock: 6 },
  glove: { name: 'Spring glove', does: 'One big shove', share: 0.04, stock: 6 },
  rope: { name: 'Velvet rope', does: 'Reflects a hit', share: 0.04, stock: 6 },
  coffee: { name: 'Espresso', does: 'Fast all night', share: 0.05, stock: 6 },
};

export interface Player extends Body, Entry {
  sat?: boolean;
  welcomed?: boolean;
  backing?: number;
  shoeAt?: number;
  id: number;
  name: string;
  look: number;
  here: boolean;
  /** Which place I sit at, or -1. */
  at: number;
  seat: number;
  /** On the floor until this moment. */
  down: number;
  /** My own money, and all I owe the shark. Tonight's debt is on it from the evening on. */
  cash: number;
  owes: number;
  /** Tonight's debt is paid. */
  paid?: boolean;
  /** He dragged me off last midnight. */
  short?: boolean;
  /** Stayed in when everybody still in fell short. */
  saved?: boolean;
  /** When this purse last grew. Ties at the bell use it, then the seat. */
  earned?: number;
  /** No more money falls out of my pockets until then. */
  spilt: number;
  coffee: boolean;
  shoe: number;
  glove: number;
  rope: number;
  /** Wants the next night now. */
  ready?: boolean;
  /** What the last night brought me, all told, and what I was worth before it. */
  today: number;
  from: number;
  /** Scrubs on the plate in my hands. */
  scrub: number;
  plateAt?: number;
}

export interface Bet { p: number; amt: number; pick: number; cards?: number[]; stood?: boolean; out?: number; pay?: number; keep?: number;
  /** Blackjack: who told me to take a card, or not to. */
  hints?: [p: number, hit: boolean][] }
export interface Table {
  phase: 'open' | 'count' | 'run' | 'deal' | 'done';
  since: number;
  until: number;
  bets: Bet[];
  /** Reels, number, winning horse and form, dealer's cards or the height it blew up at. */
  result: number[];
  /** What a machine still shows from the round before, until the next one lands. */
  last?: number[];
  point?: number;
  shooter?: number;
  /** Poker: the hand being played, and the seat with the dealer button. */
  poker?: Poker;
  liars?: import('../games/liars/rules').Round;
  button?: number;
  rank?: number;
}

/** Somebody in a hand of poker. A guest of the house is p = -1 - look. */
export interface Hand {
  p: number;
  seat: number;
  cards: number[];
  /** Put in since the last cards, in the round before that, and since the deal. */
  bet: number;
  was: number;
  all: number;
  out?: boolean;
  /** Still all in even if a different table pays out during the hand. */
  allIn?: boolean;
  /** Has had their say in this round. */
  acted?: boolean;
  /** What they did last and when, and when a guest makes the next move. */
  did?: 'check' | 'call' | 'bet' | 'raise' | 'all in' | 'fold';
  /** Still available to animate a closing check or call after the street clears. */
  last?: Hand['did'];
  at: number;
  due?: number;
  /** The winning five, only after the showdown. */
  best?: number[];
  won?: number;
}
export interface Poker {
  /** Players who want to be dealt in, hand after hand. */
  in: number[];
  hands: Hand[];
  /** The shared cards in order, never dealt ahead of the reveal. */
  board: number[];
  /** 0 waiting, 1 preflop, 2 flop, 3 turn, 4 river, 5 paid. */
  round: number;
  deadline: number;
  minimum: number;
  showing?: boolean;
  since: number;
  /** Whose turn it is, or -1. */
  turn: number;
  /** What everybody has to put in this round, and how often it went up. */
  price: number;
  raises: number;
}

/** The shark on his feet, and who he is after, or -1. */
export interface Walker { x: number; z: number; yaw: number; to: number }
/** Money on the floor, and whose it was. */
export interface Pile { id: number; x: number; z: number; amt: number; of: number; look?: number }
/** What belongs to one night only. */
export interface Tonight {
  /** The lit table, or -1, and when the light wants to move on. */
  spot: number;
  spotUntil: number;
  /** An envelope on the floor, or carried by someone. */
  parcel?: { x: number; z: number; by: number };
  parcelAt: number;
}
/** One line of the ranking. A house guest has p = -1 - look. */
export interface Stand extends Entry { p: number; look: number; name: string; cash: number; worth: number }

export interface World {
  /** The last receipt stays the same until everybody has read it. */
  receipt?: Stand[];
  phase: Phase;
  demo?: boolean;
  final?: { solo: boolean; bets: Record<number, { amt: number; pick: number }>; result?: number };
  clock: number;
  day: number;
  /** When this phase ends. */
  until: number;
  /** Every table pays double until then. */
  golden: number;
  stock: Record<Ware, number>;
  players: Player[];
  tables: Table[];
  /** Plates washed, and plates left. */
  plates: number;
  pile: number;
  /** Money on the floor. */
  chips: Pile[];
  shark?: Walker;
  /** After midnight, while he drags people off. */
  dragging?: boolean;
  tonight: Tonight;
  /** Guests of the house. Rivals in a solo game. */
  regulars?: Regular[];
}

export type Event =
  | { k: 'result'; p: number; s: number; stake: number; pay: number }
  /** Everything one player had on the round, once, after its results. */
  | { k: 'net'; p: number; s: number; stake: number; pay: number }
  /** The house's present with somebody's first result. */
  | { k: 'welcome'; p: number; amt: number }
  | { k: 'roll' | 'spin' | 'flip'; s: number; p: number }
  | { k: 'bet'; p: number; s: number; amt: number }
  /** r is a house guest's look, when one of them was hit. */
  | { k: 'shove'; p: number; hit: number; glove?: boolean; r?: number }
  | { k: 'throw'; p: number; hit: number; land?: number }
  | { k: 'buy'; p: number; item: Ware }
  | { k: 'punch' | 'grab' | 'safe' | 'bomb'; p: number }
  /** The dealer is -1, so the table says where it is. */
  | { k: 'card'; p: number; s: number }
  | { k: 'plate'; p: number; amt: number }
  /** The shark pays for an envelope. */
  | { k: 'tip'; p: number; s: number; amt: number }
  /** The rope threw the shover instead. */
  | { k: 'bounce'; p: number; hit: number }
  /** Money falls out of p's pockets, and p picks some up that was of somebody. -1 is a house guest. */
  | { k: 'spill'; p: number; amt: number; x: number; z: number }
  | { k: 'pick'; p: number; amt: number; of: number; look?: number }
  /** p paid tonight's debt, or could not and lost everything. */
  | { k: 'paid' | 'dragged'; p: number; amt: number }
  /** A house guest won or lost. */
  | { k: 'guest'; look: number; amt: number }
  | { k: 'take' | 'drop' | 'ready' | 'toast'; p: number }
  | { k: 'spot'; s: number }
  | { k: 'nolimit' | 'prowl' | 'burst' | 'golden' | 'parcel' | 'bell' | 'morning' | 'night' | 'over' };

export type Act =
  | { k: 'perk'; perk: Perk }
  | { k: 'support'; p: number }
  | { k: 'final'; amt: number; pick: number }
  | { k: 'sit'; s: number }
  | { k: 'leave' | 'shove' | 'throw' | 'grab' | 'hit' | 'stand' | 'double' | 'split' | 'scrub' | 'toast' | 'pay' | 'start' | 'roll' | 'ready' }
  | { k: 'bet'; amt: number; pick: number }
  /** Several bets at once, all or none: [pick, amount]. */
  | { k: 'bets'; bets: [number, number][] }
  /** Take a stake back before the round starts. Without a pick, everything. */
  | { k: 'back'; pick?: number; amt?: number }
  /** Put all I have on this table on another pick. */
  | { k: 'move'; pick: number }
  /** I have seen the result, go on. */
  | { k: 'again' }
  /** Tell a friend what to do with their hand. */
  | { k: 'hint'; p: number; hit: boolean }
  /** Poker: nothing or as much as the others, more, or give up. */
  | { k: 'call' | 'fold' }
  /** Raise by this many chips beyond the call. Default to the smallest legal raise. */
  | { k: 'raise'; amt?: number }
  /** Hand the dice to another bettor. */
  | { k: 'pass'; p: number }
  | { k: 'open'; tile: number }
  | { k: 'buy'; item: Ware };

const of = (list: readonly number[], day: number) => list[Math.max(1, Math.min(day, DAYS)) - 1];
export const loan = (day: number) => of(LOANS, day);
export const debt = (day: number) => night(day).line;
/** What the shark wants from everybody tonight. */
export const due = (w: World): number => debt(w.day);
export const share = (day: number, part: number) => Math.max(1, Math.round(debt(day) * part));
export const price = (item: Ware, day: number) => Math.max(5, Math.round((debt(day) * ITEMS[item].share) / 5) * 5);
export const plateWorth = (day: number) => share(day, PLATE);
export const LEAST = 5;
/** Money to try the tables with before the first night. */
export const PRACTICE = 200;

/** The one number that counts: what somebody has, less what they owe. */
export const worth = (p: { cash: number; owes: number }): number => p.cash - p.owes;
/** Remember a gain so a midnight tie can pick who earned last. */
export function noteEarn(p: { cash: number; earned?: number }, before: number, clock: number): void {
  if (p.cash > before) p.earned = clock;
}
/** The most one person may have on a table now. */
export const limit = (w: World): number => w.phase === 'day' && w.until - w.clock > NO_LIMIT ? of(LIMITS, w.day) : Infinity;
/** What p can still put on table s. */
export const most = (w: World, s: number, p: number): number =>
  Math.max(0, Math.min(w.players[p].cash, limit(w) - w.tables[s].bets.reduce((n, b) => n + (b.p === p && b.pay === undefined ? b.amt : 0), 0)));
/** What somebody has in a pot that is still open. */
const pledged = (w: World, p: number): number => w.tables.reduce((n, t) => n + (t.poker?.hands.find((h) => h.p === p && !h.out && h.won === undefined)?.all ?? 0), 0);
/** Everybody, the richest first. Money on a table still counts. Alone you play against the guests of the house. */
export function standings(w: World): Stand[] {
  if (w.receipt) return w.receipt;
  const all: Stand[] = w.players.filter((p) => p.here).map((p) => ({ p: p.id, out: p.out, look: p.look, name: p.name, cash: p.cash, worth: worth(p) + riding(w, p.id) }));
  if (w.final?.solo ?? (all.length < 2)) for (const r of w.regulars ?? []) if (!r.street) all.push({ p: -1 - r.look, out: r.out, look: r.look, name: GUESTS[r.look], cash: r.cash, worth: worth(r) + pledged(w, -1 - r.look) });
  return all.sort((a, b) => Number(!!a.out) - Number(!!b.out) || b.worth - a.worth);
}
/** Who wears the crown: a player, or -1 for a guest, a tie or nobody yet. */
export function leader(w: World): number {
  const [a, b] = w.phase === 'lobby' ? [] : standings(w);
  return a && !a.out && a.p >= 0 && (b?.out || a.worth !== b?.worth) ? a.p : -1;
}

/** What somebody starts with who comes in now: as much as the last one in the ranking. */
export function newcomer(w: World): Entry & { cash: number; owes: number; paid?: boolean } {
  if (w.phase === 'lobby') return { cash: PRACTICE, owes: 0 };
  if (w.phase === 'final' || w.phase === 'over' || (w.phase === 'last' && w.dragging)) return { cash: 0, owes: 0, out: 'house' };
  const here = w.players.filter((p) => p.here && !p.out).map((p) => ({ cash: p.cash + riding(w, p.id), owes: p.owes, paid: p.paid }));
  const last = here.sort((a, b) => worth(a) - worth(b))[0];
  if (!last) return { cash: 0, owes: 0, out: 'alley' };
  if (w.phase === 'night') return { cash: 0, owes: 0 };
  return { cash: last.cash, owes: last.owes, ...(last.paid && { paid: true }) };
}

export const freshTable = (): Table => ({ phase: 'open', since: 0, until: 0, bets: [], result: [] });
export const freshStock = () => Object.fromEntries(Object.entries(ITEMS).map(([k, item]) => [k, item.stock])) as Record<Ware, number>;
export const freshNight = (): Tonight => ({ spot: -1, spotUntil: 0, parcelAt: 0 });
export const freshWorld = (): World => ({
  phase: 'lobby', clock: 0, day: 0, until: 0, golden: 0, stock: freshStock(), players: [], tables: PLACES.map(freshTable),
  plates: 0, pile: PILE, chips: [], tonight: freshNight(),
});

export const twist = (w: World): Twist | undefined => TWISTS[w.day - 1]?.k;
/** Does this table pay extra now? */
export const boosted = (w: World, s: number): boolean => !!PLACES[s] && canLight(PLACES[s].kind) && (w.clock < w.golden || w.tonight.spot === s);
/** Just knocked over, or up again but still safe. */
export const safe = (w: World, p: Player): boolean => p.down > 0 && w.clock < p.down + RECOVER;
/** What somebody has on the tables that is not decided yet. */
export const riding = (w: World, p: number): number =>
  w.tables.reduce((n, t) => n + t.bets.reduce((m, b) => m + (b.p === p && b.pay === undefined ? b.amt : 0), 0), 0);

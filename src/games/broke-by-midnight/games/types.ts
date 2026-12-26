import type { Game } from '../sim/game';
import type { Act, Bet, Player, Table, World } from '../sim/world';

export type Luck = () => number;
export const pick = (n: number, luck: Luck) => Math.floor(luck() * n);
export const card = (luck: Luck) => pick(52, luck);
export const face = (c: number) => (c % 13) + 1;
/** Bets still waiting for a decision from somebody who sits here. Nobody waits for people who left. */
export const choosing = (w: World, t: Table, s: number) =>
  t.bets.filter((b) => !b.stood && b.pay === undefined && w.players[b.p].here && w.players[b.p].at === s);

/** p wants to go on. The wait is over once everybody who bet and still sits here does. */
export function ready(g: Game, t: Table, p: Player, wait = 0): void {
  const { players, clock } = g.world, mine = t.bets.filter((b) => b.p === p.id);
  if (!mine.length) return;
  for (const b of mine) b.stood = true;
  if (t.bets.every((b) => b.stood || !players[b.p].here || players[b.p].at !== p.at)) t.until = Math.min(t.until, clock + wait);
}

/** s indexes both PLACES and world.tables. The host owns all money and pays out through settle. */
export interface TableRules {
  maxPick?: number;
  multiple?: boolean;
  valid?(t: Table, pick: number): boolean;
  /** Countdown in seconds, then the shorter wait once everyone has bet. */
  count?: [number, number];
  first?(g: Game, t: Table, p: Player): void;
  /** For independent bets that can start while others are still running. */
  bet?(g: Game, t: Table, p: Player, amt: number, pick: number): void;
  act?(g: Game, t: Table, p: Player, a: Act, bet?: Bet): void;
  start?(g: Game, t: Table, s: number): void;
  step?(g: Game, t: Table, s: number): void;
  leave?(g: Game, t: Table, s: number): void;
  reset?(t: Table): void;
}

import { pick, type TableRules } from '../types';
import { PLACES } from '../../sim/room';
import type { Game } from '../../sim/game';
import type { Table, World } from '../../sim/world';

export const CRAPS_ROLL = 1.4;
/** A point stays up until the shooter repeats it or rolls seven. */
export function crapsWin(point: number, sum: number): boolean | undefined {
  if (point) return sum === point ? true : sum === 7 ? false : undefined;
  if (sum === 7 || sum === 11) return true;
  if (sum === 2 || sum === 3 || sum === 12) return false;
  return undefined;
}

/** Bettors who sit here, in order round the table after whoever had the dice. */
function after(w: World, t: Table, s: number): number[] {
  const n = PLACES[s].seats.length, from = w.players[t.shooter ?? -1]?.seat ?? 0;
  const turn = (id: number) => (w.players[id].seat - from - 1 + n) % n;
  return t.bets.map((b) => b.p).filter((id) => id !== t.shooter && w.players[id].here && w.players[id].at === s).sort((a, b) => turn(a) - turn(b));
}
/** Who rolls. If the last shooter left or has no bet, the dice are with the next bettor. */
export function shooter(w: World, t: Table, s: number): number | undefined {
  const p = w.players[t.shooter ?? -1];
  return p?.here && p.at === s && t.bets.some((b) => b.p === p.id) ? p.id : after(w, t, s)[0];
}

function roll(g: Game, t: Table, s: number) {
  t.shooter = shooter(g.world, t, s) ?? t.shooter;
  t.result = [1 + pick(6, g.luck), 1 + pick(6, g.luck)];
  g.go(t, 'run', CRAPS_ROLL);
  g.events.push({ k: 'roll', s, p: t.shooter ?? -1 });
}

export const rules: TableRules = {
  maxPick: 1, count: [9, 4],
  valid: (t) => !t.point,
  first(_g, t, p) { t.shooter ??= p.id; },
  act(g, t, p, a) {
    if (t.phase !== 'count' || shooter(g.world, t, p.at) !== p.id) return;
    if (a.k === 'pass' && after(g.world, { ...t, shooter: p.id }, p.at).includes(a.p)) t.shooter = a.p;
    if (a.k === 'roll' && (t.point || !g.waiting(t, p.at))) roll(g, t, p.at);
  },
  start: roll,
  step(g, t, s) {
    const w = g.world;
    if (w.clock < t.until) return;
    const sum = t.result[0] + t.result[1];
    const win = crapsWin(t.point ?? 0, sum);
    if (win === undefined && w.phase !== 'last') {
      t.point ??= sum;
      g.go(t, 'count', 3);
    } else {
      for (const b of t.bets) g.settle(s, b, win === undefined || (!t.point && sum === 12 && b.pick === 1) ? 1 : Number(win === (b.pick === 0)) * 2);
      // A seven-out loses the dice.
      if (t.point && sum === 7) t.shooter = after(w, t, s)[0] ?? t.shooter;
      g.go(t, 'done', 3);
    }
  },
  reset(t) { delete t.point; },
};
